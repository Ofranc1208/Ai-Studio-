"""The same GPU lock file the Studio app writes. One owner at a time.

A lock is live only when its pid still exists and was created at the recorded
instant. A dead owner is removed at once, unless ComfyUI still has a job.
"""
import json, os, subprocess, datetime, tempfile, urllib.request

LOCK = os.environ.get("STUDIO_GPU_LOCK") or os.path.join(tempfile.gettempdir(), "mm-decision", "gpu.lock")
COMFY = "http://127.0.0.1:8188/queue"


def started_at(pid):
    try:
        pid = int(pid)
        if pid <= 0:
            return None
        out = subprocess.check_output(
            ["powershell.exe", "-NoProfile", "-Command", f"(Get-Process -Id {pid} -ErrorAction Stop).StartTime.ToUniversalTime().ToString('o')"],
            text=True, timeout=8,
        ).strip()
        return out or None
    except Exception:
        return None


def _parse(value):
    try:
        return datetime.datetime.fromisoformat(value.replace("Z", "+00:00")).timestamp()
    except Exception:
        return None


def live(rec):
    got = started_at(rec.get("pid"))
    want = rec.get("startedAt")
    if not got or not want:
        return False
    a, b = _parse(got), _parse(want)
    return a is not None and a == b


def comfy_has_work():
    try:
        q = json.load(urllib.request.urlopen(COMFY, timeout=2))
        return len(q.get("queue_running") or []) + len(q.get("queue_pending") or []) > 0
    except Exception:
        return False


def _read():
    try:
        with open(LOCK, encoding="utf-8") as fh:
            rec = json.load(fh)
        if isinstance(rec, dict) and isinstance(rec.get("owner"), str) and isinstance(rec.get("pid"), int):
            return rec
    except Exception:
        return None
    return None


def acquire(owner):
    os.makedirs(os.path.dirname(LOCK), exist_ok=True)
    mine = started_at(os.getpid())
    if not mine:
        raise RuntimeError("The GPU lock could not read this process start time.")
    for _ in range(2):
        try:
            fd = os.open(LOCK, os.O_CREAT | os.O_EXCL | os.O_WRONLY)
        except FileExistsError:
            rec = _read()
            if rec and rec.get("pid") == os.getpid() and live(rec):
                if rec.get("owner") == owner:
                    return
                raise RuntimeError(f"The GPU is busy ({rec.get('owner')}).")
            if rec and live(rec):
                raise RuntimeError(f"The GPU is busy ({rec.get('owner')}).")
            if comfy_has_work():
                raise RuntimeError("ComfyUI still has a job in the queue.")
            try:
                os.remove(LOCK)
            except OSError:
                pass
            continue
        body = json.dumps({"owner": owner, "pid": os.getpid(), "startedAt": mine, "at": datetime.datetime.now(datetime.timezone.utc).isoformat()}).encode()
        os.write(fd, body)
        os.close(fd)
        return
    raise RuntimeError("The GPU lock could not be acquired.")


def release(owner):
    rec = _read()
    mine = started_at(os.getpid())
    if not rec or not mine or rec.get("pid") != os.getpid() or rec.get("owner") != owner:
        return
    a, b = _parse(mine), _parse(rec.get("startedAt") or "")
    if a is None or a != b:
        return
    try:
        os.remove(LOCK)
    except OSError:
        pass
