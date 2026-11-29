"""Verify Server-USA publication guards against losing formal readers."""
import hashlib
import importlib.util
import io
import json
from pathlib import Path
import sys
from types import ModuleType

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts/ops'))
import publish_usa as release


def test_send_one_missing_path_per_object_without_changing_manifest():
    rows = {
        'first.json': {'sha256': 'shared', 'size': 1},
        'second.json': {'sha256': 'shared', 'size': 1},
        'third.json': {'sha256': 'distinct', 'size': 1},
    }
    manifest = json.dumps(rows)
    missing = release.missing_objects(list(rows), rows)

    assert len(missing) == 2
    assert {rows[path]['sha256'] for path in missing} == {'shared', 'distinct'}
    assert json.dumps(rows) == manifest
    with pytest.raises(ValueError, match='Invalid remote missing-file list'):
        release.missing_objects([*rows, 'unknown.json'], rows)


@pytest.fixture
def follow_config(tmp_path, monkeypatch):
    data = tmp_path / 'app-data'
    generated = data / 'follow/generated'
    generated.mkdir(parents=True)
    songs = [dict(id='catchy-song'), dict(id='winter-wrap-up', sourceSongId='winter-recording')]
    (generated / 'songs.json').write_text(json.dumps(songs), encoding='utf-8')
    catalog = [dict(followId='catchy-song', songId='catchy-recording'),
               dict(followId='winter-wrap-up', songId='winter-recording'),
               dict(followId='candidate', songId='candidate-recording')]
    (data / 'follow-catalog.json').write_text(json.dumps({'songs': catalog}), encoding='utf-8')
    config = {'data_root': str(data), 'web_root': str(tmp_path / 'web')}
    (tmp_path / 'config.json').write_text(json.dumps(config), encoding='utf-8')
    monkeypatch.setattr(release, 'STATE', tmp_path)
    return config


def test_offline_receipt_is_keyed_by_approved_certificate_and_checks_local_bytes(follow_config):
    data = Path(follow_config['data_root'])
    follow = data / 'follow'
    relative_path = 'generated/winter-wrap-up/acceptance-evidence/local-audit.wav'
    evidence = follow / relative_path
    evidence.parent.mkdir(parents=True)
    evidence.write_bytes(b'local audio audit')
    evidence_sha = hashlib.sha256(evidence.read_bytes()).hexdigest()
    diff = evidence.with_name('raw-canonical.diff')
    diff.write_bytes(b'original canonical score difference')
    diff_path = diff.relative_to(follow).as_posix()
    diff_sha = hashlib.sha256(diff.read_bytes()).hexdigest()
    cert_path = 'generated/winter-wrap-up/acceptance.json'
    certificate = {'status': 'approved', 'followId': 'winter-wrap-up',
                   'bindings': [dict(kind='follow', path=relative_path, sha256=evidence_sha),
                                dict(kind='follow', path=diff_path, sha256=diff_sha)]}
    cert_bytes = json.dumps(certificate).encode()
    (follow / cert_path).write_bytes(cert_bytes)
    cert_sha = hashlib.sha256(cert_bytes).hexdigest()
    registry = follow / 'generated/songs.json'
    meta = release.read(registry)
    meta[1]['acceptance'] = {'certificate': '/' + cert_path, 'sha256': cert_sha}
    registry.write_text(json.dumps(meta), encoding='utf-8')

    assert release.offline_evidence_receipt(data, {'catchy-song'}) is None
    private_paths = {}
    assert release.offline_evidence_receipt(data, {'winter-wrap-up'}, private_paths=private_paths) == {
        'schema': 'follow-offline-evidence/v1', 'certificates': {cert_sha: {relative_path: evidence_sha}},
    }
    assert private_paths == {'app-data/follow/' + diff_path: (diff, diff_sha)}
    evidence.write_bytes(b'changed audio audit')
    with pytest.raises(ValueError, match='Local formal follow evidence differs'):
        release.offline_evidence_receipt(data, {'winter-wrap-up'})
    (follow / cert_path).write_bytes(cert_bytes + b' ')
    with pytest.raises(ValueError, match='Formal follow certificate differs'):
        release.offline_evidence_receipt(data, {'winter-wrap-up'})


