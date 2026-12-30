# Design rules

The site is a police evidence board under one lamp. The board is the interface;
everything printed on it, or laid beside it, is paperwork from the same station.

**The test for any new element: what object is it, who printed it, and what is it
for?** If there is no answer, leave it out.

Run `npm run design` after every change. It fails on the rules marked ✓.

## Type

Four files in `public/fonts/`, used everywhere: page, 3D board, admin. No other
family, no web fonts, no fallbacks showing through. ✓

| Face | Looks like | Use it for | Smallest size |
| --- | --- | --- | --- |
| Merchant Copy | till-receipt print | body text, field labels | 24px |
| Merchant Copy Doublesize | same print, double size | titles, field values, buttons | 15px |
| Merchant Copy Wide | same print, stretched | section bars only, knocked out of black | 24px |
| Jacquard 12 | blackletter | Dheeman's name, newspaper mastheads | 26px |

- Merchant Copy is drawn small in its em. 28px here reads like 18px elsewhere.
  Doublesize fills its em, so 18px is already large and needs 1.2 line-height or more.
- Each face has one weight. Never fake bold or italic. ✓ Emphasis comes from
  size, from width, or from a black bar.
- No letter-spacing. These are fixed-width machine faces. ✓
- Jacquard is a signature. If it isn't a name or a masthead, it isn't Jacquard.
- The fonts have no `₹`, `α`, `·` or Devanagari. ✓ Write `Rs.`, `ALPHA` and `/`.
  Hindi goes in as artwork, or in Latin letters (`KAUN?`). Text from the admin is
  converted in `src/core/assets.js`.

## Colour

The scene is an investigator's office at real scale (1 unit is about 15cm): board
ahead, doorway on the left. No furniture.

Room: black `#10100e`, cork, dark timber, station green and cream brick.
Ink is `#26231d` on every paper.

Each document has its own carbon-copy stock, the way multi-part police forms did:

| Stock | Hex | Document |
| --- | --- | --- |
| Buff | `#d6c6a5` | splash, index, register of cases |
| Blue | `#b7c4c6` | case report |
| Green | `#b9c4a4` | personal record |
| White | `#e2ddcd` | contact receipt |
| Pink | `#d9b3a5` | property slip (store) |

- Red belongs to objects: thread, pins, stamps, evidence tape, grease pencil. Never a
  button, link or heading.
- Case photographs, the photo pile and the map are black and white. Colour comes
  back only on the thing being looked at (hovered, opened, or front of the pile).
  The work contact sheet and the case report show covers in their own colours. Keep the
  sheet small and beside the board: it is a register to scan, not a gallery wall.
- Newsprint is washed out: lifted ink, tide lines, no strong blacks.
- Flat colour in the page CSS. No gradients, except the dark fade behind the work panel (marked
  `scrim`). ✓ Light and shadow come from the lamp.

## Layout

- Information sits in ruled form cells: small label on top, typed value beneath,
  2px ink lines. Lists are registers with one row per entry.
- Nothing has a clean edge. Every sheet, on the board and in the page, is ripped
  with `src/world/torn.js`: a ragged outline with pale fibre showing. Ruled
  lines and black blocks go through the `#rough` filter on an empty layer behind
  the words. Lettering itself is never filtered, creased or bent out of shape. Never round a corner instead. ✓
- Loose things go in press-seal bags: the photographs, and the pen drive.
- Every sheet has relief: soft folds and fibre from `paperHeight()`. The same relief
  shades the page's paper through `--grain`.
- Paper shows handling: creases, scuffs, stains. Put them where a hand or a cup
  would, not everywhere.
- Keep the board sparse. Before pinning something new, take something down.
- Buttons are a black printed block or a ruled box. One black block per document.
- A form number names the document (`Property slip LPT-02`). It must be true.
- Status is a ticked box, `[X] open [ ] closed`, never a coloured dot.
- The file stays dead center and is the brightest thing in the room.

## Light and motion

- One lamp. Its light starts at the filament and leaves through the mouth of the
  shade: nothing above the rim is lit. The head tips a little towards what is being
  opened. With the register open, pointing at a project darkens the room and puts a white spotlight of its own on it; on touch, opening it does.
- Lens effects belong to the camera, not the page: bloom and flare come only from
  a bulb that is on and in shot (`src/core/lens.js`). No glow on type or controls.
