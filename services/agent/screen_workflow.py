"""Select screen facts once, then check exact browser bindings for the scope graph or a located element."""
import json
import re
from time import monotonic
from types import SimpleNamespace
from pydantic import TypeAdapter,ValidationError
from services.common.bedrock_client import complete,structured_output_schema,log_invalid_model_output,validation_output_details,validation_failure_code
from services.common.screen_contracts import ScreenDecision,ScreenSelection,ScreenClarification,ScreenDiscovery,VisibleElement,validate_selection,validate_binding
from services.common.context_contracts import ScopePlan,ResolveTarget,TargetEvidence,target_query_complete
from services.common.contracts import Located
from services.common.telemetry import record

from services.agent.page_descriptions import found_name,used_role
from services.agent.prompts import RECENT_PROMPT,SCREEN_SELECTION_PROMPT

_adapter=TypeAdapter(ScreenDecision)
_SCHEMA=structured_output_schema(_adapter)


def _log_selection_failure(reason,path,detail,decision,validation_code=None,**counts):
    """Log known categories, field paths and counts without model values or page content."""
    kind=decision.get('kind') if isinstance(decision,dict) else None
    if not isinstance(kind,str) or kind not in {'selection','clarification','description','discovery','not_found'}:kind='unknown'
    for field,label in [('target_ids','target_count'),('choice_ids','choice_count'),('detail_ids','detail_count'),('control_ids','control_count')]:
        value=decision.get(field) if isinstance(decision,dict) else None
        if isinstance(value,list):counts[label]=len(value)
    log_invalid_model_output('agent',reason=reason,stage=f'screen_selection_{detail}',path=path,validation_code=validation_code)
    record(f'screen_selection_validation_{kind}',monotonic(),detail,**counts)


def map_observation(metadata):
    """Restore only map fields needed to validate corrections, without retaining image bytes."""
    return SimpleNamespace(**{**metadata, 'elements':[VisibleElement.model_validate(item) for item in metadata['elements']]})


async def select_screen_targets(request, *, discovery=None, choice_id=None, screen_map=None, images=(), repair=None):
    """Input: the request, its observation and any read-only evidence, choice or correction. Work: send the ephemeral
    image and safe map in one Agent call, then check issued references. Output: the decision, or ValueError. When the
    chosen item is one the request cannot be used on, the error's `refused` says which kind, else it has none."""
    observed=request.screen_observation if request.screen_observation is not None else map_observation(screen_map)
    payload={'text':request.text,'instructions':[i.model_dump(mode='json') for i in request.instructions],
             'url':request.overview.url,'observation':screen_map or observed.model_dump(mode='json',exclude_none=True),
             'clarifications':[turn.model_dump(mode='json',exclude_none=True) for turn in request.clarifications]}
    if discovery:payload['additional_read_only_evidence']=discovery
    if images:payload['detail_images']=[item.model_dump(mode='json',exclude_none=True) for item in images]
    if choice_id:payload['chosen_choice_id']=choice_id
    if repair:payload['selection_coverage_correction']=repair
    prompt=SCREEN_SELECTION_PROMPT
    if request.recent:
        payload['recent']=[turn.model_dump(mode='json',exclude_none=True) for turn in request.recent]
        prompt+=RECENT_PROMPT
    extra=list(images)
    if request.screen_observation is not None and observed.page_image is not None:extra.insert(0,observed.page_image)
    options={'image':observed.image} if request.screen_observation is not None else {}
    if extra:options['images']=extra
    output=await complete('agent',prompt,json.dumps(payload,ensure_ascii=False),output_schema=_SCHEMA,**options)
    try:decision=_adapter.validate_json(output)
    except ValidationError as error:
        reason,path=validation_output_details(error,safe_fields={
            'selection','clarification','description','discovery','not_found','kind','route','view_id','target_ids','outcome',
            'text_scale','action_type','message_id','main_id','detail_ids','control_ids','question','choice_ids',
            'scope','query','area','x','y','width','height',
            'obligations','obligation_id','source_phrase','extent','subject','effects','property','value','mode',
        })
        try:metadata=json.loads(output)
        except (ValueError,TypeError):metadata=None
        _log_selection_failure(reason,path,'schema',metadata,validation_code=validation_failure_code(error))
        raise
    metadata=decision.model_dump()
    if repair and not isinstance(decision,ScreenDiscovery) and (
        not isinstance(decision,ScreenSelection) or decision.route != 'adaptation'
    ):
        raise ValueError('A selection correction must preserve the original adaptation request.')
    if decision.view_id!=observed.view_id:
        _log_selection_failure('invalid_reference','view_id','view_mismatch',metadata)
        raise ValueError('The model referred to a different screen observation.')
    if isinstance(decision,ScreenSelection):
        try:validate_selection(decision,observed)
        except ValueError as error:
            issued={item.element_id:item for item in observed.elements}
            unknown=sum(ref not in issued for ref in decision.target_ids)
            unavailable=sum(ref in issued and not issued[ref].is_exposed
                            for ref in decision.target_ids) if decision.route=='action' else 0
            media=sum(ref in issued and issued[ref].kind=='media' for ref in decision.target_ids) if decision.text_scale is not None else 0
            detail='unissued_target' if unknown else 'unavailable_target' if unavailable else 'media_target'
            _log_selection_failure('invalid_reference','target_ids',detail,metadata,
                                   unknown_count=unknown,unavailable_count=unavailable,media_count=media)
            error.refused=detail
            raise
        if choice_id and decision.target_ids!=[choice_id]:
            _log_selection_failure('invalid_reference','target_ids','chosen_target_mismatch',metadata)
            raise ValueError('The selection did not preserve the chosen target.')
    if isinstance(decision,ScreenClarification):
        available={item.element_id for item in observed.elements if item.visibility in ('visible','partial')}
        if len(set(decision.choice_ids))!=len(decision.choice_ids) or set(decision.choice_ids)-available:
            _log_selection_failure('invalid_reference','choice_ids','unavailable_choice',metadata)
            raise ValueError('The clarification did not name available observed targets.')
    return decision


