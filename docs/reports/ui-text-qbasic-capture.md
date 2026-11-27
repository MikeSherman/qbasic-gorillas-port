# Text screens and typed input on real QBasic 1.1 (issue #135)

Capture tool: `tools/dos/make-text-oracle.ps1` (see `tools/dos/README.md`). It patches a copy of the original GORILLA.BAS
(never committed) so the REAL `LINE INPUT`, `INPUT` and `GetNum` run with keys stuffed into the BIOS keyboard buffer
(0040:001E, 15 keys at most per stuffing), and dumps the screen after each input returns:

- SCREEN 0 screens: text memory B800:0000, 4000 bytes (character + attribute), with the BSAVE header cut. Hardware cursor not captured.
- SCREEN 9 prompts (angle/velocity mid-typing): the four bit planes, as `make-dos-oracle.ps1` does.
- SparklePause is cut to one pass that dumps phases a = 1..5 (the original's own `a` loop), so the sparkle frames are fixed.
- Real INPUT echo: a screen is dumped just after Enter (the typed text is on screen, the cursor on the next row), so the UI frame
  to compare is the one before Enter, without cursor.

A run takes about 4 s under the pinned DOSBox-X profile (EGA, fixed 30000 cycles, DOS 6.22, US). Scenario 2 adds a 12-key name cut to 10
characters, 2 rounds, gravity 5, angle 400 (rejected), `3.5.2a` (second dot and letter ignored), five backspaces past empty, empty Enter,
velocity 99.9, 360 and 0. P2's HUD sits at column 66, and a P2 velocity echo wraps to the next row, as in the UI.

Glyph pixels for text frames come from the DOSBox-X EGA ROM font dump (`ibm-ega__8x14.bin`); B800 text mode hides the font plane, so the
font is not read from the running machine. The compare (`tools/dos/text-compare.ts` on PR #69) found 0 differing pixels on all 28 + 27 frames.
Fixture and test on PR #69: `tools/dos/fixtures/qbasic-text/frames.json.gz`, `src/ui/text-qbasic.test.ts`.
