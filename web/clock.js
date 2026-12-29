"use strict";
// Convert only for display. Sampling, comparisons, exports of ticks and time intervals stay in Demo time.
const MatchClock = (() => {
  const limit = 115,
    planted = 40;
  function format(left, precise = false) {
    const value = Math.max(0, left);
    const cs = precise ? Math.round(value * 100) : Math.ceil(value) * 100;
    const two = (n) => String(n).padStart(2, "0");
    return (
      Math.floor(cs / 6000) + ":" + two(Math.floor(cs / 100) % 60) + (precise ? "." + two(cs % 100) : "")
    );
  }
  function roundTime(elapsed, precise = false) {
    return elapsed < 0 ? "冻结期" : format(limit - elapsed, precise);
  }
  function at(t, r, precise = false) {
    return r.plant && t >= r.plant.t
      ? "包 " + format(planted - (t - r.plant.t) / 64, precise)
      : roundTime((t - r.a) / 64, precise);
  }
  // Older hand-authored Mirage notes store a handful of absolute offsets in
  // prose. Only convert those known phrases. Preserve durations and source files.
  function archiveNote(note) {
    return note
      .replace("41 至 47 秒内", "1:14 至 1:08 之间")
      .replace(
        /(17\.61|10\.8|31|33|37|40|43|46|50|56|58|64|72|74) 秒(?=拾包|补闪|重新拾包|先给闪|投VIP烟|给第一颗闪|左右续VIP烟|首减员|拾取|给丛林火|开始烟火闪|走 B 小|给拱门烟)/g,
        (_, sec) => roundTime(+sec, sec.includes(".")),
      );
  }
  return { at, round: roundTime, archiveNote };
})();
