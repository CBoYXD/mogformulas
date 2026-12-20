"""Drop duel_recordings table after removing Ghost playback."""

import sqlalchemy as sa
from alembic import op

revision = '008_drop_recordings'
down_revision = '007_classic_blitz'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.drop_table('duel_recordings')


def downgrade() -> None:
    op.create_table(
        'duel_recordings',
        sa.Column('id', sa.Uuid(), primary_key=True),
        sa.Column('match_id', sa.Uuid(), nullable=False),
        sa.Column('user_id', sa.Uuid(), nullable=False),
        sa.Column('shared', sa.Boolean(), nullable=False, server_default='false'),
        sa.UniqueConstraint('user_id', 'match_id'),
        sa.ForeignKeyConstraint(
            ['match_id', 'user_id'],
            ['team_match_participants.match_id', 'team_match_participants.user_id'],
            ondelete='CASCADE',
        ),
    )
