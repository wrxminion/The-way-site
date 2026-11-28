#!/usr/bin/env python3
"""Keeps the contact tools' Previous votes and fit.js current (D298), with no one running the steps by hand.

The cloud cannot reach clerk.house.gov or senate.gov, so this runs on a home computer as the scheduled task
"TheWay Contact Fit" (install-fit-task.ps1 sets it up):

  python -I tools/contact-senator/fit_auto.py --repo D:\\theway\\fit-auto\\repo --files D:\\theway\\fit-auto\\files [--push]

What one run does:
  1. Makes or updates its own copy of the site repository (--repo), on main. It never works in another copy.
  2. Downloads committees-current.yaml and committee-membership-current.yaml from the congress-legislators project
     into --files.
  3. fetch_votes.py (the official House and Senate roll calls), then build_fit.py with the two yaml files: the same
     steps as a refresh by hand (tools/get-involved/README.md).
  4. Safety checks: if fit.js comes out smaller than half of what the site has now, or has fewer than 400 House or
     90 Senate members on committees, nothing is published.
  5. If the only changes are the "read on" and "built" dates, nothing is published ("no change").
  6. With --push: commits only fit.js and the recent_votes files and pushes them to main, like the FEC and judges jobs.
     Without --push, or if the push fails: leaves the commit in --repo and says so in the log.
A log of every run is kept in --files/fit_auto.log. Nothing here stores a password or key: git uses the login
already on the computer. build_fit.py needs PyYAML (pip install --user pyyaml).
"""
import argparse, datetime, json, os, re, subprocess, sys, time, urllib.request

REPO_URL = 'https://github.com/wrxminion/The-way-site.git'
YAML_BASE = 'https://raw.githubusercontent.com/unitedstates/congress-legislators/main/'
YAMLS = ['committees-current.yaml', 'committee-membership-current.yaml']
FIT = 'site/get-involved/contact-your-senator/fit.js'
VOTES = 'tools/contact-senator/recent_votes'
UA = 'Mozilla/5.0 (TheWay contact tools refresh; public data)'

ap = argparse.ArgumentParser()
ap.add_argument('--repo', required=True)
ap.add_argument('--files', required=True)
ap.add_argument('--push', action='store_true')
ap.add_argument('--source', default=REPO_URL, help='where to clone from (for a test)')
ap.add_argument('--branch', default='main', help='branch to build from (for a test; only main is ever pushed)')
a = ap.parse_args()
os.makedirs(a.files, exist_ok=True)
LOG = os.path.join(a.files, 'fit_auto.log')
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
        git('reset', '--hard', 'origin/' + a.branch, ok=(0, 1, 128))
        sys.exit(1)
    return r


def git(*x, ok=(0,)):
    return run(['git', '-C', a.repo, *x], ok=ok)


def fetch(url, path, min_bytes):
    tmp = path + '.part'
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=120) as r, open(tmp, 'wb') as f:
            f.write(r.read())
    except Exception as ex:  # a failed download publishes nothing
        log('FAILED download', url, ex)
        sys.exit(1)
    if os.path.getsize(tmp) < min_bytes:
        log('FAILED download', url, 'only', os.path.getsize(tmp), 'bytes')
        sys.exit(1)
    os.replace(tmp, path)


def read(rel):
    p = os.path.join(a.repo, rel)
    return open(p, encoding='utf-8', newline='').read() if os.path.exists(p) else ''


def to_lf(rel):
    """Python on Windows writes CRLF; the repository keeps these files with LF only."""
    p = os.path.join(a.repo, rel)
    b = open(p, 'rb').read()
    if b'\r\n' in b:
        open(p, 'wb').write(b.replace(b'\r\n', b'\n'))


def undated(text):
    """The file with its dates of reading and building taken out, to tell a real change from a new date."""
    text = re.sub(r', read [A-Z][a-z]+ \d{1,2}, \d{4}', ', read', text)
    return re.sub(r'"built":"\d{4}-\d{2}-\d{2}"', '"built":""', text)


