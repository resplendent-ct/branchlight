"""Re-run one full macOS experiment on two locally installed Claude Code builds.

Prints CSV to stdout only after every trial passes. Use ttl_results.py to
recount an existing run without starting the CLI. See README for runtimes.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
import csv
from pathlib import Path
import platform
import shutil
import subprocess
import sys
import tempfile

sys.path.insert(0, str(Path(__file__).resolve().parent))
from ttl_results import BASE, BUILDS, FIELDS, read, series


def run_group(directory, cli, version, mode, location, edit):
    name = f'{version}-{mode}-{location}-{edit}'
    flags = ['--long', '--repeat', '2'] if mode == 'tool' else ['--repeat', '3']
    command = [sys.executable, '-IBu', str(BASE / 'tests' / 'ttl_loopback.py'),
               '--loopback', '--cli', cli, '--check-engine', '--mode', mode,
               '--location', location, '--edit', edit, '--wait', *flags]
    with (directory / (name + '.csv')).open('w', encoding='utf-8', newline='') as out:
        subprocess.run(command, stdout=out, check=True)
    return name


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--loopback', action='store_true', required=True)
    for version in BUILDS:
        parser.add_argument('--cli-' + version.split('.')[-1], required=True,
                            help=f'Local executable for {version}.')
    parser.add_argument('--jobs', type=int, default=2, choices=range(1, 13))
    args = parser.parse_args()
    if (platform.system(), platform.machine()) != ('Darwin', 'arm64') or not shutil.which('node'):
        parser.error('This matrix requires macOS on arm64 and Node.js 22+.')
    clients = [shutil.which(args.cli_354), shutil.which(args.cli_358)]
    if not all(clients):
        parser.error('Both Claude Code executables must already be installed.')
    # Long tool waits run first. Each worker uses an independent process,
    # loopback port, temporary project, home and config directory.
    groups = sorted(series(), key=lambda g: (g[0] != 'tool', not g[0].startswith('terminal')))
    with tempfile.TemporaryDirectory(prefix='branchlight-matrix-') as tmp:
        directory = Path(tmp)
        with ThreadPoolExecutor(max_workers=args.jobs) as pool:
            tasks = [pool.submit(run_group, directory, cli, version, *group)
                     for group in groups for version, cli in zip(BUILDS, clients)]
            try:
                for n, task in enumerate(as_completed(tasks), 1):
                    print(f'[{n}/{len(tasks)}] {task.result()}', file=sys.stderr, flush=True)
            except BaseException:
                for task in tasks:
                    task.cancel()
                raise
        trials = read(directory)
        out = csv.DictWriter(sys.stdout, fieldnames=FIELDS, lineterminator='\n')
        out.writeheader()
        for trial in trials.values():
            out.writerows(trial.values())


if __name__ == '__main__':
    main()
