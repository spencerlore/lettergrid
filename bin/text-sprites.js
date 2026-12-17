#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs';
import { extname } from 'node:path';
import { parse, parsePalette, flip, pad, sheet, toSVG, toPNG, toANSI } from '../src/index.js';

const USAGE = `text-sprites <file.grid> [options]

  -o, --out <file>    write a .png or .svg (without it the sprite is printed in the terminal)
  --scale <n>         size of one sprite pixel in the output, default 1
  --frame <n>         which frame to draw, counting from 1, default 1
  --sheet             draw every frame side by side
  --flip              mirror left to right
  --pad <n>           empty pixels around the sprite
  --bg <#hex>         fill the background instead of leaving it transparent
  --palette <file>    colours that replace the ones in the .grid file`;

function fail(message) {
  console.error(`text-sprites: ${message}`);
  process.exit(1);
}

const opts = { scale: 1, frame: 1, pad: 0 };
const args = process.argv.slice(2);
for (let n = 0; n < args.length; n++) {
  const a = args[n];
  const value = () => args[++n] ?? fail(`${a} needs a value`);
  const whole = min => {
    const v = Number(value());
    return Number.isInteger(v) && v >= min ? v : fail(`${a} needs a whole number, ${min} or more`);
  };
  if (a === '-h' || a === '--help') { console.log(USAGE); process.exit(0); }
  else if (a === '-o' || a === '--out') opts.out = value();
  else if (a === '--scale') opts.scale = whole(1);
  else if (a === '--frame') opts.frame = whole(1);
  else if (a === '--pad') opts.pad = whole(0);
  else if (a === '--sheet') opts.sheet = true;
  else if (a === '--flip') opts.flip = true;
  else if (a === '--bg') opts.bg = value();
  else if (a === '--palette') opts.palette = value();
  else if (a.startsWith('-')) fail(`unknown option ${a}`);
  else if (opts.file) fail('one .grid file at a time');
  else opts.file = a;
}
if (!opts.file) { console.error(USAGE); process.exit(1); }
if (opts.bg && !/^#[0-9a-f]{6}$/i.test(opts.bg)) fail('--bg needs a colour like #2E3440');

try {
  const over = opts.palette ? parsePalette(readFileSync(opts.palette, 'utf8')) : {};
  const { palette, frames } = parse(readFileSync(opts.file, 'utf8'), { palette: over });
  if (!opts.sheet && opts.frame > frames.length) fail(`${opts.file} has ${frames.length} frame${frames.length === 1 ? '' : 's'}`);

  // Flip each frame before laying out the sheet, so the frames stay in order.
  const picked = (opts.sheet ? frames : [frames[opts.frame - 1]]).map(f => opts.flip ? flip(f) : f);
  let frame = picked.length > 1 ? sheet(picked) : picked[0];
  if (opts.pad) frame = pad(frame, opts.pad);

  if (!opts.out) process.stdout.write(toANSI(frame, palette));
  else {
    const ext = extname(opts.out).toLowerCase();
    if (ext === '.svg') writeFileSync(opts.out, toSVG(frame, palette, opts));
    else if (ext === '.png') writeFileSync(opts.out, toPNG(frame, palette, opts));
    else fail('the output has to end in .png or .svg');
  }
} catch (err) {
  fail(err.code === 'ENOENT' ? `cannot read ${err.path}` : err.message);
}
