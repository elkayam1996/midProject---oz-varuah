"""Check the page description: the model picks IDs, the service checks, names and words them."""
import json
import unittest
from unittest.mock import AsyncMock, patch
from pydantic import ValidationError
from services.agent.page_descriptions import describe_page, plain_text, usable_name
from services.common.screen_contracts import ScreenObservation, ScreenDescriptionDecision
from tests.unit.test_screen_contracts import observation_data
from tests.unit.test_screen_workflow import request
from services.agent.context_workflow import InspectionWorkflow


def decision(**updates):
    """Pick the sample page's heading as main and its sentence as a detail unless told otherwise."""
    return ScreenDescriptionDecision.model_validate(dict(kind='description', view_id='view',
        main_id='doc:e1', detail_ids=['doc:e2']) | updates)


def element(number, kind, label, **updates):
    """One visible element below the sample ones; positions do not matter for the service."""
    return dict(element_id=f'doc:{number}', kind=kind, label=label, visibility='visible', label_complete=True,
                rects=[dict(x=4, y=4, width=10, height=5)]) | updates


def page(*extra, plain=False):
    """The sample observation, optionally with extra elements; plain removes its two sample elements."""
    raw = observation_data()
    raw['elements'] = ([] if plain else raw['elements']) + list(extra)
    for item in raw['elements']:
        item.pop('heading_id', None)
    return ScreenObservation.model_validate(raw)


