"""Cinematic set packs: Z-Image Turbo master wide (1088x1920) in a cinematic prompt style, then every angle from that MASTER ONLY with Qwen-Image-Edit-2511 (never chained).
Saves to D:\\AI-Movie-Studio\\_library\\scenes-bg\\<loc>\\cinematic\\ (new files only; old plates untouched; all pending review).
usage: python cinema_runner.py <loc>[,<loc>] [redo_keys] [seed_bump]"""
import json, os, sys, time, hashlib, uuid, urllib.request, urllib.parse, datetime
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cinema_pro import C
C_URL = "http://127.0.0.1:8188"; REPO = r"C:\Users\oscar\AppData\Local\AI-Production-Studio"; ROOT = r"D:\AI-Movie-Studio\_library\scenes-bg"
HERE = os.path.dirname(os.path.abspath(__file__)); LOG = os.path.join(HERE, "cinema.log")
def rec(i): return (json.load(open(os.path.join(REPO, "recipes", i, "manifest.json"))), json.load(open(os.path.join(REPO, "recipes", i, "workflow.api.json"))))
ZM, ZW = rec("z-image-turbo-portrait"); QM, QW = rec("qwen-image-edit-2511-reference")
def log(s): open(LOG, "a", encoding="utf-8").write(f"{datetime.datetime.now().strftime('%H:%M:%S')} {s}\n")
from gpu_lock import acquire as acquire_gpu, release as release_gpu
def busy():
    q = json.load(urllib.request.urlopen(C_URL + "/queue")); return len(q["queue_running"]) + len(q["queue_pending"]) > 0
def run(w, node):
    while True:
        try:
            acquire_gpu("cinema")
            break
        except RuntimeError:
            time.sleep(10)
    try:
        while busy(): time.sleep(3)
        pid = json.load(urllib.request.urlopen(urllib.request.Request(C_URL + "/prompt", json.dumps({"prompt": w, "client_id": "scenes-cinema"}).encode(), {"Content-Type": "application/json"})))["prompt_id"]
        while True:
            h = json.load(urllib.request.urlopen(C_URL + "/history/" + pid))
            if pid in h and h[pid].get("outputs"): break
            if pid in h and h[pid].get("status", {}).get("status_str") == "error": raise RuntimeError(json.dumps(h[pid]["status"])[:300])
            time.sleep(2)
        o = h[pid]["outputs"][node]["images"][0]
        return pid, urllib.request.urlopen(f"{C_URL}/view?filename={urllib.parse.quote(o['filename'])}&subfolder={urllib.parse.quote(o['subfolder'])}&type=output").read()
    finally:
        release_gpu("cinema")
def upload(b, name):
    bd = uuid.uuid4().hex
    body = (f"--{bd}\r\nContent-Disposition: form-data; name=\"image\"; filename=\"{name}\"\r\nContent-Type: image/png\r\n\r\n").encode() + b + f"\r\n--{bd}\r\nContent-Disposition: form-data; name=\"subfolder\"\r\n\r\nstudio/scenes-bg\r\n--{bd}\r\nContent-Disposition: form-data; name=\"overwrite\"\r\n\r\nfalse\r\n--{bd}--\r\n".encode()
    r = json.load(urllib.request.urlopen(urllib.request.Request(C_URL + "/upload/image", body, {"Content-Type": f"multipart/form-data; boundary={bd}"})))
    return (r["subfolder"] + "/" + r["name"]) if r.get("subfolder") else r["name"]
KEEP = ("Keep exactly the same room layout, furniture, objects and materials as the reference photo, and keep the same cinematic lighting: same light direction and colour, the same warm-against-cool contrast, deep shadows, haze, glowing practical lights, film grain and colour grade. "
        "Do not flatten the light, do not make it brighter or more even, no people, no text, no logos, vertical 9:16.")
def master_prompt(s):
    return (f"Cinematic film still of {s['place']}. Shot from {s['cam']}. Foreground: {s['fg']}. Midground: {s['mid']}. Background: {s['bg']}. "
            f"Lighting: {s['light']}. Practical lights: {s['practicals']}. Atmosphere: {s['atmo']}. Colour palette: {s['palette']}. "
            "Shot on a 35mm lens at f/2 with shallow depth of field and strong depth layering, leading lines, subtle anamorphic lens flare, natural film grain, soft halation, filmic colour grade with rich contrast and deep shadows, "
            "lived-in textured set dressing with real wear, production-designed, photographed by a cinematographer, no people, no hands, no animals, no readable text, no logos, vertical 9:16 composition.")
