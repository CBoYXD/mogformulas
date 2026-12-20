"""Independent, read-only assertions for the browser suite. No application imports."""

import json
import os
import re
import sys

import psycopg
from psycopg.rows import dict_row
from sqlalchemy.engine import make_url

QUERIES = {
    'profile': 'SELECT username, callsign FROM users WHERE id=%s',
    'preferences': 'SELECT preferred_world, studied_count, mastered_count FROM users WHERE id=%s',
    'offline': 'SELECT games_played, total_score FROM offline_ratings WHERE user_id=%s',
    'minute': 'SELECT score, cardinality(choices) AS answered, choices FROM ranked_minutes WHERE user_id=%s',
    'duel': """
        SELECT m.room_code, m.seed, p.user_id, p.score, p.rating_delta, p.rating_after,
               r.matches_played, r.rating_points, r.wins, r.total_online_score
          FROM team_matches m
          JOIN team_match_participants p ON p.match_id=m.id
          LEFT JOIN online_ratings r ON r.user_id=p.user_id
         WHERE m.room_code=%s AND m.seed=%s ORDER BY p.score DESC
    """,
}


def main() -> None:
    url = make_url(os.environ['E2E_DB']).set(drivername='postgresql')
    if not re.fullmatch('mogformulas_test_[0-9]+_[0-9a-f]{8}', url.database or ''):
        raise ValueError('Expected a disposable PostgreSQL database')
    with psycopg.connect(url.render_as_string(hide_password=False), row_factory=dict_row) as db:
        db.read_only = True
        rows = db.execute(QUERIES[sys.argv[1]], sys.argv[2:]).fetchall()
        print(json.dumps(rows, default=str))


if __name__ == '__main__':
    main()
