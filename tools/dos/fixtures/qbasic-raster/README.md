# QBasic 1.1 raster fixtures (real QBasic under DOSBox-X)

Each `<NAME>.BIN.gz` is one gzipped 640x350 SCREEN 9 frame: 224,000 bytes, one attribute (0..15) per pixel, row-major,
read back with `POINT` by the probe program named below. Captured 2026-11-27 with QBASIC.EXE (194,309 bytes,
SHA-1 92BE77D6...) in DOSBox-X 2026.10.01, pinned conf `docs/dos/dosbox-x.pinned.conf`. `machine=vgaonly`, `svga_s3` and
`fpu=false` give byte-identical images. `manifest.json` has the size and SHA-256 of each UNZIPPED image.

| image | probe | content |
|---|---|---|
| IMG1 | `probes/raster.bas` | the sun's 8 rays at DoSun's coordinates + two 72-line fans (both endpoint orders) |
| IMG2 | `probes/raster.bas` | 576 short lines, dx 0..15, dy 0..11, three directions, in 40x29 cells |
| IMG3 | `probes/raster.bas` | full circles r = 1..30 and r = 0.5..10 step .5 |
| IMG4 | `probes/raster.bas` | DoExplosion-style ring stacks (c = 0 TO 7 / 14 STEP .5) at fractional centres |
| IMG5 | `probes/raster.bas` | aspect default, 1, .5, 2, .7292 (r = 40), and aspect -1.57 rings r = 1..16 and 1..48 |
| IMG6 | `probes/raster.bas` | arcs: smile, gorilla legs, chest, arms, 16 test arcs (8 wrap through 0) |
| IMG7 | `probes/font.bas` | CHR$(32..126) on text row 1 (the 8x14 ROM font) |
| ARC1 | `probes/arcs.bas` | 280 arcs r = 10, start 0..6.28 step .0225, span .5 (wraps) |
| ARC2 | `probes/arcs.bas` | 280 arcs r = 9, start .011 + k*.0224, span .5 |
| ARC3 | `probes/arcs.bas` | 140 arcs r = 5 (span 1.1) and 140 arcs r = 8 (span 2.3) |
| ARC4 | `probes/arcs.bas` | 70 arcs r = 30, span 2.5 |
| ARC5 | `probes/arcs.bas` | every arc GORILLA.BAS draws (3 sprite poses, legs, chest, arms), sun body/smile/eyes/"o" mouth, 16 arcs ending on octant boundaries |
| PNT1 | `probes/paint.bas` | both suns as DoSun builds them (CIRCLE + PAINT + rays + smile or "o" mouth + eyes), 20 PAINTed circles, mouth fills, 3 harder PAINT shapes |

Reference models that reproduce every image at 0 differing pixels (run them on this folder):

```
node tools/dos/qbasic-circle.mjs tools/dos/fixtures/qbasic-raster   # IMG3..6, ARC1..5
node tools/dos/raster-rules.mjs  tools/dos/fixtures/qbasic-raster   # IMG2 (576/576), IMG1
node tools/dos/paint-check.mjs   tools/dos/fixtures/qbasic-raster   # PNT1
```

The rules are written out in `evidence/compare/qbasic-arc-rule.md` (gitignored report, local only) and in the comments of
`tools/dos/qbasic-circle.mjs` and `tools/dos/qbasic-line.mjs`.
