#!/usr/bin/env python3
"""
Playwright API mapper for a single-origin SPA.
Usage:
  python playwright_map_apis.py https://saladofuturo.educacao.sp.gov.br/ --max-pages 10 --wait 8

Requirements:
  pip install playwright
  playwright install

What it does:
  - Launches a headless Chromium, loads the start URL
  - Listens to network requests (xhr/fetch/any matching /api/)
  - Crawls internal links up to --max-pages
  - Saves observed requests+responses to a JSON file

Notes:
  - No login is performed. For authenticated flows, capture storage state from a logged-in browser and provide --storage-state.
"""

import argparse
import json
import time
from urllib.parse import urlparse, urljoin
from pathlib import Path
from playwright.sync_api import sync_playwright


def main():
    parser = argparse.ArgumentParser(description="Map APIs by rendering pages and capturing XHR/fetch calls")
    parser.add_argument('start_url', help='Start URL to crawl')
    parser.add_argument('--max-pages', type=int, default=10, help='Max pages to visit (including start)')
    parser.add_argument('--wait', type=float, default=6.0, help='Seconds to wait after navigation for network activity')
    parser.add_argument('--headful', action='store_true', help='Run non-headless for debugging')
    parser.add_argument('--storage-state', help='Path to Playwright storageState.json for authenticated sessions')
    parser.add_argument('--output', help='Output JSON file path')
    args = parser.parse_args()

    start_time = int(time.time())
    out_path = Path(args.output) if args.output else Path.cwd() / f"saladofuturo_api_map_{start_time}.json"

    observed = {}

    def should_record(url):
        # record if likely API or XHR/fetch
        p = urlparse(url)
        return ('/api/' in p.path.lower()) or ('apihub' in url.lower()) or ('apiboletim' in url.lower()) or ('/presenca' in p.path.lower())

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=(not args.headful))
        context_args = {}
        if args.storage_state:
            context_args['storage_state'] = args.storage_state
        context = browser.new_context(**context_args)
        page = context.new_page()

        def on_request(request):
            try:
                url = request.url
                rtype = request.resource_type
                record = rtype in ('xhr', 'fetch') or should_record(url)
                if not record:
                    return
                key = f"{request.method} {url}"
                if key not in observed:
                    observed[key] = {
                        'method': request.method,
                        'url': url,
                        'resource_type': rtype,
                        'headers': dict(request.headers),
                        'post_data': None,
                        'timestamp': time.time(),
                        'responses': []
                    }
                try:
                    post_data = request.post_data
                    if post_data:
                        observed[key]['post_data'] = post_data
                except Exception:
                    pass
            except Exception:
                pass

        def on_response(response):
            try:
                url = response.url
                key = f"{response.request.method} {url}"
                if key not in observed and not should_record(url):
                    return
                entry = observed.setdefault(key, {
                    'method': response.request.method,
                    'url': url,
                    'resource_type': response.request.resource_type,
                    'headers': dict(response.request.headers),
                    'post_data': None,
                    'timestamp': time.time(),
                    'responses': []
                })
                info = {
                    'status': response.status,
                    'status_text': response.status_text,
                    'headers': dict(response.headers),
                    'timestamp': time.time(),
                    'body': None
                }
                # try to get small textual body
                ct = response.headers.get('content-type', '')
                if 'application/json' in ct or ct.startswith('text'):
                    try:
                        txt = response.text()
                        if txt and len(txt) < 20000:
                            info['body'] = txt
                        else:
                            info['body'] = f"<{len(txt)} bytes - truncated>"
                    except Exception:
                        info['body'] = None
                entry['responses'].append(info)
            except Exception:
                pass

        page.on('request', on_request)
        page.on('response', on_response)

        to_visit = []
        visited = set()

        def enqueue(url):
            u = url.split('#')[0]
            if u in visited or len(visited) + len(to_visit) >= args.max_pages:
                return
            if urlparse(u).netloc != urlparse(args.start_url).netloc:
                return
            to_visit.append(u)

        enqueue(args.start_url)

        while to_visit and len(visited) < args.max_pages:
            url = to_visit.pop(0)
            if url in visited:
                continue
            print(f"Navigating: {url}")
            try:
                page.goto(url, wait_until='load', timeout=30000)
            except Exception as e:
                print(f"Warning: navigation failed {e}")
            # wait for network activity to settle
            time.sleep(args.wait)
            visited.add(url)

            # extract internal links
            try:
                links = page.eval_on_selector_all('a[href]', 'elements => elements.map(e => e.href)')
                for l in links:
                    if l:
                        enqueue(l)
            except Exception:
                pass

        # dump results
        records = list(observed.values())
        with open(out_path, 'w', encoding='utf-8') as f:
            json.dump({'start_url': args.start_url, 'timestamp': start_time, 'records': records}, f, ensure_ascii=False, indent=2)

        print(f"Saved {len(records)} recorded requests to {out_path}")
        context.close()
        browser.close()


if __name__ == '__main__':
    main()
