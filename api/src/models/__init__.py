"""Register all mapped classes for SQLAlchemy relationship resolution and Alembic."""

from . import competition, progress, ratings, users

__all__ = ['competition', 'progress', 'ratings', 'users']
