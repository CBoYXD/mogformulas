"""A ticket holds only an account binding, provider and key revision."""

from uuid import uuid4

import pytest
from cryptography.fernet import Fernet

from src.schemas.assistant import Provider
from src.services.assistant import keys, sessions


@pytest.mark.parametrize('bad', ['', 'oops', 'é'])
def test_invalid_cipher_fails_closed(bad, monkeypatch):
    monkeypatch.setenv('MOG_TUTOR_ENCRYPTION_KEY', bad)
    with pytest.raises(sessions.Disabled):
        keys.cipher()
    monkeypatch.setenv('MOG_TUTOR_ENCRYPTION_KEY', Fernet.generate_key().decode())
    assert isinstance(keys.cipher(), Fernet)


async def test_invalidation_keeps_other_providers_and_accounts():
    async def connected():
        return False

    vault = {}
    context = sessions.SessionContext(vault, '', connected)
    for uid in ('a', 'b'):
        for provider in Provider:
            sessions.create(context, provider, uuid4(), ['test'], 'binding', uid)
    sessions.invalidate(context, 'a', Provider.OPENAI)
    assert len(vault) == len(Provider) * 2 - 1
    assert all(s.provider != Provider.OPENAI or s.account == 'b' for s in vault.values())
    sessions.clear(vault)
    assert not vault
