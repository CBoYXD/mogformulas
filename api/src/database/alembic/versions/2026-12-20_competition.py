"""Friends, practice rooms and participant-owned recordings. Older duel rows stay intact."""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import ARRAY, JSONB

revision = '006_competition'
down_revision = '005_classic_profile'
branch_labels = None
depends_on = None


def _seat_reference() -> sa.ForeignKeyConstraint:
    return sa.ForeignKeyConstraint(
        ['match_id', 'user_id'],
        ['team_match_participants.match_id', 'team_match_participants.user_id'],
        ondelete='CASCADE',
    )


def upgrade() -> None:
    op.create_table(
        'friendships',
        sa.Column('first_id', sa.Uuid(), sa.ForeignKey('users.id', ondelete='CASCADE'), primary_key=True),
        sa.Column('second_id', sa.Uuid(), sa.ForeignKey('users.id', ondelete='CASCADE'), primary_key=True),
        sa.Column('sender_id', sa.Uuid(), nullable=False),
        sa.Column('accepted', sa.Boolean(), nullable=False, server_default='false'),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint('first_id < second_id', name='ordered_pair'),
        sa.CheckConstraint('sender_id IN (first_id, second_id)', name='sender_in_pair'),
    )
    op.create_index('friendships_second_id_idx', 'friendships', ['second_id'])
    op.create_table(
        'weak_selections',
        sa.Column('user_id', sa.Uuid(), sa.ForeignKey('users.id', ondelete='CASCADE'), primary_key=True),
        sa.Column('formula_ids', ARRAY(sa.Text()), nullable=False),
    )
    op.create_table(
        'duel_details',
        sa.Column(
            'match_id', sa.Uuid(), sa.ForeignKey('team_matches.id', ondelete='CASCADE'), primary_key=True
        ),
        sa.Column('mode', sa.Text(), nullable=False),
        sa.Column('topic', sa.Text(), nullable=False),
        sa.Column('seconds', sa.Integer(), nullable=False),
        sa.Column('practice', sa.Text()),
        sa.Column('formula_ids', ARRAY(sa.Text())),
        sa.Column('prompts', JSONB()),
        sa.CheckConstraint("practice IS NULL OR practice IN ('custom', 'weakness')", name='practice'),
        sa.CheckConstraint('seconds BETWEEN 5 AND 120', name='seconds'),
    )
    op.create_table(
        'duel_answers',
        sa.Column('match_id', sa.Uuid(), primary_key=True),
        sa.Column('user_id', sa.Uuid(), primary_key=True),
        sa.Column('ordinal', sa.Integer(), primary_key=True),
        sa.Column('formula_id', sa.Text()),
        sa.Column('topic', sa.Text(), nullable=False),
        sa.Column('correct', sa.Boolean(), nullable=False),
        sa.Column('choice', sa.Integer()),
        sa.Column('elapsed_ms', sa.Integer(), nullable=False),
        sa.CheckConstraint('elapsed_ms >= 0', name='elapsed'),
        sa.CheckConstraint('choice IS NULL OR choice BETWEEN 0 AND 3', name='choice'),
        _seat_reference(),
    )
    op.create_index(
        'duel_answers_recent_idx', 'duel_answers', ['user_id', 'formula_id', sa.text('match_id DESC')]
    )
    op.create_table(
        'duel_recordings',
        sa.Column('id', sa.Uuid(), primary_key=True),
        sa.Column('match_id', sa.Uuid(), nullable=False),
        sa.Column('user_id', sa.Uuid(), nullable=False),
        sa.Column('shared', sa.Boolean(), nullable=False, server_default='false'),
        sa.UniqueConstraint('user_id', 'match_id'),
        _seat_reference(),
    )


def downgrade() -> None:
    op.drop_table('duel_recordings')
    op.drop_table('duel_answers')
    op.drop_table('duel_details')
    op.drop_table('weak_selections')
    op.drop_table('friendships')