class DescribePageTests(unittest.TestCase):
    def test_main_and_details_become_plain_lines(self):
        lines, picked, dropped = describe_page(decision(), page(), 'en')
        self.assertEqual([line.part for line in lines], ['main', 'details'])
        self.assertEqual((picked, dropped), (2, 0))
        self.assertEqual(plain_text(lines), 'The main thing on the screen is: “Visible heading”.\nAlso on the screen: “Visible sentence”.')

    def test_text_has_no_technical_words_or_positions(self):
        observed = page(element('c', 'control', 'Visible heading', role='button'))
        text = plain_text(describe_page(ScreenDescriptionDecision(kind='description', view_id='view',
            control_ids=['doc:c']), observed, 'en')[0])
        self.assertEqual(text, 'You can use: “Visible heading” (button).')
        for word in ('px', 'role', 'group', 'doc:', 'top', 'left'):
            self.assertNotIn(word, text)

    def test_each_pick_is_dropped_on_its_own(self):
        for change in ('unknown', 'covered', 'uncertain', 'offscreen', 'partial_text_control'):
            observed = page(element('c', 'control', 'Go', role='button', label_complete=change != 'partial_text_control'))
            chosen = decision(control_ids=['doc:c'])
            if change == 'unknown': chosen.detail_ids = ['doc:invented']
            elif change == 'offscreen': observed.elements[1].in_viewport = False
            elif change == 'partial_text_control': pass
            else: observed.elements[1].visibility = change
            with self.subTest(change=change):
                lines, picked, dropped = describe_page(chosen, observed, 'en')
                self.assertEqual([line.part for line in lines], ['main', 'details'] if change == 'partial_text_control' else ['main', 'controls'])
                self.assertEqual(dropped, 1)

    def test_wrong_kind_and_duplicates_are_dropped(self):
        observed = page(element('c', 'control', 'Go', role='button'), element('g', 'group', 'Box'))
        chosen = decision(detail_ids=['doc:c', 'doc:e1', 'doc:e2', 'doc:e2'], control_ids=['doc:e2', 'doc:c', 'doc:g'])
        lines, picked, dropped = describe_page(chosen, observed, 'en')
        self.assertEqual([(line.part, [item.element_id for item in line.items]) for line in lines],
                         [('main', ['doc:e1']), ('details', ['doc:e2']), ('controls', ['doc:c'])])
        self.assertEqual((picked, dropped), (7, 4))

    def test_other_view_raises(self):
        chosen = decision(); chosen.view_id = 'old'
        with self.assertRaises(ValueError): describe_page(chosen, page(), 'en')

    def test_first_detail_becomes_main_when_main_is_dropped(self):
        chosen = decision(); chosen.main_id = 'doc:invented'
        lines, _, dropped = describe_page(chosen, page(), 'en')
        self.assertEqual([line.part for line in lines], ['main'])
        self.assertEqual(lines[0].items[0].element_id, 'doc:e2')
        self.assertEqual(dropped, 1)

    def message_page(self):
        return page(
            element('m', 'group', 'Cookies on GOV.UK'),
            element('a', 'control', 'Accept cookies', role='button', group_id='doc:m'),
            element('s', 'control', 'Search', role='searchbox'),
            element('t', 'text', 'Inside the message', group_id='doc:m'))

    def test_message_controls_main_and_details_are_kept_apart(self):
        chosen = decision(message_id='doc:m', control_ids=['doc:a', 'doc:s'])
        chosen.main_id = 'doc:t'
        chosen.detail_ids = ['doc:t', 'doc:e2']
        lines, _, _ = describe_page(chosen, self.message_page(), 'en')
        self.assertEqual(plain_text(lines), '\n'.join([
            'There is a message on the page: “Cookies on GOV.UK”.',
            'In it you can choose: “Accept cookies” (button).',
            'The main thing on the screen is: “Visible sentence”.',
            'You can use: “Search” (search field).']))

    def test_message_is_kept_unnamed_when_its_name_is_only_a_tag_word(self):
        observed = page(element('m', 'group', 'div'))
        lines, _, _ = describe_page(decision(message_id='doc:m'), observed, 'en')
        self.assertEqual(plain_text(lines).splitlines()[0], 'There is a message on the page.')
        self.assertIsNone(lines[0].items[0].name)

    def test_only_real_messages_are_accepted_and_refused_ones_leave_ordinary_controls(self):
        control = element('a', 'control', 'Accept', role='button', group_id='doc:m')
        cases = [  # (group fields, becomes a message line, its sentence)
            (dict(label='tp-yt-paper-dialog', label_complete=False), False, None),
            (dict(label='fieldset', label_complete=False), False, None),
            (dict(label='main', role='main', label_complete=False), False, None),
            (dict(label='Site menu', role='navigation', label_complete=True), False, None),
            (dict(label='dialog', role='dialog', label_complete=False), True, 'There is a message on the page.'),
            (dict(label='status', role='alert', label_complete=False), True, 'There is a message on the page.'),
            (dict(label='Cookie settings', role='region', label_complete=True), True, 'There is a message on the page: “Cookie settings”.'),
            (dict(label='Cookie settings', label_complete=True), True, 'There is a message on the page: “Cookie settings”.'),
        ]
        for fields, accepted, sentence in cases:
            with self.subTest(fields=fields):
                observed = page(element('m', 'group', fields.pop('label'), **fields), control)
                lines, picked, dropped = describe_page(decision(message_id='doc:m', control_ids=['doc:a']), observed, 'en')
                parts = [line.part for line in lines]
                self.assertEqual('message' in parts, accepted)
                self.assertEqual('message_controls' in parts, accepted)
                self.assertEqual('controls' in parts, not accepted)
                self.assertEqual(dropped, 0 if accepted else 1)
                if accepted: self.assertEqual(plain_text(lines).splitlines()[0], sentence)

    def test_an_unlabelled_group_has_no_name(self):
        for label in ('tp-yt-paper-dialog', 'fieldset', 'region'):
            group = page(element('m', 'group', label, label_complete=False)).elements[-1]
            self.assertIsNone(usable_name(group))
        self.assertEqual(usable_name(page(element('m', 'group', 'Cookie settings')).elements[-1]), '“Cookie settings”')

    def test_names_that_only_look_like_code_are_kept_or_dropped_correctly(self):
        for label in ('covid-19', 'top-10', 'macOS', 'openHAB', 'iPhone', 'COVID-19', 'e-mail'):
            with self.subTest(label=label):
                self.assertEqual(usable_name(page(element('c', 'text', label)).elements[-1]), f'“{label}”')
        for label in ('nav-item_2', 'headerNavItem', 'foo()', 'btnSubmit__x'):
            with self.subTest(label=label):
                self.assertIsNone(usable_name(page(element('c', 'text', label)).elements[-1]))

    def test_a_cut_on_a_word_boundary_keeps_the_last_whole_word(self):
        first = 'a' * 109
        for text, expected in ((first + ' tail words', first + '…'), ('b' * 50 + ' ' + 'c' * 59 + ' tail', 'b' * 50 + ' ' + 'c' * 59 + '…'),
                               ('b' * 50 + ' ' + 'c' * 70, 'b' * 50 + '…')):
            with self.subTest(text=text[-12:]):
                self.assertEqual(usable_name(page(element('c', 'text', text)).elements[-1]), f'“{expected}”')

    def test_controls_outside_a_dropped_message_are_plain_controls(self):
        chosen = decision(message_id='doc:invented', control_ids=['doc:a'])
        lines, _, _ = describe_page(chosen, self.message_page(), 'en')
        self.assertEqual([line.part for line in lines], ['main', 'details', 'controls'])

    def test_unusable_names_are_dropped_and_normal_ones_pass(self):
        for label in ('div', 'Header', '5px', '1.5rem', 'nav-item_2', 'btnSubmit__x', '<div class="a">',
                      'color: red;', 'document.getElementById("a")', 'function f() {', 'const x = 4;'):
            with self.subTest(label=label):
                observed = page(element('c', 'text', label))
                self.assertEqual(describe_page(decision(detail_ids=['doc:c']), observed, 'en')[0][1:], [])
        for label in ('<div>: The Content Division element', 'Sign-in', 'COVID-19', 'Search', 'return to top', 'קבל עוגיות'):
            with self.subTest(label=label):
                observed = page(element('c', 'text', label))
                self.assertEqual(usable_name(observed.elements[-1]), f'“{label}”')

    def test_long_names_are_cut_at_a_word_and_incomplete_text_gets_an_ellipsis(self):
        observed = page(element('c', 'text', 'word ' * 40), element('d', 'text', 'Half sentence', label_complete=False))
        self.assertEqual(usable_name(observed.elements[-2]), '“' + 'word ' * 21 + 'word…”')
        self.assertEqual(usable_name(observed.elements[-1]), '“Half sentence…”')
        self.assertEqual(usable_name(page(element('c', 'text', '  two   spaces ')).elements[-1]), '“two spaces”')

    def test_hebrew_uses_hebrew_sentences_and_words(self):
        observed = page(element('m', 'group', 'עוגיות'), element('c', 'control', 'אישור', role='button', group_id='doc:m'),
                        element('x', 'control', 'חיפוש', role='searchbox'))
        lines, _, _ = describe_page(decision(message_id='doc:m', control_ids=['doc:c', 'doc:x']), observed, 'he')
        text = plain_text(lines)
        for part in ('יש הודעה בדף: “עוגיות”.', 'אפשר לבחור בה: “אישור” (כפתור).', 'הנושא הראשי במסך:',
                     'עוד במסך:', 'אפשר להשתמש ב: “חיפוש” (שדה חיפוש).'):
            self.assertIn(part, text)

    def test_combobox_is_worded_by_how_the_user_types_into_it(self):
        observed = page(*(element(key, 'control', f'Field {key}', role='combobox', **extra) for key, extra in
                          (('s', {'typing': 'search'}), ('t', {'typing': 'text'}), ('l', {}))))
        chosen = ScreenDescriptionDecision(kind='description', view_id='view', control_ids=['doc:s', 'doc:t', 'doc:l'])
        text = plain_text(describe_page(chosen, observed, 'en')[0])
        self.assertEqual(text, 'You can use: “Field s” (search field), “Field t” (text field), “Field l” (list).')
        self.assertIn('(שדה חיפוש), “Field t” (שדה טקסט), “Field l” (רשימה)', plain_text(describe_page(chosen, observed, 'he')[0]))

    def test_typing_is_left_out_of_the_map_when_empty_and_nothing_else_is_added(self):
        observed = page(element('s', 'control', 'Field', role='combobox', typing='search'), element('l', 'control', 'List', role='combobox'))
        sent = observed.model_dump(mode='json', exclude_none=True)['elements']
        self.assertEqual(sent[-2]['typing'], 'search'); self.assertNotIn('typing', sent[-1])
        with self.assertRaises(ValidationError): element_model = page(element('x', 'control', 'F', typing='password'))


