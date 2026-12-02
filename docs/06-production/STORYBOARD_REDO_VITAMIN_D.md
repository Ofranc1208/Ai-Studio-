# Vitamin D storyboard: critique and redo plan

Updated: 2026-12-02. Status: **PLAN**. No images generated. The Director paste is [examples/vitamin-d-v2.director.txt](examples/vitamin-d-v2.director.txt). It previews with 0 errors and 0 warnings: 20 shots, 30 cuts, 53.1 s.

## Critique of v1 (Oscar's marks)

The actress, voice and lip sync were good. The story and the pictures let them down.

| Shot | Problem | Fix in v2 |
|---|---|---|
| s01 hook (circled) | She just sits with a mug. The first frame shows no tension, so nothing makes you guess. | Open on a macro shot of a sunbeam on skin through window glass (s02-still-sunbeam). Then she stands in that window and gestures at it (s01-tk-window). |
| s03 countdown | A static number card, the same every round. | One animated scoreboard (s03-gfx-scoreboard). The round pips advance, a ring sweeps and a score slot shows. Each use is a different 1 s segment. |
| s04 UVB glass | An empty diagram. The reveal is said, not shown. | Animated rays. UVB stops at the glass while visible light carries on, and the "vitamin D" ring stays empty. |
| s07 milk cereal | Flat and white, not appetising. | A colourful breakfast spread with milk mid-pour into cereal, panned to end on the pour. |
| s10 A/B plates | A placeholder graphic. | One real overhead table: an empty plate (A) and a meal with fat (B). The pan moves A → B on the line. |
| s14 dots stat (big circle) | Abstract dots and an empty circle. | Four people pop in, the counter ticks to "1 in 4", one figure fills gold, and a source chip appears. |
| s18 Zynava screen | A placeholder, not the real site. | A real zynava.com phone-viewport capture with a scroll and a highlighted lowest price. |
| s19 end card ("2") | A static logo slide. I read the "2" as "needs a second version"; please confirm. | An animated card: "YOUR SCORE? 0/3–3/3", logo draw-on, zynava.com, and a readable disclaimer. |
| Story | Three disconnected quiz facts, and the presenter repeats the same seated setup. | A game loop: TRIGGER (a sunny window) → ACTION (a guess each round, a visible countdown) → VARIABLE REWARD (a different visual reveal each round) → INVESTMENT ("Comment your score", ask a clinician). The window callback closes the loop. |

## The v2 rules it follows

- **3 hook options.** Option 1 is chosen because it keeps the existing L01 take. Option 2 (belief challenge) and option 3 (a game hook) are the alternatives.
- **Presenter time.** Every presenter cut is ≤ 2.1 s, and every cut is ≤ 3 s.
- **B-roll over her audio.** Her audio keeps running under the B-roll, and each in-point lines up with her audio so the lips stay in sync.
- **No adjacent same setups.** Six presenter setups (window, kitchen, table, window close, sofa, close-up score) alternate with stills and graphics.
- **Audio.** The existing voice takes L01–L09 are kept on their current timeline. Only L10 is new (adds "How many did you get? Comment your score.").
- **Images.** Six existing images are reused (salmon, bottle, eggs/avocado, window, blood test, clinic).

## Build order (each step waits for Oscar's OK)

1. **Approve the paste.** Preview it in Projects → New project from a Director paste, then Apply. This creates `vitamin-d-guessing-game-v2` with text only: no media and no generation.
2. **Copy the reference image.** Copy `refs/p4-master-portrait.png` into the v2 project. All six talking keyframes use it with `qwen-image-edit-2511-reference`.
3. **Generate the stills.** Six presenter stills and three new stills (sunbeam, breakfast, A/B table). These are local models only; review them on the Storyboard tab.
4. **Graphics.** s03, s04, s14 and s19 are designed, animated cards built from the brand kit, not AI images. The editor can only push and pan a still today, so true animation needs a small "graphic clip" input (a 1–3 s MP4 per card rendered locally from SVG/HTML with FFmpeg; no new models or paid services). This is **not built yet**; it is proposed. For s18, capture the real zynava.com page.
5. **Voice and clips.** Make the new L10 voice take (same voice settings). Then make the talking clips from the timeline audio window for each talking shot, pauses included, so the planned in-points are exact. Then render.
