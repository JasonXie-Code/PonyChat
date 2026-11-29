"""Receive and verify Opus-only music release objects on Server-USA."""
from __future__ import annotations

import hashlib
import fcntl
import json
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import subprocess
import sys
import tarfile
import tempfile
import time
from urllib.error import HTTPError
from urllib.parse import quote, urlencode
from urllib.request import Request, urlopen


BASE = Path('/data/mlp-music-usa')
SHA = re.compile(r'[0-9a-f]{64}')
SITE = Path('/etc/nginx/sites-available/mlp-music')
PROXY = Path('/etc/nginx/snippets/mlp-music-origin-proxy.conf')
CURRENT = BASE / 'active.json'
ANALYTICS_TOKEN = Path('/etc/mlp-music/analytics-token')
PROC = Path('/proc')
OFFLINE_EVIDENCE_PATH = 'app-data/follow-offline-evidence.json'
READER_READY_TIMEOUT_SECONDS = 45 * 60


def hash_file(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def validate_name(name):
    path = PurePosixPath(name)
    if not path.parts or path.is_absolute() or '..' in path.parts or str(path) != name or '\\' in name:
        raise ValueError(f'Unsafe release path {name}')
    if name.startswith('audio-normalized/audio/') and path.suffix == '.opus':
        return
    if name == 'audio-normalization-manifest.json':
        return
    if (path.parts[:3] == ('app-data', 'follow', 'generated') and len(path.parts) >= 6
            and re.fullmatch(r'[a-z0-9-]+', path.parts[3]) and path.parts[4] == 'acceptance-evidence'
            and path.suffix.lower() == '.diff' and all(not part.startswith('.') for part in path.parts[5:])):
        return
    data_extensions = {
        '.json', '.jsonl', '.txt', '.md', '.csv', '.tsv', '.xml', '.musicxml', '.mxl',
        '.pdf', '.svg', '.png', '.jpg', '.jpeg', '.webp', '.gif', '.html', '.js', '.css',
        '.woff', '.woff2', '.ttf', '.otf', '.ico', '.map', '.wasm',
    }
    if ((name.startswith(('app-data/', 'web/', 'media/scores/', 'media/charts/', 'media/covers/'))
         and path.suffix.lower() in data_extensions)
            or (name.startswith('app/') and path.suffix in {'.py', '.json', '.txt'})):
        return
    raise ValueError(f'Outside the Opus-only release scope: {name}')


def receive(incoming, objects, rows):
    payload = incoming / 'payload.tar.gz'
    with tarfile.open(payload, 'r|gz') as archive:
        for member in archive:
            row = rows.get(member.name)
            if not member.isfile() or row is None or member.size != row['size']:
                raise ValueError(f'Unexpected archive entry: {member.name}')
            target = objects / row['sha256']
            with tempfile.NamedTemporaryFile(dir=objects, delete=False) as stream:
                pending = Path(stream.name)
                try:
                    shutil.copyfileobj(archive.extractfile(member), stream)
                    stream.flush()
                    if hash_file(pending) != row['sha256']:
                        raise ValueError(f'Upload hash differs: {member.name}')
                    pending.chmod(0o644)
                    os.replace(pending, target)
                finally:
                    pending.unlink(missing_ok=True)
    payload.unlink()


def materialize(release, objects, rows):
    root = BASE / 'releases' / release
    root.mkdir(parents=True, exist_ok=True)
    verified = set()
    for name, row in rows.items():
        digest = row['sha256']
        source, target = objects / digest, root / name
        if digest not in verified:
            if source.stat().st_size != row['size'] or hash_file(source) != digest:
                raise ValueError(f'Invalid staged object: {name}')
            verified.add(digest)
        target.parent.mkdir(parents=True, exist_ok=True)
        if not target.exists():
            os.link(source, target)
        elif not target.samefile(source) and hash_file(target) != digest:
            raise ValueError(f'Unexpected file in the staged release: {name}')
    return {'status': 'staged-and-verified', 'release': release, 'files': len(rows),
            'totalBytes': sum(row['size'] for row in rows.values())}


def command(*args):
    subprocess.run(args, check=True, stdout=sys.stderr)


def write(path, content):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as stream:
        pending = Path(stream.name)
        try:
            stream.write(content)
            stream.flush()
            pending.chmod(0o644)
            os.replace(pending, path)
        finally:
            pending.unlink(missing_ok=True)


def save(path, content):
    write(path, json.dumps(content, sort_keys=True, indent=2).encode())


def verify_follow_readers(root, base, catalog, get):
    registry = json.loads((root / 'app-data/follow/generated/songs.json').read_bytes())
    meta_by_id = {meta['id']: meta for meta in registry}
    for song in catalog['songs']:
        follow_id = song.get('followId')
        if not follow_id:
            continue
        meta = meta_by_id[follow_id]
        frontend = meta.get('frontend')
        query = {'song': follow_id}
        if frontend is not None:
            query['view'] = frontend['version']
        payload = get('/api/follow/demo?' + urlencode(query))
        if payload.get('song', {}).get('id') != follow_id:
            raise ValueError(f'Staged follow API returned a different reader: {follow_id}')
        if frontend is None:
            continue

        certificate = meta['acceptance']['sha256']
        frame = frontend['frame']
        match = re.fullmatch(r'generated/([a-z0-9-]+)/accepted-frontend/([a-z0-9.-]+)', frame)
        if not SHA.fullmatch(certificate) or match is None or match[1] != follow_id:
            raise ValueError(f'Staged follow frame path is outside its signed scope: {follow_id}')
        expected_path = '/follow-media/v/' + certificate + '/' + frame
        if song.get('followViewPath') != expected_path:
            raise ValueError(f'Staged catalog is missing the signed follow frame: {follow_id}')
        with urlopen(base + expected_path, timeout=15) as response:
            if (response.status != 200
                    or hashlib.sha256(response.read()).hexdigest() != frontend['assets'][match[2]]):
                raise ValueError(f'Staged signed follow frame bytes differ: {follow_id}')


def verify_analytics(base):
    url = base + '/api/analytics/summary?days=1'
    forwarded = {'X-Forwarded-For': '192.0.2.1'}
    try:
        with urlopen(Request(url, headers=forwarded), timeout=15):
            raise RuntimeError('Music statistics accepted an unauthenticated proxy request')
    except HTTPError as error:
        with error:
            if error.code != 403:
                raise
    token = ANALYTICS_TOKEN.read_text('utf-8').strip()
    if not token:
        raise RuntimeError('Music statistics credential is empty')
    with urlopen(Request(url, headers={**forwarded, 'X-Music-Analytics-Token': token}), timeout=15) as response:
        stats = json.load(response)
    if stats.get('timezone') != 'Asia/Shanghai' or len(stats.get('daily', ())) != 1:
        raise RuntimeError('Music statistics returned an invalid daily summary')


def verify(root, port, expected_follows):
    base = f'http://127.0.0.1:{port}'

    def get(path):
        with urlopen(base + path, timeout=15) as response:
            return json.load(response)

    index = json.loads((root / 'app-data/index.json').read_bytes())
    expected_ids = {song['id'] for song in index['songs']}
    deadline = time.monotonic() + 900
    while True:
        try:
            library = get('/api/library')
            break
        except OSError:
            if time.monotonic() >= deadline:
                raise RuntimeError('Staged runtime did not serve the catalog')
            time.sleep(5)
    if {song['id'] for song in library['songs']} != expected_ids or not all(
            song.get('normalizedAudioExt') == 'opus' for song in library['songs']):
        raise ValueError('Staged runtime catalog or Opus metadata differs')
    verify_analytics(base)
    deadline = time.monotonic() + READER_READY_TIMEOUT_SECONDS
    while True:
        try:
            ready = get('/api/ready')
            break
        except OSError:
            if time.monotonic() >= deadline:
                raise RuntimeError('Staged runtime did not become ready')
            time.sleep(5)
    catalog = get('/api/songs')
    follows = {song['id']: song['followId'] for song in catalog['songs'] if song.get('followId')}
    if follows != expected_follows:
        missing = sorted(set(expected_follows.items()) - set(follows.items()))
        extra = sorted(set(follows.items()) - set(expected_follows.items()))
        raise ValueError(f'Staged follow admission differs. Missing {missing}, extra {extra}')
    tracks = json.loads((root / 'audio-normalization-manifest.json').read_bytes())['tracks']
    loudness_path = root / 'app-data/loudness-playback.json'
    if (root / 'web/audio-loudness.js').is_file():
        settings = json.loads(loudness_path.read_bytes())['tracks']
        by_song = {row['song_id']: settings[row['output_sha256']] for row in tracks}
        for song in library['songs']:
            row = by_song[song['id']]
            expected = None if row is None else {'gain': row['gain'], 'ceiling': row['ceiling'],
                                                 'integratedLufs': row['output_lufs']}
            if song.get('loudnessPlayback') != expected:
                raise ValueError(f'Staged loudness metadata differs: {song["id"]}')
    for track in tracks:
        req = Request(base + quote(track['src'], safe='/'), headers={'Range': 'bytes=0-31'})
        with urlopen(req, timeout=15) as response:
            if (response.status != 206 or response.headers.get_content_type() != 'audio/ogg'
                    or response.headers['ETag'] != '"' + track['output_sha256'] + '"'
                    or not response.read().startswith(b'OggS')):
                raise ValueError(f'Staged audio response differs: {track["song_id"]}')
    verify_follow_readers(root, base, catalog, get)
    return {'songs': len(expected_ids), 'albums': len(library['albums']),
            'scores': len(library['scores']), 'follows': len(follows),
            'rangesVerified': len(tracks), 'ready': ready}


def offline_evidence_environment(root, rows):
    receipt = rows.get(OFFLINE_EVIDENCE_PATH)
    if receipt is None:
        return ''
    path = root / OFFLINE_EVIDENCE_PATH
    if path.stat().st_size != receipt['size'] or hash_file(path) != receipt['sha256']:
        raise ValueError('Staged offline follow evidence does not match the release manifest')
    return f'Environment=MLP_DEPLOYED_FOLLOW_EVIDENCE_SHA256={receipt["sha256"]}\n'


def running_candidate(systemd, unit, app):
    try:
        if systemd.read_bytes() != unit:
            return False
        pid = int(subprocess.check_output(
            ['systemctl', 'show', '--property=MainPID', '--value', systemd.name], timeout=10))
        return pid > 0 and (PROC / str(pid) / 'cwd').resolve(strict=True) == app.resolve(strict=True)
    except (OSError, ValueError, subprocess.SubprocessError):
        return False


def activate(release, incoming, rows):
    root = BASE / 'releases' / release
    if CURRENT.is_file():
        previous = json.loads(CURRENT.read_bytes())
        if previous['release'] == release:
            return previous
    else:
        previous = None
    offline_evidence = offline_evidence_environment(root, rows)
    port = 18831 if previous and previous['port'] == 18830 else 18830
    name = f'mlp-music-usa-{port}.service'
    systemd = Path('/etc/systemd/system') / name
    venv = BASE / 'venv'
    runtime = BASE / 'runtime'
    unit = f"""[Unit]
Description=MLP Music USA port {port}
After=network.target

[Service]
Type=simple
User=www-data
Group=www-data
WorkingDirectory={root}/app
Environment=PYTHONDONTWRITEBYTECODE=1
Environment=MLP_DEPLOYED_OPUS_ONLY=1
{offline_evidence}Environment=MLP_NORMALIZED_ROOT={root}
Environment=MLP_DATA_ROOT={root}/app-data
Environment=MLP_MEDIA_ROOT={root}/media
Environment=MLP_WEB_ROOT={root}/web
Environment=MLP_ANALYTICS_DB={runtime}/analytics.sqlite3
Environment=MLP_ANALYTICS_LOG=/var/log/nginx/mlp-music-analytics.log
LoadCredential=analytics-token:{ANALYTICS_TOKEN}
Environment=MLP_ANALYTICS_TOKEN_FILE=%d/analytics-token
ExecStart={venv}/bin/python -m uvicorn main:app --host 127.0.0.1 --port {port} --no-access-log
Restart=on-failure
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths={runtime}

[Install]
WantedBy=multi-user.target
"""
    unit_bytes = unit.encode()
    if not running_candidate(systemd, unit_bytes, root / 'app'):
        if not (venv / 'bin/python').is_file():
            command('python3', '-m', 'venv', str(venv))
        command(str(venv / 'bin/python'), '-m', 'pip', 'install', '--quiet', '-r',
                str(root / 'app/requirements.txt'))
        runtime.mkdir(exist_ok=True)
        command('chown', 'www-data:www-data', str(runtime))
        write(systemd, unit_bytes)
        command('systemctl', 'daemon-reload')
        command('systemctl', 'restart', name)
    try:
        time.sleep(3)
        result = verify(root, port, json.loads((incoming / 'follows.json').read_bytes()))
    except Exception:
        command('systemctl', 'stop', name)
        raise
    before_site, before_proxy = SITE.read_bytes(), PROXY.read_bytes()
    after_site, origin_changes = re.subn(rb'server 127\.0\.0\.1:(18829|18830|18831);',
                                         f'server 127.0.0.1:{port};'.encode(), before_site)
    after_site, root_changes = re.subn(rb'(?m)^    root (/var/www/mlp-music|/data/mlp-music-usa/releases/[a-f0-9]{24}/web);$',
                                      f'    root {root}/web;'.encode(), after_site)
    if origin_changes != 1 or root_changes != 1:
        raise ValueError('Unexpected production music site configuration')
    after_proxy, marker_changes = re.subn(rb'X-Music-Origin (local-via-usa|server-usa) always;',
                                          b'X-Music-Origin server-usa always;', before_proxy)
    if marker_changes != 1:
        raise ValueError('Unexpected music origin response header')
    write(incoming / 'nginx-site.before', before_site)
    write(incoming / 'nginx-proxy.before', before_proxy)
    save(incoming / 'active.before.json', previous)
    try:
        write(SITE, after_site)
        write(PROXY, after_proxy)
        command('nginx', '-t')
        command('systemctl', 'reload', 'nginx')
        command('curl', '--fail', '--silent', '--show-error', '--max-time', '30',
                '--connect-to', 'music.ponychat.org:443:127.0.0.1:8443',
                '--output', '/dev/null', 'https://music.ponychat.org/api/library')
        command('systemctl', 'enable', name)
    except Exception:
        write(SITE, before_site)
        write(PROXY, before_proxy)
        command('nginx', '-t')
        command('systemctl', 'reload', 'nginx')
        raise
    result.update(status='active', release=release, port=port)
    save(CURRENT, result)
    return result


def rollback(release, incoming):
    active = json.loads(CURRENT.read_bytes())
    if active.get('release') != release:
        raise RuntimeError('Another USA release is already active')
    write(SITE, (incoming / 'nginx-site.before').read_bytes())
    write(PROXY, (incoming / 'nginx-proxy.before').read_bytes())
    command('nginx', '-t')
    command('systemctl', 'reload', 'nginx')
    previous = json.loads((incoming / 'active.before.json').read_bytes())
    if previous is None:
        CURRENT.unlink()
    else:
        save(CURRENT, previous)
    command('systemctl', 'disable', '--now', f'mlp-music-usa-{active["port"]}.service')


def main():
    release, action = sys.argv[1:]
    if not re.fullmatch('[0-9a-f]{24}', release):
        raise ValueError('Invalid release ID')
    incoming = BASE / 'incoming' / release
    raw = (incoming / 'files.json').read_bytes()
    if hashlib.sha256(raw).hexdigest()[:24] != release:
        raise ValueError('Release manifest changed')
    rows = json.loads(raw)
    for name, row in rows.items():
        validate_name(name)
        if not SHA.fullmatch(row['sha256']) or type(row['size']) is not int or row['size'] < 0:
            raise ValueError(f'Invalid object: {name}')
    objects = BASE / 'objects'
    objects.mkdir(parents=True, exist_ok=True)
    if action == 'missing':
        print(json.dumps([name for name, row in rows.items() if not (objects / row['sha256']).is_file()]))
    elif action == 'receive':
        receive(incoming, objects, rows)
    elif action == 'materialize':
        print(json.dumps(materialize(release, objects, rows)))
    elif action in ('activate', 'rollback'):
        with (BASE / 'release.lock').open('a') as lock:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
            if action == 'activate':
                print(json.dumps(activate(release, incoming, rows)))
            else:
                rollback(release, incoming)
    else:
        raise ValueError('Invalid staged release operation')


if __name__ == '__main__':
    main()
