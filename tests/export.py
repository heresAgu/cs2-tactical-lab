"""Print the sample lesson collection using the same HTML as the app."""

from pathlib import Path

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
out = root / "output" / "pdf"
out.mkdir(parents=True, exist_ok=True)
with sync_playwright() as pw:
    b = pw.chromium.launch(channel="chrome", headless=True)
    page = b.new_page()
    page.goto((root / "web/index.html").as_uri() + "#review", timeout=60000)
    page.wait_for_function("Radar.image.naturalWidth===1024")
    page.evaluate("""()=>{
      const pages=[];
      for(const r of rounds.filter(x=>x.curated).reverse()){
        choose(r.n);
        paper();
        const content=document.createElement('div');
        while($('#paper').firstChild)content.appendChild($('#paper').firstChild);
        if(pages.length)content.style.breakBefore='page';
        pages.push(content);
      }
      if(!pages.length)throw Error('No authored lessons');
      $('#paper').replaceChildren(...pages);
    }""")
    page.pdf(prefer_css_page_size=True, print_background=True, path=str(out / "Mirage.pdf"))
    b.close()
