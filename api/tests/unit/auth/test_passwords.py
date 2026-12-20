from src.services.auth import passwords
from tests.helpers import PASSWORD


def test_password_hashing() -> None:
    stored = passwords.hash_password(PASSWORD)
    assert stored.startswith('scrypt$')
    assert passwords.verify_password(PASSWORD, stored)
    assert not passwords.verify_password('other-password', stored)
    assert stored != passwords.hash_password(PASSWORD)  # per-user random salt
    assert not passwords.verify_password(PASSWORD, 'garbage')
