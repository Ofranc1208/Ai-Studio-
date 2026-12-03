"""apply_qa.py <loc> [angle=reason ...] : QA verdict on the LATEST version of each angle of a location.
Every listed angle is marked rejected (stays on disk, not offered); every other latest plate is approved.
Approval is the builder's own QA, done at Oscar's instruction (t120u: 'keep only angles with a real use, approved by you'). Reversible: edit approval.status in the sidecar."""
import json, os, re, sys, datetime
ROOT = r"D:\AI-Movie-Studio\_library\scenes-bg"
loc = sys.argv[1]; rej = dict(a.split("=", 1) for a in sys.argv[2:])
d = os.path.join(ROOT, loc, "cinematic"); best = {}
for f in os.listdir(d):
    m = re.match(rf"^{loc}_([a-z0-9_]+)_v(\d+)\.png$", f)
    if m and int(m.group(2)) > best.get(m.group(1), (0, ""))[0]: best[m.group(1)] = (int(m.group(2)), f)
now = datetime.datetime.now().astimezone().isoformat()
for a, (v, f) in best.items():
    j = os.path.join(d, f[:-4] + ".json"); meta = json.load(open(j, encoding="utf-8"))
    if a in rej: meta["approval"] = {"status": "rejected", "by": "scene-builder QA", "at": now, "reason": rej[a]}
    else: meta["approval"] = {"status": "approved", "by": "scene-builder QA (Oscar t120u)", "at": now}
    json.dump(meta, open(j, "w", encoding="utf-8"), indent=1)
    print(loc, a, "v%d" % v, meta["approval"]["status"], rej.get(a, ""))

json.dump({a: (('rejected: ' + rej[a]) if a in rej else 'approved') for a in best}, open(os.path.join(d, 'qa.json'), 'w', encoding='utf-8'), indent=1)

