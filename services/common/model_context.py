"""Project scoped evidence for model input without changing browser-owned scope or validation facts."""

from collections import Counter
from html.parser import HTMLParser
import json
from time import monotonic

from services.common.telemetry import record


def _json_size(value) -> int:
    """Count encoded metadata without logging its source values."""
    return len(json.dumps(value,ensure_ascii=False,separators=(',',':')).encode('utf-8'))


def _component_sizes(page: dict) -> dict[str,int]:
    """Report only fixed component names and byte counts for diagnosing oversized contexts."""
    results=page.get('evidence',{}).get('results',[])
    sizes={'candidate_bytes':_json_size(page.get('screen_candidates',[])),
           'inspection_bytes':_json_size(results),
           'scope_bytes':_json_size([page.get('plan'),page.get('verified_scope'),page.get('screen_binding')])}
    components={'style_elements_bytes':'elements','stylesheet_metadata_bytes':'stylesheets',
        'unavailable_source_bytes':'unavailable_sources','dependency_reference_bytes':'dependency_rule_ids',
        'rule_object_bytes':'rules','computed_value_bytes':'computed','relationship_bytes':'relationships',
        'html_reference_bytes':'element_ids','target_summary_bytes':'target_summaries',
        'ancestor_reference_bytes':'ancestor_element_ids','owner_reference_bytes':'owner_region_ids'}
    for name,key in components.items():
        sizes[name]=sum(_json_size(item['evidence'][key]) for item in results
            if isinstance(item.get('evidence'),dict) and key in item['evidence'])
    sizes['inspection_coverage_bytes']=sum(_json_size(item.get('coverage')) for item in results)
    return sizes


class _MarkupProjection(HTMLParser):
    """Keep original element order/attributes/content while omitting inline script and style bodies."""

    def __init__(self):
        super().__init__(convert_charrefs=False)
        self.parts = []
        self.opaque = None

    def handle_starttag(self, tag, attrs):
        self.parts.append(self.get_starttag_text())
        if tag in {'script','style'}:
            self.opaque = tag

    def handle_startendtag(self, tag, attrs):
        self.parts.append(self.get_starttag_text())

    def handle_endtag(self, tag):
        self.parts.append(f'</{tag}>')
        if tag == self.opaque:
            self.opaque = None

    def handle_data(self, data):
        if self.opaque is None:
            self.parts.append(data)

    def handle_entityref(self, name):
        if self.opaque is None:
            self.parts.append(f'&{name};')

    def handle_charref(self, name):
        if self.opaque is None:
            self.parts.append(f'&#{name};')

    def handle_comment(self, data):
        """Comments carry no rendered text or element references; omit them from model evidence."""

    def handle_decl(self, decl):
        self.parts.append(f'<!{decl}>')


def scoped_model_payload(payload: dict, *, role: str) -> str:
    """Serialize every requested region once, sharing repeated source strings without scope truncation."""
    started = monotonic()
    # The caller passes model_dump data. Mutating this projection never mutates the inspected evidence.
    page = payload.get('page', {})
    results = page.get('evidence', {}).get('results', [])
    candidate_count = len(page.get('screen_candidates', []))
    original_bytes = len(json.dumps(payload, ensure_ascii=False).encode('utf-8'))
    record(f'{role}_context_source_components',started,'complete',**_component_sizes(page))
    html_before = html_after = css_bytes = 0
    strings = Counter()

    def visit(value, clean=False):
        nonlocal html_before, html_after, css_bytes
        if isinstance(value, dict):
            for key, child in value.items():
                if key in {'html','css_text'} and isinstance(child, str):
                    if clean and key == 'html':
                        html_before += len(child.encode('utf-8'))
                        projection = _MarkupProjection()
                        projection.feed(child); projection.close()
                        child = ''.join(projection.parts)
                        value[key] = child
                        html_after += len(child.encode('utf-8'))
                    elif clean:
                        css_bytes += len(child.encode('utf-8'))
                    if clean and len(child) >= 120:
                        strings[child] += 1
                elif isinstance(child, (list,dict)):
                    visit(child, clean)
        elif isinstance(value, list):
            for child in value:
                visit(child, clean)

    visit(results, True)
    shared = {text:f'source-{index+1}' for index, (text,count) in enumerate(strings.items()) if count > 1}
    rule_counts = Counter(json.dumps(rule,sort_keys=True,separators=(',',':'))
        for item in results for rule in (item.get('evidence') or {}).get('rules', []))
    shared_rules = {text:f'rule-{index+1}' for index,(text,count) in enumerate(rule_counts.items())
                    if count > 1 and len(text) >= 120}
    for item in results:
        evidence = item.get('evidence') or {}
        if 'rules' in evidence:
            evidence['rules'] = [({'context_ref':shared_rules[serialized]}
                if (serialized:=json.dumps(rule,sort_keys=True,separators=(',',':'))) in shared_rules else rule)
                for rule in evidence['rules']]

    def replace(value):
        if isinstance(value, dict):
            for key, child in value.items():
                if key in {'html','css_text'} and isinstance(child,str) and child in shared:
                    value[key] = {'context_ref':shared[child]}
                elif isinstance(child,(dict,list)):
                    replace(child)
        elif isinstance(value,list):
            for child in value:
                replace(child)

    replace(results)
    shared_context = {ref:json.loads(text) for text,ref in shared_rules.items()}
    replace(shared_context)
    if shared or shared_rules:
        payload['shared_context'] = {**shared_context, **{ref:text for text,ref in shared.items()}}
    if html_after != html_before:
        payload['context_projection'] = 'Inline script/style bodies and comments omitted; all original elements and rendered content retained.'
    record(f'{role}_context_components',started,'complete',**_component_sizes(page))
    text = json.dumps(payload, ensure_ascii=False, separators=(',', ':'))
    record(f'{role}_context_projection', started, 'complete', inspections=len(results),
        input_bytes=original_bytes, projected_bytes=len(text.encode('utf-8')),
        html_bytes=html_before, projected_html_bytes=html_after, css_text_bytes=css_bytes,
        shared_sources=len(shared), shared_rules=len(shared_rules),
        shared_context_bytes=_json_size(payload.get('shared_context',{})), candidates=candidate_count)
    return text
