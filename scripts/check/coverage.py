"""Summarize executed business code independently from the inventory of tests."""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def load(name):
    return json.loads((ROOT / name).read_text(encoding='utf-8'))


def fraction(hit, all_items):
    if not all_items:
        raise SystemExit('Empty instrumentation output')
    return f'{hit}/{all_items} ({hit * 100 / all_items:.2f}%)'


def python_scope(data, prefix):
    rows = [record['summary'] for path, record in data['files'].items() if path.startswith(prefix)]

    def total(key):
        return sum(row[key] for row in rows)

    return {
        'lines': fraction(total('covered_lines'), total('num_statements')),
        'branches': fraction(total('covered_branches'), total('num_branches')),
    }


def ranked_round_trips(trace):
    """Count writes, a successful commit and a later reconnect within the same test."""
    phases = trace['socket_phases']
    for case, commits in trace['settlement_commits'].items():
        writes = phases.get('settlement', {}).get(case, {}).get('WS /ws/team', [])
        resume = phases.get('resume', {}).get(case, {}).get('WS /ws/team', [])
        updated = {'factory UPSERT online_ratings', 'factory UPDATE online_ratings'}
        required = {'factory INSERT team_matches', 'factory INSERT team_match_participants'}
        if commits == 1 and required.issubset(writes) and updated.intersection(writes):
            if any('team_matches' in op and 'SELECT' in op for op in resume):
                yield case


def recorded_minutes(trace):
    for case, routes in trace['details'].items():
        picked = routes.get('POST /api/ratings/minute/answer', [])
        read = routes.get('GET /api/ratings/minute', [])
        if 'factory UPDATE ranked_minutes' in picked and 'factory SELECT ranked_minutes' in read:
            yield case


def main():
    backend = load('api/coverage/api.json')
    frontend = load('frontend/coverage/engine.json')['totals']
    trace = load('api/coverage/requests.json')
    inventory = load('frontend/coverage/inventory.json')
    result = {
        'API services': python_scope(backend, 'src/services/'),
        'API src': python_scope(backend, 'src/'),
        'Bun engine': {
            kind: fraction(frontend[kind]['covered'], frontend[kind]['total'])
            for kind in ('lines', 'branches')
        },
        'HTTP or WS to application SQL': fraction(trace['either'], trace['passed']),
        'HTTP': trace['http'],
        'WS': trace['ws'],
        'both': trace['http'] + trace['ws'] - trace['either'],
        'create_app': trace['factory'],
        'WS settlement commits outside setup': sum(trace['settlement_commits'].values()),
        'WS ranked write + one commit + resume': len(list(ranked_round_trips(trace))),
        'HTTP minute answer UPDATE + GET': len(list(recorded_minutes(trace))),
        'Bun': inventory['passed'],
        'Bun by evidence': inventory['totals'],
        'Mixed Bun checks': inventory['mixed'],
    }
    print(json.dumps(result, indent=2))
    if trace['factory'] != trace['either'] or not trace['http'] or not trace['ws']:
        raise SystemExit('Missing HTTP or WS evidence from the production app')
    if not result['WS ranked write + one commit + resume']:
        raise SystemExit('Missing WS rating write, match commit or post-match resume')
    if not result['HTTP minute answer UPDATE + GET']:
        raise SystemExit('Missing ranked-minute answer UPDATE or GET')
    if sum(inventory['totals'].values()) != inventory['passed']:
        raise SystemExit('Incomplete Bun inventory')


if __name__ == '__main__':
    main()
