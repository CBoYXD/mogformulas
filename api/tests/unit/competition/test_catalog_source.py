"""Static integrity of the portable server catalog, separate from gameplay coverage."""

import pytest

from scripts.export_duel_catalog import DESTINATION, SOURCE, render


@pytest.mark.skipif(not SOURCE.is_dir(), reason='Frontend sources are absent in the standalone API image')
def test_server_cards_match_the_reviewed_curriculum() -> None:
    assert render() == DESTINATION.read_text(encoding='utf-8'), 'Run python scripts/export_duel_catalog.py'
