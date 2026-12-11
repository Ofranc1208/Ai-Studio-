# Production profiles (runtime)

Updated: 2026-12-06 · **Runtime file:** the Director prompt builder (`src/lib/director/profiles.ts`) injects exactly one `## PROFILE` section, plus any `## RULES` and `## BRAND` sections that apply, after [WRITER_PACK.md](WRITER_PACK.md). Keep headings exactly as written; the code finds sections by them.

MAX CUT per profile (`PROFILE_MAX_CUT_S` in profiles.ts; the project's `format.maxCutS` holds the value): 3 s for educational, ugc-ad, business-commercial, product-demo and story-ad; 6 s for cinematic-short, where a held performance may beat a cut. The owner can change a project's value on the Advanced page.

How a project gets its profile: `project.style.profile` when the owner set one, otherwise the brand default (zynava → educational, biznuvita → business-commercial, the-last-guardian → cinematic-short, anything else → ugc-ad). The brand's own rules (what it is, audience, tone, do, don't, CTA) come from its brand profile in the app (**Business Profiles**); this file adds only production rules. Optional approved Deep Research (section D) supplements those rules via `approvedKnowledgeBlock`; it does not replace them.

Three responsibilities, one authority each:
- **Creative (what and why):** WRITER_PACK (universal craft, short-form standard) + one PROFILE below + subject RULES and BRAND below + the app's brand profile. This is all the Director receives at runtime.
- **Production (how):** model phrasing in [06-cinematography](06-cinematography.md) §8 and the recipes; directing craft for us in [10-directing-craft](10-directing-craft.md). Not injected whole.
- **Editing and quality (did it work):** pacing code, the take grade, and [MODEL_EVIDENCE](MODEL_EVIDENCE.md).

## PROFILE educational
- Purpose: one clear "now I understand" for one audience. Default 30-45 s.
- Structure: problem and reframe, myth and clarification, discovery journey, decision guide or A/B comparison. Pick one; vary across videos.
- Hook: a belief challenge, failed assumption or specific question in the first 1-2 s; the frame itself shows the tension.
- Performance: a presenter or character who does something (reads a label, compares, reacts), not a neutral talking head. Voiceover over B-roll is fine.
- Camera: mix presenter, macro props, location B-roll and designed graphics; graphics carry numbers.
- Dialogue: one continuous narration track across cuts; on-screen text highlights, never copies.
- Quality: the reveal is real and paid off; every factual sentence maps to a claim; a viewer could act on the takeaway.

## PROFILE ugc-ad
- Purpose: feel like a real person's phone video about a real problem, then a natural product moment. Default 20-35 s.
- Structure: hook (problem or reaction) → lived moment → product in use → result shown honestly → short CTA.
- Hook: a reaction, a mid-action start or a relatable complaint in the first second; no logo intro.
- Performance: talking to camera, imperfect and specific; contractions, small hesitations; hands doing real tasks.
- Camera: handheld phone feel, 24-35 mm, natural mixed light, real rooms; selfie and over-the-shoulder angles.
- Dialogue: the creator's own words; one speaker per shot; lines can run across cuts.
- Brand: product appears after the problem is felt; never claims the creator did not experience; a scripted "typical scenario" is never presented as a real customer.
- Quality: believable person, believable setting, one clear benefit, no stock-ad gloss.

## PROFILE business-commercial
- Purpose: show what the business does for a customer and why to trust it. Default 20-40 s.
- Structure: customer problem → the service in action → outcome for the customer → brand and CTA.
- Hook: the customer's situation, shown, not a logo or a slogan.
- Performance: staff and customers doing real work; calm confidence; reactions that show relief or clarity.
- Camera: steadier, composed frames (locked, slow push, gentle slide); clean motivated light; brand colours in wardrobe or set, never as text in the image.
- Dialogue: voiceover or short customer lines; no jargon.
- Quality: the service is clear to a stranger in one viewing; claims about the business are the owner's confirmed facts only.

