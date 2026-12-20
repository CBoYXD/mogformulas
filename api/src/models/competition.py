"""Consent, optional self-reported weaknesses and server-observed duel records."""

from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    Integer,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import ARRAY, JSONB
from sqlalchemy.orm import Mapped, mapped_column

from src.database.core import Base


class Friendship(Base):
    __tablename__ = 'friendships'
    __table_args__ = (
        CheckConstraint('first_id < second_id', name='ordered_pair'),
        CheckConstraint('sender_id IN (first_id, second_id)', name='sender_in_pair'),
    )
    first_id: Mapped[UUID] = mapped_column(ForeignKey('users.id', ondelete='CASCADE'), primary_key=True)
    second_id: Mapped[UUID] = mapped_column(
        ForeignKey('users.id', ondelete='CASCADE'), primary_key=True, index=True
    )
    sender_id: Mapped[UUID]
    accepted: Mapped[bool] = mapped_column(Boolean, server_default='false')
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class WeakSelection(Base):
    """One explicitly supplied set per player. No offline attempts or answers are uploaded."""

    __tablename__ = 'weak_selections'
    user_id: Mapped[UUID] = mapped_column(ForeignKey('users.id', ondelete='CASCADE'), primary_key=True)
    formula_ids: Mapped[list[str]] = mapped_column(ARRAY(Text))


class DuelDetails(Base):
    """One row per new duel. Only a replayable classic stores the exact original prompts."""

    __tablename__ = 'duel_details'
    __table_args__ = (
        CheckConstraint("practice IS NULL OR practice IN ('custom', 'weakness')", name='practice'),
        CheckConstraint('seconds BETWEEN 5 AND 120', name='seconds'),
    )
    match_id: Mapped[UUID] = mapped_column(
        ForeignKey('team_matches.id', ondelete='CASCADE'), primary_key=True
    )
    mode: Mapped[str] = mapped_column(Text)
    topic: Mapped[str] = mapped_column(Text)
    seconds: Mapped[int] = mapped_column(Integer)
    practice: Mapped[str | None] = mapped_column(Text)
    formula_ids: Mapped[list[str] | None] = mapped_column(ARRAY(Text))
    prompts: Mapped[list[dict[str, object]] | None] = mapped_column(JSONB(none_as_null=True))


def _seat_reference() -> ForeignKeyConstraint:
    return ForeignKeyConstraint(
        ['match_id', 'user_id'],
        ['team_match_participants.match_id', 'team_match_participants.user_id'],
        ondelete='CASCADE',
    )


class DuelAnswer(Base):
    __tablename__ = 'duel_answers'
    __table_args__ = (
        _seat_reference(),
        CheckConstraint('elapsed_ms >= 0', name='elapsed'),
        CheckConstraint('choice IS NULL OR choice BETWEEN 0 AND 3', name='choice'),
    )
    match_id: Mapped[UUID] = mapped_column(primary_key=True)
    user_id: Mapped[UUID] = mapped_column(primary_key=True)
    ordinal: Mapped[int] = mapped_column(Integer, primary_key=True)
    formula_id: Mapped[str | None] = mapped_column(Text)
    topic: Mapped[str] = mapped_column(Text)
    correct: Mapped[bool] = mapped_column(Boolean)
    choice: Mapped[int | None] = mapped_column(Integer)
    elapsed_ms: Mapped[int] = mapped_column(Integer)


Index('duel_answers_recent_idx', DuelAnswer.user_id, DuelAnswer.formula_id, DuelAnswer.match_id.desc())


class DuelRecording(Base):
    """Private by default. Sharing one seat never publishes the other player's choices."""

    __tablename__ = 'duel_recordings'
    __table_args__ = (_seat_reference(), UniqueConstraint('user_id', 'match_id'))
    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    match_id: Mapped[UUID]
    user_id: Mapped[UUID]
    shared: Mapped[bool] = mapped_column(Boolean, server_default='false')
