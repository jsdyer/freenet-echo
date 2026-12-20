"""Exercise the built starter at a project subpath in Chromium."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os
import shutil
import tempfile
import threading
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    screenshots = ROOT / "browser-checks"
    screenshots.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as temporary:
        shutil.copytree(ROOT / "dist", Path(temporary) / "example-tool")
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=temporary))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
                page = browser.new_page(viewport={"width": 1280, "height": 1000})
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.goto(f"http://127.0.0.1:{server.server_port}/example-tool/")
                page.wait_for_selector('#cards article')
                assert 'Vancouver' in page.locator('#cards').inner_text()
                assert page.locator('#read-year').inner_text() == page.locator('#year').input_value()
                assert page.locator('#graph i').count() == page.locator('#year option').count()
                page.locator('#tune').press('ArrowRight')
                assert page.locator('#year').input_value() == '2001'
                assert 'year=2001' in page.url
                page.click('#earlier')
                assert page.locator('#tune').get_attribute('aria-valuetext') == '2000'
                page.locator('#directory summary').first.click()
                assert 'Index retrieved' in page.locator('#directory details').first.inner_text()
                page.select_option('#left','ottawa')
                assert 'National Capital FreeNet' in page.locator('#cards').inner_text()
                page.select_option('#year','1996')
                assert 'No indexed capture' in page.locator('#cards').inner_text()
                assert page.locator('#earlier').is_disabled()
                page.select_option('#right','ottawa')
                assert page.locator('#cards article').count() == 1
                assert page.locator('#stats').inner_text().split()[0] == page.locator('#cards .metric').inner_text().split()[0]
                page.select_option('#right','vancouver')
                assert 'web.archive.org/web/' in page.locator('#cards a').first.get_attribute('href')
                page.fill('#network-search','Sympatico')
                assert page.locator('#directory article').count()==1
                page.locator('#directory button').click()
                assert page.locator('#left').input_value()=='sympatico'
                assert 'Sympatico' in page.locator('#cards').inner_text()
                page.fill('#host','https://chebucto.ns.ca/a')
                page.click('#other-domain button')
                assert 'domain=chebucto.ns.ca' in page.locator('#custom-result a').first.get_attribute('href')
                page.select_option('#year','2000')
                page.screenshot(path=str(screenshots / "desktop.png"), full_page=True)
                page.set_viewport_size({"width": 390, "height": 844})
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                page.fill('#network-search','Halifax')
                assert page.locator('#directory button').first.is_visible()
                page.locator('#disclose').click()
                assert not page.locator('#directory').is_visible()
                page.locator('#later').click()
                assert page.locator('#year').input_value() == '2001'
                page.screenshot(path=str(screenshots / "mobile.png"), full_page=True)
                page.get_by_role("link", name="Explore the historical BBS directory").click()
                page.locator("#board-search").fill("edmonton 1985")
                assert page.locator("tbody tr:visible").count() == 1
                assert "403" in page.locator("tbody tr:visible").inner_text()
                page.locator("#board-search").fill("commodore 1992")
                assert "Subliminal Reality" in page.locator("tbody tr:visible").inner_text()
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                milestone = f"http://127.0.0.1:{server.server_port}/example-tool/?left=halifax&right=halifax#milestone-halifax-1994-06-16"
                page.goto(milestone)
                target = page.locator('#milestone-halifax-1994-06-16.linked-milestone')
                target.wait_for(state="visible")
                assert "Chebucto opened to the public" in target.inner_text()
                assert target.locator("a").first.get_attribute("href").endswith("/Membership/history.html")
                assert not errors, errors
                browser.close()
            print("Browser checks passed: published data interaction and mobile layout")
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
