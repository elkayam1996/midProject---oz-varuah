"""Reject inconsistent visual evidence before it can authorize target inspection."""
import base64
import copy
import struct
import unittest
import zlib

from pydantic import ValidationError
from services.common.screen_contracts import (
    ScreenImage, ScreenObservation, ScreenSelection, ScreenTargetBinding,
    validate_selection, validate_binding,
)


def png(width=160, height=100):
    """Create a tiny valid image without a new test dependency."""
    def chunk(kind, data):
        return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind + data) & 0xffffffff)
    return (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', width, height, 8, 2, 0, 0, 0))
            + chunk(b'IDAT', zlib.compress((b'\0' + b'\xff\0\0' * width) * height)) + chunk(b'IEND', b''))


def observation_data():
    """Supply independently specified image dimensions, targets and viewport geometry."""
    return {
        'document_id': 'doc', 'page_version': 'inspection', 'view_id': 'view', 'captured_at_ms': 1000,
        'fingerprint': 'stable',
        'viewport': {'width': 80, 'height': 50, 'scroll_x': 0, 'scroll_y': 120,
                     'visual_width': 80, 'visual_height': 50, 'visual_offset_x': 0, 'visual_offset_y': 0,
                     'visual_scale': 1, 'device_pixel_ratio': 2},
        'image': {'format': 'png', 'data': base64.b64encode(png()).decode(), 'width': 160, 'height': 100,
                  'scale_x': 2, 'scale_y': 2, 'redactions': []},
        'elements': [
            {'element_id': 'doc:e1', 'kind': 'heading', 'label': 'Visible heading', 'role': 'heading',
             'rects': [{'x': 4, 'y': 4, 'width': 70, 'height': 12}], 'visibility': 'visible', 'label_complete': True},
            {'element_id': 'doc:e2', 'kind': 'text', 'label': 'Visible sentence',
             'rects': [{'x': 4, 'y': 20, 'width': 70, 'height': 12}], 'visibility': 'visible',
             'heading_id': 'doc:e1', 'label_complete': True},
        ],
        'coverage': {'complete': True, 'gaps': []},
    }


def selection(**updates):
    value = {'kind': 'selection', 'route': 'adaptation', 'view_id': 'view', 'target_ids': ['doc:e2'],
             'outcome': 'Enlarge the selected sentence', 'text_scale': 1.5}
    value.update(updates)
    return ScreenSelection.model_validate(value)


def binding_data():
    return {'document_id': 'doc', 'page_version': 'inspection', 'view_id': 'view', 'binding_id': 'binding',
            'targets': [{'element_id': 'doc:e2', 'selector': '#sentence', 'owner_region_id': 'doc:region'}]}


