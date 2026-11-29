"""Playback copies must preserve signed URLs, ranges and original disk inputs."""
import hashlib
import json
import os
from pathlib import Path
import sys
import io
import wave

from fastapi import FastAPI
from fastapi.testclient import TestClient
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'app'))
import normalized_audio as normalized


def test_usa_hardlink_keeps_verified_playback_and_same_size_write_revokes_it(batch, monkeypatch):
    from follow_acceptance import file_sha256

    source, row = batch['source'], batch['row']
    output = batch['output'].with_suffix('.opus')
    encoded = b'OggS' + bytes(range(64))
    output.write_bytes(encoded)
    row.update(normalized_relative_path=output.relative_to(batch['root']).as_posix(),
               content_type='audio/ogg', output_sha256=hashlib.sha256(encoded).hexdigest(),
               output_size_bytes=len(encoded), bitrate_bps=320_000, sample_rate=48_000)
    batch['body']['schema'] = 'music-opus-playback-v1'
    batch['publish']()
    source.unlink()
    monkeypatch.setenv('MLP_MEDIA_ROOT', str(batch['root'] / 'media'))
    monkeypatch.setenv('MLP_DEPLOYED_OPUS_ONLY', '1')
    installed_clock = normalized._clock

    def link_sensitive_clock(path):
        clock = installed_clock(path)
        # Some Windows filesystem configurations leave ChangeTime unchanged
        # when creating a hardlink. Reproduce the deployed Linux clock change.
        return (clock[0] + (path.stat().st_nlink,), *clock[1:])

    monkeypatch.setattr(normalized, '_clock', link_sensitive_clock)
    response = batch['client'].get(row['src'], headers={'Range': 'bytes=0-3'})
    assert response.status_code == 206 and response.content == b'OggS'
    assert file_sha256(source) == row['source_sha256']
    original_clock = normalized.deployed_recording_binding(source)[2]
    alias = output.with_name('staged-release.opus')
    os.link(output, alias)
    current = normalized.deployed_recording_binding(source)
    assert current[:2] == (row['source_sha256'], row['output_sha256'])
    assert current[2] != original_clock
    response = batch['client'].get(row['src'], headers={'Range': 'bytes=0-3'})
    assert response.status_code == 206 and response.content == b'OggS'
    assert response.headers['etag'] == '"' + row['output_sha256'] + '"'
    modified = b'bad!' + encoded[4:]
    old = output.stat()
    alias.write_bytes(modified)
    os.utime(alias, ns=(old.st_atime_ns, old.st_mtime_ns))
    assert output.stat().st_size == old.st_size and output.stat().st_mtime_ns == old.st_mtime_ns
    assert file_sha256(source) == ''
    assert batch['client'].get(row['src'], headers={'Range': 'bytes=0-3'}).status_code == 404


def test_loudness_settings_match_the_exact_playback_hash(tmp_path, monkeypatch):
    digest = 'a' * 64
    song = dict(id='song', src='/audio/song.mp3')
    row = dict(song_id='song', output_sha256=digest, content_type='audio/ogg',
               output_peak_dbfs=-0.101, bitrate_bps=320_000)
    monkeypatch.setattr(normalized, '_manifest', lambda: {song['src']: row})
    monkeypatch.setenv('MLP_DATA_ROOT', str(tmp_path))
    (tmp_path / 'loudness-playback.json').write_text(json.dumps({
        'target_lufs': -11, 'tracks': {digest: {'gain': 4.95, 'ceiling': .8,
                                               'output_lufs': -11.1, 'true_peak_dbtp': -1.4}}}),
        encoding='utf-8')
    normalized.playback_metadata([song])
    assert song['loudnessPlayback'] == dict(gain=4.95, ceiling=.8, integratedLufs=-11.1)
    assert song['src'] == '/audio/song.mp3'
    row['output_sha256'] = 'b' * 64
    normalized.playback_metadata([song])
    assert 'loudnessPlayback' not in song


