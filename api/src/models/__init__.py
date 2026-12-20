"""Register all mapped classes for SQLAlchemy relationship resolution and Alembic."""

from . import competition, ratings, users

__all__ = ['competition', 'ratings', 'users']
