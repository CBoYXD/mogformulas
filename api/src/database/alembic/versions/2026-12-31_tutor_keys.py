"""Encrypted credentials scoped to one learner and provider."""

import sqlalchemy as sa
from alembic import op

revision = '010_tutor_keys'
down_revision = '009_user_progress'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        'tutor_keys',
        sa.Column('user_id', sa.Uuid(), sa.ForeignKey('users.id', ondelete='CASCADE'), primary_key=True),
        sa.Column('provider', sa.Text(), primary_key=True),
        sa.Column('revision', sa.Uuid(), nullable=False),
        sa.Column('ciphertext', sa.LargeBinary(), nullable=False),
    )


def downgrade() -> None:
    op.drop_table('tutor_keys')
