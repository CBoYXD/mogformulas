"""Preserve the selected 1v1 rules on settled matches."""

from alembic import op

revision = '003_duel_rules'
down_revision = '002_battle_outcomes'
branch_labels = None
depends_on = None


def _replace_rule(allowed: str) -> None:
    name = op.f('team_matches_format_valid_check')
    op.drop_constraint(name, 'team_matches', type_='check')
    op.create_check_constraint(name, 'team_matches', f'format IS NULL OR format IN ({allowed})')


def upgrade() -> None:
    _replace_rule("'duel', 'team2v2', 'race', 'battle', 'sudden'")


def downgrade() -> None:
    # Older releases understand a single 1v1 format. Retain scores and participants.
    op.execute("UPDATE team_matches SET format = 'duel' WHERE format IN ('race', 'battle', 'sudden')")
    _replace_rule("'duel', 'team2v2'")