class ScreenDescriptionContractTests(unittest.TestCase):
    def test_lists_are_cut_not_rejected_and_nothing_chosen_is_invalid(self):
        cut = ScreenDescriptionDecision.model_validate(dict(kind='description', view_id='view',
            detail_ids=[f'doc:d{i}' for i in range(6)], control_ids=[f'doc:c{i}' for i in range(9)]))
        self.assertEqual((len(cut.detail_ids), len(cut.control_ids)), (3, 5))
        self.assertEqual(cut.control_ids[-1], 'doc:c4')
        with self.assertRaises(ValidationError):
            ScreenDescriptionDecision.model_validate(dict(kind='description', view_id='view'))

    def test_the_model_no_longer_chooses_the_language_nor_sends_claims_or_prose(self):
        for extra in ({'language': 'he'}, {'claims': []}, {'description': 'The first story is here.'}):
            with self.assertRaises(ValidationError):
                ScreenDescriptionDecision.model_validate(dict(kind='description', view_id='view', main_id='doc:e1', **extra))


class ScreenDescriptionWorkflowTests(unittest.IsolatedAsyncioTestCase):
    async def test_description_is_checked_without_second_model_and_releases_image(self):
        original = request(); workflow = InspectionWorkflow()
        with patch('services.agent.screen_workflow.complete', new=AsyncMock(return_value=decision().model_dump_json())) as provider:
            reply = await workflow.start(original)
        self.assertEqual(reply.status, 'complete')
        self.assertEqual(reply.kind, 'description')
        self.assertEqual(reply.screen_view_id, 'view')
        self.assertEqual(reply.description_language, 'en')
        self.assertEqual([line.part for line in reply.description_lines], ['main', 'details'])
        self.assertEqual(reply.description, plain_text(reply.description_lines))
        self.assertEqual(reply.coverage.covered, ['doc:e1', 'doc:e2'])
        provider.assert_awaited_once()
        run = workflow._get(original.request_id, original.session_id)
        self.assertIsNone(run.screen_request); self.assertIsNone(run.request.screen_observation)

    async def test_language_follows_the_request_not_the_page_or_the_model(self):
        for text, language in (('Describe this page', 'en'), ('תאר את הדף', 'he'), ('Describe this page, תודה', 'he')):
            original = request(); original.text = text
            for item in original.screen_observation.elements: item.label = 'כותרת בעברית'
            with self.subTest(text=text), patch('services.agent.screen_workflow.complete',
                    new=AsyncMock(return_value=decision().model_dump_json())):
                reply = await InspectionWorkflow().start(original)
            self.assertEqual(reply.description_language, language)
            self.assertIn('הנושא הראשי' if language == 'he' else 'The main thing', reply.description)

    async def test_nothing_left_is_unavailable_without_recovery(self):
        chosen = decision(); chosen.main_id = 'doc:invented'; chosen.detail_ids = ['doc:invented2']
        with patch('services.agent.screen_workflow.complete', new=AsyncMock(return_value=chosen.model_dump_json())):
            reply = await InspectionWorkflow().start(request())
        self.assertEqual(reply.status, 'context_unavailable')
        self.assertEqual(reply.kind, 'description')
        self.assertIsNone(reply.recovery)
        self.assertNotIn('recovery', reply.model_dump(mode='json'))

    async def test_diagnostics_exclude_page_text_and_picked_ids(self):
        original = request()
        original.screen_observation.elements[0].label = 'PRIVATE_PAGE_TEXT'
        chosen = decision(); chosen.main_id = 'PRIVATE_UNISSUED_TARGET'; chosen.detail_ids = ['PRIVATE_UNISSUED_2']
        with patch('services.agent.screen_workflow.complete', new=AsyncMock(return_value=chosen.model_dump_json())), \
             self.assertLogs('oz.telemetry', level='INFO') as captured:
            reply = await InspectionWorkflow().start(original)
        events = [json.loads(event.getMessage()) for event in captured.records]
        diagnostic = next(event for event in events if event['stage'] == 'screen_description_validation')
        self.assertEqual((diagnostic['outcome'], diagnostic['pick_count']), ('unverified_picks', 2))
        self.assertNotIn('PRIVATE_', json.dumps(events) + reply.model_dump_json())

    async def test_dropped_picks_are_counted_and_only_kept_ones_are_reported(self):
        chosen = decision(); chosen.detail_ids = ['doc:e2', 'doc:invented']
        with patch('services.agent.screen_workflow.complete', new=AsyncMock(return_value=chosen.model_dump_json())), \
             self.assertLogs('oz.telemetry', level='INFO') as captured:
            reply = await InspectionWorkflow().start(request())
        self.assertEqual(reply.coverage.covered, ['doc:e1', 'doc:e2'])
        events = [json.loads(event.getMessage()) for event in captured.records]
        dropped = next(event for event in events if event['outcome'] == 'picks_dropped')
        self.assertEqual((dropped['pick_count'], dropped['dropped_count']), (3, 1))

    async def test_wrong_view_keeps_refresh_recovery(self):
        chosen = decision(); chosen.view_id = 'old'
        with patch('services.agent.screen_workflow.complete', new=AsyncMock(return_value=chosen.model_dump_json())):
            reply = await InspectionWorkflow().start(request())
        self.assertEqual(reply.status, 'context_unavailable')
        self.assertEqual(reply.recovery, 'refresh_page')

    def test_reply_requires_lines_and_language_together_with_the_view(self):
        from services.common.context_contracts import CompleteReply
        base = dict(protocol_version='context-v1', status='complete', kind='description', description='x', document_id='doc',
                    coverage=dict(covered=[], pending=[], unavailable=[]), request_id=str(__import__('uuid').uuid4()),
                    session_id=str(__import__('uuid').uuid4()), page_version='inspection')
        with self.assertRaises(ValidationError):
            CompleteReply.model_validate(base | dict(screen_view_id='view'))
        with self.assertRaises(ValidationError):
            CompleteReply.model_validate(base | dict(description_language='en'))
