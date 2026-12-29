"""Verify CT defensive defaults, off-meta plays, branch cards, economy scans and UI."""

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
        page.screenshot(path=str(out / ("ct-" + name + ".png")))

    page.wait_for_function(
        "page==='learn' && Radar.image.naturalWidth===1024 && $('#syncMap').view?.players"
    )

    # 1. CTRoutes determinism, win/plant-site invariance, and all 15 CT lessons / 51 throws.
    assert ev("""()=>{
        const full = CTRoutes.scan(series, 'full');
        const all = CTRoutes.scan(series, 'all');
        const pistol = CTRoutes.scan(series, 'pistol');
        const nonfull = CTRoutes.scan(series, 'nonfull');
        if (full.rows.length !== 83 || all.rows.length !== 189 || pistol.rows.length !== 18 || nonfull.rows.length !== 106)
            return false;
        if (CTRoutes.scan([]).rows.length !== 0) return false;

        // Win and plant-site invariance.
        const r7 = full.rows.find(x => Field.info(x.m).id === 2394983 && x.r.n === 7);
        const r8 = full.rows.find(x => Field.info(x.m).id === 2394983 && x.r.n === 8);
        const r15 = all.rows.find(x => Field.info(x.m).id === 2394983 && x.r.n === 15);
        const r21 = full.rows.find(x => Field.info(x.m).id === 2393240 && x.r.n === 21);
        if (!r7 || !r8 || !r15 || !r21) return false;

        const altered = {
            ...r7.r,
            win: r7.r.win === 'T' ? 'CT' : 'T',
            plant: r7.r.plant ? { ...r7.r.plant, site: 'unknown' } : null,
        };
        if (JSON.stringify(CTRoutes.inspect(r7.m, r7.r)) !== JSON.stringify(CTRoutes.inspect(r7.m, altered)))
            return false;

        // Check representative real CT patterns.
        if (!r15.formation.includes('5-0-0') || !r15.hits.stack || !r15.hits.a_push) return false;
        if (!r8.hits.under || r8.hits.under.facts.length < 2) return false;
        if (!r21.hits.b2_push || r21.hits.b2_push.facts.length < 2) return false;
        if (!r7.hits.mid_util) return false;

        // Verify all 15 CT lessons compile and every throw resolves to a real grenade + sustained arrival.
        const baseCT = Lessons.available(series).filter(c => c.side === 'CT');
        const ctVars = Lessons.ctVariants(series);
        const ctAll = [...baseCT, ...ctVars];
        if (baseCT.length !== 1 || ctVars.length !== 14 || ctAll.length !== 15) return false;
        if (Lessons.ctVariants([]).length !== 0) return false;
        let throws = 0;
        for (const c of ctAll) {
            const groups = Coordination.compile(c);
            if (!groups.length) return false;
            for (const g of groups) {
                for (const item of g.items) {
                    if (!c.r.grenades.includes(item.g) || item.g.i < 5) return false;
                    if (!c.r.players[item.actor].visits.some(
                        v => v.t === item.at && v.end - v.t >= 32 && c.m.zones[v.zone] === item.target
                    )) return false;
                    throws++;
                }
            }
        }
        return throws === 51;
    }""")

    # 2. Direct T/CT switcher in header bar + grouped course menu (with 8 CT quick themes) + More dropdown.
    assert q("#sideSwitch [data-side-jump='T']").get_attribute("aria-pressed") == "true"
    shot("layout-t-1440")
    q("#morePages").click()
    assert q("#extraPages").is_visible()
    assert q("#extraPages small").count() == 4
    shot("layout-more")
    page.keyboard.press("Escape")
    q("#guideMenu").click()
    assert q(".courseGroup").count() == 2
    assert q("[data-ct-quick]").count() == 8
    shot("layout-menu")

    # Click a CT theme shortcut directly inside the course menu (手枪局 -> Vitality R1).
    q('[data-ct-quick="手枪局"]').click()
    assert "CT 防守" in q(".studyHeading h1").inner_text()
    assert "Vitality" in q(".guideGame").inner_text() and "R1" in q(".guideGame").inner_text()
    assert q("#sideSwitch [data-side-jump='CT']").get_attribute("aria-pressed") == "true"
    assert q("#ctChoices").is_visible()
    assert "15 种防法" in q("#ctBrowse").inner_text()

    # Verify medium viewport (960x760, where old single-row bar clipped) has zero clipped buttons.
    page.set_viewport_size({"width": 960, "height": 760})
    page.wait_for_timeout(100)
    assert ev("""()=>{
        const check = sel => $$(sel).every(el => {
            const r = el.getBoundingClientRect();
            return r.width > 0 && r.left >= 0 && r.right <= innerWidth + 1;
        });
        return document.documentElement.scrollWidth <= innerWidth &&
            check('.studyTop button') && check('.studySub button');
    }""")
    shot("layout-ct-960")
    q("#sideSwitch [data-side-jump='T']").click()
    assert ev("""()=>{
        const check = sel => $$(sel).every(el => {
            const r = el.getBoundingClientRect();
            return r.width > 0 && r.left >= 0 && r.right <= innerWidth + 1;
        });
        return document.documentElement.scrollWidth <= innerWidth &&
            check('.studyTop button') && check('.studySub button');
    }""")
    shot("layout-t-960")
    page.set_viewport_size({"width": 1440, "height": 900})
    q("#sideSwitch [data-side-jump='CT']").click()

    q("#ctBrowse").click()
    assert q("[data-ct-pick]").count() == 15
    assert ev("()=>$$('.midCard').every(el=>el.scrollHeight<=el.clientHeight+1)")
    q('[data-ct-filter="手枪局"]').click()
    assert q("[data-ct-pick]").count() == 2
    q('[data-ct-filter=""]').click()
    q('[data-ct-pick="3"]').hover()
    assert "ropz" in q("#midKey").inner_text()
    shot("gallery")

    # 3. Check CT branches tab (4 groups, 14 cards).
    q("#ctBranches").click()
    assert q(".branchGroup").count() == 4
    assert q(".branchCard").count() == 14
    shot("branches")

    # 4. Check CT raw records (83 full -> 189 all -> 18 pistol) & CT phase inspection.
    q("#ctData").click()
    assert q("[data-ct-record]").count() == 83
    q('[data-ct-filter="under"]').click()
    assert q("[data-ct-record]").count() == 29
    q("#ctEco").select_option("all")
    assert q("[data-ct-record]").count() == 189
    q("#ctEco").select_option("pistol")
    assert q("[data-ct-record]").count() == 18
    q("#ctEco").select_option("nonfull")
    assert q("[data-ct-record]").count() == 106
    q(".midRawRow").filter(has_text="MOUZ · R15").filter(has_text="Vitality").locator("[data-ct-inspect]").click()
    assert "5-0-0" in q("#midIntro").inner_text()
    assert q(".midPhaseCard").count() >= 3
    q(".midPhaseCard").nth(1).locator(".ctxMore summary").click()
    shot("inspect")
    q("#ctBackRaw").click()

    # 5. Open a curated CT off-meta play (Vitality R8 dual underpass) and test preview + utility + "看变化".
    q("#ctSelected").click()
    q('[data-ct-pick="3"]').click()
    assert "Vitality" in q(".guideGame").inner_text() and "R8" in q(".guideGame").inner_text()
    assert q("#syncClock").inner_text() == "1:55.00"
    assert ev("$('#syncMap').view.preview?.length === 5")
    shot("replay")

    # Click a CT grenade and verify 3 moments + return.
    q('[data-sync-item="1"]').click()
    assert q("#syncReturn").is_visible()
    q("#syncReturn").click()
    assert q("#syncClock").inner_text() == "1:55.00"

    # Click "看变化" on CT stage.
    q('[data-moment="1"]').click()
    q("#syncWhy").click()
    assert q("#modal .tacticBox").is_visible()
    q("#modal .ctxMore summary").click()
    assert "全局视角 T 位置" in q("#modal .ctxGlobal").inner_text()
    q("#close").click()

    # Verify all 15 CT plays open cleanly and switch to guided mode without warnings.
    assert ev("""()=>{
        const ctAll = [...Lessons.available(series).filter(c => c.side === 'CT'), ...Lessons.ctVariants(series)];
        for (const [j, c] of ctAll.entries()) {
            $('#ctBrowse').click();
            const el = document.querySelector('[data-ct-time="' + j + '"]');
            const time = el.querySelector('time').textContent;
            el.click();
            if (!$('#syncMap').view || $('#syncBoard').hidden || Learn.source() !== c.m ||
                $('#syncMap').view.round !== c.r.n || $('#syncClock').textContent !== time)
                return false;
            $('#guideMode').click();
            if ($$('[data-stage-key]').length !== c.stages.length) return false;
            $('#syncMode').click();
        }
        return true;
    }""")

    # 6. Responsive checks on desktop and mobile widths.
    for w, h in [(1280, 720), (1024, 768), (390, 844), (360, 800)]:
        page.set_viewport_size({"width": w, "height": h})
        page.wait_for_timeout(80)
        assert ev("document.documentElement.scrollWidth <= innerWidth")
        if w > 900:
            assert ev("document.body.scrollHeight <= innerHeight")
        q("#ctBrowse").click()
        assert ev("$('#midGrid').scrollWidth <= $('#midGrid').clientWidth + 1")
        if w == 390:
            shot("gallery-390")
        q("#ctBranches").click()
        assert ev("$('#midGrid').scrollWidth <= $('#midGrid').clientWidth + 1")
        q("#ctData").click()
        assert ev("$('#midGrid').scrollWidth <= $('#midGrid').clientWidth + 1")
        q("#close").click()

    assert not errors, errors
    browser.close()
    print("Verified 15 CT plays (51 throws), 4 branch groups (14 cards), 83 full / 189 all CT records, and responsive layouts")
