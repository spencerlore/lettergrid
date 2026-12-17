import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const run = (...args) => spawnSync(process.execPath, [join(root, 'bin/text-sprites.js'), ...args], { cwd: root, encoding: 'utf8' });

test('writes a png and an svg', t => {
  const dir = mkdtempSync(join(tmpdir(), 'text-sprites-'));
  t.after(() => rmSync(dir, { recursive: true }));

  const png = join(dir, 'owl.png');
  assert.equal(run('examples/owl.grid', '-o', png, '--scale', '4').status, 0);
  const bytes = readFileSync(png);
  assert.equal(bytes.toString('latin1', 1, 4), 'PNG');
  assert.equal(bytes.readUInt32BE(16), 14 * 4);
  assert.equal(bytes.readUInt32BE(20), 15 * 4);

  const svg = join(dir, 'cat.svg');
  assert.equal(run('examples/cat.grid', '--sheet', '--flip', '--pad', '1', '-o', svg).status, 0);
  assert.ok(readFileSync(svg, 'utf8').includes('viewBox="0 0 17 7"'));
});

test('prints to the terminal without -o', () => {
  const out = run('examples/crab.grid', '--frame', '2');
  assert.equal(out.status, 0);
  assert.equal(out.stdout.split('\n').length, 3);
  assert.ok(out.stdout.includes('\x1b[38;2;216;222;233m'));
});

test('--palette recolours the sprite', () => {
  const out = run('examples/crab.grid', '--palette', 'examples/nord.pal');
  assert.ok(out.stdout.includes('\x1b[38;2;208;135;112m'));
});

test('every example draws', () => {
  for (const name of ['owl', 'cat', 'crab', 'lyrist']) {
    assert.equal(run(`examples/${name}.grid`, '--sheet').status, 0, name);
  }
});

test('fails with a message, not a stack trace', () => {
  for (const args of [['missing.grid'], ['examples/cat.grid', '--frame', '3'], ['examples/cat.grid', '-o', 'cat.gif'], ['examples/cat.grid', '--scale', '0'], ['examples/cat.grid', '--nope']]) {
    const out = run(...args);
    assert.equal(out.status, 1, args.join(' '));
    assert.match(out.stderr, /^text-sprites: .+\n$/);
  }
});
