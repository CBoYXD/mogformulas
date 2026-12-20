"""Run from api/ after changing the curriculum: python scripts/export_duel_catalog.py."""

import csv
import json
from io import StringIO
from pathlib import Path

API = Path(__file__).resolve().parents[1]
SOURCE = API.parent / 'frontend/src/data/formulas'
DESTINATION = API / 'src/services/team/catalog.csv'
SHEETS = (
    'math_algebra_7_9',
    'math_trig_log_comb',
    'math_calculus',
    'math_geometry',
    'math_vectors_stereo',
    'physics_mechanics',
    'physics_thermo_electro_quantum',
    'extra_curriculum_deep',
)


def render() -> str:
    """Keep only the fields used to ask a question. No network or frontend checkout needed at runtime."""
    output = StringIO()
    writer = csv.writer(output, delimiter=';', lineterminator='\n')
    writer.writerow(('id', 'topic', 'level', 'title', 'latex', 'wrong'))
    for name in SHEETS:
        for card in json.loads((SOURCE / f'{name}.json').read_text(encoding='utf-8')):
            level = 1 if card['difficulty'] < 1.4 else 2 if card['difficulty'] < 1.9 else 3
            writer.writerow(
                (card['id'], card['topicId'], level, card['title'], card['latex'], card['wrongLatex'])
            )
    return output.getvalue()


if __name__ == '__main__':
    DESTINATION.write_text(render(), encoding='utf-8')
