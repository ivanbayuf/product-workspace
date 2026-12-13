import datetime, fcntl, json, os, subprocess, tempfile, threading, time, unittest
from pathlib import Path

BIN = Path(__file__).resolve().parents[1] / 'notion-local-files'
PID = '12345678-1234-1234-1234-123456789abc'

class SelectionTest(unittest.TestCase):
    def test_complete_fresh_manifest_required(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            (root / '.lock').touch()
            (root / (PID + '.md')).write_text('test')
            status = {'result': 'complete', 'complete': True, 'finished_at': datetime.datetime.now(datetime.timezone.utc).isoformat(), 'pages': [{'id': PID, 'file': PID + '.md'}]}
            def run():
                (root / 'status.json').write_text(json.dumps(status))
                return subprocess.run([str(BIN), '--output', d, PID], capture_output=True, text=True)
            selected = Path(run().stdout.strip())
            self.assertEqual(selected.name, PID + '.md')
            self.assertEqual(selected.read_text(), 'test')
            self.assertEqual(selected.stat().st_mode & 0o777, 0o600)
            (root / (PID + '.md')).write_text('updated')
            self.assertEqual(selected.read_text(), 'test')
            status['result'] = 'partial'
            self.assertNotEqual(run().returncode, 0)
            status['result'] = 'complete'
            status['finished_at'] = '2000-01-01T00:00:00+00:00'
            self.assertNotEqual(run().returncode, 0)
            status['finished_at'] = datetime.datetime.now(datetime.timezone.utc).isoformat()
            status['pages'][0]['file'] = '../outside.md'
            self.assertNotEqual(run().returncode, 0)

    def test_waits_for_active_refresh(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            (root / (PID + '.md')).write_text('test')
            status = {'result': 'complete', 'complete': True, 'finished_at': datetime.datetime.now(datetime.timezone.utc).isoformat(), 'pages': [{'id': PID, 'file': PID + '.md'}]}
            (root / 'status.json').write_text(json.dumps(status))
            with (root / '.lock').open('w') as lock:
                fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
                def unlock():
                    time.sleep(0.3)
                    fcntl.flock(lock, fcntl.LOCK_UN)
                thread = threading.Thread(target=unlock)
                thread.start()
                run = subprocess.run([str(BIN), '--output', d, '--wait', '2', PID], capture_output=True, text=True)
                thread.join()
            self.assertEqual(run.returncode, 0, run.stderr)

    def test_database_and_partial_require_explicit_opt_in(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            (root / '.lock').touch()
            names = ['database-' + PID + '.md', 'database-' + PID + '.schema.json']
            for name in names: (root / name).write_text('test')
            status = {'result': 'partial', 'complete': False, 'errors': [], 'finished_at': datetime.datetime.now(datetime.timezone.utc).isoformat(), 'pages': [], 'indexes': names}
            (root / 'status.json').write_text(json.dumps(status))
            args = [str(BIN), '--output', d, '--database', PID]
            self.assertNotEqual(subprocess.run(args, capture_output=True).returncode, 0)
            run = subprocess.run(args + ['--allow-partial'], capture_output=True, text=True)
            self.assertEqual(run.returncode, 0, run.stderr)
            self.assertEqual(len(run.stdout.splitlines()), 2)
            self.assertIn('partial snapshot', run.stderr)
            status['errors'] = [{'type': 'fetch_failed'}]
            (root / 'status.json').write_text(json.dumps(status))
            self.assertNotEqual(subprocess.run(args + ['--allow-partial'], capture_output=True).returncode, 0)

    def test_attachment_handoff_from_manifest(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            (root / '.lock').touch()
            (root / (PID + '.md')).write_text('test')
            assets = root / 'assets'
            assets.mkdir()
            (assets / (PID + '.png')).write_bytes(b'image')
            status = {'result': 'complete', 'complete': True, 'finished_at': datetime.datetime.now(datetime.timezone.utc).isoformat(), 'pages': [{'id': PID, 'file': PID + '.md'}], 'assets': ['assets/' + PID + '.png']}
            (root / 'status.json').write_text(json.dumps(status))
            run = subprocess.run([str(BIN), '--output', d, '--asset', PID, PID], capture_output=True, text=True)
            self.assertEqual(run.returncode, 0, run.stderr)
            paths = run.stdout.splitlines()
            self.assertEqual(len(paths), 2)
            self.assertEqual(Path(paths[1]).read_bytes(), b'image')
            self.assertEqual(Path(paths[1]).stat().st_mode & 0o777, 0o600)

if __name__ == '__main__': unittest.main()
