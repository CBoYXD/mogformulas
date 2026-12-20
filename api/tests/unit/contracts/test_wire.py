"""Public contracts from the working tree at the start of this refactor (not HEAD)."""

import json
from dataclasses import asdict
from pathlib import Path

import pytest

from src.api.companion import create_companion
from src.api.team_protocol import parse_client_message
from src.main import create_app
from src.schemas.team import BattleView, QueueView

CONTRACTS = Path(__file__).parents[2] / 'contracts'


def load(name: str):
    return json.loads((CONTRACTS / f'{name}.json').read_text())


def test_public_openapi_existing_operations_and_components() -> None:
    actual = create_app().openapi()
    original = load('openapi')
    extra = load('competition')
    assert not original['paths'].keys() & extra['paths'].keys()
    assert all(path.startswith('/api/competition/') for path in extra['paths'])
    assert not original['components']['schemas'].keys() & extra['schemas'].keys()
    original['paths'].update(extra['paths'])
    original['components']['schemas'].update(extra['schemas'])
    assert actual == original


def test_local_companion_has_separate_unchanged_contract() -> None:
    companion = create_companion('https://demo.test')
    assert companion.openapi_url is None
    assert companion.openapi() == load('companion')
    assert '/pair' not in create_app().openapi()['paths']


def test_socket_schemas() -> None:
    current = {model.__name__: model.model_json_schema(by_alias=True) for model in (BattleView, QueueView)}
    expected = load('socket')
    extra = load('competition')['battle']
    expected['BattleView']['properties']['settings'] = extra['settings']
    expected['BattleView']['$defs']['PracticeView'] = extra['PracticeView']
    assert current == expected
    # Optional in the schema and absent from the wire for all existing game types.
    classic = BattleView(room_code='ABC123', seed=1, status='waiting', server_now=0)
    assert 'settings' not in classic.model_dump(by_alias=True)


@pytest.mark.parametrize('example', load('commands'), ids=lambda e: e['wire']['type'])
def test_legacy_socket_input_and_defaults(example) -> None:
    command = parse_client_message(json.dumps(example['wire']))
    assert type(command).__name__ == example['action']
    fields = asdict(command)
    assert {key: fields[key] for key in example['values']} == example['values']
    assert all(value is None for key, value in fields.items() if key not in example['values'])
