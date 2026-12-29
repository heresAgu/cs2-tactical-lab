"""Guided Mirage lessons must resolve to real records and use the match clock."""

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
    page.on(
        "request", lambda req: errors.append(req.url) if not req.url.startswith("file:") else None
    )
    page.set_default_timeout(5000)
    page.goto((root / "web/index.html").as_uri(), timeout=60000)
    q = page.locator
    ev = page.evaluate

    def shot(name):
        page.screenshot(path=str(out / (name + ".png")), full_page=True)

    page.wait_for_function("page==='learn' && Radar.image.naturalWidth===1024")
    q("#guideMode").click()
    assert q("#guideClock").inner_text() == "1:40"
    assert q("main:visible").count() == 1
    assert ev("""()=>{
      const all=Lessons.available(series)
      if(all.length!==6 || new Set(all.map(c=>c.topic)).size!==6 || Lessons.available([]).length)return false;
      if(Lessons.available([{...all[0].m,sha:'not-the-same-demo'}]).length)return false;
      for(const {m,r,start,end,stages,roles,side} of all){
        if(!Field.accepts(m,10)||r.b<end||start<r.a||roles.length!==5)return false;
        let next=start;
        for(const s of stages){
          if(next!==s.from||s.to<=s.from||!s.facts.length||s.targets.length>2)return false;
          for(const f of s.facts){
            if(f.t<s.from||f.t>s.to||r.players[f.i].side!==side)return false;
            if(f.zone==='出局'){
               if(!r.events.some(e=>e.k==='kill'&&e.t===f.t&&e.v===f.i))return false;
            }else if(!r.players[f.i].visits.some(v=>v.t===f.t&&m.zones[v.zone]===f.zone&&v.end-v.t>=32))return false;
          }
          next=s.to;
        }
        if(next!==end||roles.some(role=>role.t<start||role.t>end||role.watch<start||role.watch>end ||r.players[role.i].side!==side))return false;
      }
      return all.map(c=>c.stages.length);
    }""") == [5, 5, 4, 4, 4, 4]
    assert ev("""()=>{
      for(const m of series)for(const r of m.rounds){
        if(time(r.a,r)!=="1:55"||time(r.a-1,r)!=="冻结期"||time(r.a+960,r)!=="1:40")return false;
        if(!r.plant)continue;
        const t=r.plant.t;
        if(time(t-1,r).startsWith("包")||time(t,r)!=="包 0:40"||
           stamp(t+32,r)!=="包 0:39.50"||time(t+41*64,r)!=="包 0:00")return false;
      }
      return true;
    }""")
    shot("learn")
    q("#source").click()
    assert ev("$('#content').innerText.includes(Learn.source().sha)")
    q("#close").click()
    q("#guideWhy").click()
    assert "0.25 秒" in q(".guideGap").inner_text()
    shot("learn-why")
    first = q("[data-evidence]").first
    key = first.get_attribute("data-evidence")
    first.click()
    assert q("#guideSeek").input_value() == key
    q("#guideAgain").click()
    q("#guideSpeed").select_option("2")
    q("#guidePlay").click()
    page.wait_for_function("$('#guidePlay').innerText.includes('重播')")
    assert "iM 先到沙袋" in q("#guideCaption").inner_text()
    assert ev("+$('#guideSeek').value===Lessons.available(series)[0].stages[0].to")
    assert q('#guideSteps [aria-current="step"]').get_attribute("data-stage-key") == "0"
    q("#guideNext").click()
    assert q('#guideSteps [aria-current="step"]').get_attribute("data-stage-key") == "1"
    page.keyboard.press("ArrowRight")
    assert "分路" in q('#guideSteps [aria-current="step"]').inner_text()
    page.keyboard.press("ArrowLeft")
    assert q('#guideSteps [aria-current="step"]').get_attribute("data-stage-key") == "1"
    for k, n in enumerate([5, 5, 4, 4, 4, 4]):
        q("#guideMenu").click()
        assert q("[data-course-key]").count() == 6
        if not k:
            shot("learn-menu")
        q(f'[data-course-key="{k}"]').click()
        for j in range(n):
            q(f'[data-stage-key="{j}"]').click()
            assert (
                q("#guideClock").inner_text()
                == q('#guideSteps [aria-current="step"] time').inner_text()
            )
            q("#guideWhy").click()
            assert q("[data-evidence]").count() > 0
            if k == 1 and j == 2:
                assert "3 人" in q(".guideGap").inner_text()
                shot("learn-shift")
            q("[data-evidence]").first.click()
            assert ev("$('#guideMap').view.landmarks.length<=2")
        for seat in range(5):
            q("#guideRoles").click()
            assert q("[data-guide-person]").count() == 5
            if not k and not seat:
                shot("learn-roles")
            target = q("[data-guide-person]").nth(seat)
            name = target.locator("strong").inner_text()
            target.click()
            assert name in q("#guideTitle").inner_text()
            assert q("#guideFollow").is_visible()
            assert q("#guidePlay").inner_text() == "播放路线"
            assert ev("$('#guideMap').view.labels.length<=1")
            q("#guideFollow").click()
            assert q("#guideWhy").is_visible()
    q("#guideMenu").click()
    q('[data-course-key="0"]').click()
    assert ev("$('#guideMap').view.utility.length>0")
    before = ev("$('#guideMap').view.utility.map(u=>u.t)")
    q("#guideRoles").click()
    q('[data-guide-person="0"]').click()
    q("#guideSeek").evaluate("e=>{e.value=e.min;e.dispatchEvent(new Event('input'))}")
    assert before == ev("$('#guideMap').view.utility.map(u=>u.t)")
    assert q("#guideFollow").is_visible()
    ev(
        """()=>{const s=$('#guideSeek');s.value=Lessons.available(series)[0].stages[0].to-4;s.dispatchEvent(new Event('input'))}"""
    )
    q("#guidePlay").click()
    page.wait_for_function(
        "document.querySelector('#guideSteps [aria-current=step]').dataset.stageKey==='1'"
    )
    assert q("#guidePlay").inner_text() == "暂停"
    q("#guidePlay").click()
    original = float(q("#guideSeek").input_value())
    q("#guideReview").click()
    assert ev("page==='review'&&D.source.id===2394979&&round.n===18&&opt.focus===0")
    assert abs(ev("tick") - original) <= 1
    ev("go(round.plant.t)")
    assert q("#now").inner_text() == "包 0:40.00"
    ev("go(round.a+15*hz)")
    assert q("#now").inner_text() == "1:40.00"
    q('[data-page="learn"]').click()
    q("#guideFollow").click()
    q('[data-stage-key="2"]').click()
    for width, height in [(1280, 720), (390, 844), (360, 800)]:
        page.set_viewport_size({"width": width, "height": height})
        page.wait_for_timeout(150)
        assert ev("document.documentElement.scrollWidth<=innerWidth")
        assert ev("$('#guideMap').clientHeight>270")
        if width >= 980:
            assert ev("document.body.scrollHeight<=innerHeight")
        shot(f"learn-{width}")
    q("#morePages").click()
    assert q("#extraPages").is_visible()
    page.keyboard.press("Escape")
    assert not q("#extraPages").is_visible()
    assert not errors, errors
    browser.close()
    print("6 courses, 26 chapters, 30 roles, match clocks, replay links and layout passed")
