"""Stage a complete USA music release using only the active Opus audio files."""
from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path, PurePosixPath
import shlex
import subprocess
import sys
import tarfile
from urllib.parse import quote, urlsplit
from urllib.request import ProxyHandler, Request, build_opener, urlopen


ROOT = Path(__file__).resolve().parents[4]
STATE = ROOT / 'var/music-site'
APP = Path(__file__).resolve().parents[2] / 'app'
REMOTE = '/data/mlp-music-usa'
PUBLIC_ORIGIN = 'https://music.ponychat.org'
OFFLINE_EVIDENCE_FILENAME = 'follow-offline-evidence.json'
OFFLINE_EVIDENCE_PATH = 'app-data/' + OFFLINE_EVIDENCE_FILENAME
OVERLAY = (
    'normalized_audio.py', 'follow_acceptance.py', 'follow_catalog_cache.py', 'follow_catalog.py',
    'sealed_complete_satb_reading_v1.py', 'sealed_typed_unpitched_reading_v1.py',
    'sealed_complete_quarter_reading_v1.py', 'typed_unpitched_normal_v1.py',
    'complete_satb_source_authority_v1.py', 'complete_satb_clock_authority_v1.py',
    'complete_satb_normal_context_v1.py', 'complete_satb_normal_ui_v1.py',
    'bounded_original_validation_v1.py',
)
DATA_SUFFIXES = {
    '.json', '.jsonl', '.txt', '.md', '.csv', '.tsv', '.xml', '.musicxml', '.mxl',
    '.pdf', '.svg', '.png', '.jpg', '.jpeg', '.webp', '.gif', '.html', '.js', '.css',
    '.woff', '.woff2', '.ttf', '.otf', '.ico', '.map', '.wasm',
}
CHUNK_BYTES = 384 * 1024 * 1024


def read(path):
    return json.loads(path.read_bytes())


