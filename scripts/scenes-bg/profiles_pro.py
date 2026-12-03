"""Register every location (existing + new professional) with LLM-readable notes: why it works, brand fit, angle guide, watch-outs.
Keeps displayName, elements and anything the user edited; rewrites profile text fields from cinema specs + NOTES. Only angles that exist are listed in the brief (store filters)."""
import json, os, sys, datetime
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cinema_pro import C, P
ROOT = r"D:\AI-Movie-Studio\_library\scenes-bg"
Z = "Zynava: price-comparison and savings explainers (never sells; end with the find-the-best-price call to action)"
B = "Biznuvita: business and wellness topics"
S = "Smart Repayouts: payments, payouts, loans and cash-flow topics"
G = "The Last Guardian: cinematic story plates"
# id: (why it works, [brand fit], watch out)
N = {
 "home-office": ("Warm sun stripe against teal shadow separates a presenter from the wall, the lamp glow and bookshelves read as expert and personal, and the desk gives a natural place for hands and props.", [Z, S, B], "Keep the sun on the left in every cut; the evening angle is lamp-only."),
 "backyard-patio": ("Blue-hour sky against warm string lights gives instant mood and bokeh depth, and the table and herbs make a relaxed, believable place to talk.", [B, Z], "Light is lamp-only in the evening version; do not mix with daytime shots in one scene."),
 "modern-kitchen": ("Raking morning sun on marble and green cabinets looks fresh and busy; steam and fruit say food, habit and household.", [Z, B], "Sun comes from the left window; keep presenter on the right of frame."),
 "cozy-kitchen": ("Amber late-afternoon light, copper steam and bread feel nostalgic and trustworthy without looking staged.", [Z, B], "Warm tone all the way; avoid for cold or serious finance topics."),
 "living-room": ("Teal sofa against amber lamp and sun gives colour contrast and a personal, intimate feel for confessional or advice shots.", [B, Z, S], "Sun is from the right here, opposite to the home office."),
 "bedroom": ("Soft morning light and sheer curtains read private, calm and rested.", [B], "Use sparingly for health and sleep topics; not for money or business."),
 "bathroom-vanity": ("Green tile, brass and a damp shine give a moody grooming and skincare feel; the mirror adds depth.", [B, Z], "Mirror reflections can show strange shapes at some angles; check them."),
 "dining-table": ("Candles, pendant and a deep-blue dusk window make a warm, shared-table evening look for budgeting and family-money talk.", [Z, S, B], "Evening scene by design; day shots need extra light words."),
 "window-nook": ("Gold sun across a cushioned seat reads quiet, reflective and honest, ideal for a calm to-camera confession.", [B, S], "Single light source: keep the window on the same side."),
 "gym": ("Cool window light against tungsten pendants and chalk haze reads gritty and motivated; steel and brick give strong lines.", [B], "Equipment shapes drift at the 45-degree angles; check them."),
 "yoga-studio": ("Low golden sun on pale wood and lantern glow read airy, calm and mindful.", [B], "Keep to wellness and mindfulness topics."),
 "pharmacy-counter": ("Green cross glow, wooden shelves and a glass counter say trusted local care without showing readable labels.", [B, Z], "Shelves must stay unlabelled; Qwen can invent text, so check detail and medium angles."),
 "grocery-aisle": ("Warm pendants against cool shopfront daylight and fresh produce read everyday, practical and price-aware.", [Z], "Avoid chalkboards or price tags; check for scribbles."),
 "cafe": ("Low sun through the front window, espresso steam and brass pendants give a social, casual feel with plenty of depth.", [Z, S, B], "Menu light must not become readable text."),
 "city-street": ("Blue hour with lit shop windows and wet reflections reads urban and candid; strong depth from the street lines.", [Z, S, G], "Check for stray people and signs."),
 "park": ("Golden shafts through trees give an open, hopeful morning feel with soft green depth.", [B], "Daylight only; the evening angle turns to dusk."),
 "car-interior": ("Low sun through the windscreen and the dashboard glow read candid and on-the-go, the classic selfie-confession set.", [Z, S], "Keep the steering wheel side consistent across angles."),
 "garage-workshop": ("Sun stripe from the door against cold concrete and warm clamp lamp reads practical, hands-on and gritty.", [Z], "Tool shapes drift at the 45-degree angles."),
 "office-desk": ("Cool window light with a warm desk lamp gives a clean, modern work look with city bokeh behind a desk.", [S, Z, B], "Screens must stay dark or blank."),
 "office": ("Cool glass window wall with warm desk-lamp pockets reads busy, corporate and collaborative.", [S, B, Z], "Screens must stay blank; no wall text."),
 "podcast-set": ("Warm key, teal walls and a magenta neon accent read edgy, intimate and conversational.", [B, S], "Neon must stay a plain shape, not words."),
 "beach": ("Golden sun low over the sea gives free, open light with teal and amber contrast.", [B, G], "Do not use the 'front' angle: Qwen invented a boxed-in room. Other angles stay on the beach."),
 "public-hall": ("Sun stripes through arched windows and stage footlights give a civic, community feel with strong perspective.", [S, B, G], "Stage text must stay blank."),
 "restaurant": ("Candles, warm pendants and brick against deep shadow read cosy, appetising and evening.", [Z, B], "Earlier masters showed lettering on the bar; check for text."),
 "hotel-lobby": ("Window light on marble, brass lamps and a chandelier read upmarket and welcoming.", [Z, S], "Reception desk must not carry names or signs."),
 "forest-trail": ("Slanting sun shafts through mist read calm and natural, with deep layered trees.", [B, G], "Voice-over or B-roll set; there is no place to put a presenter's hands."),
 "train-station": ("Sun shafts through a glass roof, long iron pillars and platform lamps read transit and journey.", [Z, S, G], "Earlier masters showed silhouettes of people and a garbled board; check every angle for both."),
 "conference-room": ("A long walnut table running into floor-to-ceiling windows gives an authoritative, credible business look; sun shafts and a warm pendant keep it from feeling cold.", [S, Z, B], "Wall display must stay dark and blank; do not add logos."),
 "construction-site": ("Raking golden sun on raw concrete and rebar, with orange lamps and dust, reads hard-working, real and gritty, a strong contrast to office sets.", [S, B, G], "No workers appear in the plates; add an actor if you need a person. No readable signs."),
 "product-demo-table": ("An empty lit hero spot on an oak table, a warm softbox key and a teal rim light give a premium demo set where a product or hands can be added.", [Z, B], "The hero spot is empty by design; place the product in the shot, not in the plate. Tablet screens stay dark."),
 "clinic-consult-room": ("Soft window sun through sheer curtains, sage and oak, and a warm desk lamp read calm, caring and trustworthy.", [B, Z], "Keep all paper and boxes blank; no charts or posters with text."),
}
HERO = {  # which angle is the best opener / presenter / insert, by taste
 "default": {"front": "presenter or actor facing camera, centred, symmetrical", "medium": "tight talking-head background or hands on the hero object"},
}
def cut(x, n):
    if len(x) <= n: return x
    return x[:n].rsplit(' ', 1)[0].rstrip(',;')
