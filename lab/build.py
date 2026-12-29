"""Usage: python -m lab.build data/mirage.dem"""

import argparse
import json
import time
from pathlib import Path

from .analyze import analyze
from .assets import WEB
from .extract import decode


def build(path):
    start = time.perf_counter()
    match = analyze(decode(path))
    target = WEB / "match.js"
    serialized = json.dumps(match, ensure_ascii=False, allow_nan=False, separators=(",", ":"))
    temp = target.with_suffix(".tmp")
    temp.write_text("window.MATCH=" + serialized + ";\n", encoding="utf-8")
    temp.replace(target)
    print(f"{len(match['rounds'])} rounds, {sum(len(r['frames']) for r in match['rounds'])} frames")
    print(match["raw"])
    print(
        f"{time.perf_counter() - start:.2f}s, {target.stat().st_size / 1e6:.2f} MB, {match['sha']}"
    )
    return match


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("demo", type=Path)
    build(cli.parse_args().demo)
