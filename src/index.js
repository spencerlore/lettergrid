// A sprite is a grid of letters. Each letter is a colour from the palette and '.' is empty.
// A frame is an array of equal-length strings, one per row.
import { encodePNG } from './png.js';

const PAL_LINE = /^(\S)\s+(#(?:[0-9a-f]{6}|[0-9a-f]{8}))\s*(?:;.*)?$/i;

function paletteLine(line, n) {
  const m = PAL_LINE.exec(line);
  if (!m) throw new Error(`line ${n}: expected a letter and a hex colour, got "${line}"`);
  if (m[1] === '.' || m[1] === ';') throw new Error(`line ${n}: "${m[1]}" cannot be a palette letter`);
  return [m[1], m[2].toUpperCase()];
}

// A .pal file: nothing but palette lines and comments.
export function parsePalette(text) {
  const palette = {};
  text.split(/\r?\n/).forEach((raw, n) => {
    const line = raw.trim();
    if (!line || line[0] === ';') return;
    const [letter, hex] = paletteLine(line, n + 1);
    palette[letter] = hex;
  });
  return palette;
}

// A .grid file: palette lines, then rows. A line of '---' starts the next frame.
// Colours passed in opts.palette win over the ones in the file.
export function parse(text, { palette: over = {} } = {}) {
  const own = {};
  const frames = [[]];
  text.split(/\r?\n/).forEach((raw, n) => {
    const line = raw.trim();
    if (!line || line[0] === ';') return;
    if (line === '---') frames.push([]);
    else if (/\s/.test(line)) {
      const [letter, hex] = paletteLine(line, n + 1);
      own[letter] = hex;
    } else frames.at(-1).push({ text: line, line: n + 1 });
  });

  const palette = { ...own, ...over };
  const kept = frames.filter(f => f.length);
  if (!kept.length) throw new Error('no rows found');
  return {
    palette,
    frames: kept.map((rows, f) => {
      const width = Math.max(...rows.map(r => r.text.length));
      return rows.map((r, j) => {
        for (let i = 0; i < r.text.length; i++) {
          const ch = r.text[i];
          if (ch !== '.' && !palette[ch]) {
            throw new Error(`line ${r.line}: no colour for "${ch}" (frame ${f + 1}, row ${j + 1}, column ${i + 1})`);
          }
        }
        return r.text.padEnd(width, '.');
      });
    })
  };
}

function rgba(hex) {
  const n = parseInt(hex.slice(1), 16);
  return hex.length === 9
    ? [n >>> 24, (n >> 16) & 255, (n >> 8) & 255, n & 255]
    : [n >> 16, (n >> 8) & 255, n & 255, 255];
}

function colour(palette, ch) {
  if (!palette[ch]) throw new Error(`no colour for "${ch}"`);
  return palette[ch];
}

export const flip = frame => frame.map(row => [...row].reverse().join(''));

export function pad(frame, n = 1) {
  const blank = '.'.repeat(frame[0].length + n * 2);
  const side = '.'.repeat(n);
  return [...Array(n).fill(blank), ...frame.map(row => side + row + side), ...Array(n).fill(blank)];
}

// Frames side by side, standing on the same ground line.
export function sheet(frames, gap = 1) {
  const height = Math.max(...frames.map(f => f.length));
  const rows = Array(height).fill('');
  frames.forEach((f, n) => {
    const width = f[0].length;
    for (let j = 0; j < height; j++) {
      const row = f[j - (height - f.length)] ?? '.'.repeat(width);
      rows[j] += (n ? '.'.repeat(gap) : '') + row;
    }
  });
  return rows;
}

export function toSVG(frame, palette, { scale = 1, bg } = {}) {
  const w = frame[0].length, h = frame.length;
  let rects = bg ? `<rect width="${w}" height="${h}" fill="${bg}"/>` : '';
  frame.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      if (row[i] === '.') continue;
      // One rect per run of the same letter keeps the file small.
      let e = i;
      while (e < row.length && row[e] === row[i]) e++;
      rects += `<rect x="${i}" y="${j}" width="${e - i}" height="1" fill="${colour(palette, row[i])}"/>`;
      i = e - 1;
    }
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w * scale}" height="${h * scale}" shape-rendering="crispEdges">${rects}</svg>\n`;
}

export function toPNG(frame, palette, { scale = 1, bg } = {}) {
  const W = frame[0].length * scale, H = frame.length * scale;
  const pixels = Buffer.alloc(W * H * 4);
  const back = bg ? rgba(bg) : [0, 0, 0, 0];
  const seen = {};
  for (let j = 0; j < H; j++) {
    const row = frame[Math.floor(j / scale)];
    for (let i = 0; i < W; i++) {
      const ch = row[Math.floor(i / scale)];
      pixels.set(ch === '.' ? back : (seen[ch] ??= rgba(colour(palette, ch))), (j * W + i) * 4);
    }
  }
  return encodePNG(W, H, pixels);
}

// For the terminal. A character cell is about twice as tall as it is wide, so each line of
// text carries two rows of pixels: the top one as the foreground of a half block, the
// bottom one as its background.
export function toANSI(frame, palette) {
  const code = (layer, ch) => `\x1b[${layer};2;${rgba(colour(palette, ch)).slice(0, 3).join(';')}m`;
  let out = '';
  for (let j = 0; j < frame.length; j += 2) {
    for (let i = 0; i < frame[j].length; i++) {
      const top = frame[j][i], bottom = frame[j + 1]?.[i] ?? '.';
      if (top === '.' && bottom === '.') out += ' ';
      else if (bottom === '.') out += code(38, top) + '▀\x1b[0m';
      else if (top === '.') out += code(38, bottom) + '▄\x1b[0m';
      else out += code(38, top) + code(48, bottom) + '▀\x1b[0m';
    }
    out += '\n';
  }
  return out;
}
