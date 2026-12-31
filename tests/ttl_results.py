"""Recount the published agent reload experiment, offline. Requires only Python 3.9+."""
import argparse
import csv
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from ttl_loopback import BASE, FIELDS

BUILDS = ('2.1.354', '2.1.358')
MODES = ('turn', 'terminal-turn', 'inputs', 'terminal', 'tool', 'read-first', 'terminal-read-first')
EDITS = (('project', 'file'), ('user', 'file'), ('project', 'ttl'), ('project', 'settings'))


def check(condition, detail):
    if not condition:
        raise ValueError(detail)


def series():
    for mode in MODES:
        for folder, edit in EDITS:
            if mode == 'tool' and (folder != 'project' or edit == 'ttl'):
                continue
            if mode.endswith('read-first') and (folder, edit) != ('project', 'file'):
                continue
            yield mode, folder, edit


def milliseconds(row):
    return round(1000 * float(row['after_edit_s']))


def verify(trial, rows):
    mode, folder, edit, version, run = trial
    phases = ['before', 'first', 'second-305s' if mode == 'tool' else 'second']
    reading = mode.endswith('read-first')
    multi = mode not in ('inputs', 'terminal')
    if reading:
        phases.remove('before')
    if multi:
        phases.append('next-input')
    phases.append('restart')
    groups = '1123' if reading else '11123' if multi else '1234'
    check(list(rows) == phases, f'{trial} missing or reordered launches')
    last = 0
    for phase, group in zip(phases, groups):
        row = rows[phase]
        where = f'{trial} at {phase}'
        check(row['input_group'] == group, f'{where} input group')
        check(row['body'] in ('A', 'B') and (row['body'] == 'A' or edit == 'file'), f'{where} body')
        check(row['system'] == 'Darwin-arm64', f'{where} platform')
        check(row['cache_creation_input_tokens'] == '0', f'{where} nonzero or unknown writes')
        wire = tuple(row[k] for k in ('ephemeral_no_ttl', 'explicit_5m', 'explicit_1h'))
        hint = {('3', '0', '0'): '5m', ('0', '0', '3'): '1h'}.get(wire)
        check(hint is not None and hint == row['promptCacheRequested'], f'{where} cache markers')
        if reading and phase in ('first', 'second'):
            check(row['read_body'] == 'B' and re.fullmatch(r'[0-9]{1,3}\.[0-9]{3}', row['read_result_s']),
                  f'{where} parent Read')
            check((4 if phase == 'first' else 67) <= float(row['read_result_s']) <= float(row['after_edit_s']),
                  f'{where} parent Read did not precede launch')
        else:
            check(not row['read_body'] and not row['read_result_s'], f'{where} unexpected Read')
        if phase == 'before':
            check(not row['after_edit_s'] and row['body'] == 'A' and hint == '5m', f'{where} baseline')
            continue
        check(re.fullmatch(r'[0-9]{1,4}\.[0-9]{3}', row['after_edit_s']), f'{where} timestamp')
        now = milliseconds(row)
        check(now > last, f'{where} order')
        target = {'first': 4000, 'second': 67000, 'second-305s': 305000}.get(phase)
        if target:
            check(target <= now < target + 1000, f'{where} timing window')
        last = now


def read(source):
    trials = defaultdict(dict)
    paths = sorted(source.glob('*.csv')) if source.is_dir() else [source]
    for path in paths:
        with path.open(encoding='utf-8', newline='') as fp:
            reader = csv.DictReader(fp)
            check(reader.fieldnames in (FIELDS, FIELDS[:-2]), f'{path.name} invalid header')
            for row in reader:
                check(None not in row and None not in row.values(), f'{path.name} malformed row')
                row.setdefault('read_body', '')
                row.setdefault('read_result_s', '')
                key = tuple(row[k] for k in ('mode', 'location', 'edit', 'version', 'run'))
                check(row['phase'] not in trials[key], f'{key} duplicate launch')
                trials[key][row['phase']] = row
    expected = [(mode, loc, edit, version, str(run)) for mode, loc, edit in series()
                for version in BUILDS for run in range(1, 3 if mode == 'tool' else 4)]
    check(set(expected) == trials.keys(), 'Missing or unexpected trial in the published matrix')
    for key in expected:
        verify(key, trials[key])
    return {key: trials[key] for key in expected}


