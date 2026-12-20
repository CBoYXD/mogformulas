"""Server-synced learning progress owned by one user account."""

from datetime import datetime
from uuid import UUID

from sqlalchemy import BigInteger, DateTime, ForeignKey, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.dialects.postgresql import UUID as PGUUID
from sqlalchemy.orm import Mapped, mapped_column

from src.database.core import Base


class UserProgress(Base):
    __tablename__ = 'user_progress'

    user_id: Mapped[UUID] = mapped_column(
        PGUUID(as_uuid=True), ForeignKey('users.id', ondelete='CASCADE'), primary_key=True
    )
    srs: Mapped[dict[str, object]] = mapped_column(JSONB, default=dict, server_default='{}')
    courses: Mapped[dict[str, object]] = mapped_column(JSONB, default=dict, server_default='{}')
    games: Mapped[dict[str, object]] = mapped_column(JSONB, default=dict, server_default='{}')
    bot_history: Mapped[list[dict[str, object]]] = mapped_column(JSONB, default=list, server_default='[]')
    appearance: Mapped[dict[str, object]] = mapped_column(JSONB, default=dict, server_default='{}')
    revision: Mapped[int] = mapped_column(BigInteger, default=1, server_default='1')
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
