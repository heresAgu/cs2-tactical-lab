"""Offline replay projection for Mirage. Never treat a ray as a spotted-enemy event."""

from hashlib import sha256
from math import cos, radians, sin

from awpy import VisibilityChecker

from .assets import DATA

CHECKSUM = "d5e3aabe17583f07ca899236d015ecc46f7e542fa093ada4782944941b41e679"
MAX_UNITS = 4096


def geometry():
    path = DATA / "de_mirage.mesh"
    if not path.is_file():
        return None
    if sha256(path.read_bytes()).hexdigest() != CHECKSUM:
        raise ValueError("de_mirage.mesh 与已校验版本不同")
    return VisibilityChecker(path)


def direction(p):
    yaw, pitch = radians(p[3]), radians(p[7])
    return cos(yaw) * cos(pitch), sin(yaw) * cos(pitch), -sin(pitch)


def project(checker, batch):
    """Binary search along each 3D view vector, with a simultaneous batch at each depth."""
    starts = [(p[0], p[1], p[2] + p[16]) for p in batch]
    vectors = [direction(p) for p in batch]
    lo = [0] * len(batch)
    hi = [MAX_UNITS] * len(batch)
    while hi[0] - lo[0] > 1:
        mid = [(a + b) // 2 for a, b in zip(lo, hi)]
        ends = [
            (x + t * u, y + t * v, z + t * w)
            for (x, y, z), (u, v, w), t in zip(starts, vectors, mid)
        ]
        for i, clear in enumerate(checker.is_visible_many(starts, ends)):
            if clear:
                lo[i] = mid[i]
            else:
                hi[i] = mid[i]
    for p, length in zip(batch, hi):
        p[17] = length


def attach(d):
    checker = geometry()
    d["geometry"] = None
    if checker is None:
        return
    count = 0
    for r in d["rounds"]:
        batch = [
            p
            for f in r["frames"]
            for p in f[1:]
            if p[4] and p[3] is not None and p[7] is not None and p[16] is not None
        ]
        if batch:
            project(checker, batch)
            count += len(batch)
    d["geometry"] = dict(maxUnits=MAX_UNITS, rays=count, sha=CHECKSUM)