@pytest.fixture
def batch(tmp_path, monkeypatch):
    root = tmp_path / 'music-data'
    media = root / 'media'
    source = media / 'audio/album/One Song.mp3'
    output = root / 'audio-normalized/audio/album/One Song.mp3.flac'
    source.parent.mkdir(parents=True)
    output.parent.mkdir(parents=True)
    source.write_bytes(b'original-mp3-recording')
    output.write_bytes(b'fLaC' + bytes(range(64)))
    row = dict(song_id='album/One Song.mp3', src='/audio/album/One Song.mp3',
        normalized_relative_path=output.relative_to(root).as_posix(), content_type='audio/flac',
        source_sha256=hashlib.sha256(source.read_bytes()).hexdigest(),
        output_sha256=hashlib.sha256(output.read_bytes()).hexdigest(),
        source_peak_dbfs=-3.5, output_peak_dbfs=-.10005, gain_db=3.39995,
        sample_rate=44100, channels=2, decoded_samples=44100, alignment_verified=True,
        source_size_bytes=source.stat().st_size, output_size_bytes=output.stat().st_size,
        source_mtime_ns=source.stat().st_mtime_ns, output_mtime_ns=output.stat().st_mtime_ns)
    body = dict(schema='music-peak-normalization-v1', complete=True,
        expected_track_count=1, track_count=1, tracks=[row])
    manifest = root / 'audio-normalization-manifest.json'
    def publish():
        pending = manifest.with_suffix('.pending')
        pending.write_text(json.dumps(body), encoding='utf8')
        pending.replace(manifest)
    publish()
    monkeypatch.setenv('MLP_NORMALIZED_ROOT', str(root))
    normalized.clear_cache()
    app = FastAPI()
    @app.api_route('/audio/{path:path}', methods=['GET', 'HEAD'])
    def audio(path: str):
        return normalized.audio_response(path, media)
    yield dict(root=root, source=source, output=output, manifest=manifest,
               body=body, row=row, publish=publish, client=TestClient(app))
    normalized.clear_cache()


def test_original_signed_url_serves_normalized_flac_with_ranges_and_output_etag(batch):
    row, client = batch['row'], batch['client']
    url = row['src'] + '?v=old-original-audio-hash'
    response = client.get(url)
    assert response.status_code == 200
    assert response.headers['content-type'] == 'audio/flac'
    assert response.headers['etag'] == '"' + row['output_sha256'] + '"'
    assert 'no-cache' in response.headers['cache-control']
    assert response.content == batch['output'].read_bytes()
    first = client.get(url, headers={'Range': 'bytes=0-3'})
    middle = client.get(url, headers={'Range': 'bytes=12-20'})
    assert first.status_code == middle.status_code == 206
    assert first.content == b'fLaC'
    assert middle.content == batch['output'].read_bytes()[12:21]
    assert middle.headers['content-range'] == 'bytes 12-20/68'
    head = client.head(url)
    assert head.status_code == 200 and not head.content
    assert batch['source'].read_bytes() == b'original-mp3-recording'


def test_verified_pcm24_wav_keeps_signed_url_gain_and_exact_http_ranges(batch):
    stream = io.BytesIO()
    with wave.open(stream, 'wb') as wav:
        wav.setnchannels(2)
        wav.setsampwidth(3)
        wav.setframerate(48000)
        wav.writeframes(bytes(range(96)))
    data = stream.getvalue()
    output = batch['output'].with_suffix('.wav')
    output.write_bytes(data)
    row = batch['row']
    row.update(normalized_relative_path=output.relative_to(batch['root']).as_posix(),
               content_type='audio/wav', output_sha256=hashlib.sha256(data).hexdigest(),
               output_size_bytes=len(data), output_mtime_ns=output.stat().st_mtime_ns,
               sample_rate=48000, channels=2, decoded_samples=16)
    batch['publish']()
    client, url = batch['client'], row['src'] + '?v=signed-original'
    response = client.get(url)
    assert response.status_code == 200 and response.content == data
    assert response.headers['content-type'] == 'audio/wav'
    assert response.headers['x-audio-normalized'] == 'peak-minus-0.1dbfs'
    etag = '"' + row['output_sha256'] + '"'
    first = client.get(url, headers={'Range': 'bytes=0-11', 'If-Range': etag})
    assert first.status_code == 206 and first.content == data[:12]
    assert first.headers['content-range'] == f'bytes 0-11/{len(data)}'
    suffix = client.get(url, headers={'Range': 'bytes=-18', 'If-Range': etag})
    assert suffix.status_code == 206 and suffix.content == data[-18:]
    stale = client.get(url, headers={'Range': 'bytes=0-11', 'If-Range': '"old-flac"'})
    assert stale.status_code == 200 and stale.content == data
    head = client.head(url)
    assert head.status_code == 200 and not head.content
    assert head.headers['content-length'] == str(len(data))
    songs = [dict(id=row['song_id'], src=url, normalizationGain=2)]
    normalized.playback_metadata(songs)
    assert songs[0]['src'] == songs[0]['source_src'] == url
    assert songs[0]['normalizationGain'] == 1
    assert songs[0]['normalizedAudioExt'] == 'wav'
    assert batch['source'].read_bytes() == b'original-mp3-recording'