def _check_bound_evidence(observed,selection,browser):
    """Input: the observed map, the selection and Chrome's reply. Work: require a binding and exact live lookup
    evidence for the selected targets and their owners. Output: None, or ValueError."""
    validate_binding(browser.binding,observed,selection.target_ids)
    if browser.obligations and browser.obligations != selection.obligations:
        raise ValueError('The binding changed the original requested obligations.')
    bound=browser.binding.targets
    selectors={item.selector:{item.element_id} for item in bound}
    combined=', '.join(item.selector for item in bound)
    if len(bound)>1:selectors[combined]={item.element_id for item in bound}
    owners={item.element_id:item.owner_region_id for item in bound}
    roots={region.region_id for region in browser.regions}
    if not set(owners.values())<=roots:raise ValueError('The selected targets have no observed owner regions.')
    for selector,ids in selectors.items():
        results=[result for result in browser.evidence.results if isinstance(result.request,ResolveTarget)
                 and result.request.selector==selector and result.request.cursor is None]
        if len(results)!=1:raise ValueError('Exact browser target evidence is missing or repeated.')
        result=results[0]
        if (not target_query_complete(result) or not isinstance(result.evidence,TargetEvidence)
            or set(result.evidence.element_ids)!=ids or len(result.evidence.element_ids)!=len(ids)
            or result.evidence.owner_region_ids!={ref:owners[ref] for ref in ids}):
            raise ValueError('The browser evidence changed the selected target set or ownership.')


def confirm_located(request,selection,browser, *, screen_map=None) -> Located:
    """Check Chrome's exact binding and name the found element from the observed map. Raises ValueError.
    Input: the original request, the locate selection and Chrome's reply. Output: the Located element."""
    observed=request.screen_observation or map_observation(screen_map)
    _check_bound_evidence(observed,selection,browser)
    item=next(item for item in observed.elements if item.element_id==selection.target_ids[0])
    # A box without its own name is named by what is inside it. With no real name at all, the item gets
    # fixed words in the request's language, never its tag or role.
    unnamed='פריט ללא שם' if re.search(r'[א-ת]',request.text) else 'Item without a name'
    return Located(element_id=item.element_id,label=found_name(observed,item) or unnamed,kind=item.kind,role=used_role(item))


def accept_screen_targets(request,selection,browser, *, screen_map=None):
    """Require exact live lookup evidence and seed the existing graph with browser-owned scope."""
    observed=request.screen_observation or map_observation(screen_map)
    _check_bound_evidence(observed,selection,browser)
    combined=', '.join(item.selector for item in browser.binding.targets)
    overview=request.overview.model_copy(update={'regions':browser.regions})
    sanitized=request.model_copy(update={'overview':overview,'screen_observation':None})
    plan=ScopePlan(status='plan',kind=selection.route,scope='selected_regions',region_ids=[],
        element_ids=selection.target_ids if selection.route=='action' else [],
        target_selector=combined if selection.route=='adaptation' else None,
        expected_outcomes=[selection.outcome],text_scale=selection.text_scale,
        obligations=selection.obligations,
        requires_layout=False,
        context_requests=[result.request for result in browser.evidence.results if isinstance(result.request,ResolveTarget)])
    return {'request':sanitized,'plan':plan,'screen_binding':browser.binding,'screen_selection':selection,
            'screen_candidates':observed.elements,
            'received':browser.evidence.model_copy(update={'screen_images':[]}),
            'regions':{region.region_id:region for region in browser.regions},
            'selected_requests':plan.context_requests,'queue':[],'resume_stage':'agent'}
