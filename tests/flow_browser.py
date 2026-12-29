"""Check continuous playback, route variants, map precision and returning from a detail."""

from pathlib import Path

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
out = root / "test-output"
out.mkdir(exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome", headless=True)
    page = browser.new_page(viewport={"width": 1440, "height": 900})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type in ("warning", "error") else None)
    page.on("request", lambda r: errors.append(r.url) if not r.url.startswith("file:") else None)
    page.set_default_timeout(5000)
    page.goto((root / "web/index.html").as_uri(), timeout=60000)
    q = page.locator
    ev = page.evaluate
    page.wait_for_function(
        "page==='learn'&&Radar.image.naturalWidth===1024&&$('#syncMap').view?.players"
    )

    def shot(name):
        page.screenshot(path=str(out / f"flow-{name}.png"), full_page=True)

    def at(seconds):
        ev(
            """s=>{const el=$('#syncSeek');el.value=+el.min+s*64;el.dispatchEvent(new Event('input'));}""",
            seconds,
        )

    assert q("#syncClock").inner_text() == "1:55.00"
    assert q("[data-variant]").all_inner_texts() == ["2 人", "3 人", "4 人", "3 + 1 下水道"]
    assert ev("""()=>{
        const [base]=Lessons.available(series), all=[base,...Lessons.variants(series)];
        if(all.length!==12 || Lessons.variants([]).length)return false;
        if(all.some(c=>!Field.accepts(c.m,10)||c.r.buy.T!=='full'||c.r.buy.CT!=='full'))return false;
        return all.map(c=>[c.id,c.n,c.lanes.top,c.lanes.under, (c.previewEnd-c.r.a)/c.m.hz]);
    }""") == [
        [2394979, 18, [0, 2], [], 19.875],
        [2394979, 5, [0, 1, 2], [], 23.125],
        [2394991, 20, [0, 1, 2, 3], [], 28],
        [2394979, 19, [0, 1, 4], [2], 31.75],
        [2395002, 10, [0, 3], [], 26.5],
        [2395001, 11, [1, 3], [], 33.875],
        [2394983, 7, [2, 3, 4], [], 25.328125],
        [2394991, 12, [0, 2, 3], [], 14.75],
        [2395001, 20, [0, 3], [1], 44.625],
        [2395001, 5, [0, 1, 2, 4], [], 36.625],
        [2393238, 6, [0, 2, 3, 4], [], 46.625],
        [2393240, 9, [0, 3, 4], [2], 32.375],
    ]
    shot("start")

    # Feed the real player clock a timestamp just past each stage boundary.
    # No seeks or extra play clicks between freeze end and the end of the round.
    assert ev("""()=>{
        const courses=[...Lessons.available(series),...Lessons.variants(series)];
        for(const [i,c] of courses.entries()){
            $('#guideMenu').click();
            $$('[data-course-key]')[i<6?i:0].click();
            if(i>=6&&i<9)$$('[data-variant]')[i-5].click();
            if(i>=9){
              $('#midBrowse').click();
              document.querySelector('[data-mid-pick="'+(i-5)+'"]').click();
            }
            const seek=$('#syncSeek'),map=$('#syncMap'), {r,m}=c;
            if(+seek.min!==r.a||+seek.max!==r.b||+seek.value!==r.a||map.view.round!==r.n||
              map.view.players.length!==10||map.view.radius>7||map.view.excerpt||
              $('#syncRows [aria-pressed=true]')||!$('#syncReturn').hidden)return false;
            if(c.lanes&&map.view.preview?.length!==5)return false;
            for(const p of map.view.players){
                const a=r.frames[0][p.i+1];
                const angle=-a[3]*Math.PI/180;
                const w=map.clientWidth,h=map.clientHeight,cal=m.calibration;
                const scale=Math.min(w/887,h/773);
                const x=w/2+((a[0]-cal.pos_x)/cal.scale-520)*scale;
                const y=h/2+((cal.pos_y-a[1])/cal.scale-512)*scale;
                if(Math.hypot(x-p.x,y-p.y)>.01||!p.ray||
                    Math.abs(p.ray.x-x-31*Math.cos(angle))>0.01||
                    Math.abs(p.ray.y-y-31*Math.sin(angle))>0.01)return false;
            }
            const orig=window.requestAnimationFrame;
            let pending;
            try{
                window.requestAnimationFrame=cb=>{pending=cb;return 987654;};
                $('#syncPlay').click();
                const start=performance.now();
                for (const s of c.stages){
                    if(!pending)return false;
                    const frame=pending;
                    pending=null;
                    frame(start+1000*(s.from-r.a+1)/m.hz);
                    if(!pending||!$('#syncPlay').innerText.includes('暂停')||
                        !$('#syncMoments [aria-current=step]')?.innerText.includes(s.label)||
                        map.view.preview||map.view.excerpt||+seek.value<s.from)return false;
                }
                pending(start+1000*(r.b-r.a+1)/m.hz);
                if(+seek.value!==r.b||!$('#syncPlay').innerText.includes('重播')||
                    !$('#syncSummary').innerText.includes(winner(r))||
                    $('#syncClock').innerText!==MatchClock.at(r.b,r,true))return false;
            }finally{window.requestAnimationFrame=orig;}
        }
        return true;
    }""")
    # Verify all 87 variant items against their real throws and all 261 event frames.
    assert (
        ev("""()=>{
        let total=0;
        for(const [k,c] of Lessons.variants(series).entries()){
            $('#midBrowse').click();
            document.querySelector('[data-mid-pick="'+(k+1)+'"]').click();
            const groups=Coordination.compile(c), seen=new Set();
            for(const [scope,group] of groups.entries()){
                $$('[data-scope]')[scope].click();
                for(const [j,x] of group.items.entries()){
                    if(!c.r.grenades.includes(x.g)||seen.has(x.g)||!c.r.players[x.actor].visits.some(
                        v=>v.t===x.at && v.end-v.t>=32 && c.m.zones[v.zone]===x.target))return false;
                    seen.add(x.g);
                    $$('[data-sync-item]')[j].click();
                    for(const [slot,t] of [x.g.t,x.g.hit,x.at].entries()){
                        $$('[data-moment]')[slot].click();
                        const view=$('#syncMap').view, state=stateAt(t,c.r);
                        if(view.excerpt.t!==x.g.t||+$('#syncSeek').value!==t||view.preview||
                            $('#syncClock').innerText!==MatchClock.at(t,c.r,true))return false;
                        for(const [i,el] of $$('#syncFive strong').entries()){
                            const p=state[i+1], z=p[4]?c.m.zones[p[10]]:'出局';
                            if(el.textContent!==(z==='未标区'?'图示位置':z))return false;
                        }
                    }
                    total++;
                    $('#syncReturn').click();
                    if(+$('#syncSeek').value!==c.r.a||!$('#syncMap').view.preview)return false;
                }
            }
        }
        return total;
    }""")
        == 87
    )
    q('[data-variant="2"]').click()
    q('[data-variant="3"]').click()
    assert q('#syncFive [data-lane="下水道"] b').inner_text() == "iM"
    assert q('#syncFive [data-lane="匪口"]').count() == 3
    shot("preview")

    def drag_timeline(fraction, playing):
        bar = q("#syncSeek").bounding_box()
        x, y = bar["x"], bar["y"] + bar["height"] / 2
        page.mouse.move(x + bar["width"] * 0.05, y)
        page.mouse.down()
        page.mouse.move(x + bar["width"] * fraction, y, steps=4)
        held = int(q("#syncSeek").input_value())
        page.wait_for_timeout(100)
        assert int(q("#syncSeek").input_value()) == held
        assert ev("""()=>{const el=$('#syncSeek');
            return $('#syncCurrent').innerText===$('#syncClock').innerText &&
                $('#syncCurrent').innerText===el.getAttribute('aria-valuetext') &&
                Math.abs((el.value-el.min)/(el.max-el.min)-parseFloat(el.style.getPropertyValue('--pct'))/100)<0.001;
        }""")
        page.mouse.up()
        if playing:
            page.wait_for_function("t=>+$('#syncSeek').value>t", arg=held)
            assert "暂停" in q("#syncPlay").inner_text()
        else:
            page.wait_for_timeout(120)
            assert int(q("#syncSeek").input_value()) == held

    # Screenshot case: a paused seek and a live seek in NAVI R19.
    drag_timeline(0.12, False)
    assert q("#syncCurrent").inner_text().startswith("1:47")
    assert q("#syncTo").inner_text() == "0:47.11"
    q("#syncSeek").press("Space")
    drag_timeline(0.35, True)
    q("#syncSeek").press("Space")
    assert "继续" in q("#syncPlay").inner_text()
    page.locator(".syncBottom").screenshot(path=str(out / "scrub-check.png"))
    q("#syncPlay").click()
    drag_timeline(1, False)
    assert "重播" in q("#syncPlay").inner_text()
    assert q("#syncCurrent").inner_text() == q("#syncTo").inner_text()
    at(30.5)
    assert q("#aliveT").inner_text() == "4" and "已经出局" in q("#syncSummary").inner_text()
    at(31.75)
    assert (
        "1.44 秒" in q("#syncSummary").inner_text()
        and q("#syncFive strong").nth(2).inner_text() == "中路"
    )
    at(28)
    q(".syncScreen [data-view=mid]").click()
    assert ev("$('#syncMap').view.zoom>2")
    shot("focus")
    q('[data-sync-player="2"]').click()
    old = ev("$('#syncMap').view.players.map(p=>[p.i,p.x,p.y])")
    before = q("#syncSeek").input_value()
    assert len(old) == 10 and len(ev("$('#syncMap').view.utility")) >= 3
    q('[data-sync-item="3"]').click()
    assert q("#syncClock").inner_text() == "1:43.33"
    assert ev("$('#syncMap').view.zoom===1&&$('#syncMap').view.excerpt.i===2")
    shot("detail")
    q("#syncPlay").click()
    drag_timeline(0.45, True)
    q("#syncPlay").click()
    drag_timeline(0.25, False)
    q("#syncNext").click()
    q("#syncReturn").click()
    assert before == q("#syncSeek").input_value()
    assert q("#syncUnpin").inner_text().startswith("iM")
    assert old == ev("$('#syncMap').view.players.map(p=>[p.i,p.x,p.y])")
    assert "继续" in q("#syncPlay").inner_text()
    # Dragging the map should not select a different player.
    box = q("#syncMap").bounding_box()
    x, y = box["x"] + 260, box["y"] + 250
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x + 50, y + 20, steps=4)
    page.mouse.up()
    assert q("#syncUnpin").inner_text().startswith("iM")
    assert abs(ev("$('#syncMap').view.players[0].x") - old[0][1] - 50) < 1
    q("#syncUnpin").click()
    q(".syncScreen [data-view=reset]").click()
    q("#expandRound").click()
    assert q("#syncMap").bounding_box()["height"] > box["height"] + 90
    shot("large")
    page.keyboard.press("Escape")
    assert q("#syncRows").is_visible()
    # An actual on-map item can also enter a detail.
    at(12)
    item = ev("""()=>$('#syncMap').view.utility.find(u=>u.i===2&&u.kind==='smoke')""")
    q("#syncMap").click(position={"x": item["x"], "y": item["y"]})
    assert ev("$('#syncMap').view.excerpt?.t") == item["t"]
    q("#syncMode").click()
    assert q("#syncClock").inner_text() == "1:43.00"
    q("#syncPlay").click()
    page.wait_for_timeout(120)
    q('[data-sync-item="0"]').click()
    q("#syncReturn").click()
    assert "暂停" in q("#syncPlay").inner_text()
    q("#syncPlay").click()
    q("#syncSheet").click()
    assert q("[data-job-time]").count() == 25
    q('[data-job-i="2"]').nth(2).click()
    assert q("#syncBoard").is_visible() and q("#syncClock").inner_text() == "1:23.25"
    q("#syncUnpin").click()
    q("#guideMode").click()
    assert ev("$('#guideMap').view.players.every(p=>p.ray)")
    q("#syncMode").click()
    q('[data-variant="0"]').click()
    at(90)
    assert q("#syncCurrent").inner_text().startswith("包 ")
    assert q("#syncClock").inner_text() == q("#syncCurrent").inner_text()
    at(15)
    before = q("#syncSeek").input_value()
    q('[data-scope="1"]').click()
    assert q("#syncSeek").input_value() == before and not q("#syncReturn").is_visible()
    for w, h in [(1280, 720), (1024, 768), (768, 1024), (390, 844), (360, 800)]:
        page.set_viewport_size({"width": w, "height": h})
        page.wait_for_timeout(100)
        assert ev("document.documentElement.scrollWidth<=innerWidth")
        if w > 900:
            assert ev("document.body.scrollHeight<=innerHeight")
        assert ev(
            "$('#syncMap').view.players.every(p=>p.x>=0&&p.y>=0&&p.x<=$('#syncMap').clientWidth&&p.y<=$('#syncMap').clientHeight)"
        )
        shot(str(w))
    q("#guideReview").click()
    assert ev("page==='review' && D.source.id===2394979 && round.n===18 && tick===round.a+960")
    assert not errors, errors
    browser.close()
    print(
        "17 full replays, 12 mid examples, 87 variant items / 261 moments, map and resume checks passed"
    )