class ScreenContractTests(unittest.TestCase):
    def test_appearance_warnings_cannot_claim_failed_checks_or_unconfirmed_size(self):
        from services.common.screen_contracts import ExecutionReceipt
        value = dict(request_id='request', document_id='doc', page_version='inspection', view_id='view',
            binding_id='binding', target_ids=['doc:e2'], expected={'factor': 2}, actual={'factor': 2},
            outcome='accepted_with_warnings', warnings=['clipping'], restoration='active',
            checked=['font_size', 'control_semantics'], unavailable=['assistive_technology_behavior'])
        self.assertEqual(ExecutionReceipt.model_validate(value).actual.factor, 2)
        unconfirmed = value | {'actual': {'factor': None}, 'warnings': ['font_size'], 'checked': ['control_semantics']}
        self.assertIsNone(ExecutionReceipt.model_validate(unconfirmed).actual.factor)
        for changes in [{'warnings': []}, {'checked': ['font_size', 'clipping', 'control_semantics']},
                        {'actual': {'factor': None}}, {'restoration': 'cleanup_incomplete'}, {'outcome': 'verified'}]:
            with self.subTest(changes=changes), self.assertRaises(ValidationError):
                ExecutionReceipt.model_validate(value | changes)
        with self.assertRaises(ValidationError):
            ExecutionReceipt.model_validate(unconfirmed | {'actual': {'factor': 2}})

    def test_execution_receipts_keep_incomplete_cleanup_distinct_from_verified_success(self):
        from services.common.screen_contracts import ExecutionReceipt, RecoveryDiagnosis
        value=dict(request_id='request',document_id='doc',page_version='inspection',view_id='view',binding_id='binding',
            target_ids=['doc:e2'],expected={'factor':2},actual={'factor':1.5},outcome='recovered',
            checked=['font_size','clipping'],unavailable=['assistive_technology_behavior'],restoration='active')
        self.assertEqual(ExecutionReceipt.model_validate(value).actual.factor,1.5)
        with self.assertRaises(ValidationError): ExecutionReceipt.model_validate(value|{'restoration':'cleanup_incomplete'})
        with self.assertRaises(ValidationError): RecoveryDiagnosis.model_validate(dict(reason='cleanup_incomplete',
            actions=['smaller'],smaller_factors=[1.5],message='Undo first'))

    def test_image_bytes_are_separate_from_model_text_and_diagnostics(self):
        raw = observation_data()
        observed = ScreenObservation.model_validate(raw)
        self.assertEqual(observed.image.decoded(), png())
        self.assertNotIn(raw['image']['data'], observed.model_dump_json())
        self.assertNotIn(raw['image']['data'], repr(observed))
        self.assertEqual(observed.image.width, 160)

    def test_invalid_png_and_forged_dimensions_are_rejected(self):
        for change in ({'data': 'secret-not-png'}, {'width': 161},
                       {'data': base64.b64encode(png()[:-5]).decode()}):
            with self.subTest(change=tuple(change)):
                image = observation_data()['image'] | change
                with self.assertRaises(ValidationError) as error:
                    ScreenImage.model_validate(image)
                self.assertNotIn(image['data'], str(error.exception))

    def test_image_to_viewport_transform_must_match_captured_dimensions(self):
        raw = observation_data()
        raw['image']['scale_x'] = 1
        with self.assertRaises(ValidationError):
            ScreenObservation.model_validate(raw)

    def test_duplicate_ids_nonfinite_geometry_and_unissued_relationships_fail(self):
        for mutate in (
            lambda raw: raw['elements'].append(copy.deepcopy(raw['elements'][0])),
            lambda raw: raw['elements'][0]['rects'][0].update(x=float('nan')),
            lambda raw: raw['elements'][1].update(heading_id='invented'),
            lambda raw: raw['coverage']['gaps'].append({'reason': 'Unbound frame', 'rect': {'x': 0, 'y': 0, 'width': 10, 'height': 10}}),
        ):
            raw = observation_data(); mutate(raw)
            with self.assertRaises(ValidationError):
                ScreenObservation.model_validate(raw)

    def test_selection_requires_issued_targets_in_the_same_view(self):
        observed = ScreenObservation.model_validate(observation_data())
        self.assertEqual(validate_selection(selection(), observed).target_ids, ['doc:e2'])
        for updates in ({'target_ids': ['invented']}, {'view_id': 'old-view'}, {'target_ids': ['doc:e2', 'doc:e2']}):
            with self.assertRaises(ValueError):
                validate_selection(selection(**updates), observed)

    def test_exposure_is_required_for_actions_and_optional_for_adaptations(self):
        for visibility, in_viewport, can_focus in [
            ('visible', True, True), ('partial', True, True), ('covered', True, False),
            ('uncertain', True, False), ('visible', False, False),
        ]:
            with self.subTest(visibility=visibility, in_viewport=in_viewport):
                raw = observation_data()
                raw['elements'][1].update(kind='control', visibility=visibility, in_viewport=in_viewport)
                observed = ScreenObservation.model_validate(raw)
                self.assertEqual(validate_selection(selection(), observed).target_ids, ['doc:e2'])
                action = selection(route='action', action_type='focus', text_scale=None)
                if can_focus:
                    self.assertEqual(validate_selection(action, observed).target_ids, ['doc:e2'])
                else:
                    with self.assertRaises(ValueError):
                        validate_selection(action, observed)

    def test_binding_cannot_change_view_or_selected_target_set(self):
        observed = ScreenObservation.model_validate(observation_data())
        bound = ScreenTargetBinding.model_validate(binding_data())
        self.assertEqual(validate_binding(bound, observed, ['doc:e2']).binding_id, 'binding')
        for changes in ({'view_id': 'other'}, {'page_version': 'other'}, {'document_id': 'other'},
                        {'targets': [{'element_id': 'doc:e1', 'selector': '#heading', 'owner_region_id': 'doc:region'}]}):
            with self.assertRaises(ValueError):
                validate_binding(ScreenTargetBinding.model_validate(binding_data() | changes), observed, ['doc:e2'])

    def test_screen_request_cannot_disagree_with_legacy_observation_identity(self):
        import json
        from pathlib import Path
        from services.common.context_contracts import StartInspectionRequest
        request = json.loads((Path(__file__).parents[2] / 'examples/context_exchange.json').read_text())['start']
        request['screen_observation'] = observation_data()
        with self.assertRaises(ValidationError):
            StartInspectionRequest.model_validate_json(json.dumps(request))
        request['screen_observation']['document_id'] = request['overview']['document_id']
        request['screen_observation']['page_version'] = request['overview']['page_version']
        # The fixture IDs are local to this document; update the whole set together.
        old = 'doc:'; new = request['overview']['document_id'] + ':'
        request['screen_observation']['elements'] = json.loads(json.dumps(request['screen_observation']['elements']).replace(old, new))
        parsed = StartInspectionRequest.model_validate_json(json.dumps(request))
        self.assertEqual(parsed.screen_observation.view_id, 'view')

    def test_screen_decisions_require_claims_or_ids_not_model_prose_or_selectors(self):
        from pydantic import TypeAdapter
        from services.common.screen_contracts import ScreenDecision
        adapter = TypeAdapter(ScreenDecision)
        valid = adapter.validate_python({'kind': 'description', 'view_id': 'view', 'language': 'en',
                                         'claims': [{'relation': 'below', 'subject_id': 'doc:e2', 'object_id': 'doc:e1'}]})
        self.assertEqual(valid.claims[0].subject_id, 'doc:e2')
        for invalid in (
            {'kind': 'description', 'view_id': 'view', 'description': 'The first story is here.'},
            {'kind': 'selection', 'route': 'adaptation', 'view_id': 'view', 'target_ids': ['doc:e2'],
             'outcome': 'Enlarge', 'selector': 'body'},
            {'kind': 'description', 'view_id': 'view', 'claims': [{'relation': 'below', 'subject_id': 'doc:e2'}]},
        ):
            with self.assertRaises(ValidationError):
                adapter.validate_python(invalid)

    def test_image_element_is_not_mistaken_for_editable_text(self):
        raw = observation_data(); raw['elements'][1]['kind'] = 'media'
        observed = ScreenObservation.model_validate(raw)
        with self.assertRaises(ValueError):
            validate_selection(selection(), observed)
        self.assertEqual(validate_selection(selection(text_scale=None, outcome='Enlarge this image'), observed).target_ids, ['doc:e2'])

    def test_screen_continuation_correlates_binding_and_evidence(self):
        import json
        from pathlib import Path
        from services.common.context_contracts import ScreenTargetsRequest, NeedScreenTargetsReply
        exchange = json.loads((Path(__file__).parents[2] / 'examples/context_exchange.json').read_text())
        continuation = exchange['need_context']['continuation']
        request = {'protocol_version': 'context-v1', 'continuation': continuation,
                   'binding': binding_data() | {'document_id': continuation['document_id'],
                                               'page_version': continuation['page_version']},
                   'evidence': exchange['continue']['evidence']}
        parsed = ScreenTargetsRequest.model_validate_json(json.dumps(request))
        self.assertEqual(parsed.binding.view_id, 'view')
        reply = NeedScreenTargetsReply.model_validate_json(json.dumps({'protocol_version': 'context-v1',
            'status': 'need_screen_targets', 'continuation': continuation, 'view_id': 'view',
            'target_ids': ['doc:e2'], 'outcome': 'Enlarge this sentence'}))
        self.assertEqual(reply.target_ids, ['doc:e2'])
        request['binding']['page_version'] = 'stale'
        with self.assertRaises(ValidationError):
            ScreenTargetsRequest.model_validate_json(json.dumps(request))
