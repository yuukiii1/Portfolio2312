```
+------------------------------------------------------------+
|  PROJECT EVIDENCE ROOM                        JPR/DEL, IN  |
|                                                            |
|  CASE FILE   DS-2026                                       |
|  SUBJECT     DHEEMAN SHRIVASTAV                            |
|  CHARGE      BRANDING, POSTERS AND VISUAL DESIGN           |
|  EXHIBITS    10                                            |
|  STATUS      [X] COMMISSIONS OPEN   [ ] CLOSED             |
+------------------------------------------------------------+
```

A portfolio you investigate. One corkboard, one tired lamp, red thread, and every project pinned up as evidence.

**[ENTER THE ROOM](https://portfolio2312.vercel.app)**

![The evidence board under its lamp](docs/board.jpg)

## Exhibit A: the lineup

Open **Work**, point at a case, and the room goes dark around it.

![A spotlight on one project, the rest of the room in the dark](docs/spotlight.jpg)

## Field notes

- **Open the file** in the middle to read about the subject.
- **Drag any sheet.** It is pinned, so it swings.
- **Scratch off** the blacked-out words in the personal record.
- **Night vision** reads in the dark. You may need it.
- **Do not wait too long.** The door on the left is not fully shut.
- Sound is off until you ask for it.
- Works with mouse, touch, keyboard and controller.

## Run it

Node 22.12 or newer.

```sh
npm install
npm run dev       # http://localhost:5173
npm run phone     # https, for phones on your Wi-Fi
npm run build     # production build into dist/
npm run design    # checks the house rules
```

The admin page reads and saves through `api/`, and needs `ADMIN_PASSWORD` and `BLOB_READ_WRITE_TOKEN` on Vercel.

## Paperwork

| Form | What is in it |
| --- | --- |
| [`MAP.md`](MAP.md) | Where everything is kept |
| [`DESIGN.md`](DESIGN.md) | The rules of the room |

Built with Three.js, Rapier, GSAP, Theatre.js, Lenis, Howler and Vite. Deployed on Vercel.

The map is Jaipur, (c) [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors. Sound credits are at the end of `DESIGN.md`.

```
+------------------------------------------------------------+
|  AUTHOR    Dheeman Shrivastav   @dheeemannn                |
|  HELPER    Claude                                          |
|  REMARKS   Love you <3                                     |
+------------------------------------------------------------+
```

[Behance](https://www.behance.net/dheeemannn) / [Instagram](https://www.instagram.com/dheeemannn/)
