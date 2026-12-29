"""Check the item-linked player snapshots, samples, and offline navigation."""

from pathlib import Path

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
out = root / "test-output"
out.mkdir(exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome", headless=True)
    p = browser.new_page(viewport={"width": 1440, "height": 900})
    errors = []
    p.on("request", lambda req: errors.append(req.url) if not req.url.startswith("file:") else None)
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.set_default_timeout(5000)
    p.goto((root / "web/index.html").as_uri(), timeout=60000)
    q = p.locator
    ev = p.evaluate

    def shot(name):
        p.screenshot(path=str(out / f"sync-{name}.png"), full_page=True)

    def change(k):
        q("#guideMenu").click()
        q(f'[data-course-key="{k}"]').click()

    p.wait_for_function("page==='learn'&&Radar.image.naturalWidth===1024&&$('#syncMap').view")
    assert q("#syncBoard").is_visible() and not q(".guidePlayer").is_visible()
    q('[data-sync-item="5"]').click()
    assert "0.73" in q("#syncSummary").inner_text()
    assert "0.25" in q("#syncSummary").inner_text()
    assert q("#syncClock").inner_text() == "1:39.61"
    assert q("#syncTotals .syncIcon").all_inner_texts() == ["烟 × 3", "闪 × 1", "火 × 1", "雷 × 2"]
    assert q("#syncFive strong").all_inner_texts() == ["匪口", "A二楼", "匪口", "A1外", "A1外"]
    assert ev("""()=>{
        const groups=Lessons.available(series).map(c=>Coordination.compile(c));
        const sel=groups[0][0].items;
        if(sel[5].g.t!==140920||sel[5].g.hit!==141024||sel[5].at!==141071||sel[5].peer.t!==141087)return false;
        if(sel[6].rows||groups[0][1].items.some(x=>x.rows))return false;
        const rows=Coordination.midRounds(series);
        if(rows.length!==5||new Set(rows.map(x=>x.m.sha)).size!==4)return false;
        if(!rows.every(x=>x.r.buy.CT==='full' && x.r.buy.T==='full' && x.members.length>=2 &&
            x.members.every(v=>v.t<=x.limit) && Field.accepts(x.m,10)))return false;
        return sel.slice(0,6).map(x=>x.rows.filter(y=>y.match).length);
    }""") == [5, 4, 1, 2, 2, 2]
    shot("main")
    q("#syncSheet").click()
    assert q("[data-job-time]").count() == 15 and q("[data-job-item]").count() == 7
    assert q(".syncMatrix button.moved").all_inner_texts() == ["沙袋"]
    shot("positions")
    q('[data-job-i="2"][data-job-time="141071"]').click()
    assert "iM" in q("#syncUnpin").inner_text()
    assert q("#syncClock").inner_text() == "1:38.88"
    assert q("#syncFive strong").nth(2).inner_text() == "沙袋"
    q("#syncUnpin").click()
    q("#syncSheet").click()
    q("#matrixCourse").click()
    assert q("[data-job-time]").count() == 25
    shot("stages")
    spot = q('[data-job-i="0"]').nth(2)
    stamp = spot.get_attribute("data-job-time")
    spot.click()
    assert q("#guideSeek").input_value() == stamp
    assert "Aleksib" in q("#guideFollow").inner_text()
    q("#syncMode").click()
    q("#syncPatterns").click()
    assert q("[data-pattern]").count() == 6
    shot("common")
    q('[data-pattern="0"]').click()
    assert q("[data-sync-sample]").count() == 5
    assert "5 / 5" in q(".syncPanel h2").inner_text()
    shot("sources")
    q('[data-sync-sample="0"]').click()
    assert ev(
        "page==='review'&&round.grenades.some(g=>g.t===tick&&g.i===opt.focus&&D.zones[g.zone]==='VIP')"
    )
    q('[data-page="learn"]').click()
    q("#guideRoles").click()
    assert q("[data-route-seat]").count() == 5 and q("[data-duty]").count() == 12
    shot("assignment")
    q('[data-duty="1,0"]').click()
    assert not q("#syncCompare").is_visible()
    assert q("#syncClock").inner_text() == "1:33.88"
    q("#guideRoles").click()
    q('[data-route-seat="1"]').click()
    assert "b1t" in q("#guideTitle").inner_text()
    q("#syncMode").click()
    q('[data-scope="0"]').click()
    q('[data-sync-item="5"]').click()
    q("#syncSpeed").select_option("2")
    q("#syncPlay").click()
    p.wait_for_function("$('#syncPlay').innerText.includes('重播')")
    assert ev("$('#syncSeek').value===$('#syncSeek').max")
    q("#syncNext").click()
    assert "拱门烟" in q("#syncSummary").inner_text()
    assert not q("#syncCompare").is_visible()
    q("#syncNext").click()
    q("#syncPlay").click()
    q("#syncPlay").click()
    paused = q("#syncSeek").input_value()
    p.wait_for_timeout(100)
    assert q("#syncSeek").input_value() == paused
    q("#guideReview").click()
    assert ev("page==='review'&&D.source.id===2394979&&round.n===18&&opt.focus===1")
    assert abs(ev("tick") - int(paused)) < 1
    q('[data-page="learn"]').click()

    # Recheck the DOM at all 132 timestamps using original frames.
    total = 0
    for k, counts in enumerate([[7, 5], [5], [5], [6, 6], [8], [2]]):
        change(k)
        assert q("[data-scope]").count() == len(counts)
        for group_id, count in enumerate(counts):
            q(f'[data-scope="{group_id}"]').click()
            assert q("[data-sync-item]").count() == count
            assert ev(
                """([k,b])=>{
                const c=Lessons.available(series)[k], g=Coordination.compile(c)[b];
                const times=new Set();
                for(const [j,x] of g.items.entries()){
                    if(times.has(x.g.t)||!c.r.grenades.includes(x.g)||!['event','entity','linked'].includes(x.g.method))return false;
                    times.add(x.g.t);
                    if(!c.r.players[x.actor].visits.some(v=>v.t===x.at && v.end-v.t>=32&&c.m.zones[v.zone]===x.target))return false;
                    $$('#syncRows button')[j].click();
                    for(const [idx,t] of [x.g.t,x.g.hit,x.at].entries()){
                        $$('#syncMoments button')[idx].click();
                        const frame=stateAt(t,c.r);
                        if(frame[0]!==t || +$('#syncSeek').value!==t||$('#syncClock').textContent!==stamp(t,c.r))return false;
                        const excerpt=$('#syncMap').view.excerpt;
                        if(excerpt.i!==x.g.i||excerpt.t!==x.g.t||excerpt.hit!==x.g.hit)return false;
                        for(const player of $$('#syncFive button')){
                            const f=frame[+player.dataset.syncPlayer+1];
                            const z=f[4]?c.m.zones[f[10]]:'出局';
                            if(player.querySelector('strong').textContent!==(z==='未标区'?'图示位置':z))return false;
                        }
                    }
                }
                return true;
            }""",
                [k, group_id],
            ), (k, group_id)
            total += count
    assert total == 44
    change(0)
    q('[data-sync-item="5"]').click()
    # Pin a teammate. The current throws from both sides and the selected path remain.
    snapshot = ev("$('#syncMap').view.utility.map(u=>u.t)")
    assert len(snapshot) > 1
    q('[data-sync-player="1"]').click()
    assert snapshot == ev("$('#syncMap').view.utility.map(u=>u.t)")
    assert ev("$('#syncMap').view.excerpt.i===0")
    q("#syncUnpin").click()
    for w, h in [(1280, 720), (1024, 768), (390, 844), (360, 800)]:
        p.set_viewport_size({"width": w, "height": h})
        p.wait_for_timeout(120)
        q('[data-scope="0"]').click()
        assert ev("document.documentElement.scrollWidth<=innerWidth")
        assert q("#syncSheet").is_visible() and q("#syncPatterns").is_visible()
        if w > 900:
            assert ev("document.body.scrollHeight<=innerHeight")
        shot(str(w))
    q("#syncSheet").click()
    q("#matrixCourse").click()
    assert q("[data-job-time]").count() == 25
    q("[data-job-time]").last.click()
    assert q("#guideFollow").is_visible()
    q("#syncMode").click()
    q("#syncPatterns").click()
    q('[data-pattern="5"]').click()
    assert "2 / 5" in q(".syncPanel h2").inner_text()
    q("[data-sync-sample]").filter(has_text="未匹配").first.click()
    assert ev("page==='review' && D.zones[stateAt(tick)[opt.focus+1][10]]==='中路'")
    assert not errors, errors
    browser.close()
    print("44 items, 132 synchronized moments, 660 readings, samples and navigation passed")
