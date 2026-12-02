# 03 Retention and pacing

## What the platform actually measures (YouTube)

- **Stayed to watch**: share of feed appearances where viewers stayed past the initial seconds. **Engaged views**: stays, loops excluded. **Average view duration / average percentage viewed**: computed among those who stayed. A weak "stayed to watch" points at the first frame and line; a weak curve among stayers points at the body (YouTube Help, see sources).
- Shorts can be up to 3 minutes long. The studio's default of 40-52 s is Oscar's design choice, not a platform limit.
- Creator claims in his transcripts (for example about test groups of about 200 viewers, or which signals matter most) are the creator's account, not documented platform behavior. Use them as craft heuristics only.

## The 3-second rule (Oscar's standing rule)

- No scene or cut longer than 3 seconds. Default cut length 1.2 to 2.8 s. The presenter appears under 3 s per cut.
- The voice track is continuous and independent of the picture. When the picture changes to B-roll or a graphic, the presenter's audio keeps playing. Give her later cuts the correct in-point so her lips never drift (the Director prompt explains the maths).
- Fewer, longer generated clips; pacing comes from edits (still-motion cuts, graphics) not from many generations.
- "Captivating and constantly moving" means something changes every cut: framing, subject, camera move or graphic state.

## Pattern interrupts (change something every 1 to 3 seconds)

Use at least one of these at each cut, and never repeat the same one twice in a row:

1. Change shot size (wide to close-up to insert).
2. Change subject (presenter, prop, location B-roll, graphic).
3. Change camera behavior (push, pull, pan, locked).
4. Change graphic state (a counter ticks, a bar fills, a ray stops at glass).
5. Change light or color temperature (window light to warm interior).
6. Reveal or wipe (pull-back reveals context; a whip pan).
7. Sound accent on the cut (a short whoosh or tick; owned or licensed audio only).

Rule: never two adjacent cuts with the same setup (same technique, framing and subject). This is enforced as a warning by the app's Director paste check.

## Pacing shape

- Cold open: payoff-first or tension-first, no intro, no greeting, no logo.
- Fast first third (hook, rehook), slightly slower middle for the explanation, fast closing beat. Vary intensity ("ebb and flow"); not every cut at the same energy.
- Leave a half-second visual breath after the climax so it lands, then move.
- Brand appears only in the last beat.

## Edit timing cheatsheet (planning numbers)

| Item | Guide |
|---|---|
| Length | 40-52 s (Oscar default), up to the platform limit when a topic needs it |
| Words | about 95-110 spoken words |
| Cuts | 18-30 cuts for 45 s; each 3 s or shorter |
| Rehook | around 5-7 s |
| Payoff | by the last 8-10 s, then CTA |

These are production defaults to test, not guarantees of performance.

## On-screen text

- 3 to 10 words per beat; at most about 12. Shorter than the narration, never a copy of it.
- One idea per card. Intentional line breaks. Large, high contrast, readable on a phone at arm's length.
- Text is an editable overlay layer, never part of the generated image (image models misspell text).
- A short persistent footer for health topics: "Educational only • not medical advice".
- Show a source line only for stat cards: organization name, not a long URL.
- Captions: burn in short, accurate captions; many viewers watch without sound. Keep them inside the safe zone.

## Safe zones for 9:16 (1080 x 1920)

YouTube publishes no organic Shorts safe zone. Use Meta's published Reels ad margins as a conservative proxy: about 14% clear at the top (about 270 px), about 35% at the bottom (about 670 px), about 6% on each side (about 65 px). Right-edge buttons and the bottom caption area cover content. Put the hook text in the upper-center safe area and captions just above the bottom margin. Check on a real phone before publishing. A creator transcript in Oscar's files makes the same point (captions overlapping the comment box look bad).

So for any shot: keep faces, products and key action inside x 65-1015 and y 270-1250, and leave a clean band for text.

## Loops and endings

A clean last image that matches the first frame invites a replay. Do not damage clarity to force it. YouTube's engaged views exclude loops, so loops are not a growth lever by themselves.

## Audio

- Voice first; music low and licensed; duck it under speech. Start about 15 dB under the voice and adjust by ear (a mixing convention to test, not a rule from a source).
- No generated speech in image-to-video clips unless that is the talking clip itself.

## Retention checkpoints (from the OpenReels playbook, a heuristic)

At about 5 s, 15 s and 30 s, make sure something new happens: a new scene, a surprising fact or a visual contrast. Front-load the most interesting information. Keep one idea per scene. Its pacing tiers: fast (8-12 scenes, 90-120 words), moderate (7-10 scenes, 100-140 words), cinematic (5-8 scenes, 90-130 words); planning rate about 150 words per minute (Oscar's own master prompt uses about 135). Its critic rubric flags a hook over 15 words and any scene holding more than about 30% of the words. These are one open-source project's rules of thumb, not platform facts. Where it allows scenes up to 12 s, Oscar's 3 s cut rule overrides it.
