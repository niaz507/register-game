# Register

A small game about risograph registration. One ink is already on the paper. A second plate has slipped. You bring the two impressions back into one, then register the sheet.

**Live:** https://niaz507.github.io/register-game/

![Register on a desktop, the first pull with the rose plate still doubled](assets/desktop.png)

![The same round on a phone](assets/mobile.png)

Lamp, on the same aubergine, bone, saffron, and rose:

![Register under the lamp](assets/lamp.png)

## The idea

A risograph print is two passes, not one picture. The key plate goes down first. The second drum has to land on that impression, or the sheet looks doubled and cheap. Register keeps that judgement. You drag the loose plate, nudge it, and on later rounds turn it, until the saffron and the dusty rose sit as one. Then you press Register.

The score is the leftover geometry, not a guess from the picture. The key sits at the origin. The second plate arrives at a true offset: a shift, and from the fourth sheet a turn. After you lock, the remaining translation and rotation are compared with register, which is the same as comparing the correction you made with the true offset. A perfect lock, inside that sheet’s tolerance, scores 125. Eight perfect sheets are 1000.

The arithmetic lives in `register.js`, with no DOM, so the page and the tests share it.

Eight rounds. The first is a small shift. Then the miss grows, then the drum can slip, then the tolerance tightens and the grid grows finer. A word prints the job. The same word prints it again. A blank word uses the day’s date. At the end there is a proof: a score, a rank, and a line you can copy. The best total is kept in the browser.

[Designed by Niazur Rahman](https://www.niazur.me)

## How to play

The saffron ink is the key. The dusty rose plate is the one that moved. Corner marks belong to both plates, the way a press sheet does. Before you lock, nothing shows the true seat.

| | |
| --- | --- |
| Drag, or a touch | Move the rose plate. |
| Arrows | Nudge the plate. Shift takes a finer step. |
| Turn left / Turn right, or [ / ] | Rotate the plate, from the fourth sheet on. Shift is a finer turn. |
| Return the plate | Put this sheet back to the offset it arrived with. |
| Register, or Enter | Lock the sheet. A hairline then shows where the plate should have sat. |
| Next sheet, or Enter | Continue. After the eighth sheet, the proof. |
| Job, then Enter | Print that word from the first sheet. |

After you lock, the note names the miss: left or right of the key, above or below, turned too far clockwise or anticlockwise. Locking is final for that sheet.

Night is the first setting: aubergine ground, bone type. Lamp turns the page to bone and keeps the same inks. The choice is remembered. The best score is remembered too.

## Scoring

Translation is the leftover shift, in sheet units. Rotation is turned into a length at the motif’s radius, so a degree on a wide mark costs more than a degree on a small one. Those two lengths combine. If the combined leftover sits inside the sheet’s tolerance, the lock is treated as true and scores 125. Past the tolerance the points fall.

| Leftover, first sheet, tolerance 1.35 | Points, out of 125 |
| --- | --- |
| 0 to 1.35 | 125 |
| 2.5 | 87 |
| 4 | 54 |
| 6 | 29 |
| 9 | 11 |

A later sheet is stricter. The same leftover that still counted as true on the first pull will lose marks on the last impression.

At the end, Copy puts the result on the clipboard, for example `Register 848/1000 · Press hand`.

| Score | Rank |
| --- | --- |
| 920–1000 | Master printer |
| 780–919 | Press hand |
| 600–779 | Register clerk |
| 400–599 | Second pass |
| Below 400 | Out of register |

## Type and colour

This is not the warm paper and forest green of the calculator, not the cream and madder of Kern, not the zinc and lemon of Swatch, not the cloth and apricot of Dowse, and not the buttercream and cocoa of Inlay. A registration game should look like a night press: aubergine around a bone sheet, saffron for the key and the thing you commit, dusty rose for the second ink.

The faces are a high-contrast display, a Swedish grotesque, and a monospace with a wide figure.

| Role | Face | Why |
| --- | --- | --- |
| Display | [Gloock](https://fonts.google.com/specimen/Gloock) | Duarte Pinto. A sharp old-style with a small x-height and a poster colour. The wordmark, the sheet names, and the rank. It is used at its only weight, 400. |
| Text | [Familjen Grotesk](https://fonts.google.com/specimen/Familjen+Grotesk) | Familjen. A text grotesque with real italics. The notes, the hints, and the miss lines. |
| Labels | [Azeret Mono](https://fonts.google.com/specimen/Azeret+Mono) | Displaay. A monospace drawn for figures and short labels. The round index, the job word, the score, and the share line. |

All three are free under the Open Font License and loaded from Google Fonts. None of them is Inter, Roboto, Poppins, Syne, or Manrope, and none of them was used on the earlier showcase games.

The palette is aubergine, bone, saffron, and dusty rose. There is no blue, and no gradient.

| Token | Night | Lamp | Use |
| --- | --- | --- | --- |
| Aubergine | `#2A1233` | `#2A1233` | Night ground, lamp type |
| Bone | `#F3EBDD` | `#F3EBDD` | Night type, lamp ground, the sheet |
| Saffron | `#E3A008` | `#E3A008` | Key plate, Register, the top rule |
| Dusty rose | `#C45C7A` | `#C45C7A` | Second plate |
| Muted | `#CBB8C4` | `#5C3D52` | Notes, the sheet sentence |

Bone on aubergine is about 14.4:1. Muted on aubergine is about 9.1:1, and muted on the lamp ground is about 7.9:1. Aubergine on saffron is about 7.5:1, so the Register label holds. Dusty rose is an ink on the sheet, not a colour for small type. Focus is a 2px ring, 3px outside the control. `prefers-reduced-motion` collapses the short transitions. The sheet keeps its two inks in forced-colours mode only as far as the system allows; the marks stay outlined so the miss can still be read.

## Run it

`index.html` is at the repository root. Open that file through a local server, or serve the folder. There is no build step, which is what GitHub Pages needs:

```bash
python3 -m http.server
```

Paths are relative, so the same files work under `/register-game/`. The live link above works once GitHub Pages is set to deploy from the `main` branch, root directory.

## Tests

```bash
npm test
```

`npm test` runs `node --test`. The same file is `node --test test/register.test.js`. It covers a perfect lock, a leftover shift, a leftover turn, the comparison with the true offset, the score curve, the ranks, the share line, seeded jobs, rising offsets, rotation from the fourth sheet, a tighter tolerance, a finer grid, and round progression.

## License

[MIT](LICENSE). Copyright 2026 Niazur Rahman.