- Reflections come from the lamp. Never paint a highlight onto plastic or metal.
- The camera breathes, about 13 times a minute, by a pixel or two.
- Things move because a hand or the camera moved them: a cover opens, a print
  lifts, thread runs between pins. Nothing bounces or floats.
- While something is held, everything behind it goes about 70% dark. No captions.
- Bags are inspected, not just opened: the seal unzips, the contents come out to
  the camera, the room dims, and they can be turned by hand. Leaving puts them back.
- Besides the breathing, four things move on their own. The closed case file and the keychain take turns to shake, picked
  at random every 20 seconds, the receipt sways in a slow draught, and the lamp. The bulb stutters every few
  seconds: two quick dips, then at least a second of calm. Never three flashes in any second
  (fast flashing can trigger seizures). Two flies
  circle it. Their shadows cross the board, and the lens when one passes in front. All of it stops under reduced motion.
- After 60 seconds without input on the board or the file, the camera turns left to
  a half-open door. In the dark room behind it hangs a clean old skeleton, the
  anatomy-room kind (`skeleton.js`): feet up, tied at the ankles, no noose, no wounds.
  Old blood is on the tiles, never on the bones. Looks cycle: far off, then close, then the rope gives and it drops
  in a heap, eyes following (`collapse.js`): bones only, nothing breaks off. Any input turns the camera back,
  faster than it left. The screen text and buttons fade out with the turn and fade back on return. `src/motion/idle.js` is the only idle timer. It never runs over
  an open document, menu or animation, or under reduced motion.
- Whatever appears fades in, briefly (`src/ui/transitions.js`). Opacity only, from script;
  no CSS `transition` or `animation`. ✓ Nothing waits on a fade, and reduced motion cuts. One exception:
  in the store, what is under a product row drops into place and lifts away on close, and its button grows under the hand (`src/ui/panel.js`).
- Honour reduced motion: cut, don't animate.

## Words

- Plain and short. Say what a thing does: `Copy email`, `Buy now, Rs. 185`.
- Stamps and labels state real facts from `data.json`. No invented numbers,
  clients, quotes, process or outcomes.
- The splash leads with `See the work`, then `Explore this file` (opening shot and the
  visitor slip every time, `src/ui/tutorial.js`) and `Skip tutorial`. The splash shows on every visit
  to the front page; links to a section skip it.
- The map is Jaipur, from OpenStreetMap. Its credit stays on the map and in the index.
- Contact rows carry a small line mark for each channel, drawn by us in ink, never from an icon library.
- Opening a store row lays two large screens of that plugin beside the sheet.  Only the plugin's own panel, straight, centred in the space left of the sheet; they slide in from the right and the keys are hidden meanwhile. Their edges are torn like every sheet; they alone have a soft drop shadow.
- Sticky notes are taped flat to the board and cast no shadow.
- The room is empty but for the board, the lamp, its switch and the door
- Motion blur follows the camera, exposes for 1/100s, and is off in reduced motion.
- Sound (Howler) is off, and not downloaded, until asked for. Then the room hums and
  whatever is handled is heard: paper, seals, the switch, a failing bulb, a stamp through the
  board, and air rising or falling with the camera. Quiet, close and dry; no two takes alike
  (`sfx()` in `ambience.js`, sheet in `effects.json`). Nothing plays that nobody caused or could see.
  Thread is silent. The whole mix sits at 10% (`MASTER`).
- Sheets with one pin swing when moved (Rapier). The opening shot lives in
  `src/motion/intro-shot.json` (Theatre.js; edit with `?studio`). Documents scroll with Lenis.
- Focus is pulled only when things in shot are at different distances. The board stays sharp.
- Paper lies on the cork (under 5mm of lift), pins are pushed in, shadows stay tight.
- Nothing glows by itself. With the lamp off, thread, plastic and metal go dark too.
- Thread is taut: it catches on the cursor, stretches, slips and settles (`strings.js`).
- The next room is lit a dim red from out of sight: no bulb, no flare. Blood there is near
  black so it still reads. The figure hangs by the ankles, in a Santa hat for the season.
- New materials must go through `stage.compile()`; one-by-one compiling cost 6 seconds.
- Night vision darkens everything but lettering. The words that matter glow: case
  numbers, the name, EVIDENCE, commissions, the email. It never adds words of its own.
- The box on the conduit switches the lamp (also L, and in the index). Its neon lights
  when the lamp is off. The door is ajar until somebody looks, so its face is seen first.
