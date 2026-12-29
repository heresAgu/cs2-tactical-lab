"""Check local radar inputs. Network is opt-in and never used for matches."""

import hashlib
import json
import urllib.request
from pathlib import Path
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
WEB = ROOT / "web"
VERSION = "2000952"
URL = f"https://github.com/pnxenopoulos/awpy-data/releases/download/{VERSION}/"
CHECKSUMS = {
    "images.zip": "04e758cfa9ff1876145b375bf0cc3ce06c45fafd7d9ea23ff6afe81700e02feb",
    "callouts.json": "d5d1b055e2d8be0c4f12fa25199d3e20032346ddd2f2e8f00a4968813d249d75",
    "map_data.json": "a5b5a86e49ccbac870c37892d8c94e985154a397c5c8c0bbe1e24d15b498f3c7",
}
SAMPLE = "321cfe8bd30501f9040a9ae0cfaca900b6db1cc6cc6ab026f56b86a5b3e20ddc"


def prepare(download=False):
    DATA.mkdir(exist_ok=True)
    for name, expected in CHECKSUMS.items():
        path = DATA / name
        if not path.exists() and download:
            with urllib.request.urlopen(URL + name, timeout=90) as response:
                blob = response.read(10_000_000)
            if hashlib.sha256(blob).hexdigest() != expected:
                raise ValueError(f"{name} 校验失败")
            path.write_bytes(blob)
        if not path.exists() or hashlib.sha256(path.read_bytes()).hexdigest() != expected:
            raise ValueError(f"缺失或校验失败 {name}，请检查素材后运行 python -m lab.assets")
    with ZipFile(DATA / "images.zip") as z:
        (WEB / "mirage.png").write_bytes(z.read("radars/de_mirage.png"))
    return json.loads((DATA / "map_data.json").read_bytes())["de_mirage"]


if __name__ == "__main__":
    print(prepare(download=True))