def plan(s):
    mid, rev, det = s["mid"], s["rev"], s["det"]
    cov = {
     "front": f"Move the camera to the middle of the room and face the back wall straight on: a symmetrical one-point-perspective front view of {mid} with {s['bg']} behind it. {KEEP}",
     "side": f"Turn the camera 90 degrees to the left: view this same room from its side wall, looking across the room at {mid}; the left wall of the original view is now behind the camera and a different wall fills the background. {KEEP}",
     "left45": f"Camera orbit left: the camera moves sideways to the left and turns about 45 degrees to keep looking at {mid}; it is now seen from a clearly different diagonal angle, the left part of the room leaves the frame and more of the right-hand wall comes into view. {KEEP}",
     "right45": f"Camera orbit right: the camera moves sideways to the right and turns about 45 degrees to keep looking at {mid}; it is now seen from a clearly different diagonal angle, the right part of the room leaves the frame and more of the left-hand wall comes into view. {KEEP}",
     "reverse": f"Reverse angle: turn the camera 180 degrees to show the opposite side of this same space ({rev}), lit by the same light sources spilling in. {KEEP}",
     "medium": f"Camera dolly-in: the camera moves about two metres forward toward {mid}, which now fills most of the frame; the edges of the wide view are cropped out; shallow depth of field. {KEEP}",
     "detail": f"Macro close-up detail of {det} in this same space, very shallow depth of field with the practical lights as soft bokeh behind. {KEEP}",
    }
    if os.environ.get("PROMPTSET", "2") == "2":
        K2 = "Same room, same objects, same light and mood, same film look and grade. No people, no text."
        cov.update({
         "front": f"Change the camera view: stand in the middle of the room and look straight at the far wall, perfectly centred and symmetrical, one-point perspective, the room's left and right sides mirrored in the frame; {mid} sits in the centre of the frame in front of {s['bg']}. {K2}",
         "side": f"Change the camera view: rotate the camera 90 degrees to the left around the room. The view is now side-on: {mid} is seen in profile running across the frame, the old back wall is now at the right edge of the frame, and a different side wall fills the background. {K2}",
         "left45": f"Change the camera view: move the camera far to the left and rotate it 45 degrees to the right to look at {mid} diagonally; the scene is now seen from a clearly different corner, with the left wall leaving the frame and the right wall coming into view. {K2}",
         "right45": f"Change the camera view: move the camera far to the right and rotate it 45 degrees to the left to look at {mid} diagonally; the scene is now seen from a clearly different corner, with the right wall leaving the frame and the left wall coming into view. {K2}",
         "medium": f"Change the camera view: push the camera in close, about one metre from {mid}; it now fills the whole frame, the surrounding room is cropped out and the background is softly out of focus. {K2}",
         "detail": f"Change the camera view: extreme close-up macro shot, the lens only 30 centimetres away, of {det}; it fills the whole frame, the background is a soft blur of light bokeh. {K2}",
         "low": f"Change the camera view: place the camera on the floor at ankle height, tilted slightly upward with a wide lens; the floor fills the bottom third, a foreground object looms large and blurred, and {mid} towers above in the distance. {K2}",
        })
    if s["lowhigh"]:
        cov["low"] = f"Low camera angle from knee height looking slightly up across {mid}, a foreground object large and soft in the lower corner, strong perspective. {KEEP}"
        cov["high"] = f"High camera angle from above head height looking down at {mid}, seeing the layout of the space. {KEEP}"
    cov["evening"] = f"The same exact view at a different time: {s['eve']}. Same layout and objects. Keep it cinematic, moody and filmic, no people, no text, vertical 9:16."
    return cov
def save(d, key, data, meta):
    vs = [int(f.rsplit("_v", 1)[1].split(".")[0]) for f in os.listdir(d) if f.startswith(key + "_v") and f.endswith(".png")]
    v = max(vs, default=0) + 1; f = os.path.join(d, f"{key}_v{v}.png")
    with open(f, "xb") as fh: fh.write(data)
    meta.update({"file": os.path.basename(f), "version": v, "sha256": hashlib.sha256(data).hexdigest(), "createdAt": datetime.datetime.now().astimezone().isoformat(), "approval": {"status": "pending_review"}, "style": "cinematic-v1"})
    json.dump(meta, open(f[:-4] + ".json", "x", encoding="utf-8"), indent=1); return v