@pytest.mark.parametrize('content_type,suffix', [('audio/wav', '.flac'),
    ('audio/flac', '.wav'), ('audio/mpeg', '.wav'), ('audio/wav', '.WAV')])
def test_lossless_format_and_locator_must_match_before_batch_activation(batch, content_type, suffix):
    batch['row']['content_type'] = content_type
    batch['row']['normalized_relative_path'] = str(
        Path(batch['row']['normalized_relative_path']).with_suffix(suffix)).replace('\\', '/')
    batch['publish']()
    response = batch['client'].get(batch['row']['src'])
    assert response.status_code == 200 and response.content == batch['source'].read_bytes()
    assert 'x-audio-normalized' not in response.headers


def test_verified_opus_preserves_signed_url_and_serves_new_etag_and_ranges(batch):
    output = batch['output'].with_suffix('.opus')
    payload = b'OggS' + bytes(range(64))
    output.write_bytes(payload)
    row = batch['row']
    row.update(normalized_relative_path=output.relative_to(batch['root']).as_posix(),
               content_type='audio/ogg', bitrate_bps=320_000, sample_rate=48_000,
               output_peak_dbfs=-.5, output_sha256=hashlib.sha256(payload).hexdigest(),
               output_size_bytes=len(payload), output_mtime_ns=output.stat().st_mtime_ns)
    batch['body']['schema'] = 'music-opus-playback-v1'
    batch['publish']()
    url = row['src'] + '?v=signed-original'
    response = batch['client'].get(url, headers={'Range': 'bytes=0-3'})
    assert response.status_code == 206 and response.content == b'OggS'
    assert response.headers['content-type'] == 'audio/ogg'
    assert response.headers['x-audio-normalized'] == 'opus-320kbps'
    assert response.headers['etag'] == '"' + row['output_sha256'] + '"'
    songs = [dict(id=row['song_id'], src=url)]
    normalized.playback_metadata(songs)
    assert songs[0]['source_src'] == songs[0]['src'] == url
    assert songs[0]['normalizedAudioExt'] == 'opus'
    assert songs[0]['normalizedAudioBitrate'] == 320
    row['bitrate_bps'] = 256_000
    batch['publish']()
    assert batch['client'].get(url).content == batch['source'].read_bytes()


def test_playback_metadata_preserves_url_query_song_identity_and_neutralizes_gain(batch):
    src = batch['row']['src'] + '?v=signed-historical-version'
    songs = [dict(id=batch['row']['song_id'], src=src, normalizationGain=2.5, normalizedAudioExt='wav')]
    normalized.playback_metadata(songs)
    assert songs[0]['src'] == songs[0]['source_src'] == src
    assert songs[0]['id'] == batch['row']['song_id']
    assert songs[0]['normalizationGain'] == 1
    assert 'normalizedAudioExt' not in songs[0]


@pytest.mark.parametrize('field,value', [('complete', False), ('track_count', 2),
    ('expected_track_count', 2), ('schema', 'unknown')])
def test_incomplete_batch_never_activates_and_revokes_previous_generation(batch, field, value):
    assert batch['client'].get(batch['row']['src']).headers['content-type'] == 'audio/flac'
    batch['body'][field] = value
    batch['publish']()
    response = batch['client'].get(batch['row']['src'])
    assert response.status_code == 200 and response.content == batch['source'].read_bytes()
    assert 'x-audio-normalized' not in response.headers


@pytest.mark.parametrize('field,value', [('alignment_verified', False),
    ('output_peak_dbfs', -.5), ('output_sha256', 'invalid'),
    ('normalized_relative_path', '../outside.flac'),
    ('normalized_relative_path', 'audio-normalized/audio/../../../outside.flac'),
    ('normalized_relative_path', 'audio-normalized/audio/C:\\outside.flac'),
    ('content_type', 'audio/mpeg'), ('decoded_samples', 0)])