- Phones look around by moving (`src/ui/gyro.js`): fully at the board, barely over a
  document. `Explore the room` starts and stops it; it never starts by itself. A trembling
  hand moves nothing: readings are smoothed, and under a degree is ignored.
- A case being looked at is ringed in red grease pencil, drawn in one stroke (`pencil.js`). Only
  cases, one at a time; on touch, the one that is open.
- The view stops where the board does. Pushing past the frame gives a little and glides back.
- Everything works with mouse, touch, keyboard and controller. A new action needs all.
- The splash form is there from the first moment and is its own loader: a thumb print is
  rolled across it as the work gets done (`src/ui/loader.js`). When the room is ready the form is
  stamped and slides to its corner while the dark lifts. One sheet, one movement, no second screen.
- Once a session the switch shorts: the view goes back to the whole board, sparks, the lamp sags twice, then trips. A note above
  the night vision button points down at it. That drawn arrow is the only one on the
  site, and the only page control that moves. In night vision the tripped switch is drawn as
  its own glowing box edges until the lamp is back. Mending it puts the camera away too; narrow screens are taken to it, and home again after.
- Two colours: cyan light, orange things. The lamp throws cyan (`LIGHT` in `config.js`); the bulb,
  cork, timber and manila file are orange by themselves. Never add an orange light or glow. A
  project being looked at gets near-white light, so its own colours are true.
- Surfaces come from `src/world/material.js`: `matte()` or `shiny()`. Weak graphics get two shared
  shaders for all of them. Every new kind of material there is another wait at the door, so
  add new kinds to `samples()` too.
- The form can be pressed at once. If the room is not up yet it opens as soon as it is.
- Tall screens open the file to its list only; wide ones to both pages. Test 320, 390, 768 and
  1024 wide, a phone on its side, and 3440. Controls are small on phones but reach past their edge.
- No dots, no weave: shadows and relief go through `src/core/shaders.js`, which replaces two
  three.js shortcuts that dither. Film grain stays at .03, only to stop banding.
- The room opens on thumbnails packed in one file, `src/baked/first.webp`, and swaps in the real
  pictures once it is on show (`sharpen()`). `/?bake` makes it again; do so when covers or projects change.
- Phones get the script first and pictures second (`headStart()` in `vite.config.js`). Shipped
  covers have a smaller copy in `public/assets/covers/lite`; replace both together.
- Surfaces that never change ship as files in `src/baked`, listed in `src/core/art.js`. After changing
  one, run `npm run dev` and open `/?bake`. Papers with names on are drawn in workers.
- Weak graphics, small screens and phones get the lighter board (`LITE`): smaller files, no motion
  blur, no paper physics. Motion sensing loads only on phones, controller code only for controllers.
- The next room is built after the visitor is in. Its lamps are hidden, not dimmed, until it is seen.
- Parts that never
  move against each other are joined with `fuse()`.
- Jokes live on sticky notes and in the newspapers, nowhere else.

## Banned

None of these, ever.

- Inter, Geist, Space Grotesk, or an "editorial" serif with italic accents ✓
- Purple or blue gradients, gradient text, glows, frosted glass ✓
- Rounded cards, pills, soft shadows on every side ✓
- Badge + big headline + grey line + two buttons
- Rows of three matching cards, bento grids, stat strips, logo rows
- Little spaced-out capitals above every heading
- Icon libraries, sparkles, emoji, arrows after button labels ✓
- Pulsing dots, floating particles, count-ups, typewriter text
- Fade-up on scroll
- Seamless, elevate, unlock, unleash, supercharge, empower, delve, game-changer,
  "not just X, it's Y", and dashes joining every second sentence ✓

## Sources

- Evidence tag and property form fields: [Maine evidence handbook](https://www.ojp.gov/pdffiles1/Digitization/155918NCJRS.pdf),
  [police records manual, 1980](https://hdl.handle.net/11122/10707)
- Form layouts and coloured copies: [thesis on British police case files](https://oro.open.ac.uk/76139/19/A%20Sutton-Vane-thesis%2076139VOR.pdf)
- Sound effects: recordings by [Kenney](https://kenney.nl) (RPG Audio, Impact Sounds; CC0) and, from
  Wikimedia Commons, "Book paper pages assorted", "Food wrapper crumpling" and "Clickick switch"
  (public domain). Air, sparks, mains buzz and thread are synthesised.
