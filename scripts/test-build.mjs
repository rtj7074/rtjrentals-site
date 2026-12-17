import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const dist = path.join(root, 'dist');
const siteData = JSON.parse(fs.readFileSync(path.join(root, 'data', 'site.json'), 'utf8'));

test('all referenced property photos exist on disk and every property has hospitableNickname', () => {
  for (const p of siteData.properties) {
    assert.ok(p.hospitableNickname, `${p.slug} has hospitableNickname`);
    assert.ok(Array.isArray(p.photos) && p.photos.length > 0, `${p.slug} has photos`);
    for (const rel of p.photos) {
      const full = path.join(root, rel.replace(/^\/+/, ''));
      assert.ok(fs.existsSync(full), `Missing photo for ${p.slug}: ${rel}`);
    }
  }
});

test('header logos have explicit SVG dimensions and CSS height so they never collapse to 0x0', () => {
  for (const file of ['rtj-logo-color.svg', 'rtj-logo-white.svg']) {
    const svg = fs.readFileSync(path.join(root, 'assets', 'images', file), 'utf8');
    assert.match(svg, /\bwidth="197"/, `${file} has explicit width`);
    assert.match(svg, /\bheight="80"/, `${file} has explicit height`);
  }
  const css = fs.readFileSync(path.join(root, 'assets', 'css', 'styles.css'), 'utf8');
  assert.match(css, /\.site-header img\s*\{[^}]*\bheight:\s*40px/);
});

test('CSS meets WCAG AA primary CTA contrast and keeps mobile booking widget visible', () => {
  const css = fs.readFileSync(path.join(root, 'assets', 'css', 'styles.css'), 'utf8');
  assert.equal(/\.book\s*\{\s*display\s*:\s*none/i.test(css), false, '.book must stay visible on mobile');
  assert.match(css, /--accent:\s*#a95f2d/i, 'primary CTA accent meets WCAG AA contrast');
});

test('dist HTML outputs are valid for current build mode (production or BASE_PATH preview)', () => {
  const indexHtml = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
  const contactHtml = fs.readFileSync(path.join(dist, 'contact', 'index.html'), 'utf8');
  const isPreview = indexHtml.includes('<meta name="robots" content="noindex, nofollow">');

  assert.match(indexHtml, /data-market="Cartersville, GA"/);
  assert.match(indexHtml, /width="99" height="40"/);
  assert.match(contactHtml, /contact-submit\.php"/);

  if (!isPreview) {
    assert.match(indexHtml, /<link rel="canonical" href="https:\/\/rtjrentals\.com\/">/);
    assert.match(contactHtml, /<link rel="canonical" href="https:\/\/rtjrentals\.com\/contact\/">/);
    assert.ok(fs.existsSync(path.join(dist, 'contact-submit.php')), 'contact-submit.php copied to dist');

    const sitemap = fs.readFileSync(path.join(dist, 'sitemap.xml'), 'utf8');
    assert.match(sitemap, /https:\/\/rtjrentals\.com\/property\/cartersville-cassville-rd\//);

    const robots = fs.readFileSync(path.join(dist, 'robots.txt'), 'utf8');
    assert.match(robots, /Sitemap: https:\/\/rtjrentals\.com\/sitemap\.xml/);

    const htaccess = fs.readFileSync(path.join(dist, '.htaccess'), 'utf8');
    assert.match(htaccess, /RewriteRule \^CollegePark/);
    assert.match(htaccess, /X-Content-Type-Options "nosniff"/);
  }
});

test('bluehost-cron/units.json stays in sync with bookable properties in site.json', () => {
  const units = JSON.parse(fs.readFileSync(path.join(root, 'bluehost-cron', 'units.json'), 'utf8'));
  const expectedSlugs = siteData.properties.filter((p) => p.bookable !== false).map((p) => p.slug);
  assert.deepEqual(units.map((u) => u.slug), expectedSlugs);
});

test('owner first names do not appear in site.json reviews or outside /about/ in dist/', () => {
  const ownerRe = /\b(rodlyn|tanya|rod)\b/i;
  for (const r of siteData.reviews || []) {
    assert.equal(ownerRe.test(r.text || ''), false, `Owner name leaked in review: ${r.text}`);
  }
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === 'about' || entry.name === 'about-us') continue;
        walk(full);
      } else if (entry.name.endsWith('.html')) {
        const html = fs.readFileSync(full, 'utf8');
        assert.equal(ownerRe.test(html), false, `Owner name leaked in ${path.relative(dist, full)}`);
      }
    }
  };
  walk(dist);
});
