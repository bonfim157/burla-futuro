#!/usr/bin/env node
// Node Playwright API mapper
// Usage: node playwright_map_apis_node.js https://saladofuturo.educacao.sp.gov.br/ --max-pages 10 --wait 6 --headful
// Requirements: npm i playwright

const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

async function main() {
  const argv = process.argv.slice(2);
  if (!argv[0]) { console.error('Usage: node playwright_map_apis_node.js <start_url> [--max-pages N] [--wait S] [--headful] [--storage-state path] [--output path]'); process.exit(1); }
  const startUrl = argv[0];
  const maxPages = Number((argv.includes('--max-pages') && argv[argv.indexOf('--max-pages')+1]) || 10);
  const wait = Number((argv.includes('--wait') && argv[argv.indexOf('--wait')+1]) || 6);
  const headful = argv.includes('--headful');
  const storageState = (argv.includes('--storage-state') && argv[argv.indexOf('--storage-state')+1]) || null;
  const out = (argv.includes('--output') && argv[argv.indexOf('--output')+1]) || path.resolve(process.cwd(), `saladofuturo_api_map_${Date.now()}.json`);

  function shouldRecord(url) {
    try{
      const u = url.toLowerCase();
      return u.includes('/api/') || u.includes('apihub') || u.includes('apiboletim') || u.includes('/presenca') || u.includes('/api/v2');
    }catch(e){return false}
  }

  const browser = await chromium.launch({ headless: !headful });
  const contextOptions = {};
  if (storageState) contextOptions.storageState = storageState;
  const context = await browser.newContext(contextOptions);
  const page = await context.newPage();

  const observed = new Map();

  page.on('request', request => {
    try{
      const url = request.url();
      const type = request.resourceType();
      if (!shouldRecord(url) && type !== 'xhr' && type !== 'fetch') return;
      const key = `${request.method()} ${url}`;
      if (!observed.has(key)) observed.set(key, { method: request.method(), url, resource_type: type, headers: request.headers(), post_data: null, timestamp: Date.now(), responses: [] });
      const pd = request.postData(); if (pd) observed.get(key).post_data = pd;
    }catch(e){}
  });

  page.on('response', async response => {
    try{
      const req = response.request();
      const url = response.url();
      const key = `${req.method()} ${url}`;
      if (!observed.has(key) && !shouldRecord(url)) return;
      if (!observed.has(key)) observed.set(key, { method: req.method(), url, resource_type: req.resourceType(), headers: req.headers(), post_data: null, timestamp: Date.now(), responses: [] });
      const entry = observed.get(key);
      const info = { status: response.status(), status_text: response.statusText(), headers: response.headers(), timestamp: Date.now(), body: null };
      const ct = (response.headers()['content-type'] || '').toLowerCase();
      if (ct.includes('application/json') || ct.startsWith('text')) {
        try {
          const txt = await response.text();
          info.body = txt.length < 20000 ? txt : `<${txt.length} bytes - truncated>`;
        } catch(e) { info.body = null; }
      }
      entry.responses.push(info);
    }catch(e){}
  });

  const toVisit = [];
  const visited = new Set();
  const startDomain = new URL(startUrl).hostname;

  function enqueue(u){
    if (!u) return;
    const stripped = u.split('#')[0];
    try{
      const nu = new URL(stripped, startUrl).toString();
      if (visited.has(nu)) return;
      if (toVisit.length + visited.size >= maxPages) return;
      if (new URL(nu).hostname !== startDomain) return;
      toVisit.push(nu);
    }catch(e){}
  }
  enqueue(startUrl);

  while (toVisit.length && visited.size < maxPages) {
    const url = toVisit.shift();
    if (visited.has(url)) continue;
    console.log('Navigating', url);
    try{
      await page.goto(url, { waitUntil: 'load', timeout: 30000 });
    }catch(e){ console.warn('Navigation failed', e.message || e); }
    await page.waitForTimeout(wait*1000);
    visited.add(url);
    try{
      const links = await page.$$eval('a[href]', els => els.map(e => e.href));
      links.forEach(l => enqueue(l));
    }catch(e){}
  }

  const records = Array.from(observed.values());
  fs.writeFileSync(out, JSON.stringify({ start_url: startUrl, timestamp: Date.now(), records }, null, 2), 'utf8');
  console.log(`Saved ${records.length} records to ${out}`);
  await context.close(); await browser.close();
}

main().catch(e=>{console.error(e); process.exit(1);});
