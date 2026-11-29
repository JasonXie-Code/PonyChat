from __future__ import annotations

import hashlib
import json
from pathlib import Path
import sys

import pytest

APP = Path(__file__).resolve().parents[1] / "app"
sys.path.insert(0, str(APP))

import follow_acceptance as acceptance
from follow_catalog_cache import dependencies


def digest(blob):
    return hashlib.sha256(blob).hexdigest()


@pytest.fixture
def evidence(tmp_path, monkeypatch):
    follow = tmp_path / "app-data/follow"
    media = tmp_path / "media"
    certificate = follow / "generated/winter/acceptance.json"
    certificate.parent.mkdir(parents=True)
    certificate.write_bytes(b"original certificate")
    relative = "generated/winter/acceptance-evidence/raw-audio.wav"
    binding = dict(kind="follow", path=relative, sha256=digest(b"original audio"))
    receipt = follow.parent / acceptance.OFFLINE_EVIDENCE_FILENAME
    body = json.dumps({
        "schema": "follow-offline-evidence/v1",
        "certificates": {digest(certificate.read_bytes()): {relative: binding["sha256"]}},
    }).encode()
    receipt.write_bytes(body)
    monkeypatch.setenv("MLP_MEDIA_ROOT", str(media))
    monkeypatch.setenv("MLP_DEPLOYED_OPUS_ONLY", "1")
    monkeypatch.setenv(acceptance.OFFLINE_EVIDENCE_SHA_ENV, digest(body))
    return follow, media, certificate, binding, receipt


def test_offline_receipt_is_bound_to_current_certificate_and_release(evidence, monkeypatch):
    follow, media, certificate, binding, receipt = evidence
    assert acceptance.bindings_match([binding], follow, media)
    initial_dependencies = dependencies(follow.parent, follow)

    original_certificate = certificate.read_bytes()
    certificate.write_bytes(b"other certificate")
    assert not acceptance.bindings_match([binding], follow, media)
    certificate.write_bytes(original_certificate)

    original_receipt = receipt.read_bytes()
    receipt.write_bytes(original_receipt + b" ")
    assert not acceptance.bindings_match([binding], follow, media)
    assert dependencies(follow.parent, follow) != initial_dependencies

    receipt.write_bytes(original_receipt)
    monkeypatch.delenv("MLP_DEPLOYED_OPUS_ONLY")
    assert not acceptance.bindings_match([binding], follow, media)


def test_offline_receipt_never_masks_a_present_bad_file(evidence):
    follow, media, _, binding, _ = evidence
    raw = follow / binding["path"]
    raw.parent.mkdir()
    raw.write_bytes(b"changes")
    assert not acceptance.bindings_match([binding], follow, media)
    raw.write_bytes(b"original audio")
    assert acceptance.bindings_match([binding], follow, media)


@pytest.mark.parametrize("kind, path", [
    ("media", "generated/winter/acceptance-evidence/raw-audio.wav"),
    ("follow", "generated/winter/not-audit/raw-audio.wav"),
    ("follow", "generated/winter/acceptance-evidence/../raw-audio.wav"),
    ("follow", "generated/winter/acceptance-evidence/sync.json"),
])
def test_offline_policy_is_limited_to_audit_only_paths(kind, path):
    assert acceptance.offline_evidence_owner(dict(kind=kind, path=path)) is None



def test_absent_audit_binding_requires_pinned_original_receipt(evidence):
    follow, media, _, binding, _ = evidence
    assert acceptance.binding_match_without_bytes(binding, follow, media)
    assert not acceptance.binding_match_without_bytes({**binding, "sha256": "a" * 64}, follow, media)
    path = follow / binding["path"]
    path.parent.mkdir()
    path.write_bytes(b"unexpected present file")
    assert not acceptance.binding_match_without_bytes(binding, follow, media)


def test_native_receipt_keys_must_match_same_certificate_and_both_source_documents(evidence, monkeypatch):
    follow, _, certificate, _, receipt = evidence
    cert_sha = digest(certificate.read_bytes())
    wav = "a" * 64
    sample = "b" * 64
    native = "c" * 64
    expected = {"SATB-source-head-1": "d" * 64}
    body = json.loads(receipt.read_bytes())
    body["nativeWindows"] = {cert_sha: {
        "wavSha256": wav,
        "sampleEvidenceSha256": sample,
        "nativeClockEvidenceSha256": native,
        "windows": expected,
    }}
    receipt.write_bytes(json.dumps(body).encode())
    monkeypatch.setenv(acceptance.OFFLINE_EVIDENCE_SHA_ENV, digest(receipt.read_bytes()))
    assert acceptance.offline_native_windows(follow, cert_sha, wav, sample, native) == expected
    assert acceptance.offline_native_windows(follow, cert_sha, wav, "e" * 64, native) is None
    assert acceptance.offline_native_windows(follow, "e" * 64, wav, sample, native) is None
    receipt.write_bytes(receipt.read_bytes() + b" ")
    assert acceptance.offline_native_windows(follow, cert_sha, wav, sample, native) is None


def test_duplicate_resolver_prefers_original_bytes_without_masking_present_drift(tmp_path):
    from bounded_original_validation_v1 import prefer_original_binding

    unavailable = tmp_path / "locally-retained.wav"
    installed = tmp_path / "signed.txt"
    installed.write_bytes(b"same")
    duplicate = tmp_path / "duplicate.signed"
    duplicate.write_bytes(b"same")

    assert prefer_original_binding(unavailable, installed) == installed
    assert prefer_original_binding(installed, unavailable) == installed
    assert prefer_original_binding(installed, duplicate) == installed
    duplicate.write_bytes(b"drift")
    with pytest.raises(ValueError, match="Ambiguous original certificate body"):
        prefer_original_binding(installed, duplicate)
