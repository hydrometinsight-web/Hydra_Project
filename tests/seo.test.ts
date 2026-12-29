import test from 'node:test'
import assert from 'node:assert/strict'
import { articleHtml, faqOf, metaDescription, metaTitle, plain } from '../lib/seo'
import { GROUPS, TERMS } from '../lib/glossary'
import { TOPICS } from '../lib/topics'

test('titles keep the brand only when it fits', () => {
  assert.equal(metaTitle('Short title'), 'Short title')
  assert.deepEqual(metaTitle('Energy Fuels signs MoU with Germany and the Netherlands to double magnet capacity'), { absolute: 'Energy Fuels signs MoU with Germany and the Netherlands to double magnet capacity' })
})
test('descriptions are short and end cleanly', () => {
  const s = 'The non-binding MoU would add about 1,000 t/y of rare earth magnet capacity at VAC sites by end-2029, with Germany considering equity. It depends on Energy Fuels closing its VAC purchase first.'
  assert.equal(metaDescription(s, 'x'), 'The non-binding MoU would add about 1,000 t/y of rare earth magnet capacity at VAC sites by end-2029, with Germany considering equity.')
  const l = metaDescription('word '.repeat(80), 'x'); assert.ok(l.length <= 158 && l.endsWith('word…')); assert.equal(metaDescription(null, 'fallback'), 'fallback'); assert.equal(metaDescription('<p>A &amp; B</p>', 'x'), 'A & B')
})
test('one h1, anchors, table of contents', () => {
  const r = articleHtml('<h1 class="a">Top</h1><p>x</p><h2>Same</h2><h2>Same</h2><h3 id="own">Sub</h3><h2></h2>', 0)
  assert.equal(r.html, '<h2 class="a" id="top">Top</h2><p>x</p><h2 id="same">Same</h2><h2 id="same-2">Same</h2><h3 id="own">Sub</h3><h2></h2>'); assert.deepEqual(r.toc.map((t) => t.id), ['top', 'same', 'same-2'])
})
test('glossary links: first mention only, never in links, headings or tables', () => {
  const r = articleHtml('<h2>Solvent extraction</h2><p>In <a href="/x">solvent extraction</a> and solvent extraction, then Solvent extraction. <strong>Black mass</strong> feeds it.</p><table><tr><td>raffinate</td></tr></table><p>The ccd and CCD, cementation-like, non-cementation.</p>', 9).html
  assert.equal((r.match(/glossary-link/g) ?? []).length, 3); assert.ok(r.includes('and <a href="/glossary#solvent-extraction" class="glossary-link">solvent extraction</a>, then Solvent')); assert.ok(r.includes('The ccd and <a href="/glossary#ccd"')); assert.ok(r.includes('<td>raffinate</td>')); assert.ok(!r.includes('#cementation'))
  assert.equal(plain(r), plain(articleHtml('<h2>Solvent extraction</h2><p>In <a href="/x">solvent extraction</a> and solvent extraction, then Solvent extraction. <strong>Black mass</strong> feeds it.</p><table><tr><td>raffinate</td></tr></table><p>The ccd and CCD, cementation-like, non-cementation.</p>', 0).html))
  assert.equal((articleHtml('<p>black mass, raffinate, HPAL, jarosite, bioleaching</p>', 2).html.match(/glossary-link/g) ?? []).length, 2)
})
test('questions and answers', () => {
  const f = faqOf('<h2>A</h2><h3>No?</h3><p>n</p><h2>Frequently asked questions</h2><h3>Q1?</h3><p>A <b>one</b>.</p><h3>Q2?</h3><p>Two</p><h2>Sources</h2><h3>x</h3>'); assert.deepEqual(f, [{ q: 'Q1?', a: 'A one.' }, { q: 'Q2?', a: 'Two' }])
})
test('glossary is complete and quotable', () => {
  assert.equal(new Set(TERMS.map((t) => t.id)).size, TERMS.length); for (const t of TERMS) { assert.ok(GROUPS.includes(t.group)); const n = t.text.split(' ').length; assert.ok(n >= 24 && n <= 75, `${t.id} ${n} words`) }
  for (const t of TOPICS) { assert.ok(t.metaTitle.length <= 70, `${t.slug} title ${t.metaTitle.length}`); assert.ok(t.metaDescription.length <= 175, `${t.slug} description ${t.metaDescription.length}`) }
})