def guide(s):
    return {
     "wide": f"Establishing opener: the whole set and the light. Layout: {cut(s['mid'], 110)}.",
     "front": "Straight-on, centred: actor speaks directly to camera, announcements, symmetrical hero frames.",
     "side": "Profile view across the set: walking, two-person conversation, a change of background in a cut.",
     "left45": "Diagonal from the left for variety between cuts; moves only modestly from the wide.",
     "right45": "Diagonal from the right for variety between cuts; moves only modestly from the wide.",
     "reverse": f"The opposite side of the space ({cut(s['rev'], 110)}): a second setup or cutaway so one location gives two different backgrounds.",
     "medium": "Dolly-in on the main object: tight background for a close talking head, or hands working with a prop.",
     "detail": f"Insert shot of {cut(s['det'], 110)}: a 1 to 2 second cutaway, bokeh behind.",
     "low": "Floor-level, looking up: authority, drama or a power moment; foreground object blurred.",
     "high": "Looking down from above head height: shows the layout, comparison or overview beats.",
     "evening": f"Same set at night ({cut(s['eve'], 100)}): after-hours, the mood turning, a time jump."}
for loc, s in C.items():
    d = os.path.join(ROOT, loc); os.makedirs(d, exist_ok=True); f = os.path.join(d, "location.json")
    cat, mood, good, fmts, light = P[loc]; why, brands, watch = N[loc]
    old = json.load(open(f, encoding="utf-8")) if os.path.exists(f) else {}
    layout = f"Foreground: {s['fg']}. Midground: {s['mid']}. Background: {s['bg']}. Opposite side: {s['rev']}."
    prof = {"schema": "studio.location.v1", "id": loc, "displayName": old.get("displayName") or loc.replace("-", " ").title(), "category": cat, "mood": mood, "goodFor": good, "bestFormats": fmts,
            "lighting": f"{light}. {s['practicals'][0].upper()+s['practicals'][1:]}. {s['atmo'][0].upper()+s['atmo'][1:]}.", "layoutNote": layout, "palette": s["palette"], "atmosphere": s["atmo"], "tags": s["tags"],
            "whyItWorks": why, "brandFit": [b for b in brands], "angleGuide": guide(s), "watchOut": watch,
            "elements": old.get("elements") or {"props": [], "timeOfDay": "", "weather": "", "mood": "", "extraDressing": ""}, "updatedAt": datetime.datetime.now().astimezone().isoformat()}
    json.dump(prof, open(f, "w", encoding="utf-8"), indent=1)
print("registered", len(C))
