#!/usr/bin/env python3
"""Branchlight: one-run Claude Code Agent/Task request guard, Python 3.9+.

Run "python3 -I branchlight_guard.py test" before use. "run" launches Claude Code
with an isolated temporary hook and account-independent per-session counters.
No network requests from this script. The Claude CLI uses its own normal account.
No changes to settings.json. No prompts or tool arguments are recorded.
"""
import json
import os
from pathlib import Path
import re
import shutil
import sqlite3
import subprocess
import sys
import tempfile

# This one line is replaced with literal, validated values by the offline UI.
POLICY = {"prompt": 3, "session": 8, "workflow": True, "observe": True}

VERSION = "1.0.0"
MINIMUM = (2, 1, 346)
MATCHER = "^(Agent|Task|Workflow)$"


def validate(policy):
    if any(type(policy[x]) is not int or not 0 <= policy[x] <= 10000 for x in ('prompt', 'session')):
        raise ValueError("Expected non-negative integer limits up to 10,000.")
    if any(type(policy[x]) is not bool for x in ('workflow', 'observe')):
        raise ValueError("Expected boolean switches.")
    return policy


def initialize(db):
    with sqlite3.connect(str(db), timeout=5) as tx:
        tx.executescript("""
        CREATE TABLE events(sid TEXT NOT NULL, tid TEXT NOT NULL, pid TEXT NOT NULL,
          tool TEXT NOT NULL, reason TEXT NOT NULL, PRIMARY KEY(sid,tid));
        CREATE INDEX count_actions ON events(sid,reason,pid);
        """)
    tx.close()


def reserve(db, event, policy):
    """Count attempted Agent tools that pass this gate. Never approve permissions."""
    validate(policy)
    tool = event.get('tool_name')
    if event.get('hook_event_name') != 'PreToolUse' or tool not in ('Task','Agent','Workflow'):
        return ''
    sid, tid, pid = (event.get(x) for x in ('session_id', 'tool_use_id', 'prompt_id'))
    pid = pid or '?'
    if any(not isinstance(x, str) or not x or len(x)>1024 for x in (sid,tid,pid)):
        raise ValueError("No usable event identifiers")
    with sqlite3.connect(str(db), isolation_level=None, timeout=6) as tx:
        # Parallel invocations must see each other's reservations before deciding.
        tx.execute("BEGIN IMMEDIATE")
        known = tx.execute("SELECT reason FROM events WHERE sid=? AND tid=?", (sid,tid)).fetchone()
        if known:
            reason = known[0]
        else:
            reason = ''
            if tool == 'Workflow':
                if policy['workflow']:
                    reason = 'workflow'
            else:
                sc, pc = tx.execute("""SELECT count(*), coalesce(sum(pid=?),0)
                    FROM events WHERE sid=? AND reason='' AND tool!='Workflow'""",(pid,sid)).fetchone()
                if sc >= policy['session']:
                    reason = 'session'
                elif pc >= policy['prompt']:
                    reason = 'prompt'
            tx.execute("INSERT INTO events VALUES(?,?,?,?,?)",(sid,tid,pid,tool,reason))
        tx.execute("COMMIT")
    tx.close()
    return reason


def response(reason, policy):
    if not reason:
        return {}
    explanations = {
        'session': f"this run reached its per-session allowance of {policy['session']} Agent/Task requests",
        'prompt': f"this prompt reached its allowance of {policy['prompt']} Agent/Task requests",
        'workflow': "Workflow is disabled because internal launches cannot reliably be counted",
        'error': "the local counter was unavailable or the event lacked a usable ID"
    }
    message = "Branchlight: " + explanations[reason] + "."
    if policy['observe']:
        return {"systemMessage":message + " Observe only. Normal permission rules still apply."}
    return {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny",
            "permissionDecisionReason":message + " Do not retry delegation. Continue in the main conversation or ask the user."}}


def hook(db):
    try:
        raw=sys.stdin.buffer.read(32*1024*1024 + 1)
        if len(raw)>32*1024*1024:raise ValueError("oversize event")
        event=json.loads(raw)
        reason=reserve(db,event,POLICY)
    except Exception:
        # Avoid writing any part of the event or exception to stderr.
        reason='error'
    print(json.dumps(response(reason,POLICY)))


def settings(db, policy):
    script=str(Path(__file__).resolve())
    exe=os.path.abspath(sys.executable)
    if any('${' in path for path in (exe,script,str(db))):
        raise ValueError("Move the launcher to a path without placeholder characters.")
    return {"hooks":{"PreToolUse":[{"matcher":MATCHER,"hooks":[
        {"type":"command","command":exe,"args":["-I",script,"_hook",str(db)],
         "timeout":10,"onFailure":"continue" if policy['observe'] else "block"}]}]}}


