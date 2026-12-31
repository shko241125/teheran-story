"""Check the opening layout from a production build with Python Playwright."""
import base64
import re
import shutil
from pathlib import Path

from playwright.sync_api import sync_playwright

DIST = Path(__file__).resolve().parents[1] / 'dist'
SIZES = [
    (1440, 900), (1366, 768), (1920, 1080), (2560, 1080), (1024, 768),
    (1024, 1024), (820, 1180), (768, 1024), (768, 1152), (540, 720),
    (412, 839), (430, 932), (393, 852), (390, 844), (375, 667), (360, 740),
    (320, 640), (320, 568), (320, 480), (844, 390), (667, 375), (540, 300),
    (344, 882), (390, 650), (391, 650), (360, 720), (361, 720), (900, 720), (901, 720), (950, 500), (951, 500),
]
INSETS = """
@media (orientation:portrait)  { :root { --safe-t:47px; --safe-b:34px } }
@media (orientation:landscape){ :root { --safe-l:47px; --safe-r:47px; --safe-b:21px } }
"""


def embed(match):
    asset = match[0][1:]
    media = 'font/woff2' if asset.endswith('.woff2') else 'image/webp'
    return f'data:{media};base64,' + base64.b64encode((DIST / asset).read_bytes()).decode()


def component():
    # Isolate the loading screen so the first game frame cannot race the checks.
    html = (DIST / 'index.html').read_text()
    style = html[html.index('<style>'):html.index('</style>') + len('</style>')]
    start = html.index('<section id="boot"')
    boot = html[start:html.index('</section>', start) + len('</section>')]
    return re.sub(r'/(?:arrival[\w-]*\.webp|fonts/[\w-]+\.woff2)', embed, style + boot)


CHECK = """async () => {
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    const img = document.querySelector('#boot img')
    await img.decode()
    await document.fonts.ready
    // Hairline through chin, then visible bodywork. Coordinates are fractions
    // of each original render, keyed by its intrinsic pixel width.
    const regions = {
        1920: [[.743,.142,.856,.406], [.245,.494,.66,.897]],
        1440: [[.678,.304,.821,.504], [.17,.634,.58,.899]],
        960:  [[.67,.37,.917,.534], [.042,.653,.554,.79]]
    }
    const frame = img.getBoundingClientRect()
    const scale = Math.max(frame.width / img.naturalWidth, frame.height / img.naturalHeight)
    const w = img.naturalWidth * scale, h = img.naturalHeight * scale
    const [u,v] = getComputedStyle(img).objectPosition.split(' ').map(s => parseFloat(s)/100)
    const x = frame.left + (frame.width - w)*u, y = frame.top + (frame.height - h)*v
    const problems = []
    // A cropped car can still pass every text-overlap check.
    for (const [l,t,r,b] of regions[img.naturalWidth]) {
        if (x+l*w < frame.left+4 || x+r*w > frame.right-4 ||
            y+t*h < frame.top+4 || y+b*h > frame.bottom-4)
            problems.push('subject outside image frame')
    }
    const blocks = document.querySelectorAll('#boot :is(header b,a,h1,h2,footer span,.meter,output,small)')
    for (const el of blocks) {
        if (el.hidden) continue
        const range = document.createRange()
        range.selectNodeContents(el)
        const box = el.matches('h2') ? range.getBoundingClientRect() : el.getBoundingClientRect()
        if (box.left < 0 || box.right > innerWidth || box.top < 0 || box.bottom > innerHeight)
            problems.push(el.tagName + ' outside viewport')
        for (const [i,[l,t,r,b]] of regions[img.naturalWidth].entries()) {
            const gap = Math.max(x+l*w-box.right, box.left-x-r*w, y+t*h-box.bottom, box.top-y-b*h)
            if (gap < 4) problems.push(el.tagName + ' near ' + (i ? 'car' : 'head'))
        }
    }
    return problems
}"""


def main():
    html = component()
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
        page = browser.new_page(offline=True, locale='ko-KR')
        page.set_content(html)
        for insets in (False, True):
            if insets:
                page.add_style_tag(content=INSETS)
            for w, h in SIZES:
                page.set_viewport_size({'width': w, 'height': h})
                issues = page.evaluate(CHECK)
                if issues:
                    errors.append(f'{w}x{h} insets={insets} {issues}')
        browser.close()
    if errors:
        raise SystemExit('\n'.join(errors))
    print(f'Opening screen passed {len(SIZES)} sizes with and without safe area insets.')


if __name__ == '__main__':
    main()