def test_invalid_verified_track_cannot_replace_original(batch, field, value):
    batch['row'][field] = value
    batch['publish']()
    response = batch['client'].get(batch['row']['src'])
    assert response.status_code == 200 and response.content == batch['source'].read_bytes()


def test_missing_manifest_uses_original_and_atomic_publication_activates_without_restart(batch):
    batch['manifest'].unlink()
    assert batch['client'].get(batch['row']['src']).content == batch['source'].read_bytes()
    batch['publish']()
    assert batch['client'].get(batch['row']['src']).content == batch['output'].read_bytes()


@pytest.mark.parametrize('target', ['source', 'output'])
def test_live_file_replacement_cannot_serve_an_unverified_normalized_copy(batch, target):
    client, url = batch['client'], batch['row']['src']
    assert client.get(url).status_code == 200
    batch[target].write_bytes(b'replaced-unverified')
    assert client.get(url).status_code == 404


@pytest.mark.parametrize('target', ['source', 'output'])
def test_equal_size_restored_mtime_write_still_revokes_playback_copy(batch, target):
    client, url = batch['client'], batch['row']['src']
    assert client.get(url).status_code == 200
    path = batch[target]
    before = path.stat()
    path.write_bytes(b'x' * before.st_size)
    os.utime(path, ns=(before.st_atime_ns, before.st_mtime_ns))
    assert path.stat().st_size == before.st_size and path.stat().st_mtime_ns == before.st_mtime_ns
    assert client.get(url).status_code == 404


def test_partial_catalog_and_duplicate_recording_manifest_do_not_disable_legacy_gain(batch):
    songs = [dict(id='different-recording', src=batch['row']['src'], normalizationGain=2)]
    normalized.playback_metadata(songs)
    assert songs[0]['normalizationGain'] == 2
    batch['body']['tracks'].append(dict(batch['row']))
    batch['body']['track_count'] = batch['body']['expected_track_count'] = 2
    batch['publish']()
    assert batch['client'].get(batch['row']['src']).content == batch['source'].read_bytes()


def test_unlisted_audio_keeps_existing_original_and_traversal_is_rejected(batch):
    extra = batch['source'].with_name('Extra.mp3')
    extra.write_bytes(b'old-audio')
    client = batch['client']
    assert client.get('/audio/album/Extra.mp3').content == b'old-audio'
    assert client.get('/audio/%2e%2e/%2e%2e/audio-normalization-manifest.json').status_code == 404


def test_production_playback_requires_catalog_opus_and_hides_static_audio(batch):
    app = FastAPI()
    app.add_middleware(normalized.CatalogPlaybackOnly)

    @app.get('/audio/{path:path}')
    def audio(path: str):
        return normalized.audio_response(path, batch['root'] / 'media', opus_only=True)

    @app.get('/follow-media/{path:path}')
    def static_asset(path: str):
        return {'path': path}

    client = TestClient(app)
    url = batch['row']['src']
    assert client.get(url).status_code == 404  # A legacy lossless manifest.
    batch['manifest'].unlink()
    assert client.get(url).status_code == 404  # Original recording is still on disk.
    assert client.get('/follow-media/acceptance-evidence/evidence.WAV').status_code == 404
    assert client.get('/follow-media/acceptance-evidence/evidence.json').status_code == 200
    assert client.get('/follow-media/generated/song/acceptance-evidence/raw-canonical.diff').status_code == 404
    assert client.get('/follow-media/generated/song/acceptance-evidence/evidence.json').status_code == 200

    output = batch['output'].with_suffix('.opus')
    output.write_bytes(b'OggS test fixture')
    batch['body']['schema'] = 'music-opus-playback-v1'
    batch['row'].update(content_type='audio/ogg', normalized_relative_path=output.relative_to(batch['root']).as_posix(),
                        output_sha256=hashlib.sha256(output.read_bytes()).hexdigest(),
                        output_size_bytes=output.stat().st_size, output_mtime_ns=output.stat().st_mtime_ns,
                        bitrate_bps=320_000, sample_rate=48_000, output_peak_dbfs=-.102)
    batch['publish']()
    assert client.get(url).content == output.read_bytes()
    batch['row']['output_peak_dbfs'] = -.15
    batch['publish']()
    assert client.get(url).status_code == 404
