import test from 'node:test';
import assert from 'node:assert/strict';
import { parse, parsePalette } from '../src/index.js';

test('reads the palette and the rows', () => {
  const { palette, frames } = parse('a #ff0000\nb #00FF00\n\nab\nba\n');
  assert.deepEqual(palette, { a: '#FF0000', b: '#00FF00' });
  assert.deepEqual(frames, [['ab', 'ba']]);
});

test('splits frames on ---', () => {
  const { frames } = parse('a #000000\n\naa\n---\na.\n.a\n---\n');
  assert.deepEqual(frames, [['aa'], ['a.', '.a']]);
});

test('skips comments, blank lines and Windows line endings', () => {
  const { palette, frames } = parse('; a sprite\r\na #000000 ; ink\r\n\r\n; top\r\na.a\r\n\r\n.a.\r\n');
  assert.deepEqual(palette, { a: '#000000' });
  assert.deepEqual(frames, [['a.a', '.a.']]);
});

test('pads short rows to the widest one', () => {
  const { frames } = parse('a #000000\n\na\naaa\naa\n');
  assert.deepEqual(frames, [['a..', 'aaa', 'aa.']]);
});

test('keeps an alpha channel when the colour has one', () => {
  assert.deepEqual(parse('a #00000080\n\na\n').palette, { a: '#00000080' });
});

test('colours passed in replace the ones in the file', () => {
  const { palette } = parse('a #000000\n\nab\n', { palette: { a: '#111111', b: '#222222' } });
  assert.deepEqual(palette, { a: '#111111', b: '#222222' });
});

test('says where a letter without a colour is', () => {
  assert.throws(() => parse('a #000000\n\naa\n---\naa\naxa\n'), {
    message: 'line 6: no colour for "x" (frame 2, row 2, column 2)'
  });
});

test('rejects a bad palette line', () => {
  assert.throws(() => parse('a red\n\na\n'), /line 1: expected a letter and a hex colour/);
  assert.throws(() => parse('. #000000\n\na\n'), /"\." cannot be a palette letter/);
});

test('rejects a file with no rows', () => {
  assert.throws(() => parse('a #000000\n; nothing here\n'), /no rows found/);
});

test('reads a .pal file', () => {
  assert.deepEqual(parsePalette('; people\nk #2e3440  ; eyes\n\ns #E5B8A4\n'), { k: '#2E3440', s: '#E5B8A4' });
  assert.throws(() => parsePalette('k #2e3440\nkk\n'), /line 2/);
});
