const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

test('monthly report is opt-in, private while disabled, and reconciles each published amount', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hi-funding-'));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  const entry = path.join(dir, 'worker.mjs');
  fs.copyFileSync('worker.js', entry);
  const {default: worker} = await import(entry);
  const urls = ['https://patronage.humanityinfrastructure.com/', 'https://humanityinfrastructure.com/patrons'];
  const fetchReport = (url, binding) => worker.fetch(new Request(url), {PATRON_FUNDING_REPORT: binding}, {});
  const row = {name: 'TEST ONLY <widget> $&', plannedCents: 3400, paidCents: 12999};
  const snapshot = {published: true, asOf: '2025-04-26', receivedCents: 12345, feesCents: 345,
    projects: [row], paidCents: 12999};
  const fetchHtml = async changes => (await fetchReport(urls[0], JSON.stringify({...snapshot, ...changes}))).text();
  const section = html => html.split('<section id="funding-report"')[1].split('</section>')[0];

  for (const url of urls) {
    for (const off of [undefined, '{broken', JSON.stringify({...snapshot, published: false}),
      JSON.stringify({...snapshot, published: 'true'})]) {
      const resp = await fetchReport(url, off);
      assert.equal(resp.headers.get('Cache-Control'), 'no-store');
      const html = await resp.text();
      assert.match(section(html), /Nominate a project/);
      assert.doesNotMatch(section(html), /\$|<progress|data-funding-published/);
      assert.doesNotMatch(html, /TEST ONLY|Apr 26, 2025|123\.45/);
    }
    const resp = await fetchReport(url, JSON.stringify(snapshot));
    assert.equal(resp.headers.get('Cache-Control'), 'no-store');
    const html = section(await resp.text());
    assert.match(html, /Available to allocate this month<\/dt><dd>\$120\.00/);
    assert.match(html, /Paid to projects<\/dt><dd>\$129\.99/);
    assert.match(html, /\$86\.00 still to allocate/);
    assert.match(html, /TEST ONLY &lt;widget&gt; \$&amp;/);
    assert.doesNotMatch(await (await fetchReport(url, '{"published":false}')).text(), /TEST ONLY|data-funding-published/);
  }

  const partial = section(await fetchHtml({feesCents: null, projects: null}));
  assert.match(partial, /\$123\.45/);
  assert.match(partial, /Available to allocate this month<\/dt><dd><span class="funding-pending">Unpublished/);
  assert.doesNotMatch(partial, /still to allocate|<progress/);
  const negative = section(await fetchHtml({receivedCents: -455, projects: [], paidCents: 0}));
  assert.match(negative, /Available to allocate this month<\/dt><dd>\$0\.00/);
  const derived = section(await fetchHtml({paidCents: null}));
  assert.match(derived, /Paid to projects<\/dt><dd>\$129\.99/);
  for (const changes of [{asOf:'2025-02-30'}, {feesCents:-1}, {paidCents:1},
    {asOf:null}, {published:1}, {projects:[row,row]}, {projects:[{...row, plannedCents:12346}]}]) {
    assert.doesNotMatch(await fetchHtml(changes), /data-funding-published|TEST ONLY/);
  }
  for (const asset of ['/patrons/app.js', '/patrons/styles.css', '/patrons/catalog.json']) {
    const response = await fetchReport(new URL(asset, urls[0]), JSON.stringify(snapshot));
    assert.doesNotMatch(await response.text(), /TEST ONLY|Apr 26, 2025/);
  }
});
