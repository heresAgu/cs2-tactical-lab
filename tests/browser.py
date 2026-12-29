"""Headless browser interaction and layout checks for the verified sample."""

from pathlib import Path

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
out = root / "test-output"
out.mkdir(exist_ok=True)

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome", headless=True)
    page = browser.new_page(viewport={"width": 1440, "height": 900})
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.on(
        "request", lambda req: errors.append(req.url) if not req.url.startswith("file:") else None
    )
    page.set_default_timeout(4000)
    page.goto((root / "web/index.html").as_uri(), timeout=60000)
    assert page.evaluate("page === 'learn'")
    page.locator('[data-page="review"]').click()
    q = page.locator
    ev = page.evaluate

    def tools_page(name):
        q("#morePages").click()
        q(f'[data-page="{name}"]').click()

    page.wait_for_function("Radar.image.naturalWidth===1024 && markers.length===10")
    assert q(".person").count() == 10 and q(".phase").count() == 5
    assert q(".phase p:visible").count() == 1
    assert q('[data-p="3"] .inHand').inner_text() == "闪"
    assert q('[data-p="3"] .reserve').get_attribute("title") == "AK-47"
    assert q('[data-p="3"] .pocket.charged').count() == 4
    assert q('[data-p="3"] .pocket.inUse svg').count() == 1
    assert ev("canvas.view.busy && !canvas.view.labels.some(x=>x.name)")
    # At every throw, choose a different focal player and hide the thrower's
    # teammates. Validate the actual plotted records, including opponent throws.
    assert ev("""() => {
        const c=document.createElement('canvas');
        c.style.cssText='position:absolute;top:0;left:0;width:260px;height:240px;visibility:hidden';
        document.body.appendChild(c);
        let throws=0, blinds=0;
        for(const m of series)for(const r of m.rounds){
            for(const g of r.grenades){
                for(const t of [g.t, Math.min(r.b,g.hit)]){
                    const focus=(g.i+1)%10;
                    Radar.draw(c,r,t,{side:"all",solo:true,focus,utility:true,ray:"off"});
                    if(!c.view.utility.some(u=>u.i===g.i && u.t===g.t && u.kind===g.kind))
                        throw Error("Missing utility R"+r.n+" tick "+t);
                }
                throws++;
            }
            for(const e of r.events.filter(e=>e.k==="blind")){
                const h=HUD.flashAt(r,e.t).get(e.v);
                if(!h || h.end<e.t+e.sec*hz) throw Error("Missing blind R"+r.n+" tick "+e.t);
                blinds++;
            }
            for(const f of r.frames)for(const p of f.slice(1))
                if(p[4] && p[6] && HUD.shape(p[6])===HUD.shape(null))throw Error("Unknown icon "+p[6]);
        }
        c.remove();
        return [throws,blinds];
    }""") == [5278, 2339]
    assert ev("handTag(round,3,tick,opt).endsWith('闪')")
    assert ev("handTag(round,2,145373-24,opt).endsWith('AK-47')")
    q('[data-layer="held"]').click()
    assert ev("!handTag(round,3,tick,opt)")
    q('[data-layer="held"]').click()
    page.screenshot(path=str(out / "main.png"))
    # Two overlapping opponent flashes on s1zzi, a teammate and a very short blind.
    ev("watchPosition(2);go(145292)")
    assert ev("markers.length===10 && markers.find(m=>m.i===9).blind.e.t===145289")
    assert ev("canvas.view.labels.some(x=>x.name==='mezii')")
    assert q(".flashed").count() == 3
    assert q('[data-p="9"] .flashTime').inner_text() == "4.6s"
    assert q('[data-p="8"] .flashTime').inner_text() == "0.1s"
    assert q("#flashFeed").is_visible() and "0.14s" in q("#flashFeed").inner_text()
    assert q("#flashFeed").bounding_box()["height"] <= 34
    page.screenshot(path=str(out / "blind.png"))
    ev("go(145315)")
    assert q('[data-p="8"].flashed').count() == 0 and q("#flashFeed").is_visible()
    q("#flashFeed").click()
    assert ev("tick===145289 && group==='致盲' && tab==='events'")
    ev("go(145292)")
    q("#follow").click()
    assert ev("markers.length===6 && markers.every(m=>m.i===2||m.i>=5)")
    assert ev("canvas.view.utility.length===5 && canvas.view.utility.some(g=>g.i===0)")
    point = ev("canvas.view.utility.find(g=>g.i===0 && g.active)")
    q("#map").hover(position={"x": point["x"], "y": point["y"]})
    assert "apEX" in q("#map").get_attribute("title")
    ev("go(145462)")
    assert q('[data-p="9"].flashed').count() == 0
    ev("go(144148)")
    q('[data-side="T"]').click()
    assert ev("canvas.view.utility.some(g=>g.i===9) && canvas.view.utility.length===4")
    q('[data-layer="utility"]').click()
    assert ev("!canvas.view.utility.length")
    q('[data-layer="utility"]').click()
    q('[data-tab="events"]').click()
    q('[data-group="致盲"]').click()
    assert q('.event.blind[data-at="145289"]').count() == 2
    assert "对手" in q('.event.blind[data-at="145289"]').first.inner_text()
    assert "队友" in q('.event.blind[data-at="145257"]').last.inner_text()
    ev("choose(18)")
    q('[data-layer="callouts"]').click()
    assert ev("opt.callouts && D.callouts.length===31")
    page.screenshot(path=str(out / "callouts.png"))
    q('[data-layer="callouts"]').click()
    assert ev("Radar.interpolateYaw(179,-179,0.5)===180")
    assert ev(
        "D.zones.every(z=>cues[z]) && reviewCue('B二楼','T',false)!==reviewCue('B二楼','CT',false)"
    )
    assert ev("!Radar.endpoint({x:2,y:5,yaw:90,pitch:0,length:null},5,1,'mesh',false).stop")
    q("#ray").select_option("off")
    assert ev("markers.every(m=>!m.ray)")
    q("#ray").select_option("direction")
    assert ev("markers.every(m=>m.ray && !m.ray.stop)")
    if ev("!!D.geometry"):
        assert ev("Radar.endpoint({x:2,y:5,yaw:90,pitch:0,length:100},5,1,'mesh',false).y===-15")
        q("#ray").select_option("mesh")
        assert ev("markers.every(m=>m.ray.stop)")
    else:
        assert q('#ray option[value="mesh"]').is_disabled()
    q("#allocation").click()
    assert q(".allocation button").count() == 10
    assert "MAC-10" in q('[data-inspect="1"]').inner_text()
    page.screenshot(path=str(out / "allocation.png"))
    q('[data-inspect="2"]').click()
    assert q("#pick").input_value() == "2"
    assert "0.11 秒" in q(".timing").inner_text()
    assert "1.38 秒" in q(".evidence").inner_text()
    page.screenshot(path=str(out / "guide.png"))
    q("[data-loop]").click()
    assert ev("playing && clip.a===145106 && clip.b===145194")
    page.wait_for_timeout(1700)
    assert ev("playing && tick>=clip.a && tick<clip.b")
    q("#clip").click()
    assert ev("!playing && !clip")
    q("[data-look]").first.click()
    assert ev("tick===145106")
    q(".fold summary").filter(has_text="相近局面").click()
    q(".neighbor").first.click()
    assert ev('round.n!==18 && tab==="guide"')
    ev("choose(18)")
    q("#play").click()
    page.wait_for_function("tick>round.focus+8")
    q("#play").click()
    assert not ev("playing")
    q("#speed").select_option("2×")
    q("#home").click()
    q("#next").click()
    assert ev("tick===round.frames[1][0]")
    page.keyboard.press("ArrowLeft")
    assert ev("tick===round.a")
    for n in range(1, 19):
        q(f'[data-round="{n}"]').click()
        assert ev("round.n") == n
        q("#seek").evaluate('(el)=>{el.value=el.max;el.dispatchEvent(new Event("input"))}')
        assert ev("tick===round.b")
        assert q(".person.out").count() == ev('round.events.filter(e=>e.k==="kill").length')
    q('[data-side="CT"]').click()
    q("#home").click()
    assert ev("markers.length") == 5
    q('[data-p="2"]').click()
    q("#follow").click()
    assert ev("markers.length===6 && markers.every(m=>m.i===2||m.i>=5)")
    q("#reset").click()
    q('[data-zoom="1"]').click()
    assert ev("opt.zoom>1")
    q('[data-zoom="0"]').click()
    q('[data-tab="cards"]').click()
    q("details summary").first.click()
    q("details[open] .jump").first.click()
    q("details[open] .jump").filter(has_text="1:25.05").click()
    assert ev("tick===144919")
    assert "Yaw" in q("#hud").inner_text()
    assert "赛后轨迹预览" in q("#hud").inner_text()
    page.screenshot(path=str(out / "cards.png"))
    q('[data-tab="events"]').click()
    q('[data-before="145373"]').click()
    assert ev("playing && opt.focus===2 && clip.a===145245")
    q("#clip").click()
    q('[data-group="道具"]').click()
    assert q(".event").count() > 10
    q('[data-layer="utility"]').click()
    assert q("#marks .util").count() == 0
    q('[data-layer="utility"]').click()
    ev("choose(18)")
    q('[data-page="openings"]').click()
    assert q("#oArea").input_value() == "B后巷"
    assert q("#openings canvas").count() == 1
    lengths = [18, 22, 22, 30, 20, 21, 21, 19, 24, 18, 23, 21]
    assert ev("series.map(m=>m.rounds.length)") == lengths
    assert ev("series.map(m=>m.build)") == [10772] * 8 + [10752] * 4
    assert ev(
        "series.every(m=>JSON.stringify(m.calibration)===JSON.stringify(MATCH.calibration)&&JSON.stringify(m.zones)===JSON.stringify(MATCH.zones))"
    )
    assert ev("series.filter(m=>Field.accepts(m,10)).reduce((s,m)=>s+m.rounds.length,0)") == 189
    assert q("#openings .quality").input_value() == "10"
    q("#openings [data-field]").click()
    assert q(".fixtureList section").count() == 9
    assert "世界前 10" in q("#content").inner_text()
    assert "FURIA #5" in q(".fixtureList section").first.inner_text()
    page.screenshot(path=str(out / "field.png"))
    q("#close").click()
    q("#openings .quality").select_option("5")
    assert "4 场 85 回合" in q("#openings .courseTop").inner_text()
    assert "MOUZ" not in q("#oTeam").inner_text()
    q("#openings .quality").select_option("0")
    assert "12 场 259 回合" in q("#openings .courseTop").inner_text()
    q("[data-default]").click()
    assert "70 人次" in q("#lesson .summaryBox").inner_text()
    assert q(".routeCard").count() == 3
    assert "25 人次" in q(".routeCard").first.inner_text()
    assert "下水道" in q(".routeCard").first.inner_text()
    assert ev("$('#overlay').view.clones.every(c=>c.x===c.screen[0]&&c.y===c.screen[1])")
    assert not q("[data-reference]").count()
    page.screenshot(path=str(out / "positions.png"), full_page=True)
    assert "35.7%" in q(".routeCard").first.inner_text()
    assert "3.4 秒" in q(".summaryBox").inner_text()
    q('[data-pivot="3"]').click()
    assert "电视房" in q(".routeCard").nth(2).inner_text()
    q('[data-pivot="2"]').click()
    assert "原区停留" in q(".routeCard").nth(2).inner_text()
    q("#context").check()
    q("#allUtility").uncheck()
    assert ev("!$('#overlay').view.utility.length")
    q("#allUtility").check()
    assert ev("$('#overlay').view.utility.length>0")
    q("#context").uncheck()
    q('[data-origin="arrival"]').click()
    assert q("#duoClock").inner_text() == "0.00s"
    assert "到位至换区用时" in q(".summaryBox").inner_text()
    assert ev("$('#overlay').view.clones.every(c=>Math.hypot(c.screen[0]-c.x,c.screen[1]-c.y)===0)")
    q('[data-deeper="0"]').click()
    assert "队内 7/13 人次" in q(".routeCard").first.inner_text()
    q('[data-origin="start"]').click()
    q('[data-move="15"]').click()
    page.screenshot(path=str(out / "variants.png"), full_page=True)
    for mode in ["support", "pace", "first", "squad"]:
        q(f'[data-splitby="{mode}"]').click()
        assert q(".routeCard").count() >= 2
        assert q(".splitModes .on").get_attribute("data-splitby") == mode
    assert ev(
        "Openings.collect().every(x=>x.peers.every(name=>x.r.players.some(p=>p.name===name&&p.side===x.side&&p!==x.p)))"
    )
    q("[data-back]").click()
    q('[data-origin="start"]').click()
    q("#duoPlay").click()
    page.wait_for_function("Number($('#duoTime').value)>.1")
    q("#duoPlay").click()
    q('[data-isolate="0"]').first.click()
    assert ev("$('#overlay').view.clones.length===1 && $('#overlay').view.context.length===9")
    q('[data-move="15"]').click()
    q('[data-replay="0"]').click()
    assert ev(
        'D.source.id===2394979 && round.n===6 && tick===round.a+15*hz && round.players[opt.focus].name==="Mzinho"'
    )
    q('[data-page="openings"]').click()
    q('[data-oside="CT"]').click()
    q("#oTeam").select_option("Vitality")
    q("#oName").select_option("mezii")
    assert q(".routeCard").count() > 0
    q('[data-economy="pistol"]').click()
    q('[data-economy="partial"]').click()
    q('[data-economy="eco"]').click()
    q("[data-default]").click()
    tools_page("library")
    assert q(".families button").count() == 5
    assert "20 个实录" in q("#library .courseTop").inner_text()
    assert q(".actor.CT").count() == 5 and "karrigan" in q(".actor").first.inner_text()
    page.screenshot(path=str(out / "five.png"), full_page=True)
    q("[data-excerpt]").click()
    page.wait_for_function("Number($('#lessonTime').value)>4.2")
    q("#playLesson").click()
    q('[data-actor="0"]').click()
    q("[data-original]").click()
    assert ev("D.source.id===2395002 && round.n===7 && opt.focus===5 && tick===round.a+10*hz")
    tools_page("library")
    q(".families button").filter(has_text="A1 配二楼").click()

    def choose_spirit(n):
        q(f'.editions [data-fixture="2393240"][data-rn="{n}"]').click()

    choose_spirit(15)
    q("#holdClock").check()
    q('[data-actor="0"]').click()
    old_time = q("#lessonClock").inner_text()
    choose_spirit(21)
    assert q("#lessonClock").inner_text() == old_time
    assert "donk" in q(".actor.on").inner_text()
    q('[data-point="26"]').click()
    choose_spirit(15)
    assert q("#lessonClock").inner_text() == "1:29"
    page.screenshot(path=str(out / "spirit.png"), full_page=True)
    q("#holdClock").uncheck()
    q(".families button").filter(has_text="B 二楼集结").click()
    assert "3 秒内 1 人到点" in q(".editions [data-fixture='2393238'][data-rn='18']").inner_text()
    assert "3 秒内 4 人到点" in q(".editions [data-fixture='2393236'][data-rn='13']").inner_text()
    q("#library .quality").select_option("5")
    assert all(
        a in ["2395001", "2395002", "2393236", "2394991"]
        for a in q(".editions button").evaluate_all("bs=>bs.map(b=>b.dataset.fixture)")
    )
    q("#library .quality").select_option("0")
    total = 0
    for first in range(q(".families button").count()):
        q(".families button").nth(first).click()
        for i in range(q(".editions button").count()):
            q(".editions button").nth(i).click()
            assert q(".actor").count() == 5
            total += 1
            q(".markJump").click()
            assert float(q("#lessonTime").input_value()) > 0
            for k in range(5):
                q(f'[data-actor="{k}"]').click()
                assert ev("Number($('#lessonTime').value)>0 && $$('.actor.on').length===1")
            q("[data-teamview]").click()
            assert q(".actor.on").count() == 0
    assert total == 28
    q(".families button").filter(has_text="B 小夹 B").click()
    q('.editions [data-fixture="2394991"]').click()
    q('[data-actor="2"]').click()
    q("[data-original]").click()
    assert ev("D.source.id===2394991 && round.n===12 && opt.focus===2")
    for index, n in enumerate(lengths):
        q("#recording").select_option(index=index)
        assert q("[data-round]").count() == n
        for number in range(1, n + 1):
            ev("(n)=>{choose(n);go(round.b)}", number)
            assert ev("tick===round.b")
    tools_page("library")
    q('[data-list="archive"]').click()
    q("#archiveMatch").select_option(index=0)
    assert q("#tiles button").count() == 5
    q("#against").select_option("partial")
    assert q("#tiles button").count() == 2
    q("#against").select_option("")
    page.screenshot(path=str(out / "library.png"))
    q("#site").select_option("B")
    assert q("#tiles button").count() == 2
    q("#tiles button").first.click()
    assert ev("round.n===18")
    tools_page("cases")
    assert q("#caseList .tile").count() == 7
    page.screenshot(path=str(out / "clutch.png"))
    q("#caseMode").select_option("duel")
    assert q("#caseList .tile").count() == 2
    q("#caseMode").select_option("retake")
    assert q("#caseList .tile").count() == 4
    q("#caseMode").select_option("raw")
    assert q("#caseList .tile").count() == 34
    q("#caseMode").select_option("study")
    assert q("button.similar").count() > 0
    neighbors = ev("""[...document.querySelectorAll('button.similar')].map(el=>[el.dataset,el.previousElementSibling.dataset].map(obj=>{
      const r=rounds.find(r=>r.n===+obj.open);
      const s=r.cases.find(s=>s.t===+obj.time);
      return [r.n,s.T,s.CT,s.post];
    }))""")
    for sample, other in neighbors:
        assert sample[0] != other[0] and sample[1:] == other[1:]
    q("#numbers").select_option("1v1")
    q("#post").select_option("1")
    assert q("#caseList button").count() > 0
    at = int(q("#caseList button").first.get_attribute("data-time"))
    q("#caseList button").first.click()
    assert ev("tick") == at
    q("#source").click()
    assert "321cfe8b" in q("#content").inner_text()
    q("#close").click()
    assert ev("""rounds.every(r=>r.cases.every(s=>['T','CT'].every(side=>{
        const v=Practice.snapshot(r,s,side);
        return v.frames.length===1 && !v.events.length && !v.grenades.length && v.mine.length===s[side] &&
        v.players.every((p,i)=>p?p.side===side&&v.frames[0][i+1][4]>0:!v.frames[0][i+1]);
    })))""")
    tools_page("practice")
    q('[data-team="CT"]').click()
    assert ("只剩你一人" in q("#decisionPrompt").inner_text()) == (q(".friendly").count() == 1)
    assert not q('#question [data-practice="review"]').count()
    assert not q("#question .T").count()
    page.screenshot(path=str(out / "practice.png"))
    q("#thought").fill("<b>先等队友</b>")
    q('[data-practice="answer"]').click()
    assert "<b>先等队友</b>" in q("#decisionPrompt").inner_text()
    assert (
        "位移" in q("#decisionPrompt").inner_text()
        or "仅有一帧" in q("#decisionPrompt").inner_text()
    )
    q('[data-practice="review"]').click()
    assert ev('tab==="guide" && opt.focus>=5')
    ev("window.print=()=>{}")
    for n in (6, 11, 15, 17, 18):
        q(f'[data-round="{n}"]').click()
        q("#sheet").click()
        q(".assign input").first.fill("队长")
        q('[data-action="confirm"]').click()
        assert ev('document.querySelector("#paper").textContent.includes("队长")')
        pdf = page.pdf(
            prefer_css_page_size=True, print_background=True, path=str(out / f"R{n}.pdf")
        )
        import re

        pages = len(re.findall(rb"/Type\s*/Page\b", pdf))
        print("R", n, "pages", pages)
        assert pages == 1
    for w, h in [(1280, 720), (1024, 768), (390, 844)]:
        page.set_viewport_size({"width": w, "height": h})
        ev("choose(18)")
        page.wait_for_timeout(150)
        page.screenshot(path=str(out / f"{w}.png"), full_page=True)
        assert ev("document.documentElement.scrollWidth<=innerWidth")
        q('[data-tab="guide"]').click()
        assert ev("document.documentElement.scrollWidth<=innerWidth")
        q('[data-page="openings"]').click()
        assert ev("document.documentElement.scrollWidth<=innerWidth")
        tools_page("library")
        assert ev("document.documentElement.scrollWidth<=innerWidth")
        q(".families button").filter(has_text="A1 配二楼").click()
        assert ev("document.documentElement.scrollWidth<=innerWidth")
        tools_page("practice")
        assert ev("document.documentElement.scrollWidth<=innerWidth")
        q('[data-page="review"]').click()
    assert not errors, errors
    browser.close()
    print("Browser checks passed")