@pytest.fixture
def usa_receiver(monkeypatch):
    if sys.platform == 'win32':
        monkeypatch.setitem(sys.modules, 'fcntl', ModuleType('fcntl'))
    spec = importlib.util.spec_from_file_location('usa_receiver',
        Path(release.__file__).with_name('usa_music_release.py'))
    receiver = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(receiver)
    return receiver


def test_receiver_pins_only_verified_manifest_receipt(tmp_path, usa_receiver):
    receiver = usa_receiver
    assert receiver.offline_evidence_environment(tmp_path, {}) == ''
    path = tmp_path / release.OFFLINE_EVIDENCE_PATH
    path.parent.mkdir()
    payload = b'{"certificate":"valid"}'
    digest = hashlib.sha256(payload).hexdigest()
    path.write_bytes(payload)
    manifest = {release.OFFLINE_EVIDENCE_PATH: {'size': len(payload), 'sha256': digest}}
    assert receiver.offline_evidence_environment(tmp_path, manifest) == (
        'Environment=MLP_DEPLOYED_FOLLOW_EVIDENCE_SHA256=' + digest + '\n')
    path.write_bytes(payload.replace(b'valid', b'other'))
    with pytest.raises(ValueError, match='does not match the release manifest'):
        receiver.offline_evidence_environment(tmp_path, manifest)


def test_receiver_allows_diffs_only_in_private_follow_evidence(usa_receiver):
    usa_receiver.validate_name('app-data/follow/generated/song/acceptance-evidence/raw-canonical.diff')
    for path in ('web/follow/raw-canonical.diff', 'app-data/follow/generated/song/raw-canonical.diff',
                 'app-data/follow/generated/song/acceptance-evidence/.hidden.diff',
                 'app-data/follow/generated/song/acceptance-evidence/raw-original.wav'):
        with pytest.raises(ValueError, match='Outside the Opus-only release scope'):
            usa_receiver.validate_name(path)


def test_receiver_reuses_only_the_exact_installed_candidate(tmp_path, monkeypatch, usa_receiver):
    unit = tmp_path / 'music.service'
    requested = b'[Service]\nWorkingDirectory=/candidate/app\n'
    unit.write_bytes(requested)
    proc = tmp_path / 'proc'
    cwd = proc / '321' / 'cwd'
    cwd.mkdir(parents=True)
    different = tmp_path / 'another-release'
    different.mkdir()
    pid = b'321\n'

    def show(args, *, timeout):
        assert args == ['systemctl', 'show', '--property=MainPID', '--value', unit.name]
        return pid

    monkeypatch.setattr(usa_receiver, 'PROC', proc)
    monkeypatch.setattr(usa_receiver.subprocess, 'check_output', show)

    assert usa_receiver.running_candidate(unit, requested, cwd)
    assert not usa_receiver.running_candidate(unit, requested, different)
    assert not usa_receiver.running_candidate(unit, requested + b'\n', cwd)
    pid = b'0\n'
    assert not usa_receiver.running_candidate(unit, requested, cwd)


