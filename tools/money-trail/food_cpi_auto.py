#!/usr/bin/env python3
"""D313 (Dec 2026): keeps the Food tracker's CPI calendar copy current with no one running the steps by hand.

The CPI calendar export (MQL5 calendar + a second calendar) is written hourly, at :45, on a home computer in
~/cpi_export, only when a CPI value changes. This job copies that folder read-only over SSH and republishes food.js:

  python -I tools/money-trail/food_cpi_auto.py --repo D:\\theway\\food-cpi\\repo --files D:\\theway\\food-cpi\\files [--push]

What one run does:
  1. Makes or updates its own copy of the site repository (--repo), on main. It never works in another copy.
  2. Copies manifest.json, state.json, full/ and delta/ (nothing else) of ~/cpi_export from the SSH host (--ssh-host, default "pythia", from the computer's own ssh config, BatchMode:
     it never asks for or stores a password) into --files/cpi_export. Read-only on that host.
  3. build_food.py import-cpi-feed (checks every file against the manifest SHA-256), then build_food.py site.
  4. If food_cpi_feed.json did not change, nothing is published ("no change").
  5. With --push: commits only food.js and food_cpi_feed.json and pushes them to main, like the FEC, judges and contact
     jobs. Without --push, or if the push fails: leaves the commit in --repo and says so in the log.
Log: --files/food_cpi_auto.log. install-food-cpi-task.ps1 sets it up as the scheduled task "TheWay Food CPI".
The computer that runs it needs both the "pythia" SSH host and a git login that can push.
"""
import argparse, datetime, os, shutil, subprocess, sys

REPO_URL = 'https://github.com/wrxminion/The-way-site.git'
FILES = ['site/money-trail/food.js', 'tools/money-trail/food_cpi_feed.json']

ap = argparse.ArgumentParser()
ap.add_argument('--repo', required=True)
ap.add_argument('--files', required=True)
ap.add_argument('--ssh-host', default='pythia')
ap.add_argument('--push', action='store_true')
ap.add_argument('--source', default=REPO_URL, help='where to clone from (for a test)')
ap.add_argument('--branch', default='main', help='branch to build from (for a test; only main is ever pushed)')
ap.add_argument('--export', help='use this local copy of cpi_export instead of copying over SSH (for a test)')
a = ap.parse_args()
os.makedirs(a.files, exist_ok=True)
LOG = os.path.join(a.files, 'food_cpi_auto.log')
if a.branch != 'main':
    a.push = False


def log(*x):
    line = datetime.datetime.now().strftime('%Y-%m-%d %H:%M ') + ' '.join(str(i) for i in x)
    print(line, flush=True)
    with open(LOG, 'a', encoding='utf-8') as f:
        f.write(line + '\n')


def run(cmd, cwd=None, ok=(0,)):
    r = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, encoding='utf-8', errors='replace')
    if r.returncode not in ok:
        log('FAILED', ' '.join(cmd), (r.stdout or '')[-1500:], (r.stderr or '')[-1500:])
        if os.path.isdir(os.path.join(a.repo, '.git')):
            subprocess.run(['git', '-C', a.repo, 'reset', '--hard', 'origin/' + a.branch], capture_output=True)
        sys.exit(1)
    return r


def git(*x, ok=(0,)):
    return run(['git', '-C', a.repo, *x], ok=ok)


def read(rel):
    p = os.path.join(a.repo, rel)
    return open(p, encoding='utf-8', newline='').read() if os.path.exists(p) else ''


def to_lf(rel):
    """Python on Windows writes CRLF; the repository keeps these files with LF only."""
    p = os.path.join(a.repo, rel)
    b = open(p, 'rb').read()
    if b'\r\n' in b:
        open(p, 'wb').write(b.replace(b'\r\n', b'\n'))


# 1. own copy of the repository, on the newest main
if not os.path.isdir(os.path.join(a.repo, '.git')):
    log('cloning', a.source)
    run(['git', '-c', 'core.longpaths=true', '-c', 'core.autocrlf=false', 'clone', '--depth', '50', '-b', a.branch, a.source, a.repo])
    git('config', 'core.autocrlf', 'false')
git('fetch', 'origin', '+refs/heads/%s:refs/remotes/origin/%s' % (a.branch, a.branch))
git('checkout', '-B', a.branch, 'origin/' + a.branch)
git('reset', '--hard', 'origin/' + a.branch)  # this copy belongs to the job only
before = {rel: read(rel) for rel in FILES}

# 2. the export folder, copied read-only: only the manifest, the state file and the data folders, nothing else there
PARTS = ['manifest.json', 'state.json', 'full', 'delta']
dest = os.path.join(a.files, 'cpi_export')
tmp = os.path.join(a.files, 'cpi_export.part')
shutil.rmtree(tmp, ignore_errors=True)
os.makedirs(tmp)
if a.export:
    for part in PARTS:
        src = os.path.join(a.export, part)
        if os.path.isdir(src):
            shutil.copytree(src, os.path.join(tmp, part))
        elif os.path.exists(src):
            shutil.copy2(src, os.path.join(tmp, part))
else:
    run(['scp', '-q', '-r', '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=30'] + ['%s:cpi_export/%s' % (a.ssh_host, part) for part in PARTS] + [tmp])
if not os.path.exists(os.path.join(tmp, 'manifest.json')):
    log('STOPPED, nothing published: no manifest.json in the copied export')
    sys.exit(1)
shutil.rmtree(dest, ignore_errors=True)
os.replace(tmp, dest)

# 3. the same steps as a refresh by hand
tool = os.path.join(a.repo, 'tools', 'money-trail', 'build_food.py')
r = run([sys.executable, '-I', tool, 'import-cpi-feed', dest], cwd=a.repo)
log(r.stdout.strip().splitlines()[-1])
r = run([sys.executable, '-I', tool, 'site'], cwd=a.repo)
log(r.stdout.strip().splitlines()[-1])
for rel in FILES:
    to_lf(rel)

# 4. a real change?
if read(FILES[1]) == before[FILES[1]]:
    log('no change in the CPI calendar copy')
    git('reset', '--hard', 'origin/' + a.branch)
    sys.exit(0)

# 5. publish only these files
git('add', '--', *FILES)
if git('diff', '--cached', '--quiet', ok=(0, 1)).returncode == 0:
    log('no change in the site files')
    sys.exit(0)
msg = 'Food tracker CPI calendars %s' % datetime.date.today().isoformat()
git('commit', '-m', msg)  # the git name and login already set up on this computer
if a.push:
    for i in range(3):
        git('pull', '--rebase', 'origin', 'main', ok=(0, 1, 128))
        p = git('push', 'origin', 'HEAD:main', ok=(0, 1, 128))
        if p.returncode == 0:
            log('published:', msg)
            sys.exit(0)
    log('FAILED push after 3 tries; the commit is waiting in', a.repo)
    sys.exit(1)
log('built, not pushed (no --push):', msg)
