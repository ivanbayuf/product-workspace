import hashlib
import importlib.machinery
import importlib.util
import json
import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest import mock

PATH = Path(__file__).resolve().parents[1] / 'notion-local-sync'
loader = importlib.machinery.SourceFileLoader('notion_local_sync', str(PATH))
spec = importlib.util.spec_from_loader(loader.name, loader)
sync = importlib.util.module_from_spec(spec)
loader.exec_module(sync)
PID = '12345678-1234-1234-1234-123456789abc'
BID = '12345678-1234-1234-1234-123456789abd'

class SyncTest(unittest.TestCase):
    def test_only_rewrites_changed_page(self):
        with tempfile.TemporaryDirectory() as d:
            path = Path(d) / 'page.md'
            first = '# A\n> Edited: old · Copied: time-1\ncontent\n'
            second = '# A\n> Edited: old · Copied: time-2\ncontent\n'
            self.assertTrue(sync.write_page_if_changed(path, first))
            self.assertFalse(sync.write_page_if_changed(path, second))
            self.assertEqual(path.read_text(), first)
            self.assertTrue(sync.write_page_if_changed(path, second.replace('content', 'changed')))

    def test_inline_and_properties(self):
        rich = [{'plain_text': 'hello', 'href': 'https://example.com', 'annotations': {'bold': True}}]
        self.assertEqual(sync.text(rich), '[**hello**](https://example.com)')
        self.assertEqual(sync.property_text({'type': 'multi_select', 'multi_select': [{'name': 'A'}, {'name': 'B'}]}), 'A, B')
        self.assertIsNone(sync.property_text({'type': 'formula', 'formula': {}}))

    def test_pagination_and_invalid_id(self):
        answers = iter([{'results': [1], 'has_more': True, 'next_cursor': 'next'}, {'results': [2], 'has_more': False}])
        with mock.patch.object(sync, 'request', side_effect=lambda *a: next(answers)):
            self.assertEqual(sync.collect('x', 'blocks/x/children'), [1, 2])
        with self.assertRaises(ValueError): sync.norm_id('../../escape')

    def test_nested_mentions_and_color_are_reported(self):
        data = {'cells': [[{'type': 'mention', 'plain_text': 'Person', 'annotations': {'color': 'red'}}]]}
        self.assertEqual(sync.rich_limitations(data), {'rich_text_formatting_not_preserved'})

    def test_redacted_mention_is_a_reported_gap(self):
        node = {'type': 'mention', 'plain_text': 'Unavailable', 'mention': {'type': 'page', 'page': None}, 'annotations': None}
        self.assertEqual(sync.page_mentions(node), set())
        self.assertIn('mention_page_id_unavailable', sync.rich_limitations(node))
        self.assertEqual(sync.text([node]), 'Unavailable')

    def test_one_hop_mentions_are_bounded_and_reported(self):
        third = '12345678-1234-1234-1234-123456789abe'
        def mention(target):
            return {'type': 'mention', 'plain_text': 'Link', 'mention': {'type': 'page', 'page': {'id': target}}}
        with tempfile.TemporaryDirectory() as d:
            cfg = Path(d) / 'config.json'
            cfg.write_text(json.dumps({'pages': [{'page_id': PID}]}))
            out = Path(d) / 'output'
            meta = {'properties': {'Name': {'type': 'title', 'title': [{'plain_text': 'Title'}]}}}
            def fake_request(token, path, payload=None):
                if path.startswith('pages/'): return meta
                target = BID if path.startswith('blocks/' + PID) else third
                return {'results': [{'id': '12345678-1234-1234-1234-123456789abf', 'type': 'paragraph', 'paragraph': {'rich_text': [mention(target)]}, 'has_children': False}], 'has_more': False}
            args = ['sync', '--project-config', str(cfg), '--output', str(out)]
            with mock.patch.dict(os.environ, {'NOTION_TOKEN': 'fake'}), mock.patch.object(sys, 'argv', args), mock.patch.object(sync, 'request', side_effect=fake_request):
                self.assertEqual(sync.main(), 2)
            status = json.loads((out / 'status.json').read_text())
            self.assertIn({'id': third, 'type': 'nested_mention_not_followed'}, status['limitations'])
            self.assertFalse((out / (third + '.md')).exists())

    def test_mentioned_child_opt_in(self):
        child = '12345678-1234-1234-1234-123456789abe'
        with tempfile.TemporaryDirectory() as d:
            cfg = Path(d) / 'config.json'
            cfg.write_text(json.dumps({'pages': [{'page_id': PID}]}))
            out = Path(d) / 'output'
            meta = {'properties': {'Name': {'type': 'title', 'title': [{'plain_text': 'Title'}]}}}
            mention = {'type': 'mention', 'plain_text': 'Link', 'mention': {'type': 'page', 'page': {'id': BID}}}
            def fake_request(token, path, payload=None):
                if path.startswith('pages/'): return meta
                if path.startswith('blocks/' + PID):
                    blocks = [{'id': '12345678-1234-1234-1234-123456789abf', 'type': 'paragraph', 'paragraph': {'rich_text': [mention]}, 'has_children': False}]
                elif path.startswith('blocks/' + BID):
                    blocks = [{'id': child, 'type': 'child_page', 'child_page': {'title': 'Child'}, 'has_children': True}]
                else: blocks = []
                return {'results': blocks, 'has_more': False}
            args = ['sync', '--project-config', str(cfg), '--output', str(out), '--follow-mentioned-children']
            with mock.patch.dict(os.environ, {'NOTION_TOKEN': 'fake'}), mock.patch.object(sys, 'argv', args), mock.patch.object(sync, 'request', side_effect=fake_request):
                self.assertEqual(sync.main(), 0)
            self.assertTrue((out / (child + '.md')).exists())

    def test_page_mentions_and_untrusted_attachments(self):
        mention = {'type': 'mention', 'plain_text': 'Page', 'mention': {'type': 'page', 'page': {'id': BID}}}
        self.assertEqual(sync.page_mentions({'cells': [[mention]]}), {BID})
        self.assertEqual(sync.text([mention]), '[Page](%s.md)' % BID)
        with tempfile.TemporaryDirectory() as d:
            for url in ('http://prod-files-secure.s3.us-west-2.amazonaws.com/a', 'https://evil.example/a', 'https://file.notion.so/a\nurl = https://evil.example'):
                with self.assertRaises(ValueError): sync.download_attachment(url, BID, Path(d))

    def test_download_uses_private_file_and_rejects_redirect(self):
        from types import SimpleNamespace
        with tempfile.TemporaryDirectory() as d:
            def fake_run(args, **kwargs):
                self.assertNotIn('https://file.notion.so/example.png', args)
                self.assertIn('https://file.notion.so/example.png', kwargs['input'])
                Path(args[args.index('--output') + 1]).write_bytes(b'example')
                return SimpleNamespace(returncode=0, stdout='200')
            with mock.patch.object(sync.subprocess, 'run', side_effect=fake_run):
                path = sync.download_attachment('https://file.notion.so/example.png', BID, Path(d))
            self.assertEqual((Path(d) / path).read_bytes(), b'example')
            self.assertEqual((Path(d) / path).stat().st_mode & 0o777, 0o600)
            with mock.patch.object(sync.subprocess, 'run', return_value=SimpleNamespace(returncode=0, stdout='302')):
                with self.assertRaisesRegex(RuntimeError, 'non-200'): sync.download_attachment('https://file.notion.so/example.png', BID, Path(d))

    def test_asset_cache_requires_matching_version_and_content(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            (root / 'assets').mkdir()
            name = 'assets/' + BID + '.png'
            (root / name).write_bytes(b'image')
            versions = {BID: {'file': name, 'last_edited': 'v1', 'sha256': hashlib.sha256(b'image').hexdigest()}}
            self.assertEqual(sync.reusable_asset(root, BID, 'v1', versions), name)
            self.assertIsNone(sync.reusable_asset(root, BID, 'v2', versions))
            (root / name).write_bytes(b'changed')
            self.assertIsNone(sync.reusable_asset(root, BID, 'v1', versions))
            self.assertIsNone(sync.reusable_asset(root, BID, None, versions))
            self.assertIsNone(sync.reusable_asset(root, BID, 'v1', {BID: 'invalid'}))
            self.assertIsNone(sync.reusable_asset(root, BID, 'v1', {BID: {'file': 7, 'last_edited': 'v1'}}))

    def test_asset_reused_across_runs_and_refreshed_when_version_changes(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            cfg = root / 'config.json'
            cfg.write_text(json.dumps({'pages': [{'page_id': PID}]}))
            out = root / 'output'
            state = {'edited': 'v1', 'downloads': 0}
            meta = {'properties': {'Name': {'type': 'title', 'title': [{'plain_text': 'Title'}]}}}
            def fake_request(token, path, payload=None):
                if path.startswith('pages/'): return meta
                image = {'id': BID, 'last_edited_time': state['edited'], 'type': 'image', 'image': {'type': 'file', 'file': {'url': 'https://file.notion.so/x.png'}, 'caption': []}, 'has_children': False}
                return {'results': [image], 'has_more': False}
            def fake_download(url, bid, output):
                state['downloads'] += 1
                assets = output / 'assets'
                assets.mkdir(exist_ok=True)
                name = 'assets/' + bid + '.png'
                (output / name).write_bytes(state['edited'].encode())
                return name
            args = ['sync', '--project-config', str(cfg), '--output', str(out)]
            with mock.patch.dict(os.environ, {'NOTION_TOKEN': 'fake'}), mock.patch.object(sys, 'argv', args), mock.patch.object(sync, 'request', side_effect=fake_request), mock.patch.object(sync, 'download_attachment', side_effect=fake_download):
                self.assertEqual(sync.main(), 0)
                self.assertEqual(sync.main(), 0)
                self.assertEqual(state['downloads'], 1)
                state['edited'] = 'v2'
                self.assertEqual(sync.main(), 0)
                self.assertEqual(state['downloads'], 2)

    def test_page_mention_is_fetched_and_attachment_is_recorded(self):
        with tempfile.TemporaryDirectory() as d:
            cfg = Path(d) / 'config.json'
            cfg.write_text(json.dumps({'pages': [{'page_id': PID}]}))
            out = Path(d) / 'output'
            meta = {'url': 'https://notion.test/page', 'properties': {'Name': {'type': 'title', 'title': [{'plain_text': 'Title'}]}}, 'last_edited_time': 'now'}
            mention = {'type': 'mention', 'plain_text': 'Other', 'mention': {'type': 'page', 'page': {'id': BID}}}
            image_id = '12345678-1234-1234-1234-123456789abe'
            def fake_request(token, path, payload=None):
                if path.startswith('pages/'): return meta
                if path.startswith('blocks/' + PID):
                    return {'results': [
                        {'id': '12345678-1234-1234-1234-123456789abf', 'type': 'paragraph', 'paragraph': {'rich_text': [mention]}, 'has_children': False},
                        {'id': image_id, 'type': 'image', 'image': {'type': 'file', 'file': {'url': 'https://file.notion.so/x.png'}, 'caption': []}, 'has_children': False}], 'has_more': False}
                return {'results': [], 'has_more': False}
            out.mkdir()
            (out / 'assets').mkdir()
            (out / 'assets' / 'test.png').write_bytes(b'image')
            args = ['sync', '--project-config', str(cfg), '--output', str(out)]
            with mock.patch.dict(os.environ, {'NOTION_TOKEN': 'fake'}), mock.patch.object(sys, 'argv', args), mock.patch.object(sync, 'request', side_effect=fake_request), mock.patch.object(sync, 'download_attachment', return_value='assets/test.png'):
                self.assertEqual(sync.main(), 0)
            status = json.loads((out / 'status.json').read_text())
            self.assertEqual(len(status['pages']), 2)
            self.assertEqual(status['assets'], ['assets/test.png'])
            self.assertIn('![image](assets/test.png)', (out / (PID + '.md')).read_text())
            self.assertTrue((out / (BID + '.md')).exists())

    def test_output_inside_git_refused(self):
        with tempfile.TemporaryDirectory() as d:
            cfg = Path(d) / 'config.json'
            cfg.write_text(json.dumps({'pages': [{'page_id': PID}]}))
            args = ['sync', '--project-config', str(cfg), '--output', str(PATH.parent / 'private-output')]
            with mock.patch.dict(os.environ, {'NOTION_TOKEN': 'fake'}), mock.patch.object(sys, 'argv', args):
                with self.assertRaisesRegex(ValueError, 'outside a git'): sync.main()

    def test_malformed_config_rejected(self):
        with tempfile.TemporaryDirectory() as d:
            cfg = Path(d) / 'config.json'
            cfg.write_text('[]')
            with mock.patch.object(sys, 'argv', ['sync', '--project-config', str(cfg), '--output', d]):
                with self.assertRaisesRegex(ValueError, 'pages list'): sync.main()

    def test_token_file_works_with_cron_style_environment(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            (root / 'token').write_text('fake-token')
            (root / 'token').chmod(0o600)
            cfg = root / 'config.json'
            cfg.write_text(json.dumps({'token_file': 'token', 'pages': [{'page_id': PID}]}))
            meta = {'properties': {'Name': {'type': 'title', 'title': [{'plain_text': 'Title'}]}}}
            def fake_request(token, path, payload=None):
                self.assertEqual(token, 'fake-token')
                if path.startswith('pages/'): return meta
                return {'results': [], 'has_more': False}
            args = ['sync', '--project-config', str(cfg), '--output', str(root / 'output')]
            with mock.patch.dict(os.environ, {'PATH': os.environ['PATH']}, clear=True), mock.patch.object(sys, 'argv', args), mock.patch.object(sync, 'request', side_effect=fake_request):
                self.assertEqual(sync.main(), 0)

    def test_archived_page_is_failed(self):
        with tempfile.TemporaryDirectory() as d:
            cfg = Path(d) / 'config.json'
            cfg.write_text(json.dumps({'pages': [{'page_id': PID}]}))
            out = Path(d) / 'output'
            args = ['sync', '--project-config', str(cfg), '--output', str(out)]
            with mock.patch.dict(os.environ, {'NOTION_TOKEN': 'fake'}), mock.patch.object(sys, 'argv', args), mock.patch.object(sync, 'request', return_value={'archived': True}):
                self.assertEqual(sync.main(), 1)
            self.assertEqual(json.loads((out / 'status.json').read_text())['result'], 'failed')
            self.assertFalse((out / (PID + '.md')).exists())

    def test_lock_refuses_overlapping_run(self):
        with tempfile.TemporaryDirectory() as d:
            cfg = Path(d) / 'config.json'
            cfg.write_text(json.dumps({'pages': [{'page_id': PID}]}))
            out = Path(d) / 'output'
            out.mkdir()
            args = ['sync', '--project-config', str(cfg), '--output', str(out)]
            with open(out / '.lock', 'w') as lock:
                sync.fcntl.flock(lock, sync.fcntl.LOCK_EX | sync.fcntl.LOCK_NB)
                with mock.patch.dict(os.environ, {'NOTION_TOKEN': 'fake'}), mock.patch.object(sys, 'argv', args):
                    with self.assertRaisesRegex(RuntimeError, 'Another sync'): sync.main()

    def test_complete_snapshot_and_stale_file(self):
        with tempfile.TemporaryDirectory() as d:
            cfg = Path(d) / 'config.json'
            cfg.write_text(json.dumps({'pages': [{'page_id': PID}]}))
            out = Path(d) / 'output'
            meta = {'url': 'https://notion.test/page', 'properties': {'Name': {'type': 'title', 'title': [{'plain_text': 'Title'}]}}, 'last_edited_time': 'now'}
            blocks = [{'id': BID, 'type': 'paragraph', 'paragraph': {'rich_text': [{'plain_text': 'Bold', 'annotations': {'bold': True}}]}, 'has_children': False}]
            def fake_request(token, path, payload=None):
                if path.startswith('pages/'): return meta
                return {'results': blocks, 'has_more': False}
            args = ['sync', '--project-config', str(cfg), '--output', str(out)]
            with mock.patch.dict(os.environ, {'NOTION_TOKEN': 'fake'}), mock.patch.object(sys, 'argv', args), mock.patch.object(sync, 'request', side_effect=fake_request):
                self.assertEqual(sync.main(), 0)
                self.assertIn('**Bold**', (out / (PID + '.md')).read_text())
                (out / 'old.md').write_text('stale')
                (out / 'assets').mkdir()
                (out / 'assets' / 'old.png').write_bytes(b'old')
                self.assertEqual(sync.main(), 2)
                status = json.loads((out / 'status.json').read_text())
                self.assertFalse(status['complete'])
                self.assertEqual(status['limitations'][0]['type'], 'stale_files_present')
                self.assertIn('assets/old.png', status['limitations'][0]['files'])

    def test_failed_row_and_synced_source_do_not_drop_other_content(self):
        db = '12345678-1234-1234-1234-123456789abe'
        bad = '12345678-1234-1234-1234-123456789abf'
        good = '12345678-1234-1234-1234-123456789ac0'
        source = '12345678-1234-1234-1234-123456789ac1'
        with tempfile.TemporaryDirectory() as d:
            cfg = Path(d) / 'config.json'
            cfg.write_text(json.dumps({'pages': [{'page_id': PID}]}))
            out = Path(d) / 'output'
            def page_meta(name):
                return {'url': 'https://notion.test/page', 'properties': {'Name': {'type': 'title', 'title': [{'plain_text': name}]}}, 'last_edited_time': 'now'}
            def fake_request(token, path, payload=None):
                if path == 'pages/' + bad: raise RuntimeError('Notion HTTP 403')
                if path.startswith('pages/'): return page_meta('Root' if path.endswith(PID) else 'Good')
                if path.startswith('databases/') and payload is None: return {'properties': {'Status': {'type': 'select'}}}
                if path.startswith('databases/'):
                    return {'results': [{'id': bad, **page_meta('Bad')}, {'id': good, **page_meta('Good')}], 'has_more': False}
                if path.startswith('blocks/' + source): raise RuntimeError('Notion HTTP 404')
                if path.startswith('blocks/' + PID):
                    return {'results': [
                        {'id': BID, 'type': 'synced_block', 'synced_block': {'synced_from': {'block_id': source}}, 'has_children': False},
                        {'id': db, 'type': 'child_database', 'child_database': {'title': 'Items'}, 'has_children': True},
                        {'id': db, 'type': 'child_database', 'child_database': {'title': 'Items'}, 'has_children': True},
                    ], 'has_more': False}
                return {'results': [], 'has_more': False}
            args = ['sync', '--project-config', str(cfg), '--output', str(out)]
            with mock.patch.dict(os.environ, {'NOTION_TOKEN': 'fake'}), mock.patch.object(sys, 'argv', args), mock.patch.object(sync, 'request', side_effect=fake_request):
                self.assertEqual(sync.main(), 1)
            status = json.loads((out / 'status.json').read_text())
            self.assertEqual(status['result'], 'failed')
            self.assertEqual({x['id'] for x in status['errors']}, {BID, bad})
            self.assertEqual(len(status['indexes']), 2)
            self.assertEqual(json.loads((out / ('database-' + db + '.schema.json')).read_text())['properties']['Status']['type'], 'select')
            self.assertIn('Synced content unavailable', (out / (PID + '.md')).read_text())
            index = (out / ('database-' + db + '.md')).read_text()
            self.assertIn('Bad (unavailable)', index)
            self.assertIn(good + '.md', index)
            self.assertTrue((out / (good + '.md')).exists())

if __name__ == '__main__': unittest.main()