def test_staged_reader_probes_use_signed_view_and_verify_frame_bytes(tmp_path, monkeypatch, usa_receiver):
    registry = tmp_path / 'app-data/follow/generated/songs.json'
    registry.parent.mkdir(parents=True)
    certificate = 'a' * 64
    frame = 'generated/winter-wrap-up/accepted-frontend/frame.html'
    frame_path = f'/follow-media/v/{certificate}/{frame}'
    signed_html = b'<html>signed frame</html>'
    meta = {'id': 'winter-wrap-up', 'acceptance': {'sha256': certificate},
            'frontend': {'version': 'source-tempo-beats-v1', 'frame': frame,
                         'assets': {'frame.html': hashlib.sha256(signed_html).hexdigest()}}}
    registry.write_text(json.dumps([{'id': 'legacy-reader'}, meta]), encoding='utf-8')
    catalog = {'songs': [{'followId': 'legacy-reader'},
                         {'followId': 'winter-wrap-up', 'followViewPath': frame_path},
                         {}]}
    base = 'http://127.0.0.1:18831'
    queries = {'/api/follow/demo?song=legacy-reader': 'legacy-reader',
               '/api/follow/demo?song=winter-wrap-up&view=source-tempo-beats-v1': 'winter-wrap-up'}
    requested = []

    def get(path):
        requested.append(path)
        return {'song': {'id': queries[path]}}

    def open_url(url, *, timeout):
        assert url == base + frame_path
        response = io.BytesIO(signed_html)
        response.status = 200
        return response

    monkeypatch.setattr(usa_receiver, 'urlopen', open_url)
    usa_receiver.verify_follow_readers(tmp_path, base, catalog, get)
    assert requested == list(queries)

    signed_html = b'<html>different bytes</html>'
    with pytest.raises(ValueError, match='Staged signed follow frame bytes differ'):
        usa_receiver.verify_follow_readers(tmp_path, base, catalog, get)


def test_ordinary_release_refuses_incomplete_local_mapping(tmp_path, monkeypatch, follow_config):
    monkeypatch.setattr(release, 'local_follow_mapping', lambda: {'catchy-recording': 'catchy-song'})

    with pytest.raises(ValueError, match='Local formal follow IDs differ.*winter-recording'):
        release.publish(tmp_path / 'release')
    assert not (tmp_path / 'release').exists()


def test_restore_keeps_live_ids_and_selects_only_registered_targets(monkeypatch, follow_config):
    monkeypatch.setattr(release, 'public_follow_mapping', lambda: {'catchy-recording': 'catchy-song'})
    expected = release.expected_follow_mapping(follow_config, {'winter-wrap-up'})
    assert expected == {'catchy-recording': 'catchy-song', 'winter-recording': 'winter-wrap-up'}

    with pytest.raises(ValueError, match='Unregistered formal follow IDs.*candidate'):
        release.expected_follow_mapping(follow_config, {'candidate'})


def test_public_mapping_mismatch_rolls_back_even_when_count_matches(tmp_path, monkeypatch, follow_config):
    monkeypatch.setattr(release, 'local_follow_mapping', lambda: {
        'catchy-recording': 'catchy-song', 'winter-recording': 'winter-wrap-up',
    })
    monkeypatch.setattr(release, 'inventory', lambda config, follow_ids: ({}, {}))
    actions = []
    ready = {'songs': 2, 'albums': 1, 'follows': 2}

    def remote(action):
        actions.append(action)
        return json.dumps(dict(status='active', release='fixture', ready=ready, songs=2, albums=1))

    def open_url(url, *, timeout):
        responses = {
            '/api/library': {'songs': [{}, {}], 'albums': [{}]},
            '/api/ready': ready,
            '/api/songs': {'songs': [dict(id='catchy-recording', followId='catchy-song'),
                                    dict(id='winter-recording', followId='wrong-reader')]},
        }
        response = io.BytesIO(json.dumps(responses[url.removeprefix(release.PUBLIC_ORIGIN)]).encode())
        response.headers = {'X-Music-Origin': 'server-usa'}
        return response

    monkeypatch.setattr(release, 'stage', lambda *args: ('fixture', (), remote))
    monkeypatch.setattr(release, 'urlopen', open_url)

    with pytest.raises(ValueError, match='Public formal follow IDs differ.*wrong-reader'):
        release.publish(tmp_path / 'release', execute=True)

    assert actions == ['activate', 'rollback']
    assert not (tmp_path / 'usa-origin.json').exists()
