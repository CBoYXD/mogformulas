import pytest

from src.api import companion

SITE = 'https://study.example.org'
LOCAL = companion.LOCAL


@pytest.mark.parametrize(
    'origin',
    [
        'http://study.example.org',
        LOCAL,
        'https://*.example.org',
        SITE + '/page',
        SITE + '?request=data',
        'https://user:pass@example.org',
        'https://example.org:90000',
        'https://example.org#foo',
        'null',
    ],
)
def test_explicit_trusted_origin_required(origin):
    with pytest.raises(ValueError):
        companion.validated_origin(origin)