## PROFILE cinematic-short
- Purpose: an emotional story with a character who changes. Length from the story (often 30-60 s for a short, longer only when requested).
- Structure: opening image → catalyst → resistance → turn → escalation → low point → change → final image that mirrors the opening. No CTA unless the brief asks.
- Hook: an image or moment of tension or mystery, not exposition.
- Performance: playable verbs, reactions before lines, subtext; few words; silence is allowed.
- Camera: shot size and angle carry meaning (wide for isolation, close for decision, low for power); deliberate movement; one palette per act changing at turns.
- Dialogue: spare; one speaker per shot; voiceover only when it adds a layer the picture cannot.
- Brand: none unless the brief names one. No claims engine needed unless facts are stated.
- Quality: the character wants something, meets an obstacle and changes; the last image means something new.

## PROFILE product-demo
- Purpose: show exactly how a product works and what it does. Default 15-40 s.
- Structure: the job to be done → step-by-step use → result → where to get it.
- Hook: the result or the problem, shown in the first second.
- Performance: hands and face in use; clear cause and effect.
- Camera: inserts and macro for each step, medium for context; locked or slow moves so details read; consistent product reference image.
- Quality: every step is visible and correct; the product looks the same in every shot; no capability the product lacks.

## PROFILE story-ad
- Purpose: a short story where the product or brand is the turn or the payoff. Default 30-45 s.
- Structure: character and problem → attempt or complication → the product as the turn (last third) → changed final image → short CTA.
- Hook: a relatable dilemma in the first line or picture.
- Performance: shot / reverse-shot close-ups, one speaker per shot, real emotion.
- Camera: drama coverage (two-shot, singles, insert of the twist, reaction).
- Quality: the story works even if the product were removed; the product earns its place.

## RULES health-and-claims
Applies to: the health-adjacent brands listed in profiles.ts (HEALTH_BRANDS), and to any project about health, supplements, nutrition, medicine or the body.
- Education, not medical advice. Never write a disease, cure, treat, prevent, fix or detox claim. Footer: "Educational only • not medical advice".
- Keep a claim ledger (C1, C2...): exact claim, label (VERIFIED, QUALIFIED, UNVERIFIED), source and date, limits, allowed wording, scenes. Only VERIFIED claims may be spoken or shown. QUALIFIED claims may be used only with the qualifier spoken or shown (for example "in people who are low in vitamin D") and a source that supports exactly that qualified wording.
- Source order: government agencies and regulators (NIH ODS, FDA, CDC); official medical institutions; systematic reviews; clinical guidance; professional organisations; primary research; official labels for product facts. Not proof: blogs, affiliate or retailer copy, influencers, testimonials, social posts, AI summaries.
- Pictures count as claims: a visual before/after, a transformation, a person suddenly energised or healed, or a testimonial-style line must not imply an outcome the evidence does not support. Show habits and context, not results.
- Doses, interactions, pregnancy, children: quote the authority exactly with the date, or omit the number and say "ask a clinician".
- Safer wording: "contributes to", "is involved in", "people often look at", "track your own pattern", "ask a clinician". A disclaimer never licenses a stronger claim.

## BRAND zynava
Applies when the project brand is Zynava (adds to its brand profile).
- Zynava compares prices only and never sells, ships or stocks anything. It appears only in the last beat. CTA exactly: "find the best price at Zynava"; never "buy", "order" or "shop".
- Product facts, prices and promos come only from supplied feed or retailer data with a date; otherwise keep products generic and unbranded.
- Affiliate links need a clear disclosure in the caption.
- Category education may use category evidence; brand claims need brand evidence.
- Never imply Zynava sells, ships, stocks, fulfils or discounts products; no sponsored, "best product" or number-one rankings, and no unsupported superiority claims over competitors.
- Never invent prices, savings, retailer names, coupon codes, product details, statistics, testimonials or research findings.
- A recorded retailer price is an observation with a date, not a checkout guarantee.
- Mention a goal page (Energy, Calm, Sleep & Rest…) only when the source names that goal, and never imply a product works through a goal.

## BRAND biznuvita
Applies when the project brand is Biznuvita. The brand profile is still a draft until the owner confirms it; follow the brand profile's do/don't rules and the health-and-claims rules when the topic is health.
