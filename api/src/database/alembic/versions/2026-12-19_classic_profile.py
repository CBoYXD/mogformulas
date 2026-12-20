"""Allow classic as a preferred mode while preserving older saved choices."""

from alembic import op

revision = '005_classic_profile'
down_revision = '004_ranked_minute'
branch_labels = None
depends_on = None


def _replace_worlds(*, classic: bool) -> None:
    worlds = "'sapper', 'terminal', 'treasure', 'tower', 'bureau', 'alchemist'"
    if classic:
        worlds = "'classic', " + worlds
    name = op.f('users_preferred_world_valid_check')
    op.drop_constraint(name, 'users', type_='check')
    op.create_check_constraint(name, 'users', f'preferred_world IN ({worlds})')


def upgrade() -> None:
    _replace_worlds(classic=True)


def downgrade() -> None:
    op.execute("UPDATE users SET preferred_world = 'sapper' WHERE preferred_world = 'classic'")
    _replace_worlds(classic=False)
