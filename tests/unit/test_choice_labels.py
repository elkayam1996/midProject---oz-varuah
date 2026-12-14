"""Verify the labels that appear on screen choices and the IDs sent back with answers."""

import json
import unittest
from unittest.mock import AsyncMock, patch

from services.agent.choice_labels import screen_choices
from services.agent.context_workflow import InspectionWorkflow
from services.agent.screen_workflow import map_observation
from services.common.context_contracts import ClarificationAnswerRequest
from services.common.screen_contracts import ScreenObservation
from tests.unit.test_screen_contracts import observation_data, selection
from tests.unit.test_screen_workflow import request


def fact(ref, kind, label, x, y, **updates):
    """Describe one rendered element, with optional links to an observed group or heading."""
    return dict(element_id=f'doc:{ref}', kind=kind, label=label, visibility='visible', label_complete=True,
                rects=[dict(x=x, y=y, width=12, height=6)]) | updates


def observation(elements, **updates):
    """Bind the requested map to the existing valid viewport and image fixture."""
    return ScreenObservation.model_validate(observation_data() | dict(elements=elements) | updates)


def article_observation():
    """Supply two unnamed article groups with distinct observed headings."""
    return observation([
        fact('article-1', 'group', 'div', 4, 6),
        fact('nested', 'group', 'div', 4, 7, group_id='doc:article-1'),
        fact('title-1', 'heading', 'Community garden opens this weekend', 4, 8, group_id='doc:nested'),
        fact('covered', 'heading', 'Covered heading', 4, 7, group_id='doc:article-1', visibility='covered'),
        fact('article-2', 'group', 'section', 64, 400, in_viewport=False),
        fact('title-2', 'heading', 'New bus routes announced', 64, 403, group_id='doc:article-2', in_viewport=False),
    ], document_bounds=dict(x=0, y=0, width=80, height=600))


class ChoiceLabelTests(unittest.TestCase):
    def test_unnamed_groups_use_observed_titles_and_page_locations_in_original_order(self):
        choices = screen_choices(article_observation(), ['doc:article-2', 'doc:article-1'], 'en')
        self.assertEqual([(choice.element_id, choice.label, choice.location) for choice in choices], [
            ('doc:article-2', 'New bus routes announced', 'Near the bottom of the page, on the right'),
            ('doc:article-1', 'Community garden opens this weekend', 'Near the top of the page, on the left'),
        ])

    def test_code_like_and_generic_labels_fall_back_to_honest_names(self):
        observed = observation([
            fact('group', 'group', 'article', 4, 4),
            fact('code', 'heading', '#article-title', 4, 7, group_id='doc:group'),
            fact('markup', 'group', '<section class="title">', 60, 30),
            fact('control', 'control', 'combobox', 30, 25, label_complete=False),
        ])
        choices = screen_choices(observed, ['doc:group', 'doc:markup', 'doc:control'], 'en')
        self.assertEqual([choice.label for choice in choices], ['Article', 'Section', 'Page control'])
        self.assertNotRegex(' '.join(choice.location for choice in choices), r'px|[.#<>]|combobox')

    def test_text_uses_the_observed_heading_with_localized_location(self):
        observed = observation([
            fact('heading', 'heading', 'חדשות מקומיות', 60, 4),
            fact('text', 'text', 'מה חדש השבוע', 60, 10, heading_id='doc:heading'),
        ])
        choice, = screen_choices(observed, ['doc:text'], 'he')
        self.assertEqual(choice.label, 'מה חדש השבוע')
        self.assertEqual(choice.location, 'באזור ״חדשות מקומיות״. בחלק העליון של התצוגה הנוכחית, מימין')

    def test_duplicate_controls_have_distinct_hints_without_reassigning_ids(self):
        observed = observation([
            fact('lower', 'control', 'Read more', 36, 12),
            fact('upper', 'control', 'Read more', 36, 4,
                 rects=[dict(x=0, y=-300, width=0, height=0), dict(x=36, y=4, width=12, height=6)]),
        ])
        choices = screen_choices(observed, ['doc:lower', 'doc:upper'], 'en')
        self.assertEqual([(choice.element_id, choice.location) for choice in choices], [
            ('doc:lower', 'Near the top of this view, option 2 of 2'),
            ('doc:upper', 'Near the top of this view, option 1 of 2'),
        ])

    def test_saved_map_with_no_image_data_or_document_bounds_can_label_choices(self):
        snapshot = ScreenObservation.model_validate(observation_data())
        saved_map = map_observation(snapshot.model_dump(mode='json', exclude_none=True))
        self.assertEqual(screen_choices(saved_map, ['doc:e2'], 'en')[0].location,
                         'In “Visible heading”. Around the middle of this view')


class ChoiceContinuationTests(unittest.IsolatedAsyncioTestCase):
    async def test_article_title_is_displayed_but_the_selected_group_id_controls_continuation(self):
        original = request().model_copy(update={'screen_observation': article_observation()})
        workflow = InspectionWorkflow()
        decision = {'kind': 'clarification', 'view_id': 'view', 'question': 'Which article do you mean?',
                    'choice_ids': ['doc:article-1', 'doc:article-2']}
        response = selection(target_ids=['doc:article-2']).model_dump_json()
        with patch('services.agent.screen_workflow.complete', new=AsyncMock(side_effect=[json.dumps(decision), response])) as provider:
            question = await workflow.start(original)
            choice = question.screen_choices[1]
            self.assertEqual((choice.label, choice.element_id), ('New bus routes announced', 'doc:article-2'))
            answer = ClarificationAnswerRequest(session_id=original.session_id, document_id='doc', page_version='inspection',
                                                question_id=question.question_id, answer=choice.label, choice_id=choice.element_id)
            pending = await workflow.answer(original.request_id, answer)
        self.assertEqual(pending.target_ids, ['doc:article-2'])
        self.assertEqual(json.loads(provider.await_args.args[2])['chosen_choice_id'], 'doc:article-2')


class UnlabelledGroupTests(unittest.TestCase):
    def test_an_unlabelled_group_never_shows_its_tag_or_role_as_a_name(self):
        from services.agent.choice_labels import _observed_name
        for label in ('tp-yt-paper-dialog', 'fieldset', 'something-odd'):
            group = observation([fact('g', 'group', label, 4, 6, label_complete=False)]).elements[0]
            self.assertEqual(_observed_name(group), '')
        named = observation([fact('g', 'group', 'Cookie settings', 4, 6)]).elements[0]
        self.assertEqual(_observed_name(named), 'Cookie settings')
