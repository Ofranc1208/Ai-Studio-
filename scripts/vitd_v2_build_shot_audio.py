"""Per-talking-shot dialogue WAVs from the single-line Gemini takes.
Each line: gain to -20 LUFS, lead/tail silence trimmed, pauses longer than CAP shortened to CAP
(cut from the middle of the pause with 15 ms fades). Optional TEMPO (atempo, pitch kept).
Shot WAV = LEAD + line A + GAP + line B + TAIL. Writes shots/<shot>.wav and shots/plan.json (line onsets)."""
import json, subprocess, sys, re
import numpy as np, wave
class sf:
    @staticmethod
    def read(p,dtype=None):
        with wave.open(p) as w:
            sr=w.getframerate(); n=w.getnframes(); ch=w.getnchannels(); b=w.readframes(n)
        a=np.frombuffer(b,np.int16).astype(np.float32)/32768
        if ch>1: a=a.reshape(-1,ch).mean(1)
        return a,sr
    @staticmethod
    def write(p,a,sr,subtype=None):
        with wave.open(p,'wb') as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes((np.clip(a,-1,0.9999)*32767).astype(np.int16).tobytes())
SR=24000; CAP=float(sys.argv[1]) if len(sys.argv)>1 else 0.42; TEMPO=float(sys.argv[2]) if len(sys.argv)>2 else 1.0
LEAD, GAP, TAIL = 0.10, 0.30, 0.20
SHOTS={"s01-tk-window":["L01","L02"],"s05-tk-kitchen":["L03","L04"],"s08-tk-table":["L05","L06"],"s12-tk-loop":["L07","L08"],"s16-tk-test":["L09"],"s20-tk-score":["L10"]}
def lufs(path):
    o=subprocess.run(["ffmpeg","-hide_banner","-nostats","-i",path,"-af","ebur128","-f","null","-"],capture_output=True,text=True).stderr
    return float(re.findall(r"^\s+I:\s+(-?[\d.]+) LUFS",o,re.M)[-1])
def silences(x, thr_db=-40, mind=0.12):
    # frame energy 10 ms
    hop=int(SR*0.01); n=len(x)//hop
    e=np.array([np.sqrt(np.mean(x[i*hop:(i+1)*hop]**2)+1e-12) for i in range(n)])
    db=20*np.log10(e+1e-9); quiet=db<thr_db
    out=[];i=0
    while i<n:
        if quiet[i]:
            j=i
            while j<n and quiet[j]: j+=1
            if (j-i)*0.01>=mind: out.append((i*hop,j*hop))
            i=j
        else: i+=1
    return out
def fade(a, n, inout):
    r=np.linspace(0,1,n) if inout=="in" else np.linspace(1,0,n)
    a=a.copy(); 
    if inout=="in": a[:n]*=r
    else: a[-n:]*=r
    return a
def prep(lid):
    x,sr=sf.read(f"{lid}.wav",dtype="float32"); assert sr==SR
    g=10**((-20-lufs(f"{lid}.wav"))/20); x=x*g
    sil=silences(x)
    # trim lead/tail
    start=sil[0][1] if sil and sil[0][0]==0 else 0
    end=sil[-1][0] if sil and sil[-1][1]>=len(x)-SR*0.02 else len(x)
    start=max(0,start-int(0.05*SR)); end=min(len(x),end+int(0.10*SR))
    segs=[];cur=start; cap=int(CAP*SR); f=int(0.015*SR)
    for a,b in sil:
        if a<=start or b>=end: continue
        if b-a>cap:
            keep=cap//2
            segs.append(fade(x[cur:a+keep],f,"out")); cur=b-keep
            segs[-1]=segs[-1]; 
            # next piece fades in
            nxt=x[cur:]; 
    pieces=[];cur=start
    for a,b in sil:
        if a<=start or b>=end or b-a<=cap: continue
        keep=cap//2
        pieces.append(fade(x[cur:a+keep],f,"out")); cur=b-keep
    last=x[cur:end]; 
    if pieces: last=fade(last,f,"in")
    pieces.append(last)
    for i in range(1,len(pieces)-1): pieces[i]=fade(pieces[i],f,"in")
    y=np.concatenate(pieces)
    if TEMPO!=1.0:
        sf.write("/tmp/_t_in.wav",y,SR)
        subprocess.run(["ffmpeg","-y","-loglevel","error","-i","/tmp/_t_in.wav","-af",f"atempo={TEMPO}","-ar",str(SR),"/tmp/_t_out.wav"],check=True)
        y,_=sf.read("/tmp/_t_out.wav",dtype="float32")
    return y, (len(x)-0)/SR
plan={}; total=0
for shot,lids in SHOTS.items():
    parts=[np.zeros(int(LEAD*SR),np.float32)]; onsets=[]; t=LEAD
    for k,l in enumerate(lids):
        y,orig=prep(l); onsets.append({"line":l,"startS":round(t,3),"durS":round(len(y)/SR,3),"origS":round(orig,3)})
        parts.append(y.astype(np.float32)); t+=len(y)/SR
        if k<len(lids)-1: parts.append(np.zeros(int(GAP*SR),np.float32)); t+=GAP
    parts.append(np.zeros(int(TAIL*SR),np.float32))
    w=np.concatenate(parts); path=f"shots/{shot}.wav"; sf.write(path,w,SR,subtype="PCM_16")
    d=len(w)/SR; total+=d
    plan[shot]={"file":path,"durS":round(d,3),"lines":onsets,"lufs":lufs(path)}
    print(shot, round(d,2), [(o['line'],o['startS'],o['durS']) for o in onsets], plan[shot]['lufs'])
json.dump({"cap":CAP,"tempo":TEMPO,"lead":LEAD,"gap":GAP,"tail":TAIL,"shots":plan},open("shots/plan.json","w"),indent=1)
print("TOTAL dialogue", round(total,2))
