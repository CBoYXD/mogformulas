"""Keep only classic mode and blitz/duel/battle duel formats."""

from alembic import op

revision = '007_classic_blitz'
down_revision = '006_competition'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("UPDATE users SET preferred_world = 'classic' WHERE preferred_world <> 'classic'")
    op.execute("UPDATE team_matches SET world = 'classic' WHERE world IS NOT NULL AND world <> 'classic'")
    op.execute(
        "UPDATE team_matches SET format = 'duel' "
        "WHERE format IS NOT NULL AND format NOT IN ('blitz', 'duel', 'battle')"
    )
    world_check = op.f('users_preferred_world_valid_check')
    op.drop_constraint(world_check, 'users', type_='check')
    op.create_check_constraint(world_check, 'users', "preferred_world IN ('classic')")
    op.alter_column('users', 'preferred_world', server_default='classic')

    format_check = op.f('team_matches_format_valid_check')
    op.drop_constraint(format_check, 'team_matches', type_='check')
    op.create_check_constraint(
        format_check, 'team_matches', "format IS NULL OR format IN ('blitz', 'duel', 'battle')"
    )


def downgrade() -> None:
    format_check = op.f('team_matches_format_valid_check')
    op.drop_constraint(format_check, 'team_matches', type_='check')
    op.execute("UPDATE team_matches SET format = 'duel' WHERE format = 'blitz'")
    op.create_check_constraint(
        format_check,
        'team_matches',
        "format IS NULL OR format IN ('duel', 'team2v2', 'race', 'battle', 'sudden')",
    )

    world_check = op.f('users_preferred_world_valid_check')
    op.drop_constraint(world_check, 'users', type_='check')
    op.create_check_constraint(
        world_check,
        'users',
        "preferred_world IN ('classic', 'sapper', 'terminal', 'treasure', 'tower', 'bureau', 'alchemist')",
    )
    op.alter_column('users', 'preferred_world', server_default='sapper')
