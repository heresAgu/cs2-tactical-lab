"""Verify tactical phase recognition, causal pre-transition context, and UI links."""

from pathlib import Path

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
out = root / "test-output"
out.mkdir(exist_ok=True)

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome", headless=True)
    page = browser.new_page(viewport={"width": 1440, "height": 900})
    errors = []
    page.on("pageerror", lambda ex: errors.append(str(ex)))
    page.on("console", lambda m: errors.append(m.text) if m.type in ("warning", "error") else None)
    page.on("request", lambda r: errors.append(r.url) if not r.url.startswith("file:") else None)
    page.set_default_timeout(5000)
    page.goto((root / "web/index.html").as_uri(), timeout=60000)
    ev = page.evaluate
    q = page.locator

    def shot(name):
        page.wait_for_timeout(160)
        page.screenshot(path=str(out / ("tactics-" + name + ".png")))

    page.wait_for_function(
        "page==='learn' && Radar.image.naturalWidth===1024 && $('#syncMap').view?.players"
    )

    # 1. Determinism, strict causality, no future/outcome leakage, and boundary counterexamples.
    assert ev("""()=>{
        const scan = MidRoutes.scan(series);
        if (scan.rows.length !== 28) return false;
        const mouz7 = scan.rows.find(x => Field.info(x.m).id === 2394983 && x.r.n === 7);
        const vit20 = scan.rows.find(x => Field.info(x.m).id === 2394983 && x.r.n === 20);
        if (!mouz7 || !vit20) return false;

        // Deterministic output on repeated calls.
        const p1 = Tactics.phases(mouz7.m, mouz7.r, mouz7.members);
        const p2 = Tactics.phases(mouz7.m, mouz7.r, mouz7.members);
        if (JSON.stringify(p1) !== JSON.stringify(p2)) return false;

        // Changing outcome / plant site must not alter phases or context.
        const altered = {
            ...mouz7.r,
            win: mouz7.r.win === 'T' ? 'CT' : 'T',
            plant: mouz7.r.plant ? { ...mouz7.r.plant, site: 'unknown' } : null,
        };
        const pAltered = Tactics.phases(mouz7.m, altered);
        if (JSON.stringify(p1) !== JSON.stringify(pAltered)) return false;

        // MOUZ R7 should recognize approach, hold, retreat, reenter, split.
        const keys = p1.map(x => x.key);
        for (const need of ['approach', 'hold', 'retreat_top', 'reenter', 'split']) {
            if (!keys.includes(need)) return false;
        }
        const retreat = p1.find(x => x.key === 'retreat_top');
        if (!retreat.context.hasSignals || retreat.context.snapshot.alive.text !== '5v5') return false;
        if (!retreat.context.signals.some(s => s.kind === 'opp_util' && s.text.includes('中路'))) return false;
        if (!retreat.context.signals.some(s => s.kind === 'smoke_fade' && s.text.includes('VIP'))) return false;

        // Strict causality: adding a future kill & grenade at t+1 must not leak into context(t).
        const probeT = retreat.t;
        const withFuture = {
            ...mouz7.r,
            events: [...mouz7.r.events, { k: 'kill', t: probeT + 1, i: 5, v: 0, w: 'awp', hs: true }],
            grenades: [...mouz7.r.grenades, {
                t: probeT + 1, hit: probeT + 1, until: probeT + 500,
                i: 5, kind: 'smoke', method: 'event', zone: mouz7.m.zones.indexOf('中路'), path: []
            }],
        };
        const cBefore = Tactics.context(mouz7.m, mouz7.r, probeT, { side: 'T', zones: ['中路'] });
        const cFuture = Tactics.context(mouz7.m, withFuture, probeT, { side: 'T', zones: ['中路'] });
        if (JSON.stringify(cBefore) !== JSON.stringify(cFuture)) return false;

        // Counterexample: no events/utility in window, only global CT present -> must report no clear trigger!
        const quietRound = {
            ...mouz7.r,
            events: [],
            grenades: [
                // Unverified method must be ignored.
                { t: probeT - 64, hit: probeT - 32, until: probeT + 200, i: 5, kind: 'smoke', method: 'unverified', zone: mouz7.m.zones.indexOf('中路'), path: [] },
                // Distant non-mid zone must be ignored for mid scope.
                { t: probeT - 64, hit: probeT - 32, until: probeT + 200, i: 5, kind: 'smoke', method: 'event', zone: mouz7.m.zones.indexOf('B点'), path: [] },
            ],
        };
        const cQuiet = Tactics.context(mouz7.m, quietRound, probeT, { side: 'T', zones: ['中路'] });
        if (cQuiet.hasSignals || cQuiet.signals.length !== 0) return false;
        if (!cQuiet.headline.includes('未观察到明确触发事件')) return false;
        if (cQuiet.globalOpp.length === 0) return false; // CT still shown separately as global truth.

        // Counterexample: freeze-end tick should mark opening, not missing trigger.
        const cOpen = Tactics.context(mouz7.m, mouz7.r, mouz7.r.a, { side: 'T' });
        if (!cOpen.opening || cOpen.hasSignals || cOpen.headline.includes('未观察到明确触发事件')) return false;

        // Real quiet case: Spirit 2393240 R17 split has no clear pre-trigger in 10s window.
        const spirit17 = scan.rows.find(x => Field.info(x.m).id === 2393240 && x.r.n === 17);
        const pSp17 = spirit17 && Tactics.phases(spirit17.m, spirit17.r, spirit17.members);
        const spSplit = pSp17 && pSp17.find(x => x.key === 'split');
        if (!spSplit || spSplit.context.hasSignals || !spSplit.context.headline.includes('未观察到明确触发事件')) return false;

        // Real loss-before-retreat case: Vitality R20 underpass entry occurs 4.7s after flameZ falls.
        const pVit = Tactics.phases(vit20.m, vit20.r, vit20.members);
        const vitTunnel = pVit.find(x => x.key === 'retreat_tunnel');
        if (!vitTunnel || !vitTunnel.context.signals.some(s => s.kind === 'loss' && s.text.includes('flameZ'))) return false;

        // Counterexample: <2 mid participants returns empty phase array.
        const soloRound = { ...mouz7.r, players: mouz7.r.players.map((p, idx) => idx === 0 ? p : { ...p, visits: [] }) };
        if (Tactics.phases(mouz7.m, soloRound).length !== 0) return false;

        // Verify all 28 rows produce valid chronological phases with causal signals.
        for (const row of scan.rows) {
            const phs = Tactics.phases(row.m, row.r, row.members);
            if (!phs.length) return false;
            const end = Math.min(row.r.b, row.r.plant?.t ?? row.r.b);
            let prevT = row.r.a;
            for (const ph of phs) {
                if (ph.t < prevT || ph.t > end) return false;
                prevT = ph.t;
                for (const s of ph.context.signals) {
                    if (s.t > ph.t || s.actor < 0 || s.actor >= 10) return false;
                }
            }
        }

        // Similar opening comparison for MOUZ R7 (3 top) includes MongolZ R5 or NAVI R12.
        const peers = Tactics.similar(mouz7, scan.rows, 4);
        const peerIds = peers.map(p => Field.info(p.row.m).id + '/' + p.row.r.n);
        return peerIds.includes('2394979/5') && peerIds.includes('2394991/12');
    }""")

    # 2. SyncBoard "看变化" button on MOUZ R7 (retreat stage) + evidence click jumps accurately.
    q("#midBrowse").click()
    q('[data-mid-time="6"]').click()  # MOUZ R7 "退回匪口"
    assert "MOUZ" in q(".guideGame").inner_text() and "R7" in q(".guideGame").inner_text()
    assert q("#syncWhy").is_visible()
    q("#syncWhy").click()
    assert q("#modal .tacticBox").is_visible()
    assert not q("#modal .ctxMore").evaluate("el => el.open")  # Compact by default.
    q("#modal .ctxMore summary").click()
    assert q("#modal .ctxMore").evaluate("el => el.open")
    assert q("#modal .ctxList button").count() >= 2
    assert "全局视角 CT 位置" in q("#modal .ctxGlobal").inner_text()
    assert q("#modal .ctxSimilar").is_visible()
    shot("sync-why")
    first_ctx = q("#modal .ctxList button").first
    target_tick = int(first_ctx.get_attribute("data-ctx-tick"))
    first_ctx.click()
    assert not q("#modal").is_visible()
    assert int(q("#syncSeek").input_value()) == target_tick

    # Verify "#syncWhy" hides in single-grenade detail view and returns in full view.
    q('[data-sync-item="0"]').click()
    assert not q("#syncWhy").is_visible()
    q("#syncReturn").click()
    assert q("#syncWhy").is_visible()

    # 3. Guided mode "为什么这样走" includes verifiable pre-transition context.
    q("#guideMode").click()
    q('[data-stage-key="1"]').click()  # 退回匪口
    q("#guideWhy").click()
    assert q("#modal .tacticBox").is_visible()
    q("#modal .ctxMore summary").click()
    assert q("#modal .ctxList button").count() >= 1
    shot("guide-why")
    q("#close").click()

    # 4. Raw 28 rounds -> "阶段分析" automatic timeline, similar-opening switch & review jump.
    q("#midBrowse").click()
    q("#midData").click()
    assert q("[data-mid-inspect]").count() == 28
    q(".midRawRow").filter(has_text="MOUZ · R7").filter(has_text="Vitality").locator("[data-mid-inspect]").click()
    assert q(".midPhaseCard").count() >= 4
    assert q(".midPeerRow button").count() >= 2
    q(".midPhaseCard").nth(2).locator(".ctxMore summary").click()
    shot("mid-inspect")

    # Switch to a similar opening round inside the inspector.
    q(".midPeerRow button").first.click()
    assert q(".midPhaseCard").count() >= 2

    # Jump to review at exact phase tick & player.
    jump_btn = q("[data-phase-jump]").nth(1)
    want_tick = int(jump_btn.get_attribute("data-phase-jump"))
    want_actor = int(jump_btn.get_attribute("data-phase-actor"))
    jump_btn.click()
    assert ev("([t,i]) => page==='review' && tick===t && opt.focus===i", [want_tick, want_actor])

    # 5. All-259-round roundPhases causality & Review page phase breakdown (T / CT toggle).
    assert ev("""()=>{
        let count = 0;
        for (const m of series) {
            for (const r of m.rounds) {
                count++;
                for (const side of ['T', 'CT']) {
                    const phs = Tactics.roundPhases(m, r, side);
                    if (!phs.length) return false;
                    let prev = r.a;
                    for (const ph of phs) {
                        if (ph.t < prev || ph.t > r.b) return false;
                        prev = ph.t;
                    }
                }
            }
        }
        // Check win invariance on non-curated round 2394983 R7.
        const m7 = series.find(x => Field.info(x)?.id === 2394983);
        const r7 = m7.rounds.find(x => x.n === 7);
        const a = Tactics.roundPhases(m7, r7, 'T');
        const b = Tactics.roundPhases(m7, { ...r7, win: r7.win === 'T' ? 'CT' : 'T' }, 'T');
        if (JSON.stringify(a) !== JSON.stringify(b)) return false;
        if (!a.some(p => p.key === 'retreat_top') || !a.some(p => p.key === 'reenter')) return false;
        // Economy-scoped mid scan supports pistol/all while default stays 28 full-buy.
        const allEco = MidRoutes.scan(series, 'all');
        const pistol = MidRoutes.scan(series, 'pistol');
        return count === 259 && allEco.rows.length > 28 && pistol.rows.length >= 1;
    }""")

    # 6. Branch cards (3 groups, 10 cards, CT counterplay) & economy filter UI.
    q('[data-page="learn"]').click()
    q("#midBrowse").click()
    q("#midBranches").click()
    assert q(".branchGroup").count() == 3
    assert q(".branchCard").count() == 10
    shot("branches")
    q('[data-mid-filter="CT"]').click()
    assert q(".branchGroup").count() == 1
    assert q(".branchCard").count() == 3
    # Click CT lesson branch ("Spirit R20 CT 防守") -> opens CT lesson directly at change tick!
    q("[data-branch-lesson]").first.click()
    assert "CT 防守" in q(".studyHeading h1").inner_text()
    assert q("#syncClock").inner_text() == "1:30.50"

    # Switch back to mid course to check economy dropdown in raw tab.
    q("#guideMenu").click()
    q('[data-course-key="0"]').click()
    q("#midBrowse").click()
    q("#midData").click()
    assert q("[data-mid-record]").count() == 28
    q("#midEco").select_option("all")
    assert q("[data-mid-record]").count() > 28
    q("#midEco").select_option("full")
    assert q("[data-mid-record]").count() == 28
    q("#close").click()

    # 7. Review page: automatic phases + T/CT toggle + pre-transition context evidence jump.
    ev("""()=>{
        const m7 = series.find(x => Field.info(x)?.id === 2394983);
        const r7 = m7.rounds.find(x => x.n === 7);
        seeRecord(m7, r7, r7.a, null);
    }""")
    assert q(".phase b", has_text="退回匪口").count() == 1
    assert q(".phase b", has_text="回撤再进").count() == 1
    q(".phase", has=q("b", has_text="退回匪口")).click()
    assert q("#phaseContext .tacticBox").is_visible()
    q("#phaseContext .ctxMore summary").click()
    assert q("#phaseContext .ctxList button").count() >= 2
    shot("review-phases")
    rev_ev = q("#phaseContext .ctxList button").first
    rev_tick = int(rev_ev.get_attribute("data-ctx-tick"))
    rev_ev.click()
    assert ev("t => tick === t", rev_tick)
    q('[data-phase-side="CT"]').click()
    assert q('[data-phase-side="CT"]').get_attribute("aria-pressed") == "true"
    assert q(".phase").count() >= 3

    # 8. Responsive layout check at desktop and mobile widths.
    q('[data-page="learn"]').click()
    for w, h in [(1280, 720), (390, 844), (360, 800)]:
        page.set_viewport_size({"width": w, "height": h})
        page.wait_for_timeout(80)
        assert ev("document.documentElement.scrollWidth <= innerWidth")
        if w > 900:
            assert ev("document.body.scrollHeight <= innerHeight")
        q("#midBrowse").click()
        q("#midBranches").click()
        assert ev("$('#midGrid').scrollWidth <= $('#midGrid').clientWidth + 1")
        if w == 390:
            shot("branches-390")
        q("#midData").click()
        assert ev("$('#midGrid').scrollWidth <= $('#midGrid').clientWidth + 1")
        q(".midRawRow").filter(has_text="MOUZ · R7").filter(has_text="Vitality").locator("[data-mid-inspect]").click()
        assert ev("$('#midGrid').scrollWidth <= $('#midGrid').clientWidth + 1")
        if w == 390:
            shot("mid-inspect-390")
        q("#close").click()

    assert not errors, errors
    browser.close()
    print(
        "Verified Tactics causality, 259-round T/CT phases, 3 branch groups, economy filter, and UI jumps"
    )
