"""Run the normal Agent and Validation APIs with deterministic Bedrock replies."""
import json
import socket

import httpx
import uvicorn

from services.agent import agent_api, agent_workflow, context_workflow, validation_client, screen_workflow
from services.validation import validation_api

_real_client = httpx.AsyncClient


async def planner(_role, _prompt, payload, **_options):
    data = json.loads(payload)
    request = data.get("request", data)
    text = request["text"]
    if "possible" in text:
        return json.dumps({"status": "needs_clarification", "question": "Which text should I enlarge?"})
    selector = "#lead-title, #lead-summary" if "headline" in text else "#story-body > p"
    if "choice" in text:
        selector = "#lead-title"
    factor = 1.25 if "קצת" in text else 1.5 if "too small" in text else 2
    return json.dumps({
        "status": "plan", "kind": "adaptation", "scope": "selected_regions", "region_ids": [], "element_ids": [],
        "context_requests": [], "expected_outcomes": ["Enlarge only the requested visible text"],
        "target_selector": selector, "text_scale": factor,
    })


async def screen_planner(_role, _prompt, payload, **_options):
    data = json.loads(payload)
    text = data['text']
    turns = data.get('clarifications', [])
    observed = data['observation']
    if ('main article' in text or 'where possible' in text) and not turns:
        return json.dumps(dict(kind='clarification', view_id=observed['view_id'],
            question='Do you mean the headline and summary here, or the story body?', choice_ids=[]))
    if turns and ('second' in turns[-1]['answer'] or 'at the top' in turns[-1]['answer']):
        return json.dumps(dict(kind='selection',route='adaptation',view_id=observed['view_id'],
            target_ids=['unavailable'],outcome='Open the story to inspect its body',text_scale=2))
    home = 'headline' in text or bool(turns)
    prefixes = ['הספרייה העירונית', 'אגף הקריאה'] if home else ['דלתות הספרייה', 'הכניסה', 'בימי חמישי']
    targets = [item['element_id'] for item in observed['elements'] if item['kind'] in ('heading','text')
               and any(item['label'].startswith(prefix) for prefix in prefixes)]
    factor = 1.25 if 'קצת' in text else 1.5 if 'too small' in text else 2
    return json.dumps(dict(kind='selection',route='adaptation',view_id=observed['view_id'],
        target_ids=targets,outcome='Enlarge only the requested visible text',text_scale=factor))


async def programmer(_role, _prompt, payload, **_options):
    page = json.loads(payload)["page"]
    selector = page["plan"]["target_selector"]
    wrap = page.get("preview_feedback", {}).get("code") == "TEXT_CLIPPED" or "wrapping" in page["text"]
    factor = page["plan"]["text_scale"]
    code = f"async function applyAdaptation(context) {{ context.scaleText({factor});"
    if wrap:
        code += " context.allowTextWrap();"
    code += " }"
    return json.dumps({
        "status": "proposal", "code": code, "required_selectors": [], "wrap": wrap,
        "write_targets": [{"selector": selector, "area_id": "area-1", "cardinality": "nonempty_set"}],
    })


async def reviewer(_role, _prompt, _payload, **_options):
    return '{"status":"pass"}'


def local_validation(**options):
    return _real_client(transport=httpx.ASGITransport(app=validation_api.validation_api), **options)


if __name__ == "__main__":
    context_workflow.complete = planner
    screen_workflow.complete = screen_planner
    agent_workflow.complete = programmer
    validation_api.complete = reviewer
    validation_client.httpx.AsyncClient = local_validation
    listener = socket.socket()
    listener.bind(("127.0.0.1", 0))
    print(listener.getsockname()[1], flush=True)
    uvicorn.Server(uvicorn.Config(agent_api.agent_api, log_level="warning", access_log=False)).run(sockets=[listener])
