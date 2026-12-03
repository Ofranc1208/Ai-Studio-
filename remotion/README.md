# Studio Remotion cards

Animated text for productions, rendered by the studio (`src/lib/remotion/render.ts`).
Models never write text; every word on screen comes from here.

Compositions (all take `colors` = { bg, accent, highlight, paper } and `durationS`):

- `Headline`: one to three lines that rise in, accent underline.
- `PriceCard`: example price-per-serving rows that count up; always shows the `tag` (e.g. EXAMPLE PRICES).
- `EndCard`: brand logo, CTA line, small print.
- `LabelStill` (still): paints label text onto blank labels of a generated still at given boxes.

The studio copies input files to `public/_in/` and passes their names as props.
Install once: `npm install` in this folder.
