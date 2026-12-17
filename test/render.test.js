import test from 'node:test';
import assert from 'node:assert/strict';
import { inflateSync } from 'node:zlib';
import { flip, pad, sheet, toSVG, toPNG, toANSI } from '../src/index.js';
import { crc32 } from '../src/png.js';

const PAL = { a: '#FF0000', b: '#0000FF', c: '#00FF0080' };

// Reads back what encodePNG writes: one IDAT, filter 0 on every row.
function decode(png) {
  assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  const chunks = {};
  for (let at = 8; at < png.length;) {
    const length = png.readUInt32BE(at), type = png.toString('latin1', at + 4, at + 8);
    const data = png.subarray(at + 8, at + 8 + length);
    assert.equal(png.readUInt32BE(at + 8 + length), crc32(png.subarray(at + 4, at + 8 + length)), `${type} checksum`);
    chunks[type] = data;
    at += length + 12;
  }
  const width = chunks.IHDR.readUInt32BE(0), height = chunks.IHDR.readUInt32BE(4);
  assert.deepEqual([...chunks.IHDR.subarray(8)], [8, 6, 0, 0, 0]);
  assert.equal(chunks.IEND.length, 0);
  const raw = inflateSync(chunks.IDAT), stride = width * 4 + 1;
  assert.equal(raw.length, stride * height);
  const rows = [];
  for (let j = 0; j < height; j++) {
    assert.equal(raw[j * stride], 0);
    const row = [];
    for (let i = 0; i < width; i++) row.push(raw.readUInt32BE(j * stride + 1 + i * 4).toString(16).padStart(8, '0'));
    rows.push(row);
  }
  return { width, height, rows };
}

test('crc32 matches the usual check value', () => {
  assert.equal(crc32(Buffer.from('123456789')), 0xCBF43926);
});

test('png: one pixel per letter, transparent where empty', () => {
  const { width, height, rows } = decode(toPNG(['ab', '.c'], PAL));
  assert.equal(width, 2);
  assert.equal(height, 2);
  assert.deepEqual(rows, [['ff0000ff', '0000ffff'], ['00000000', '00ff0080']]);
});

test('png: scale repeats each pixel', () => {
  const { width, height, rows } = decode(toPNG(['a.'], PAL, { scale: 3 }));
  assert.equal(width, 6);
  assert.equal(height, 3);
  for (const row of rows) assert.deepEqual(row, ['ff0000ff', 'ff0000ff', 'ff0000ff', '00000000', '00000000', '00000000']);
});

test('png: bg fills the empty pixels', () => {
  assert.deepEqual(decode(toPNG(['.a'], PAL, { bg: '#2E3440' })).rows, [['2e3440ff', 'ff0000ff']]);
});

test('png: a letter without a colour is an error', () => {
  assert.throws(() => toPNG(['az'], PAL), /no colour for "z"/);
});

test('svg: runs of one letter become one rect', () => {
  const svg = toSVG(['aaab', '.a.a'], PAL);
  assert.equal(svg.match(/<rect/g).length, 4);
  assert.ok(svg.includes('<rect x="0" y="0" width="3" height="1" fill="#FF0000"/>'));
  assert.ok(svg.includes('<rect x="3" y="0" width="1" height="1" fill="#0000FF"/>'));
  assert.ok(svg.includes('<rect x="1" y="1" width="1" height="1" fill="#FF0000"/>'));
  assert.ok(svg.includes('<rect x="3" y="1" width="1" height="1" fill="#FF0000"/>'));
});

test('svg: scale changes the size, not the drawing', () => {
  const svg = toSVG(['ab', 'ba'], PAL, { scale: 8 });
  assert.ok(svg.includes('viewBox="0 0 2 2" width="16" height="16"'));
});

test('svg: bg goes underneath', () => {
  const svg = toSVG(['.a'], PAL, { bg: '#2E3440' });
  assert.ok(svg.indexOf('fill="#2E3440"') < svg.indexOf('fill="#FF0000"'));
});

test('flip mirrors each row', () => {
  assert.deepEqual(flip(['ab.', '..a']), ['.ba', 'a..']);
});

test('pad adds an empty border', () => {
  assert.deepEqual(pad(['a'], 1), ['...', '.a.', '...']);
});

test('sheet puts frames side by side with a gap', () => {
  assert.deepEqual(sheet([['aa', 'aa'], ['b.', '.b']]), ['aa.b.', 'aa..b']);
});

test('sheet stands shorter frames on the bottom', () => {
  assert.deepEqual(sheet([['a', 'a', 'a'], ['bb']], 2), ['a....', 'a....', 'a..bb']);
});

test('ansi: two rows of pixels per line of text', () => {
  const text = toANSI(['a.', 'b.', '.a'], PAL);
  const lines = text.split('\n');
  assert.equal(lines.length, 3); // two lines and the last newline
  assert.equal(lines[0], '\x1b[38;2;255;0;0m\x1b[48;2;0;0;255m▀\x1b[0m ');
  assert.equal(lines[1], ' \x1b[38;2;255;0;0m▀\x1b[0m');
});
