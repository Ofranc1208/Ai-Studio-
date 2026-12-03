"""Professional set specs added 2026-12-02 (t114u/t115u). Same method as cinema.py: one empty cinematic master, then angles from that master only."""
from cinema import C, P, _s

C.update({
 "conference-room": _s("a glass-walled corporate conference room with a long dark walnut table, black leather chairs and floor-to-ceiling windows over a hazy city",
  "low late-afternoon sun pouring through the floor-to-ceiling windows on the left, long amber shafts crossing the walnut table and carpet, the rest of the room falling into cool steel-blue shadow",
  "a linear pendant light above the table glowing warm and a dark wall display switched off", "dust floating in the sunbeam, the skyline reflected in the polished table, a thin curl of steam from a coffee pot",
  "walnut brown, charcoal and brass with amber highlights against steel-blue shadows", "a low three-quarter view from the end of the long table with its edge leading diagonally into the frame",
  "an out-of-focus water glass and a closed leather notebook at the table edge", "the long walnut table with black leather chairs, a closed laptop, a pen, a glass carafe of water and a coffee pot",
  "floor-to-ceiling windows with a hazy city skyline and sun flaring across the glass, a dark wall display on the right",
  "a glass partition wall with a dim open-plan office beyond, a credenza with a plant and a door",
  "a glass carafe, a pen and a leather notebook on the polished walnut table in a stripe of sun",
  "dusk: the pendant lights glowing warm, city lights twinkling in the deep blue windows, reflections of the lights in the table", ["office", "meeting", "boardroom", "golden hour", "corporate"]),
 "construction-site": _s("an active building construction site at golden hour: a half-built concrete apartment frame with steel rebar columns, wooden formwork, scaffolding and a tower crane, with no workers present",
  "low golden-hour sun from the left raking across the raw concrete and rebar, long hard shadows, glowing dust in the shafts, deep blue-grey shade inside the frame",
  "orange work lamps on tripods switched on and a small amber beacon on the crane", "drifting cement dust and haze, damp puddles on the ground reflecting the sky and the lamps",
  "concrete grey, rust and steel with safety orange accents against a blue-teal sky", "a low three-quarter view from ground level with a plank walkway leading diagonally into the frame",
  "an out-of-focus stack of orange traffic cones and a yellow hard hat on a pallet at the edge of the frame", "the concrete frame with rebar columns, wooden formwork, scaffolding and a parked yellow mini excavator",
  "a tower crane against the glowing sky and the half-built concrete building with open floors",
  "a plain site hoarding fence with a site cabin, stacked pipes, a pile of sand and the city skyline at dusk",
  "a yellow hard hat and a rolled paper plan on a wooden crate beside rebar in raking sun",
  "dusk: floodlights and orange work lamps glowing, a deep blue sky, wet ground reflecting the lights", ["construction", "site", "outdoor", "golden hour", "industrial"]),
 "product-demo-table": _s("a product demonstration set in a dark studio loft: a wide light-oak demo table with an empty round hero spot under a spotlight in front of a charcoal textured wall",
  "a warm key softbox from the upper left falling on the empty hero spot on the table, a cool teal rim light washing the charcoal wall behind, the rest of the room falling into deep shadow",
  "a warm LED strip under the table edge and a small brass desk lamp glowing", "a faint studio haze that catches the light beams, fine floating dust",
  "light oak, charcoal and deep teal with a warm amber key", "a three-quarter view at table height from the front-left corner with the table edge leading diagonally into the frame",
  "an out-of-focus softbox light stand and the edge of a linen cloth in the lower corner", "the wide oak demo table with an empty round hero spot in its centre, a tablet on a stand with a dark screen, a small plant and a ceramic cup",
  "a charcoal textured wall with a teal glowing rim light, a floating shelf with plants and a ceramic vase",
  "a studio corner with a camera on a tripod, a second softbox, rolls of seamless paper and a wooden stool",
  "the empty round hero spot on the oak table lit by the warm key, with the teal rim light as soft bokeh behind",
  "night: only the LED strip, the brass lamp and one spotlight on the hero spot lit, the rest of the studio in deep blue darkness", ["product", "demo", "studio", "tabletop", "showcase"]),
 "clinic-consult-room": _s("a calm modern medical consultation room with a wooden desk, two comfortable chairs, an examination couch and a window with sheer curtains",
  "soft late-morning sun through sheer curtains on the right, a warm diagonal glow across the desk and floor, cool pale green-blue shadows in the corners",
  "a warm desk lamp and a wall light glowing softly", "dust floating in the sunbeam and a faint soft haze",
  "sage green, warm oak and cream with amber highlights against cool teal shadows", "a three-quarter view from the patient's chair with the desk running diagonally into the frame",
  "an out-of-focus leaf of a potted plant and a glass of water at the edge of the frame", "a wooden desk with a closed laptop, a stethoscope, a clipboard of blank paper and a small plant, and two upholstered chairs",
  "a window with glowing sheer curtains, a bookshelf of plain books and an examination couch against the wall",
  "a door with a coat hook, a hand-wash basin with a mirror and a shelf of plain unmarked boxes",
  "a stethoscope and a clipboard of blank paper on the wooden desk in a stripe of sun",
  "evening: desk lamp and wall lights glowing, a dark blue window, warm pools of light and calm shadows", ["health", "clinic", "doctor", "wellness", "consultation"]),
})
P.update({
 "conference-room": ("Work", "serious, credible, corporate", ["business, finance and investor topics", "leadership and B2B explainers", "Smart Repayouts and Zynava authority shots"], ["talking-head explainer", "presenter to camera", "B-roll"], "Low sun through floor-to-ceiling windows, warm pendant, steel-blue shadows"),
 "construction-site": ("Outdoor", "gritty, hard-working, real", ["construction, trades and real-estate topics", "business loans, payouts and cash flow for contractors", "hard-working proof and transformation stories"], ["B-roll", "voice-over", "story/anecdote"], "Golden-hour raking sun on concrete, orange work lamps, dust"),
 "product-demo-table": ("Studio", "focused, premium, hands-on", ["product demos and unboxings", "price-comparison and review shots", "supplement and product close-ups"], ["product demo", "tutorial", "UGC testimonial"], "Warm softbox key on the hero spot, teal rim light, studio haze"),
 "clinic-consult-room": ("Commercial", "calm, caring, trustworthy", ["health, wellness and supplement education", "doctor-style explainers", "Biznuvita and Zynava health topics"], ["talking-head explainer", "voice-over", "UGC testimonial"], "Soft window sun through sheer curtains, warm desk lamp, sage and oak"),
})

# Redo hypotheses for flagged masters (people silhouettes / garbled lettering): remove the things that attract them.
C["train-station"].update(place="a long empty train station platform in the early morning, completely deserted, with a high vaulted glass roof, iron pillars, wooden benches and a luggage trolley, no train carriages, no signs and no boards",
  mid="a long platform with a wooden bench, a luggage trolley and a row of iron pillars disappearing into the distance",
  bg="the high vaulted glass roof with sun shafts and a hazy empty track curving away", rev="the concourse side: a plain arched exit to the street, a round blank clock face and a closed shutter kiosk")
C["restaurant"].update(place="a cosy neighbourhood restaurant after closing time, completely empty and deserted, wooden tables set with white linen, a long wooden bar with plain frosted bottles and a brick wall, no signage, no lettering",
  bg="a long wooden bar with glowing plain frosted glass bottles, a kitchen pass window glowing warm and a bare brick wall",
  rev="the front window with the street outside, a coat stand and a plain dark slate panel with no writing")
