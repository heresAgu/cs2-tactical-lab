"""Exercise the independent route scan and both course-entry points, offline."""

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
        page.screenshot(path=str(out / ("mid-" + name + ".png")))

    page.wait_for_function(
        "page==='learn' && Radar.image.naturalWidth===1024 && $('#syncMap').view?.players"
    )
    # Each member requires two sustained, ordered visits. A weapon, final
    # destination, planted site or winner cannot substitute for the second visit.
    assert ev("""()=>{
        const {games,full,rows}=MidRoutes.scan(series);
        if (games!==9||full!==83||rows.length!==28||MidRoutes.scan([]).rows.length)return false;
        const ids=new Set();
        for(const {m,r,hits,members} of rows){
            ids.add(m.sha+'/'+r.n);
            if(!Field.accepts(m,10)||r.buy.T!=='full'||r.buy.CT!=='full')return false;
            const end=Math.min(r.b,r.plant?.t??r.b);
            for(const {i,via,arrival,path} of members){
                if(i>=5||arrival.t>r.a+55*m.hz||!['中路','B小'].includes(arrival.zone))return false;
                if(!r.players[i].visits.some(v=>v.t<arrival.t&&v.end-v.t>=32&&m.zones[v.zone]===via))return false;
                if(!path.every(v=>v.end<=end&&v.end-v.t>=32&&r.players[i].visits.some(src=>src.t===v.t&&m.zones[src.zone]===v.zone)))return false;
            }
            if(hits.retry&&!hits.back)return false;
            for(const [key,{t,facts}] of Object.entries(hits)){
                if(t!==facts.at(-1).t||t>end||!facts.every(f=>members.some(x=>x.path.includes(f))))return false;
                if(key==='split'&&(facts[0].i===facts[1].i||t-facts[0].t>640))return false;
                if(key==='hold'&&facts[0].end-t<15*m.hz)return false;
                if(key==='short'&&(t>r.a+25*m.hz||new Set(facts.map(f=>f.i)).size<2))return false;
            }
        }
        const first=rows[0], m=first.m,r=first.r;
        const altered={...r,win:'ignored',plant:r.plant&&{...r.plant,site:'unknown'}};
        if(JSON.stringify(MidRoutes.inspect(m,altered))!==JSON.stringify(first.members))return false;
        const sample={...m,rounds:[{...r,players:r.players.map((p,i)=>({...p,visits:i<2?[
          {zone:m.zones.indexOf('匪口'),t:r.a,end:r.a+64},
          {zone:m.zones.indexOf('中路'),t:r.a+256,end:r.a+640}
        ]:[]}))}]};
        if(MidRoutes.scan([sample]).rows.length!==1)return false;
        sample.rounds[0].plant={t:r.a+287};
        if(MidRoutes.scan([sample]).rows.length!==0)return false;
        sample.rounds[0].plant=null;
        sample.rounds[0].players[1].visits[1].t=r.a+55*64+1;
        sample.rounds[0].players[1].visits[1].end=r.a+56*64;
        return ids.size===rows.length&&MidRoutes.scan([sample]).rows.length===0;
    }""")
    q("#midBrowse").click()
    assert q("[data-mid-pick]").count() == 12
    shot("gallery")
    q('[data-mid-pick="4"]').hover()
    assert "YEKINDAR" in q("#midKey").inner_text()
    assert q("#midKey").is_visible()
    assert ev(
        """()=>$$('.midCard').every(el=>el.scrollHeight<=el.clientHeight+1&&el.querySelector('canvas').width===600)"""
    )
    q("#midSize").select_option("2")
    assert q("[data-mid-pick]").count() == 3
    assert "留中" in q("#midTags").inner_text()
    q('[data-mid-filter="回撤"]').click()
    assert q("[data-mid-time]").count() == 1
    q("[data-mid-time]").click()
    assert "Spirit" in q(".guideGame").inner_text()
    assert q("#syncClock").inner_text() == "1:07.25"
    assert "电视房" in q("#syncSummary").inner_text()
    shot("split")
    q("[data-variant='0']").click()
    assert q("#midSize").input_value() == "2"
    q('[data-mid-pick="4"]').click()
    assert q("#syncClock").inner_text() == "1:55.00"
    assert q('#syncFive [data-lane="B 侧"]').count() == 3
    assert ev("""()=>{
      const choices=[Lessons.available(series)[0],...Lessons.variants(series)];
      for(const [j,c] of choices.entries()){
        $('#midBrowse').click();
        const el=document.querySelector('[data-mid-time="'+j+'"]');
        const time=el.querySelector('time').textContent;
        el.click();
        if(!$('#syncMap').view||$('#syncBoard').hidden||Learn.source()!==c.m||$('#syncMap').view.round!==c.r.n||
            +$('#syncSeek').value!==c.stages[c.focus[0]].from||$('#syncClock').textContent!==time)return false;
        $('#guideMode').click();
        if(c.stages.length!==$$('[data-stage-key]').length)return false;
        for(const [i,s] of c.stages.entries()){
            $$('[data-stage-key]')[i].click();
            if($('#guideTitle').innerText!==s.title||+$('#guideSeek').value!==s.from)return false;
        }
        $('#guideRoles').click();
        if($$('[data-guide-person]').length!==5)return false;
        $('#modal').close();
        $('#syncMode').click();
      }
      return true;
    }""")
    q("#midBrowse").click()
    q("#midData").click()
    assert q("[data-mid-record]").count() == 28
    for k, n in {"hold": 6, "back": 8, "retry": 5, "tunnel": 4, "split": 8, "short": 1}.items():
        q(f'[data-mid-filter="{k}"]').click()
        assert q("[data-mid-record]").count() == n
        if k == "retry":
            shot("retry")
    q('[data-mid-filter="hold"]').click()
    q("[data-mid-record]").filter(has_text="FURIA · R10").click()
    assert ev("""page==='review' && Field.info(D).id===2395002 && round.n===10 && opt.focus===3 &&
        tick===round.a+26.5*64 && D.zones[stateAt(tick)[opt.focus+1][10]]==='中路'""")
    q('[data-page="learn"]').click()
    for w, h in [(1280, 720), (1024, 768), (768, 1024), (390, 844), (360, 800)]:
        page.set_viewport_size({"width": w, "height": h})
        q("#midBrowse").click()
        assert ev("""()=>document.documentElement.scrollWidth<=innerWidth&&$('#midGrid').scrollWidth<=$('#midGrid').clientWidth+1&&
            $$('.midCard').every(el=>el.scrollHeight<=el.clientHeight+1)""")
        if w == 390:
            shot("gallery-390")
        q("#midData").click()
        assert ev("$('#midGrid').scrollWidth<=$('#midGrid').clientWidth+1")
        q("#close").click()
    assert not errors, errors
    browser.close()
    print(
        "Verified 12 mid lessons, 28 source rounds, 6 action filters, original tick and responsive layouts"
    )
