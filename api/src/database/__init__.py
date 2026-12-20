"""Database primitives and the ORM registry used by HTTP and Alembic.

Importing this module registers every mapped class for relationship resolution and migrations.
"""

from src import models as models

from .core import Base, create_engine_and_sessionmaker

__all__ = ['Base', 'create_engine_and_sessionmaker', 'models']
