"""Compute SHA-only native sample evidence from signed originals kept locally."""
from __future__ import annotations

import hashlib
import json
from pathlib import Path


PROFILE = "complete-original-satb-source-quarter-reference/v1"


def _checked_original(path, follow, digest):
    resolved = path.resolve(strict=True)
    if not resolved.is_relative_to(follow.resolve()) or path.is_symlink():
        raise ValueError(f"Native sample evidence escaped its root: {path.name}")
    raw = resolved.read_bytes()
    if hashlib.sha256(raw).hexdigest() != digest:
        raise ValueError(f"Original native evidence changed: {path.name}")
    return raw


def collect_native_window_receipts(follow, selected_registry, certificates):
    from complete_satb_clock_authority_v1 import native_pcm_window_hashes

    receipts = {}
    for meta in selected_registry:
        approval = meta.get("acceptance", {})
        cert_sha = approval.get("sha256")
        if meta.get("qualifiedReadingProfile") != PROFILE or not certificates.get(cert_sha):
            continue

        song = meta["id"]
        cert_path = follow / "generated" / song / "acceptance.json"
        cert = json.loads(_checked_original(cert_path, follow, cert_sha))
        local = {row["sha256"]: row["path"] for row in cert["bindings"] if row["kind"] == "follow"}

        def original(digest):
            return _checked_original(follow / local[digest], follow, digest)

        proof = cert["sourceReadingMachineQualification"]["qualifiedContextInputs"]
        clock = json.loads(original(proof["clockDecisionSha256"]))
        native_digest = clock["nativeClockEvidenceSha256"]
        sample_digest = clock["sampleEvidenceSha256"]
        native = json.loads(original(native_digest))
        samples = json.loads(original(sample_digest))
        wave_digest = samples["decodedNativePCM"]["sha256"]
        if certificates[cert_sha].get(local[wave_digest]) != wave_digest:
            raise ValueError(f"Native waveform is missing its exact offline binding: {song}")

        actual = native_pcm_window_hashes(original(wave_digest), native, samples)
        expected = {row["sourcePhysicalId"]: row["exactWindowFloat32Sha256"] for row in samples["samples"]}
        if not actual or actual != expected:
            raise ValueError(f"Original native sample windows differ: {song}")
        receipts[cert_sha] = {
            "wavSha256": wave_digest,
            "sampleEvidenceSha256": sample_digest,
            "nativeClockEvidenceSha256": native_digest,
            "windows": actual,
        }
    return receipts
