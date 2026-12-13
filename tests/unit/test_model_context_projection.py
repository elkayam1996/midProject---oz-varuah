"""Check context compaction preserves scope and diagnostics never disclose source values."""

from copy import deepcopy
import json
import unittest
from unittest.mock import AsyncMock, patch

from botocore.exceptions import ClientError
from bs4 import BeautifulSoup

from services.agent.screen_workflow import select_screen_targets
from services.common.bedrock_client import provider_rejection_category
from services.common.model_context import scoped_model_payload
from tests.unit.test_full_page_workflow import obligation
from tests.unit.test_screen_contracts import selection
from tests.unit.test_screen_workflow import request


class ContextProjectionTests(unittest.TestCase):
    def test_scripts_comments_and_duplicate_rules_are_removed_without_losing_regions_or_elements(self):
        html='<article id="a"><h1>Title</h1><p class="body">Text &amp; links <a href="/go">Go</a></p><script>'+('PRIVATE_SCRIPT;'*5000)+'</script><style>.body{color:red}</style><!--PRIVATE_COMMENT--></article>'
        rule={'rule_id':'rule:1','css_text':'.body{'+('color:red;'*50)+'}',
              'declarations':[{'property':'color','value':'red','important':False}]}
        raw={'page':{'plan':{'region_ids':['article','card'],'obligations':[obligation().model_dump()]},
            'evidence':{'results':[
                {'request':{'operation':'inspect_html','region_id':ref},
                 'evidence':{'html':html,'element_ids':['root','heading','paragraph','link','script','style']}}
                for ref in ['article','card']]+[
                {'request':{'operation':'inspect_styles','element_id':ref},'evidence':{'rules':[deepcopy(rule)]}}
                for ref in ['heading','paragraph']]}}}
        encoded=scoped_model_payload(deepcopy(raw),role='programmer')
        projected=json.loads(encoded);shared=projected['shared_context']
        self.assertLess(len(encoded),len(json.dumps(raw))/10)
        self.assertEqual(projected['page']['plan'],raw['page']['plan'])
        self.assertNotIn('PRIVATE_',encoded)
        results=projected['page']['evidence']['results']
        self.assertEqual([item['request'] for item in results],[item['request'] for item in raw['page']['evidence']['results']])
        cleaned=shared[results[0]['evidence']['html']['context_ref']]
        self.assertEqual([node.name for node in BeautifulSoup(cleaned,'html.parser').find_all(True)],
                         [node.name for node in BeautifulSoup(html,'html.parser').find_all(True)])
        self.assertIn('Text &amp; links',cleaned)
        self.assertIn('href="/go"',cleaned)
        linked=deepcopy(shared[results[2]['evidence']['rules'][0]['context_ref']])
        if isinstance(linked['css_text'],dict):linked['css_text']=shared[linked['css_text']['context_ref']]
        self.assertEqual(linked,rule)
        self.assertIn('PRIVATE_SCRIPT',raw['page']['evidence']['results'][0]['evidence']['html'])

    def test_component_telemetry_contains_only_fixed_numeric_sizes(self):
        raw={'page':{'plan':{'region_ids':['PRIVATE_REGION']},'evidence':{'results':[
            {'evidence':{'stylesheets':[{'href':'PRIVATE_URL'}],
                         'elements':[{'element_id':'PRIVATE_ELEMENT'}],
                         'dependency_rule_ids':['PRIVATE_RULE']}}]}}}
        with patch('services.common.model_context.record') as record:
            projected=json.loads(scoped_model_payload(deepcopy(raw),role='programmer'))
        self.assertNotIn('screen_candidates',projected['page'])
        self.assertEqual(projected,raw)
        self.assertIn('programmer_context_source_components',[call.args[0] for call in record.call_args_list])
        for call in record.call_args_list:
            self.assertNotIn('PRIVATE_',str(call))
            self.assertTrue(all(isinstance(value,(int,float)) for value in call.kwargs.values()))
        source=record.call_args_list[0].kwargs
        self.assertGreater(source['style_elements_bytes'],0)
        self.assertGreater(source['stylesheet_metadata_bytes'],0)
        self.assertGreater(source['dependency_reference_bytes'],0)

    def test_provider_categories_are_derived_without_exposing_original_messages(self):
        for message,expected in [('Input is too long for requested model PRIVATE_INPUT','input_capacity'),
            ('Output schema contains unsupported feature PRIVATE_SCHEMA','output_schema'),
            ('Image dimensions invalid PRIVATE_IMAGE','image_input'),('Unknown validation PRIVATE_VALUE','invalid_request')]:
            error=ClientError({'Error':{'Code':'ValidationException','Message':message}},'Converse')
            self.assertEqual(provider_rejection_category(error),expected)


class SelectionValidatorDiagnosticsTests(unittest.IsolatedAsyncioTestCase):
    async def test_distinguishes_exact_root_validator_without_model_values(self):
        original=selection(text_scale=None,obligations=[obligation()]).model_dump()
        cases=[]
        duplicate=deepcopy(original);duplicate['target_ids']*=2
        cases.append((duplicate,'duplicate_targets'))
        duplicate=deepcopy(original);duplicate['obligations']*=2
        cases.append((duplicate,'duplicate_obligation_ids'))
        mismatch=deepcopy(original);mismatch['obligations'][0]['target_ids']=['PRIVATE_UNSELECTED_ROOT']
        cases.append((mismatch,'obligation_target_mismatch'))
        conflict=deepcopy(original);conflict['action_type']='click'
        cases.append((conflict,'adaptation_action_conflict'))
        for decision,code in cases:
            with self.subTest(code=code), patch('services.agent.screen_workflow.complete',
                new=AsyncMock(return_value=json.dumps(decision))), self.assertLogs(
                    'services.common.bedrock_client',level='WARNING') as logs, self.assertRaises(ValueError):
                await select_screen_targets(request())
            self.assertIn('validation_code='+code,logs.output[0])
            self.assertIn('path=selection',logs.output[0])
            self.assertNotIn('PRIVATE_',logs.output[0])


if __name__=='__main__':unittest.main()