def sha(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def confined(root, name):
    relative = PurePosixPath(name)
    if not relative.parts or relative.is_absolute() or '..' in relative.parts or '\\' in name:
        raise ValueError(f'Unsafe release path {name}')
    path = root / name
    if not path.resolve().is_relative_to(root.resolve()) or path.is_symlink():
        raise ValueError(f'Release path left its root: {name}')
    return path


def offline_evidence_receipt(data, follow_ids, *, private_paths=None):
    """Bind omitted local audit files to the exact approved certificates."""
    sys.path.insert(0, str(APP))
    from follow_acceptance import offline_evidence_owner

    follow = data / 'follow'
    certificates = {}
    selected_registry = [meta for meta in read(follow / 'generated/songs.json') if meta['id'] in follow_ids]
    for meta in selected_registry:
        follow_id = meta['id']
        approval = meta.get('acceptance')
        if not approval:
            continue
        relative_cert = f'generated/{follow_id}/acceptance.json'
        raw = confined(follow, relative_cert).read_bytes()
        digest = hashlib.sha256(raw).hexdigest()
        certificate = json.loads(raw)
        if (approval.get('certificate') != '/' + relative_cert or approval.get('sha256') != digest
                or certificate.get('status') != 'approved' or certificate.get('followId') != follow_id):
            raise ValueError(f'Formal follow certificate differs for {follow_id}')

        omitted = {}
        evidence_dir = follow.resolve() / 'generated' / follow_id / 'acceptance-evidence'
        for binding in certificate.get('bindings', []):
            if binding.get('kind') != 'follow':
                continue
            relative = binding['path']
            if PurePosixPath(relative).suffix.lower() in DATA_SUFFIXES:
                continue
            if offline_evidence_owner(binding) != follow_id:
                raise ValueError(f'Unshippable formal follow binding outside local audit scope: {relative}')
            path = confined(follow, relative)
            if not path.resolve().is_relative_to(evidence_dir) or sha(path) != binding.get('sha256'):
                raise ValueError(f'Local formal follow evidence differs: {relative}')
            if path.suffix.lower() == '.diff':
                # Sealed source-reading validators open original score-diff bytes.
                if private_paths is not None:
                    private_paths['app-data/follow/' + relative] = (path, binding['sha256'])
                continue
            omitted[relative] = binding['sha256']
        if omitted:
            certificates[digest] = omitted
    if not certificates:
        return None
    from export_follow_native_evidence import collect_native_window_receipts

    receipt = {'schema': 'follow-offline-evidence/v1', 'certificates': certificates}
    native_windows = collect_native_window_receipts(follow, selected_registry, certificates)
    if native_windows:
        receipt['nativeWindows'] = native_windows
    return receipt


def inventory(config, follow_ids):
    paths = {}

    def collect(root, prefix, suffixes):
        for path in sorted(root.rglob('*')):
            if path.is_file() and path.suffix.lower() in suffixes:
                relative = path.relative_to(root).as_posix()
                if any(part.startswith('.') or part == '__pycache__' for part in PurePosixPath(relative).parts):
                    continue
                paths[prefix + '/' + relative] = confined(root, relative)

    data = Path(config['data_root'])
    media = Path(config['media_root'])
    normalized = Path(config['normalized_root'])
    collect(Path(config['app_dir']), 'app', {'.py', '.json', '.txt'})
    for name in OVERLAY:
        paths['app/' + name] = APP / name
    collect(Path(config['web_root']), 'web', DATA_SUFFIXES)
    for path in data.glob('*.json'):
        if path.name != OFFLINE_EVIDENCE_FILENAME:
            paths['app-data/' + path.name] = confined(data, path.name)
    collect(data / 'lyrics', 'app-data/lyrics', {'.json'})
    collect(data / 'follow/source', 'app-data/follow/source', DATA_SUFFIXES)
    generated = data / 'follow/generated'
    paths['app-data/follow/generated/songs.json'] = generated / 'songs.json'
    for follow_id in sorted(follow_ids):
        if not follow_id or any(c not in 'abcdefghijklmnopqrstuvwxyz0123456789-' for c in follow_id):
            raise ValueError(f'Invalid admitted follow ID {follow_id}')
        collect(generated / follow_id, 'app-data/follow/generated/' + follow_id, DATA_SUFFIXES)
    for name in ('scores', 'charts', 'covers'):
        collect(media / name, 'media/' + name, DATA_SUFFIXES)
    manifest = normalized / 'audio-normalization-manifest.json'
    body = read(manifest)
    index = read(data / 'index.json')
    tracks = body['tracks']
    if (body['schema'] != 'music-opus-playback-v1' or body['complete'] is not True
            or len(tracks) != body['track_count'] or len(tracks) != body['expected_track_count']
            or len(tracks) != len(index['songs'])):
        raise ValueError('The playback manifest and catalog do not form a complete Opus release')
    expected = {(song['id'], urlsplit(song['src']).path) for song in index['songs']}
    if {(row['song_id'], row['src']) for row in tracks} != expected or len(expected) != len(tracks):
        raise ValueError('The Opus rows are not bound to the current recording catalog')
    loudness_file = paths.get('app-data/loudness-playback.json')
    if 'web/audio-loudness.js' in paths:
        if not loudness_file:
            raise ValueError('The loudness player requires calibrated recording metadata')
        loudness = read(loudness_file)
        if (loudness['processor_sha256'] != sha(paths['web/loudness-limiter.js'])
                or loudness['tracks'].keys() != {row['output_sha256'] for row in tracks}):
            raise ValueError('Loudness calibration differs from the staged processor or audio')
    paths['audio-normalization-manifest.json'] = manifest
    opus = {}
    for row in tracks:
        name = row['normalized_relative_path']
        if (not name.startswith('audio-normalized/audio/') or not name.endswith('.opus')
                or row['content_type'] != 'audio/ogg' or row['bitrate_bps'] != 320000
                or row['sample_rate'] != 48000 or row['channels'] != 2
                or not -.104 <= row['output_peak_dbfs'] <= -.1 or row['alignment_verified'] is not True):
            raise ValueError(f'Invalid published Opus row: {row["song_id"]}')
        paths[name] = confined(normalized, name)
        opus[name] = row['output_size_bytes'], row['output_sha256']
    rows = {}
    for name, path in paths.items():
        rows[name] = {'size': path.stat().st_size, 'sha256': sha(path)}
        if name in opus and (rows[name]['size'], rows[name]['sha256']) != opus[name]:
            raise ValueError(f'Opus file changed after normalization: {name}')
    return paths, rows


def follow_mapping(opener, origin, *, expected_origin=None):
    with opener(origin + '/api/songs', timeout=90) as response:
        if expected_origin is not None and response.headers.get('X-Music-Origin') != expected_origin:
            raise RuntimeError('Public follow catalog is not served by Server-USA')
        songs = json.load(response)['songs']
    if not songs:
        raise ValueError(f'The music catalog is empty at {origin}')
    return {song['id']: song['followId'] for song in songs if song.get('followId')}


def local_follow_mapping():
    opener = build_opener(ProxyHandler({}))
    return follow_mapping(opener.open, 'http://127.0.0.1:8822')


def public_follow_mapping():
    return follow_mapping(urlopen, PUBLIC_ORIGIN, expected_origin='server-usa')


def registered_follow_mapping(data):
    registered = read(data / 'follow/generated/songs.json')
    catalog = read(data / 'follow-catalog.json')['songs']
    song_by_follow = {}
    for row in catalog:
        song_by_follow.setdefault(row['followId'], []).append(row['songId'])
    mapping = {}
    for meta in registered:
        follow_id = meta['id']
        song_ids = song_by_follow.get(follow_id, [])
        if len(song_ids) != 1 or meta.get('sourceSongId', song_ids[0]) != song_ids[0]:
            raise ValueError(f'Formal follow registry has no exact recording mapping for {follow_id}')
        song_id = song_ids[0]
        if song_id in mapping:
            raise ValueError(f'Formal follow registry repeats recording {song_id}')
        mapping[song_id] = follow_id
    return mapping


def require_follow_mapping(expected, actual, label):
    if expected != actual:
        missing = sorted(expected.items() - actual.items())
        extra = sorted(actual.items() - expected.items())
        raise ValueError(f'{label} formal follow IDs differ. Missing {missing}, extra {extra}')


def expected_follow_mapping(config, restore_follow_ids):
    registered = registered_follow_mapping(Path(config['data_root']))
    if not restore_follow_ids:
        require_follow_mapping(registered, local_follow_mapping(), 'Local')
        return registered

    public = public_follow_mapping()
    require_follow_mapping(public, {song_id: registered[song_id] for song_id in public
                                   if song_id in registered}, 'Registered public')
    restored = {song_id: follow_id for song_id, follow_id in registered.items()
                if follow_id in restore_follow_ids}
    unknown = sorted(set(restore_follow_ids) - set(restored.values()))
    if unknown:
        raise ValueError(f'Unregistered formal follow IDs requested for restoration: {unknown}')
    return {**public, **restored}


def chunks(names, rows):
    batch, volume = [], 0
    for name in names:
        size = rows[name]['size']
        if batch and volume + size > CHUNK_BYTES:
            yield batch
            batch, volume = [], 0
        batch.append(name)
        volume += size
    if batch:
        yield batch


def missing_objects(names, rows):
    if not isinstance(names, list) or any(not isinstance(name, str) or name not in rows for name in names):
        raise ValueError('Invalid remote missing-file list')
    return list({rows[name]['sha256']: name for name in names}.values())


def stage(output, paths, rows):
    sys.path.insert(0, str(ROOT.parent / 'ServerKeys'))
    import ssh_lib

    entry = ssh_lib.load_server('usa')
    helper = Path(__file__).with_name('usa_music_release.py')

    def remote(*args):
        key, temporary = ssh_lib.prepare_ssh_key(entry.key)
        try:
            command = ' '.join(shlex.quote(value) for value in args)
            return subprocess.check_output(ssh_lib._ssh_base(key, entry.port) +
                                           [entry.target, command], env=ssh_lib.deploy_upload_env())
        finally:
            ssh_lib.cleanup_temp_key(temporary)

    def upload(path, destination):
        if ssh_lib.scp_to(entry, path, destination, env=ssh_lib.deploy_upload_env()):
            raise RuntimeError(f'Upload failed: {path.name}')

    release = hashlib.sha256((output / 'files.json').read_bytes()).hexdigest()[:24]
    remote('mkdir', '-p', REMOTE + '/incoming')
    temp = f'{REMOTE}/incoming/{release}'
    remote('mkdir', '-p', temp)
    upload(helper, temp + '/receiver.py')
    upload(output / 'files.json', temp + '/files.json')
    upload(output / 'follows.json', temp + '/follows.json')
    invocation = ('python3', temp + '/receiver.py', release)
    missing = missing_objects(json.loads(remote(*invocation, 'missing')), rows)
    print(f'USA release {release}: {len(missing)} objects to transmit '
          f'({sum(rows[name]["size"] for name in missing):,} bytes)', flush=True)
    for number, names in enumerate(chunks(missing, rows), 1):
        archive = output / 'payload.tar.gz'
        with tarfile.open(archive, 'w:gz', compresslevel=1) as tar:
            for name in names:
                tar.add(paths[name], arcname=name, recursive=False)
        upload(archive, temp + '/payload.tar.gz')
        remote(*invocation, 'receive')
        archive.unlink()
        print(f'Uploaded and verified batch {number} ({len(names)} files)', flush=True)
    receipt = json.loads(remote(*invocation, 'materialize'))
    (output / 'staged.json').write_text(json.dumps(receipt, indent=2), encoding='utf-8')
    print(json.dumps(receipt), flush=True)
    return release, invocation, remote


def primary():
    marker = STATE / 'usa-origin.json'
    return marker.is_file() and read(marker).get('mode') == 'primary'


def verify_public(result, config, expected_follows):
    base = PUBLIC_ORIGIN
    with urlopen(base + '/api/library', timeout=35) as response:
        library = json.load(response)
        if response.headers.get('X-Music-Origin') != 'server-usa':
            raise RuntimeError('Public catalog is not served by Server-USA')
    if len(library['songs']) != result['songs'] or len(library['albums']) != result['albums']:
        raise RuntimeError('Public catalog differs after activation')
    with urlopen(base + '/api/ready', timeout=35) as response:
        if json.load(response) != result['ready']:
            raise RuntimeError('Public readiness differs after activation')
    require_follow_mapping(expected_follows, public_follow_mapping(), 'Public')
    root = Path(config['normalized_root'])
    tracks = read(root / 'audio-normalization-manifest.json')['tracks']
    for row in (tracks[0], tracks[len(tracks) // 2], tracks[-1]):
        request = Request(base + quote(row['src'], safe='/'), headers={'Range': 'bytes=0-31'})
        with urlopen(request, timeout=25) as response:
            with (root / row['normalized_relative_path']).open('rb') as stream:
                if (response.status != 206 or response.headers.get('X-Music-Origin') != 'server-usa'
                        or response.headers['ETag'] != '"' + row['output_sha256'] + '"'
                        or stream.read(32) != response.read()):
                    raise RuntimeError('Public audio bytes differ after activation')


def publish(output, *, upload=False, execute=False, restore_follow_ids=(), config_path=None):
    output = Path(output).resolve()
    if not output.is_relative_to(STATE.resolve()):
        raise ValueError('Set output to a release folder under var/music-site')
    if config_path is not None and not restore_follow_ids:
        raise ValueError('An isolated configuration requires explicit follow restoration IDs')
    config = read(STATE / 'config.json' if config_path is None else Path(config_path))
    mapping = expected_follow_mapping(config, set(restore_follow_ids))
    output.mkdir(parents=True, exist_ok=True)
    if (upload or execute) and (Path(config['web_root']) / 'audio-loudness.js').is_file():
        metadata = Path(config['data_root']) / 'loudness-playback.json'
        subprocess.run([sys.executable, str(APP.parent / 'scripts/build_loudness_playback.py'),
                        '--root', config['normalized_root'], '--output', str(metadata)], check=True)
    follow_ids = set(mapping.values())
    private_paths = {}
    receipt = offline_evidence_receipt(Path(config['data_root']), follow_ids, private_paths=private_paths)
    paths, rows = inventory(config, follow_ids)
    for name, (path, digest) in private_paths.items():
        paths[name] = path
        rows[name] = {'size': path.stat().st_size, 'sha256': digest}
    if receipt is not None:
        path = output / OFFLINE_EVIDENCE_FILENAME
        content = json.dumps(receipt, sort_keys=True, separators=(',', ':')).encode()
        path.write_bytes(content)
        paths[OFFLINE_EVIDENCE_PATH] = path
        rows[OFFLINE_EVIDENCE_PATH] = {'size': len(content), 'sha256': hashlib.sha256(content).hexdigest()}
    (output / 'files.json').write_text(json.dumps(rows, sort_keys=True, separators=(',', ':')),
                                      encoding='utf-8')
    (output / 'follows.json').write_text(json.dumps(mapping, sort_keys=True), encoding='utf-8')
    print(json.dumps({'files': len(rows), 'bytes': sum(row['size'] for row in rows.values()),
                      'opus': sum(name.endswith('.opus') for name in rows),
                      'follows': len(mapping)}), flush=True)
    if upload or execute:
        release, invocation, remote = stage(output, paths, rows)
        if execute:
            result = json.loads(remote(*invocation, 'activate'))
            if result.get('status') != 'active' or result.get('release') != release:
                raise RuntimeError('Unexpected activation receipt')
            try:
                verify_public(result, config, mapping)
            except Exception:
                remote(*invocation, 'rollback')
                raise
            (output / 'active.json').write_text(json.dumps(result, indent=2), encoding='utf-8')
            (STATE / 'usa-origin.json').write_text(json.dumps({'mode': 'primary', **result}, indent=2),
                                                  encoding='utf-8')
            print(json.dumps(result), flush=True)
            return result
    return None


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, required=True)
    parser.add_argument('--stage', action='store_true')
    parser.add_argument('--execute', action='store_true', help='Stage, verify and activate on Server-USA')
    parser.add_argument('--restore-follow-id', action='append', default=[],
                        help='Restore a registered follow ID while preserving every currently published ID')
    parser.add_argument('--config', type=Path, help='Isolated configuration for an explicit restoration')
    args = parser.parse_args()
    publish(args.output, upload=args.stage, execute=args.execute,
            restore_follow_ids=args.restore_follow_id, config_path=args.config)


if __name__ == '__main__':
    main()
