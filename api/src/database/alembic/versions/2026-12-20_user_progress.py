"""Add user_progress table for offline-first account progress sync."""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = '009_user_progress'
down_revision = '008_drop_recordings'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        'user_progress',
        sa.Column(
            'user_id',
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey('users.id', ondelete='CASCADE'),
            primary_key=True,
        ),
        sa.Column('srs', postgresql.JSONB(), nullable=False, server_default='{}'),
        sa.Column('courses', postgresql.JSONB(), nullable=False, server_default='{}'),
        sa.Column('games', postgresql.JSONB(), nullable=False, server_default='{}'),
        sa.Column('bot_history', postgresql.JSONB(), nullable=False, server_default='[]'),
        sa.Column('appearance', postgresql.JSONB(), nullable=False, server_default='{}'),
        sa.Column('revision', sa.BigInteger(), nullable=False, server_default='1'),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )


def downgrade() -> None:
    op.drop_table('user_progress')
