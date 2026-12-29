"""Local regression suite for the optional launcher. Does not launch Claude."""
from concurrent.futures import ThreadPoolExecutor
import importlib.util
import json
from pathlib import Path
import sqlite3
import subprocess
import sys
import tempfile
import unittest

spec=importlib.util.spec_from_file_location('guard',Path(__file__).resolve().parents[1]/'src'/'guard.py')
guard=importlib.util.module_from_spec(spec)
spec.loader.exec_module(guard)


def event(num, pid='turn', sid='s', tool='Agent'):
    return dict(tool_name=tool, session_id=sid, tool_use_id=str(num), prompt_id=pid,
                hook_event_name='PreToolUse',tool_input={'prompt':'PRIVATE_GUARD_TEST_CANARY'})


class Checks(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory(prefix='branchlight check ')
        self.db=Path(self.temp.name)/'counts.sqlite'
        guard.initialize(self.db)
        self.policy=dict(guard.POLICY,session=5,prompt=3,observe=False,workflow=True)
    def tearDown(self):
        self.temp.cleanup()
    def test_concurrent(self):
        # 24 real hook processes compete for a single prompt budget of three.
        config=guard.settings(self.db,guard.POLICY)['hooks']['PreToolUse'][0]['hooks'][0]
        def invoke(i):
            p=subprocess.run([config['command'], *config['args']],input=json.dumps(event(i)),
                             check=True,timeout=20,text=True,capture_output=True)
            self.assertNotIn('PRIVATE_GUARD_TEST_CANARY',p.stdout+p.stderr)
            return json.loads(p.stdout)
        with ThreadPoolExecutor(max_workers=12) as pool:
            original=list(pool.map(invoke,range(24)))
            repeated=list(pool.map(invoke,range(24)))
        self.assertEqual(original,repeated)
        self.assertEqual(original.count({}),3)
        self.assertEqual(original.count(guard.response('prompt',guard.POLICY)),21)
        self.assertEqual(guard.totals(self.db),(24,21,0))
        self.assertNotIn(b'PRIVATE_GUARD_TEST_CANARY',self.db.read_bytes())
    def test_prompt_session_and_isolation(self):
        out=[guard.reserve(self.db,event(i,str(i//4)),self.policy) for i in range(9)]
        self.assertEqual(out,['','','','prompt','','','session','session','session'])
        self.assertEqual(guard.reserve(self.db,event(0,sid='other'),self.policy),'')
        self.assertEqual(guard.reserve(self.db,event(0,sid='other'),self.policy),'')
        self.assertEqual(guard.totals(self.db),(10,4,0))
    def test_fallback_and_task(self):
        opts=dict(self.policy,prompt=1)
        self.assertEqual(guard.reserve(self.db,event(1,None,tool='Task'),opts),'')
        self.assertEqual(guard.reserve(self.db,event(2,''),opts),'prompt')
        self.assertEqual(guard.reserve(self.db,event(3,'other'),opts),'')
    def test_workflow_and_irrelevant(self):
        self.assertEqual(guard.reserve(self.db,event(0,tool='Read'),self.policy),'')
        self.assertEqual(guard.reserve(self.db,event(1,tool='Workflow'),self.policy),'workflow')
        self.assertEqual(guard.reserve(self.db,event(2,tool='Workflow'),dict(self.policy,workflow=False)),'')
        self.assertEqual(guard.totals(self.db),(2,1,2))
    def test_malformed(self):
        with self.assertRaises(ValueError):
            guard.reserve(self.db,event(0,sid=''),self.policy)
        with self.assertRaises(ValueError):
            guard.validate(dict(self.policy,prompt=True))
        with self.assertRaises(ValueError):
            guard.validate(dict(self.policy,session=-1))
        # Verify invalid input in both the shipped observe mode and an exported blocking policy.
        self.assertTrue(guard.POLICY['observe'])
        for policy in (guard.POLICY,self.policy):
            import re
            src=Path(guard.__file__).read_text(encoding='utf8')
            script=Path(self.temp.name)/'selected launcher.py'
            script.write_text(re.sub('^POLICY = .*$', 'POLICY = '+repr(policy),src,flags=re.M),encoding='utf8')
            out=subprocess.run([sys.executable,'-I',str(script),'_hook',str(self.db)],
                               input='not JSON',text=True,capture_output=True,check=True)
            self.assertEqual(guard.response('error',policy),json.loads(out.stdout))
    def test_policy_paths(self):
        for kind in ['prompt','session','workflow','error']:
            self.assertEqual(guard.response(kind,self.policy)['hookSpecificOutput']['permissionDecision'],'deny')
            self.assertEqual(set(guard.response(kind,dict(self.policy,observe=True))),{'systemMessage'})
        self.assertEqual(guard.response('',self.policy),{})
        for override in ['--bare','--settings=x','--remote','--bg','--worktree']:
            with self.assertRaises(ValueError):
                guard.launch([override])

if __name__=='__main__':
    unittest.main(verbosity=2)