def have(d, key): return any(f.startswith(key + "_v") and f.endswith(".png") for f in os.listdir(d))
def latest(d, key):
    return sorted((int(f.rsplit("_v", 1)[1].split(".")[0]), f) for f in os.listdir(d) if f.startswith(key + "_v") and f.endswith(".png"))[-1][1]
locs = sys.argv[1].split(","); redo = set(sys.argv[2].split(",")) if len(sys.argv) > 2 and sys.argv[2] else set(); bump = int(sys.argv[3]) if len(sys.argv) > 3 else 0
for loc in locs:
    if os.path.exists(os.path.join(HERE, "STOP_COVERAGE")): log("stopped by STOP_COVERAGE"); break
    s = C[loc]; d = os.path.join(ROOT, loc, "cinematic"); os.makedirs(d, exist_ok=True)
    layout = f"Foreground: {s['fg']}. Midground: {s['mid']}. Background: {s['bg']}. Light: {s['light']}. Practicals: {s['practicals']}. Opposite side: {s['rev']}."
    cov = plan(s); master = master_prompt(s)
    json.dump({"location": loc, "style": "cinematic-v1", "layoutNote": layout, "masterPrompt": master, "palette": s["palette"], "atmosphere": s["atmo"], "tags": s["tags"], "angles": list(cov), "supersedes": f"{loc}\\coverage (plain v1 plates, kept)"}, open(os.path.join(d, "layout.json"), "w", encoding="utf-8"), indent=1)
    mk = f"{loc}_master_wide"
    if not have(d, mk) or mk in redo:
        w = json.loads(json.dumps(ZW)); t = ZM["targets"]; seed = 12000 + sum(map(ord, loc)) + bump + (1000 if have(d, mk) else 0)
        w[t["prompt"]["node"]]["inputs"]["text"] = master; w[t["seed"]["node"]]["inputs"]["seed"] = seed
        w[t["width"]["node"]]["inputs"]["width"] = 1088; w[t["height"]["node"]]["inputs"]["height"] = 1920
        w[t["filenamePrefix"]["node"]]["inputs"]["filename_prefix"] = f"studio/scenes-bg/cin_{mk}"
        t0 = time.time()
        try:
            pid, data = run(w, "9")
            v = save(d, mk, data, {"schema": "studio.scene-bg.v1", "location": loc, "angle": "master_wide", "variant": "day", "role": "master", "layoutNote": layout, "tags": s["tags"] + ["wide", "master", "cinematic"], "prompt": master, "seed": seed, "width": 1088, "height": 1920, "recipeId": ZM["id"], "recipeFingerprint": ZM["fingerprint"], "promptId": pid})
            log(f"{mk} v{v} ok {time.time()-t0:.0f}s seed={seed}")
        except Exception as e: log(f"{mk} FAIL {e}"); continue
        redo |= {f"{loc}_{a}" for a in cov}
        if os.environ.get("MASTER_ONLY"): continue
    elif os.environ.get("MASTER_ONLY"): continue
    mf = latest(d, mk); mbytes = open(os.path.join(d, mf), "rb").read(); msha = hashlib.sha256(mbytes).hexdigest(); ref = None
    for a, prompt in cov.items():
        if os.path.exists(os.path.join(HERE, "STOP_COVERAGE")): break
        key = f"{loc}_{a}"
        if have(d, key) and key not in redo: continue
        if ref is None: ref = upload(mbytes, f"cin_{mk}_{msha[:10]}.png")
        w = json.loads(json.dumps(QW)); seed = 1101 + bump + (1000 if have(d, key) else 0)
        w["1"]["inputs"]["image"] = ref; w["8"]["inputs"]["prompt"] = prompt; w["13"]["inputs"]["seed"] = seed; w["15"]["inputs"]["filename_prefix"] = f"studio/scenes-bg/cin_{key}"
        t0 = time.time()
        try:
            pid, data = run(w, "15")
            v = save(d, key, data, {"schema": "studio.scene-bg.v1", "location": loc, "angle": a, "variant": "evening" if a == "evening" else "day", "role": "coverage", "fromMaster": mf, "masterSha256": msha, "layoutNote": layout, "tags": s["tags"] + [a, "cinematic"], "prompt": prompt, "seed": seed, "recipeId": QM["id"], "recipeFingerprint": QM["fingerprint"], "promptId": pid, "note": "From the cinematic location master only (never chained); Qwen output ~752x1392."})
            log(f"{key} v{v} ok {time.time()-t0:.0f}s")
        except Exception as e: log(f"{key} FAIL {e}")
    log(f"LOC_DONE {loc}")




