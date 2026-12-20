"""One independent timed attempt per player per Kyiv calendar day."""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import ARRAY

revision = '004_ranked_minute'
down_revision = '003_duel_rules'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        'ranked_minutes',
        sa.Column('day', sa.Date(), primary_key=True),
        sa.Column('user_id', sa.Uuid(), sa.ForeignKey('users.id', ondelete='CASCADE'), primary_key=True),
        sa.Column('started_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('seed', sa.Integer(), nullable=False),
        sa.Column('choices', ARRAY(sa.Integer()), nullable=False),
        sa.Column('score', sa.Integer(), nullable=False),
    )
    op.create_index('ranked_minutes_results_idx', 'ranked_minutes', ['day', sa.text('score DESC'), 'user_id'])


def downgrade() -> None:
    op.drop_table('ranked_minutes')
