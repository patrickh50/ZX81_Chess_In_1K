# How the listings were transcribed and checked

The program's bytes come from the printed listings in *Your Computer*. Every part was checked mechanically as well as by eye.

## Checks applied to every part

- **Two printed copies.** Each part printed the code twice: as an assembly listing with bytes beside each instruction, and as a block of numbers to type in. Where both were legible, they were compared byte by byte.
- **Structure.** Every routine decodes as whole Z80 instructions and ends exactly where the next printed address begins. Every relative jump, absolute jump and CALL lands on the start of a real instruction (`tests/verify2.js`, `tests/verify3.js`).
- **Behaviour.** Each part was run in the emulator and checked against the article's description and screenshots.

## Part 1 (December 1982): 287 bytes

- Matches the magazine's Figure 1 screen exactly.
- **Printed mnemonic misprint:** at 16660 the listing says `INC C`, but the byte is 13, which is `DEC C`. The byte is correct, and it is why the file letters read HGFEDCBA.

## Part 2 (January 1983)

- Figure 7's assembly listing and Figures 3–6's number dumps agree on all 406 bytes. All 87 jumps and calls land on real instructions.
- **Printed mnemonic misprint:** at 17070 the listing says `INC HL`, but the byte is 43, which is `DEC HL`. The pawn tables are read backwards, which is how the white-pawn table (16778–16780) can share a byte with the DP2 routine.
- **One unclear byte:** at 16756 the print could be 183 or 185. 185 (`CP C`) is used, because with 183 no move could ever be accepted.
- **A quirk in the code as printed:** sliding pieces can pass through an enemy piece. The check at 17000 reads A after ADDLIST has overwritten it. Horne fixed this in Part 3 by wrapping ADDLIST in `PUSH AF`/`POP AF`.

## Part 3 (February 1983): 673 bytes, 16514–17186

Part 3 is a rewrite, not an add-on. The board is not drawn by code: it was built once on a 3K machine by REM 4 (Figure 3) and saved to tape with the screen in place. The emulator loads the program and display as they would arrive from that tape, then starts at DRIVER (16959).

The bytes were rebuilt from an OCR transcription of the code map. In that transcription many 0s were read as 8s, and some jump offsets were off by a digit. Each faulty byte was first deduced from instruction encodings, routine addresses and jump targets. All 18 were then confirmed against the printed pages:

| Address | Byte | Evidence |
|---|---|---|
| 16523 | 40 | JR Z (40): OCR "48"; target 16516 re-reads the keyboard |
| 16552 | 38 | LD C,38 = letter A; text truncated to "14 3" |
| 16572 | 105 | printed LD L,A but byte 105 is LD L,C; C=A here so either works |
| 16641 | 79 | JR Z to PAWN 16721 needs 79; OCR "73" |
| 16683 | 30 | JR C to 16714 (clean-up) needs 30; OCR "38" |
| 16702 | 40 | JR Z (40) not JR NC (48); OCR |
| 16722 | 230 | AND 128 (230); OCR "ADD N 238" |
| 16778 | 210 | JR NZ back to 16733 needs 210; image shows 210, OCR "218" |
| 16886 | 70 | LD DE,16454 (move list) to match ALIST/TEST LIST; OCR "78" |
| 16889 | 28 | LD BC,28: OCR "98"; image "28" |
| 16925 | 0 | CP 0 = enemy piece (STR code 0); OCR "8" |
| 16942 | 10 | JR Z to 16953 needs 10; OCR "18" |
| 16962 | 8 | LD A,8 (grey) clears the input echo cells |
| 16969 | 252 | DJNZ back to INC HL needs 252; OCR "251" |
| 16976 | 238 | JR NZ back to DRIVER needs 238; image shows 238 |
| 17048 | 65 | LD (16449),A resets the best score read back at 17111; OCR "69" |
| 17077 | 29 | JR Z to next square 17107 needs 29; OCR "23" |
| 17178 | 50 | LD (16512),A (50): stores the target square; OCR shows 58 (LD A,(nn)), which would not make sense here |

**Code map misprint:** in CHGSQ (17131) the code map prints the two `LD (HL),n` lines in swapped order, which would repaint vacated squares the wrong colour. The number dump (Figure 2, page 101) has `203 69 54 128 40 2 54 0`, the correct order, and that is used.

**ROM call:** SCORE calls 0x0724, the last four instructions of the ROM's NEWLINE routine (`LD (HL),B / DEC HL / LD (HL),C / DEC HL / LD (HL),E / DEC HL / LD (HL),D / RET`). This stores four bytes in one call, and the 64 it leaves in H serves as a scoring baseline. The emulator's stand-in reproduces exactly those effects.

**Limit:** the Figure 2 number dump was compared by eye. The faint rows near its end were matched only where they covered corrected bytes. A full game played to the end is the best remaining test.
