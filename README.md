# lettergrid

Pixel sprites kept as text. A sprite is a grid of letters, each letter is a colour, and `.` is
empty. lettergrid reads those files and writes a PNG or an SVG, or draws the sprite in the terminal.

This is how the pixel art on my site is stored, pulled out into its own tool. A sprite is a few
lines in a text file, so I can change it in any editor and a diff shows exactly which pixels moved.

![The owl emblem from my site](examples/out/owl.png)

## The format

```
; The lyre player from the academy.
h #3B4252  ; hair
s #E5B8A4  ; skin
t #B48EAD  ; tunic
T #957491  ; tunic shade
g #EBCB8B  ; hem
G #F3E3BD  ; lyre
n #966151  ; lyre arm
k #2E3440  ; sandal

..hhh...
.hhss...
.hsss...
..ttt.G.
.tttsGnG
.ttttGGG
.tttTss.
.ggggTs.
......k.
```

- A letter, a space and a hex colour gives that letter a colour. `#RRGGBBAA` works too.
- Any other line is a row of pixels. Short rows are filled out with `.` on the right.
- A line of `---` starts the next frame.
- `;` starts a comment.

A `.pal` file is the same thing with only the colour lines. It is for sharing one palette
between sprites, or for recolouring one.

## Use it

It needs Node 20 or newer and nothing else. Clone it and run `npm link` in the folder to get
the `lettergrid` command, or call `node bin/lettergrid.js` in its place.

```
lettergrid examples/lyrist.grid
```

With no output file the sprite is drawn in the terminal. To write a file:

```
lettergrid examples/owl.grid -o owl.png --scale 12 --pad 2 --bg "#2E3440"
lettergrid examples/cat.grid -o cat.svg --sheet --scale 16
lettergrid examples/crab.grid -o crab.png --sheet --scale 16 --palette examples/nord.pal
```

| Option | What it does |
| --- | --- |
| `-o file` | Write a `.png` or `.svg`. The ending decides which. |
| `--scale n` | Size of one sprite pixel in the output. Default 1. |
| `--frame n` | Which frame to draw, counting from 1. Default 1. |
| `--sheet` | Draw every frame side by side with a one pixel gap. |
| `--flip` | Mirror left to right. |
| `--pad n` | Empty pixels around the sprite. |
| `--bg #hex` | Fill the background. Without it the background is transparent. |
| `--palette file` | Colours from a `.pal` file. They replace the ones in the `.grid` file. |

The crab is white-scale in its own file. With `--palette examples/nord.pal` it comes out like this:

![Two crab frames in orange](examples/out/crab.png)

From code:

```js
import { readFileSync, writeFileSync } from 'node:fs';
import { parse, flip, toPNG, toSVG } from 'lettergrid';

const { palette, frames } = parse(readFileSync('examples/cat.grid', 'utf8'));
writeFileSync('cat.png', toPNG(flip(frames[0]), palette, { scale: 8 }));
writeFileSync('cat.svg', toSVG(frames[1], palette));
```

A frame is an array of strings, so `flip`, `pad` and `sheet` are a few lines each and it is
easy to add your own.

## How it works

- The PNG is written by hand in `src/png.js`: 8-bit RGBA, no row filtering, one compressed
  chunk from `node:zlib`, and a CRC table for the checksums. That is all a sprite needs.
- The SVG is one `<rect>` per run of the same letter in a row, with `shape-rendering="crispEdges"`
  so the pixels stay sharp at any size.
- The terminal view uses half-block characters. Each line of text carries two rows of pixels,
  one as the foreground colour and one as the background, which keeps the pixels square.

`npm test` runs the tests. The PNG ones decode the file again and compare it pixel by pixel.

## Limits

- One character per colour. `.` and `;` are taken, and a row cannot be exactly `---`.
- PNGs are plain RGBA, not indexed. At this size it does not matter: the owl above is about 1 KB.
- No animated output. `--sheet` puts the frames next to each other and that is it.
- The terminal view needs a terminal with 24-bit colour.
- `--bg` does not blend with half-transparent colours; they are written as they are.

## License

MIT
