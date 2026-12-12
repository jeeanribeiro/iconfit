import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { URL } from 'node:url';
import pkg from '../package.json' with { type: 'json' };

const { homepage } = pkg;

const root = new URL('../playground/dist/', import.meta.url);
const titles = new Set();
const descriptions = new Set();
const previews = new Set();
for (const route of ['', 'guide/']) {
  const url = homepage + route;
  const file = new URL(route + 'index.html', root);
  const html = readFileSync(file, 'utf8');
  const title = /<title>([^<]+)<\/title>/.exec(html)?.[1];
  assert.ok(title);
  titles.add(title);
  assert.match(html.slice(0, 1024), /<meta charset="utf-8"/i);
  assert.equal(html.match(/<h1\b/g)?.length, 1);
  assert.equal(html.match(/rel="canonical"/g)?.length, 1);
  assert.ok(html.includes('rel="canonical" href="' + url + '"'));
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length, 'Duplicate HTML id on ' + url);

  const meta = Object.fromEntries(
    [...html.matchAll(/<meta\s+(?:name|property)="([^"]+)"\s+content="([^"]+)"/g)].map((m) => [
      m[1],
      m[2],
    ]),
  );
  assert.match(meta.robots, /^index,follow,/);
  assert.ok(meta.description);
  descriptions.add(meta.description);
  assert.equal(meta['og:url'], url);
  for (const key of ['og:', 'twitter:']) {
    assert.equal(meta[key + 'title'], title);
    assert.equal(meta[key + 'description'], meta.description);
    assert.ok(meta[key + 'image:alt']);
  }
  assert.equal(meta['twitter:image'], meta['og:image']);
  const preview = meta['og:image'];
  assert.ok(preview.startsWith(homepage));
  previews.add(preview);
  const png = readFileSync(new URL(preview.slice(homepage.length), root));
  assert.equal(png.readUInt32BE(16), 1200);
  assert.equal(png.readUInt32BE(20), 630);

  const ld = /<script type="application\/ld\+json">([^<]+)<\/script>/.exec(html);
  assert.ok(ld);
  const graph = JSON.parse(ld[1])['@graph'];
  const page = graph.find((node) => node['@type'] === 'WebPage');
  assert.equal(page.url, url);
  const entity = graph.find((node) => node['@id'] === page.mainEntity['@id']);
  assert.equal(entity['@type'], route ? 'TechArticle' : 'WebApplication');
  assert.equal(entity.description, meta.description);
  assert.equal(entity.url, url);
  assert.ok(
    graph.some((node) => node['@id'] === entity.author['@id'] && node.name === 'Jean Ribeiro'),
  );

  for (const [, href] of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
    const target = new URL(href, file);
    if (target.protocol !== 'file:') continue;
    if (target.pathname.endsWith('/')) target.pathname += 'index.html';
    assert.ok(existsSync(target), 'Missing local link ' + href);
    if (target.hash)
      assert.ok(readFileSync(target, 'utf8').includes('id="' + target.hash.slice(1) + '"'), href);
  }
}
for (const values of [titles, descriptions, previews]) assert.equal(values.size, 2);
console.log('Verified editor and guide metadata, headings, links and previews.');
