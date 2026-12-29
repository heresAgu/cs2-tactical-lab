"""Offline acceptance tests for mid-round grouping, comparison and replay links."""

from pathlib import Path

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
out = root / "test-output"
out.mkdir(exist_ok=True)

with sync_playwright() as pw:
    b = pw.chromium.launch(channel="chrome", headless=True)
    page = b.new_page(viewport={"width": 1440, "height": 900})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("request", lambda r: errors.append(r.url) if not r.url.startswith("file:") else None)
    page.set_default_timeout(5000)
    page.goto((root / "web/index.html").as_uri() + "#midgame", timeout=60000)
    q = page.locator
    ev = page.evaluate

    def nav(name):
        if not q(f'[data-page="{name}"]').is_visible():
            q("#morePages").click()
        q(f'[data-page="{name}"]').click()

    def shot(name):
        page.screenshot(path=str(out / (name + ".png")), full_page=True)

    assert ev("page==='midgame'")
    assert q("[data-mguide]").count() == 6
    assert q("#mClock").inner_text() == "1:00"
    assert "Spinx" in q("#mHeading").inner_text()
    assert ev("$('#mMap').view.clones.map(c=>[c.n,c.i,c.slot])") == [
        [6, 1, 0],
        [7, 1, 1],
        [11, 1, 2],
    ]
    assert q(".mFlow b").all_inner_texts() == ["B后巷", "A1外", "沙袋"]
    assert q("#midgame canvas").count() == 1
    shot("midgame")
    # Full catalog and data boundaries. The same round can occur once for each side.
    assert ev("""() => {
      const a=MidAnalysis;
      for (const [side,n,count] of [['T',18,64],['CT',17,98]]) {
        const groups=a.groups(10,side);
        if(groups.length!==n||groups.flat().length!==count) return false;
        for(const g of groups){
          if(g.length<2 || new Set(g.map(x=>x.r)).size!==g.length || new Set(g.map(x=>x.key)).size!==1) return false;
          for (const x of g){
            const {r,m,base,end,shift}=x;
            if(!Field.accepts(m,10) || x.side!==side || base.reduce((s,n)=>s+n)!==5 || end-r.a<45*m.hz) return false;
            if(a.snapshot(x,r.a+25*m.hz).f.some(p=>!p[4]))return false;
            if(r.plant&&end!==r.plant.t)return false;
            if(!a.events(x).every(e=>e.t<=end&&e.t>=r.a+25*m.hz))return false;
            if(shift){
              if(shift.confirm-shift.t!==m.hz*2 || shift.t<r.a+25*m.hz || shift.confirm>end)return false;
              for(let t=shift.t;t<=shift.confirm;t+=m.hz/2){
                const c=a.snapshot(x,t).counts[shift.lane];
                if(c<3||c<=base[shift.lane])return false;
              }
            }
          }
        }
      }
      return true;
    }""")
    assert ev("""() => {
      const a=MidAnalysis, g=a.groups(10,'T')[0];
      return [g.length,...[0,1,2,3].map(k=>g.filter(x=>a.branch(x)===k).length)];
    }""") == [13, 1, 5, 5, 2]
    # Boundary tests cover ties, insufficient exposure and information after the cutoff.
    assert ev("""() => {
      const a=MidAnalysis, m={hz:64,zones:['未标区','A点','B点']}, r={a:0};
      const pick=(...visits)=>a.opening(m,r,{visits:visits.map(([t,end,zone])=>({t:t*64,end:end*64,zone}))});
      const p=zone=>[0,0,0,0,100,0,0,0,0,0,zone];
      const frames=[0,1,2,3,4].map(i=>[25*64+32*i,p(2),p(2),p(2),p(1),p(1)]);
      const x={m,r:{...r,frames},base:[4,0,1],offset:0,end:27*64};
      if(a.shift(x)?.lane!==2 || a.shift({...x,end:x.end-1}))return false;
      frames[2][2]=p(1);
      return !a.shift(x)&&pick([10,13,1],[24,80,2])===0&&pick([10,13,1],[13,16,2])===-1&&pick([10,12,1])===-1;
    }""")
    q('[data-mcard="2"][data-mperson="2"]').click()
    assert ev("$('#mMap').view.clones.every(c=>c.i===2)")
    q('[data-mcard="0"][data-mperson="1"]').click()
    q("#mContext").check()
    assert ev("$('#mMap').view.context.length>0 && $('#mMap').view.utility.length>0")
    q("#mUtility").uncheck()
    assert ev("!$('#mMap').view.utility.length")
    q("#mUtility").check()
    q("#mContext").uncheck()
    q('[data-msolo="0"]').click()
    assert q(".mRow").count() == q(".mTrack").count() == 5
    assert "1:09" in q(".mEvents").inner_text()
    shot("midgame-five")
    q('[data-track="3"]').evaluate("(e)=>{e.value=35.5;e.dispatchEvent(new Event('input'))}")
    assert q("#mClock").inner_text() == "1:20"
    assert "xelex" in q("#mHeading").inner_text()
    q(".mEvents button").filter(has_text="增员").click()
    assert q("#mClock").inner_text() == "1:09"
    q('[data-mview="0"]').click()
    assert ev(
        "page==='review'&&D.source.id===2394983&&round.n===6&&opt.focus===3&&tick===round.a+46.5*hz"
    )
    nav("midgame")
    q("[data-mback]").click()
    assert q("#mClock").inner_text() == "1:09"
    seen = 0
    for i in range(6):
        q(f'[data-mguide="{i}"]').click()
        n = q(".mCard").count()
        seen += n
        assert n in [2, 3] and q(".mPeople button").count() == n * 5
        for j in range(n):
            q(f'[data-msolo="{j}"]').click()
            assert q(".mTrack").count() == 5
            for k in range(5):
                q(f'[data-mcard="{j}"][data-mperson="{k}"]').click()
                assert q(".mRoster button.on").count() == 1
            q(".mEvents button").last.click()
            assert ev("Math.abs(+$('#mSeek').value-Number($('#mSeek').max))<.02")
            q("[data-mback]").click()
    assert seen == 13
    q('[data-mguide="4"]').click()
    q('[data-msolo="1"]').click()
    q('[data-mcard="1"][data-mperson="4"]').click()
    q('[data-mview="1"]').click()
    assert ev("D.source.id===2393240&&round.n===6&&opt.focus===9")
    nav("midgame")
    q("#midgame .quality").select_option("5")
    assert q("[data-mguide]").count() == 4
    q("#midgame .quality").select_option("10")
    q('[data-mguide="0"]').click()
    q('[data-mmode="auto"]').click()
    assert q(".mChoice").count() == 13
    shot("midgame-groups")
    q('[data-mbranch="0"]').click()
    assert q(".mCard").count() == 1
    q('[data-msolo="0"]').click()
    q("[data-mback]").click()
    assert q(".mCard").count() == 1
    q('[data-mbranch="2"]').click()
    assert q(".mChoice").count() == 5
    q(".mChoice:not(.on)").first.click()
    assert q(".mCard").count() == 3
    q("#mTeam").select_option("MOUZ")
    assert q(".mChoice").count() == 4
    q('[data-mside="CT"]').click()
    assert q("#mGroup option").count() == 17
    q("#mGroup").select_option(index=1)
    assert q(".mCard").count() == 3
    q("#mSpeed").select_option("4")
    q("#mLoop").check()
    q("#mSeek").evaluate("(e)=>{e.value=e.max-0.01;e.dispatchEvent(new Event('input'))}")
    q("#mPlay").click()
    page.wait_for_function("+$('#mSeek').value<30")
    q("#mPlay").click()
    nav("openings")
    q("[data-nextstage]").first.click()
    assert ev("page==='midgame'") and "Mzinho" in q("#mBody").inner_text()
    nav("library")
    q('[data-actor="0"]').click()
    q("[data-continuation]").click()
    assert ev("page==='midgame'") and "karrigan" in q("#mBody").inner_text()
    q("[data-mhelp]").click()
    q("#close").click()
    for w in [1280, 1024, 810, 680, 390, 360]:
        page.set_viewport_size({"width": w, "height": 820})
        for mode in ["guides", "auto"]:
            q(f'[data-mmode="{mode}"]').click()
            assert ev("document.documentElement.scrollWidth<=innerWidth")
            q('[data-msolo="0"]').click()
            assert ev("document.documentElement.scrollWidth<=innerWidth")
    assert not errors, errors
    b.close()
    print("Midgame checks passed")
