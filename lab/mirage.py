"""Mirage callout names and a small reviewed overlay for radar version 2000952.
The supplied volumes remain the source of record. Preserve raw ids for the UI.
"""

# label, short alias, radar annotation anchor (1024 px, not a lookup coordinate).
NAMES = {
    "Scaffolding": ("A2阳台", "A二楼外", 654, 750),
    "Apartments": ("B二楼", "B2", 315, 187),
    "House": ("电视房", "匪二楼", 692, 177),
    "SideAlley": ("侧道", "匪家侧道", 702, 292),
    "Ladder": ("小黑屋", "梯子房", 410, 373),
    "BackAlley": ("B后巷", "后巷", 536, 224),
    "Jungle": ("丛林", "Jungle", 423, 615),
    "CTSpawn": ("警家", "CT家", 326, 702),
    "TRamp": ("A1", "A坡", 712, 659),
    "TSpawn": ("匪家", "T家", 895, 373),
    "TopofMid": ("匪口", "中路远端", 694, 394),
    "Catwalk": ("B小", "猫道", 485, 398),
    "Middle": ("中路", "Mid", 566, 477),
    "BombsiteA": ("A点", "A包点", 551, 774),
    "SnipersNest": ("VIP", "中路窗口", 404, 479),
    "Truck": ("白车", "Van", 189, 194),
    "BombsiteB": ("B点", "B包点", 238, 289),
    "PalaceInterior": ("A二楼", "A2", 785, 773),
    "PalaceAlley": ("A1外", "A外", 796, 568),
    "Stairs": ("跳台", "A楼梯", 546, 634),
    "Connector": ("拱门", "连接", 513, 552),
    "Underpass": ("下水道", "地道", 451, 254),
    "Shop": ("超市", "市场", 246, 458),
}
DETAILS = [
    ("警亭", "售票亭", 453, 814),
    ("A2楼下", "二楼下", 644, 737),
    ("VIP下", "窗下", 450, 477),
    ("拱门口", "上拱门", 503, 608),
    ("B小双拱", "B小柱子", 387, 296),
    ("B沙发", "B长椅", 141, 280),
    ("沙袋", "中路箱", 705, 474),
    ("匪跳", "A1箱", 626, 656),
]


def refine(raw, x, y, z):
    # Corners are intentionally conservative. In particular B short and underpass
    # share the same XY footprint, as do A balcony and its lower floor.
    u, v = (x + 3230) / 5, (1713 - y) / 5
    if raw in ("", "警家") and 422 <= u < 490 and 782 <= v < 855 and -190 <= z <= -30:
        return "警亭"
    if raw in ("", "A点") and 635 <= u < 670 and 712 <= v < 780 and -190 <= z < -88:
        return "A2楼下"
    if raw in ("", "中路") and 424 <= u < 458 and 446 <= v < 504 and -300 < z < -212:
        return "VIP下"
    if raw in ("", "A点") and 484 <= u < 538 and 592 <= v < 630 and -200 <= z <= -90:
        return "拱门口"
    if raw in ("", "B点", "B小") and 341 <= u < 456 and 275 <= v < 326 and -197 <= z <= -60:
        return "B小双拱"
    if raw == "B点" and 108 <= u < 164 and 232 <= v <= 323:
        return "B沙发"
    if raw == "匪口" and 676 <= u < 743 and 446 <= v < 510:
        return "沙袋"
    if raw == "A点" and 608 <= u < 654 and 622 <= v < 685:
        return "匪跳"
    if not raw:
        if 676 <= u < 732 and 260 <= v < 345 and -280 <= z <= -144:
            return "侧道"
        if 252 <= u < 385 and 162 <= v < 205 and -76 <= z <= 16:
            return "B二楼"
        if 416 <= u < 431 and 427 <= v < 575 and -185 <= z <= -105:
            return "VIP"
        if 635 <= u < 670 and 780 <= v < 817 and -76 <= z <= 16:
            return "A二楼"
        if 536 <= u < 546 and 522 <= v < 582 and -185 <= z <= -130:
            return "拱门"
    return raw
