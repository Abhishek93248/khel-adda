import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

const dir = new URL('../public/', import.meta.url), files = fs.readdirSync(dir);
test('every page script parses, and everything it imports exists', () => {
  for (const f of files.filter(f => f.endsWith('.js'))) {
    const src = fs.readFileSync(new URL(f, dir), 'utf8');
    const r = spawnSync(process.execPath, ['--input-type=module', '--check', '-'], { input: src, encoding: 'utf8' });
    assert.equal(r.status, 0, `${f}: ${r.stderr}`);
    for (const [, names, from] of src.matchAll(/import \{([^}]+)\} from '\.?\/([a-z]+\.js)'/g)) {
      const target = fs.readFileSync(new URL(from, dir), 'utf8');
      for (const n of names.split(',').map(s => s.trim())) assert.match(target, new RegExp(`export (async function|function|class) ${n}\\b|export (const|let) ([^;\\n]*, )?${n}\\b|export \\{[^}]*\\b${n}\\b`), `${f} imports ${n} from ${from}`);
    }
  }
});
test('element ids used by the scripts are in the pages', () => {
  for (const [js, html] of [['display.js', 'index.html'], ['play.js', 'play.html']]) {
    const page = fs.readFileSync(new URL(html, dir), 'utf8');
    for (const [, id] of fs.readFileSync(new URL(js, dir), 'utf8').matchAll(/\$\('([a-zA-Z]+)'\)/g)) assert.ok(page.includes(`id="${id}"`), `${js}: #${id}`);
  }
});

test('every game and every person has a picture', async () => {
  const { existsSync } = await import('node:fs'), at = f => new URL(`../public/art/${f}.webp`, import.meta.url); for (const g of ['badminton', 'table', 'tennis', 'volleyball', 'brawl', 'kites', 'rickshaw', 'golf', 'archery', 'bowling', 'penalty', ...'abcdefgh'.split('').map(c => `look-${c}`)]) assert.ok(existsSync(at(g)), g);
});
