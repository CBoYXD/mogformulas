import pytest

from src.schemas.assistant import Ask, Provider
from src.services.assistant import providers


@pytest.mark.parametrize('provider', list(Provider))
def test_text_only_prompt_and_missing_reply(provider):
    ask = Ask(question='Потренуймося', model='example', mode='practice')
    _, payload = providers.generation(provider, ask)
    assert 'Потренуймося' in str(payload)
    with pytest.raises(providers.ProviderError):
        providers.reply_text(provider, {'content': [], 'message': None, 'output': [], 'candidates': []})


def test_truncation_is_visible():
    reply = providers.reply_text(
        Provider.CLAUDE, {'content': [{'type': 'text', 'text': 'Перша частина'}], 'stop_reason': 'max_tokens'}
    )
    assert 'скорочено' in reply