# 1. own copy of the repository, on the newest main
if not os.path.isdir(os.path.join(a.repo, '.git')):
    log('cloning', a.source)
    run(['git', '-c', 'core.longpaths=true', '-c', 'core.autocrlf=false', 'clone', '--depth', '50', '-b', a.branch, a.source, a.repo])
    git('config', 'core.autocrlf', 'false')
    git('config', 'core.longpaths', 'true')
git('fetch', 'origin', '+refs/heads/%s:refs/remotes/origin/%s' % (a.branch, a.branch))
git('checkout', '-B', a.branch, 'origin/' + a.branch)
git('reset', '--hard', 'origin/' + a.branch)  # this copy belongs to the job only
vote_files = sorted(f for f in os.listdir(os.path.join(a.repo, VOTES)) if f.endswith('.txt'))
before = {rel: read(rel) for rel in [FIT] + [VOTES + '/' + f for f in vote_files]}

# 2. the two committee files
paths = []
for name in YAMLS:
    p = os.path.join(a.files, name)
    fetch(YAML_BASE + name, p, 20_000)
    paths.append(p)

# 3. the same steps as a refresh by hand. build_fit.py needs PyYAML from the user's site-packages, so it runs
#    with -E -P (no environment variables, no script folder on the path) instead of -I.
tools = os.path.join(a.repo, 'tools', 'contact-senator')
for attempt in (1, 2, 3):  # the official sites sometimes time out; fetch_votes.py leaves the old files if it stops
    r = run([sys.executable, '-E', '-P', os.path.join(tools, 'fetch_votes.py')], cwd=a.repo, ok=(0, 1))
    if r.returncode == 0:
        break
    log('fetch_votes.py try %d failed:' % attempt, ((r.stderr or '').strip().splitlines() or ['?'])[-1])
    if attempt == 3:
        log('FAILED fetch_votes.py 3 times; nothing published')
        git('reset', '--hard', 'origin/' + a.branch)
        sys.exit(1)
    time.sleep(120)
log((r.stdout.strip().splitlines() or ['fetch_votes.py done'])[-1])
r = run([sys.executable, '-E', '-P', os.path.join(tools, 'build_fit.py'), *paths], cwd=a.repo)
log((r.stdout.strip().splitlines() or ['build_fit.py done'])[-1])
for rel in before:
    to_lf(rel)

# 4. safety checks
def fit_data(text):
    return json.loads(text[text.index('window.CS_FIT=') + len('window.CS_FIT='):].strip().rstrip(';'))


fit = read(FIT)
try:
    data = fit_data(fit)
    members, committees, votes = len(data['member']), len(data['committees']), len(data['votes'])
except Exception as ex:
    log('STOPPED, nothing published: fit.js does not read back', ex)
    git('reset', '--hard', 'origin/' + a.branch)
    sys.exit(2)
try:
    was = len(fit_data(before[FIT])['member'])
except Exception:
    was = 0
if members < 450 or members < 0.9 * was or committees < 30 or len(fit) < 0.5 * len(before[FIT]):
    log('STOPPED, nothing published: members', members, 'was', was, 'committees', committees, 'bytes', len(fit))
    git('reset', '--hard', 'origin/' + a.branch)
    sys.exit(2)
log('fit.js: members with committees', members, '(was %d),' % was, 'committees', committees, 'votes', votes)

# 5. only dates changed?
after = {rel: read(rel) for rel in before}
if all(undated(after[rel]) == undated(before[rel]) for rel in before):
    log('no change: only the dates of reading changed')
    git('reset', '--hard', 'origin/' + a.branch)
    sys.exit(0)

# 6. publish only fit.js and the vote files
git('add', '-A', '--', FIT, VOTES)
if git('diff', '--cached', '--quiet', ok=(0, 1)).returncode == 0:
    log('no change in the site files')
    sys.exit(0)
msg = 'Contact tools data %s: roll calls and fit.js' % datetime.date.today().isoformat()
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
