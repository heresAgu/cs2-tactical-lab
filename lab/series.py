"""Verify and parse the additional Mirage recordings independently of match.js."""

import argparse
import hashlib
import json
import urllib.request
from collections import Counter
from pathlib import Path
from shutil import copyfileobj

from .analyze import analyze
from .assets import DATA, WEB
from .extract import decode

GAMES = json.loads(Path(__file__).with_name("major.json").read_text("utf-8"))
ARCHIVE = "https://huggingface.co/datasets/cs2povarchive/cs2-demos/blob/fe6882d760d3946fd6a6734c29f9b7e0566b5cc8/"


RIO = "https://huggingface.co/datasets/blanchon/opencs2_dataset_demo/blob/912a363098feec3f220e41d68634d2f71676c28b/"


def archive_url(game):
    return (RIO if game.get("event") == "rio" else ARCHIVE) + game["file"]


def fetch(game):
    """Only download explicitly requested, absent inputs. Never execute downloaded content."""
    dest = DATA / f"{game['id']}.dem"
    if dest.exists():
        return
    DATA.mkdir(exist_ok=True)
    tmp = dest.with_suffix(".dem.part")
    url = archive_url(game).replace("/blob/", "/resolve/")
    with urllib.request.urlopen(url, timeout=120) as response, tmp.open("wb") as out:
        copyfileobj(response, out, 1024 * 1024)
    with tmp.open("rb") as stream:
        if hashlib.file_digest(stream, "sha256").hexdigest() != game["sha"]:
            raise ValueError(f"Download failed integrity check for {game['id']}")
    tmp.replace(dest)


def build(game):
    mid = game["id"]
    path = DATA / f"{mid}.dem"
    with path.open("rb") as f:
        if hashlib.file_digest(f, "sha256").hexdigest() != game["sha"]:
            raise ValueError(f"Unexpected file for {mid}")
    d = analyze(decode(path))
    rs = d["rounds"]
    wins = Counter(r["players"][0 if r["win"] == "T" else 5]["team"] for r in rs)
    print(mid, wins, len(rs), d["build"], d["raw"], flush=True)
    names = {
        "Team Vitality": "Vitality",
        "B8 Esports": "B8",
        "Natus Vincere": "NAVI",
        "Team Falcons": "Falcons",
        "Team Spirit": "Spirit",
        "FURIA Esports": "FURIA",
        "Aurora Gaming": "Aurora",
    }
    actual = {names.get(k, k): v for k, v in wins.items()}
    if actual != dict(zip(game["teams"], game["score"])) or [r["n"] for r in rs] != list(
        range(1, len(rs) + 1)
    ):
        raise ValueError("Check round numbering and final score")
    for r in rs:
        for p in r["players"]:
            p["team"] = names.get(p["team"], p["team"])
    d["source"] = dict(
        title="IEM Rio 2026" if game.get("event") == "rio" else "IEM Cologne Major 2026",
        date=game["date"],
        mapNo=game["mapNo"],
        id=mid,
        url=f"https://www.hltv.org/matches/{mid}",
        archive=archive_url(game),
    )
    target = WEB / f"match-{mid}.js"
    tmp = target.with_suffix(".tmp")
    tmp.write_text(
        "window.SERIES.push("
        + json.dumps(d, ensure_ascii=False, allow_nan=False, separators=(",", ":"))
        + ");\n",
        encoding="utf-8",
    )
    tmp.replace(target)


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument(
        "--download",
        action="store_true",
        help="Fetch the missing source demos from the pinned dataset",
    )
    cli.add_argument("ids", nargs="*", type=int)
    args = cli.parse_args()
    if set(args.ids) - {g["id"] for g in GAMES}:
        cli.error("Unknown recording. See lab/major.json")
    for game in GAMES:
        if not args.ids or game["id"] in args.ids:
            if args.download:
                fetch(game)
            build(game)