def totals(db):
    with sqlite3.connect(str(db)) as tx:
        row = tx.execute("""SELECT count(*), coalesce(sum(reason!=''),0),
                          coalesce(sum(tool='Workflow'),0) FROM events""").fetchone()
    tx.close()
    return row


def self_test():
    """Deterministic test. No Claude installation needed."""
    validate(POLICY)
    with tempfile.TemporaryDirectory(prefix='branchlight-check-') as folder:
        db=Path(folder)/'counts.sqlite'
        initialize(db)
        command=settings(db,POLICY)['hooks']['PreToolUse'][0]['hooks'][0]
        def run_once(k):
            event={'hook_event_name':'PreToolUse','tool_name':'Agent','session_id':'s','prompt_id':'p',
                   'tool_use_id':str(k),'tool_input':{'prompt':'private text not for storage'}}
            p=subprocess.run([command['command'],*command['args']],input=json.dumps(event),text=True,
                             check=True,capture_output=True,timeout=10)
            out=json.loads(p.stdout)
            fail = 'session' if k>=POLICY['session'] else 'prompt' if k>=POLICY['prompt'] else ''
            if out!=response(fail,POLICY):raise RuntimeError("Unexpected callback response")
        run_once(0);run_once(0)
        if totals(db)[0]!=1:raise RuntimeError("Duplicate reservation")
        sample=dict(POLICY,prompt=1,session=2,workflow=True,observe=False)
        reasons=[reserve(db,{'hook_event_name':'PreToolUse','tool_name':tool,'session_id':'t',
                'prompt_id':pid,'tool_use_id':str(i)},sample)
                for i,(tool,pid) in enumerate([('Agent','a'),('Agent','a'),('Task','b'),('Agent','c'),('Workflow','d')])]
        if reasons!=['','prompt','','session','workflow']:raise RuntimeError("Limit test failed")
        if b'private text' in db.read_bytes():raise RuntimeError("Unexpected prompt in database")
    print("Branchlight OK. Test data removed. No Claude requests. Policy:",json.dumps(POLICY))


def launch(args):
    validate(POLICY)
    if args[:1]==['--']:args=args[1:]
    if any(s.split('=',1)[0] in ('--bare','--settings','--bg','--background','--remote','--remote-control','--tmux','--worktree','-w') for s in args):
        raise ValueError("Run in the foreground. Do not supply another --settings, --bare, worktree or remote option.")
    if os.environ.get('CLAUDE_CODE_SIMPLE') in ('true','1'):
        raise ValueError("Simple mode can skip hooks. Use the standard Claude CLI.")
    cli=shutil.which('claude')
    if not cli:raise RuntimeError("Claude Code CLI not found in PATH. The local test works without Claude.")
    out=subprocess.run([cli,'--version'],text=True,capture_output=True,check=True,timeout=15)
    version=re.search(r'(\d+)\.(\d+)\.(\d+)',out.stdout)
    if not version or tuple(map(int,version.groups()))<MINIMUM:
        raise RuntimeError("Use Claude Code 2.1.346 or later for this launcher.")
    with tempfile.TemporaryDirectory(prefix='branchlight-') as folder:
        db=Path(folder)/'counts.sqlite'
        initialize(db)
        cfg=Path(folder)/'settings.json'
        cfg.write_text(json.dumps(settings(db,POLICY)), encoding='utf-8')
        print("Branchlight |", "observe" if POLICY['observe'] else "enforce",
              "| prompt",POLICY['prompt'],"| session",POLICY['session'],
              "| gate Workflow:", POLICY['workflow'],"| verify in /hooks",file=sys.stderr,flush=True)
        try:
            result=subprocess.run([cli,'--settings',str(cfg),*args])
        finally:
            count,hits,workflows=totals(db)
            print("Branchlight | observed:",count,"| policy matches:",hits,"| Workflow:",workflows,
                  "| counts reset on exit",file=sys.stderr)
        return result.returncode


def main(args):
    if args[:1]==['_hook'] and len(args)==2:
        hook(Path(args[1]))
    elif args==['test']:
        self_test()
    elif args[:1]==['run']:
        return launch(args[1:])
    else:
        print(__doc__)
        print("Mode:", "observe" if POLICY['observe'] else "enforce", "| Policy:",json.dumps(POLICY))
        print("Usage: python3 -I branchlight_guard.py test | run [CLAUDE_OPTIONS]")
        print("Resets with each launch. No dollar ceiling or guarantee. Run /hooks to verify.")
        if args and args[0] not in ('--help','-h'):return 2
    return 0


if __name__=='__main__':
    try:
        sys.exit(main(sys.argv[1:]))
    except KeyboardInterrupt:
        sys.exit(130)
    except (ValueError, OSError, RuntimeError, subprocess.SubprocessError, sqlite3.Error) as exc:
        print("Branchlight:",exc,file=sys.stderr)
        sys.exit(1)