def tally(rows, phase):
    # Keep the joint distribution. A settings edit never changes the body.
    counts = Counter((r[phase]['body'], r[phase]['promptCacheRequested']) for r in rows if phase in r)
    return ','.join(f'{n} {body}/{ttl}' for (body, ttl), n in sorted(counts.items())) or '-'


def report(trials):
    requests = [row for trial in trials.values() for row in trial.values()]
    print(f'{len(trials)} trials, {len(requests)} fresh child requests. macOS arm64, CLI {", ".join(BUILDS)}.')
    for version in BUILDS:
        rows = [r for r in requests if r['version'] == version]
        print(f'{version}    {len(rows)} requests    {sum(r["explicit_1h"] == "3" for r in rows)} requested 1h')
    print('Each cell gives a count, the body revision and the requested TTL. A is the original body.')
    print('Only "file" changes the body to B. "settings" changes the user setting only.')
    print('5m = three bare ephemeral markers. 1h = three explicit 1h markers. The stub reported zero writes.')
    print('Times are since the edit. "next" = next input in the same process. "restart" = new -p process.')
    print('In read-first trials, the parent Read returned B before each of the two launches. No baseline launch.\n')
    header = ('mode', 'agent', 'edit', 'before', '+4s', '+67s', '+305s', 'next', 'restart')
    fmt = '{:<20} {:<8} {:<10} ' + ' '.join(['{:<9}'] * 6)
    print(fmt.format(*header).rstrip())
    for group in series():
        rows = [t for k, t in trials.items() if k[:3] == group]
        phases = ('before', 'first', 'second', 'second-305s', 'next-input', 'restart')
        print(fmt.format(*group, *(tally(rows, p) for p in phases)).rstrip())
    print('\nTime between the last same-input probe and the next input’s probe (project file edit)')
    for mode in ('turn', 'terminal-turn', 'tool', 'read-first', 'terminal-read-first'):
        phase = 'second-305s' if mode == 'tool' else 'second'
        deltas = [milliseconds(t['next-input']) - milliseconds(t[phase])
                  for k, t in trials.items() if k[:3] == (mode, 'project', 'file')]
        print(f'{mode:<20} {min(deltas)} to {max(deltas)} ms across {len(deltas)} trials')


def compare(original, repeat):
    """Match individual launches, allowing only measured times to differ."""
    fields = [k for k in FIELDS if k not in ('after_edit_s', 'read_result_s')]
    total = 0
    changes = 0
    for trial, launches in original.items():
        for phase, row in launches.items():
            total += 1
            other = repeat[trial][phase]
            diff = [f'{k} {row[k]} -> {other[k]}' for k in fields if row[k] != other[k]]
            if diff:
                changes += 1
                print(*trial, phase, ', '.join(diff))
    print(f'{total - changes}/{total} matching launches across {len(original)} paired trials. '
          'Only elapsed times excluded.')
    return changes


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path, nargs='?', default=BASE / 'examples/ttl/requests.csv',
                        help='Combined file or directory of CSVs covering the complete experiment.')
    output = parser.add_mutually_exclusive_group()
    output.add_argument('--csv', action='store_true', help='Write the checked, combined rows to stdout.')
    output.add_argument('--compare', type=Path, metavar='OTHER', help='Compare two runs, ignoring elapsed times.')
    args = parser.parse_args()
    try:
        data = read(args.source)
        if args.compare:
            sys.exit(int(bool(compare(data, read(args.compare)))))
    except (ValueError, OSError, csv.Error) as exc:
        parser.error(str(exc))
    if args.csv:
        writer = csv.DictWriter(sys.stdout, fieldnames=FIELDS, lineterminator='\n')
        writer.writeheader()
        for trial in data.values():
            writer.writerows(trial.values())
    else:
        report(data)
