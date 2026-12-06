# Music + effects under voice.wav -> mix.wav, loudness-normalised to -14 LUFS. Based on teen-sleep-clock/mix.py.
#   brand/ads/tools/.venv/bin/python brand/ads/future-girl-recall/mix.py <build dir>     (reads voice.wav + web/tl.json there)
import json, os, sys, subprocess, numpy as np, soundfile as sf
D = sys.argv[1]
tl=json.load(open(f"{D}/web/tl.json")); DUR=tl["dur"]; SR=24000; N=int(SR*DUR); out=np.zeros(N); rng=np.random.default_rng(11); tt=np.arange(N)/SR
st={l["shot"]:l["s"]-0.12 for l in tl["lines"]}; note=lambda m:440*2**((m-69)/12)
def add(t0,x,g):
    a=int(t0*SR); b=min(N,a+len(x))
    if 0<=a<N: out[a:b]+=x[:b-a]*g
def tone(f,d,dec=5,h=(1,.5,.25)):
    t=np.arange(int(SR*d))/SR; return sum(a*np.sin(2*np.pi*f*(i+1)*t) for i,a in enumerate(h))*np.exp(-t*dec)
def noise(d,dec=6): t=np.arange(int(SR*d))/SR; return rng.standard_normal(len(t))*np.exp(-t*dec)
def kick(): kk=np.arange(int(SR*.2))/SR; return np.sin(2*np.pi*(50+60*np.exp(-kk*30))*kk)*np.exp(-kk*14)
def sub(d=0.9): t=np.arange(int(SR*d))/SR; return np.sin(2*np.pi*(40+70*np.exp(-t*14))*t)*np.exp(-t*3)
def swell(d): t=np.arange(int(SR*d))/SR; return np.convolve(rng.standard_normal(len(t)),np.ones(40)/40,"same")*np.sin(np.pi*t/d)**2
def sweep(f0,f1,d,dec=0): t=np.arange(int(SR*d))/SR; f=f0*(f1/f0)**(t/d); return np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t*dec)*np.minimum(1,t/0.02)*np.minimum(1,(d-t)/0.05)
P=st["learned"]
# 1 hook: the hologram boots (rising sweep, digital chirps while the scan line runs), a sub hit when she is solid
add(0.0,sweep(180,1400,1.0)*0.6+sweep(90,700,1.0)*0.4,0.06)
for j in range(14): add(0.08+j*0.07,tone(1800+((j*7)%5)*420,0.03,90,(1,)),0.035)
add(0.1,swell(1.0),0.12); add(1.05,sub(1.0),0.5); add(1.05,tone(note(81),0.7,5,(1,.3)),0.06); add(1.05,tone(note(88),0.7,5,(1,.3)),0.04)
# explainer pulse, 100 bpm, minor (the template's bed), from the moment she is solid
b=60/100; prog=[[57,60,64],[53,57,60],[55,59,62],[52,55,59]]
for i in range(int(P/(b/2))):
    t0=i*b/2; ch=prog[(i//8)%4]
    if t0<1.0: continue
    add(t0,tone(note(ch[i%3]+12),b*0.9,4,(1,.25)),0.04)
    if i%8==0: add(t0,tone(note(ch[0]-24),b*4,0.8,(1,.5,.2)),0.09)
    if i%2==0: add(t0,kick(),0.13)
    if i%4==2: add(t0,noise(.08,40),0.03)
# card pops and whooshes
for k in ["setup","five","week","so"]: add(st[k]+0.05,tone(note(81),0.15,18,(1,.3)),0.08); add(st[k],noise(0.3,12),0.06)
# setup: the two paths pop in, the pencil scribbles
for d in (1.85,2.75): add(st["setup"]+d,tone(note(76),0.18,14,(1,.3)),0.07)
sc=noise(1.4,0)*(0.5+0.5*np.sign(np.sin(2*np.pi*7*np.arange(int(SR*1.4))/SR))); add(st["setup"]+2.9,np.convolve(sc,np.ones(6)/6,"same"),0.025)
# five minutes: the bars count up, "won" chime for rereading
for j in range(9): add(st["five"]+0.15+j*0.08,tone(1300+j*50,0.03,70,(1,)),0.04)
for j,m in enumerate([76,81]): add(st["five"]+1.45+j*0.08,tone(note(m),0.5,6,(1,.3)),0.06)
# one week: the bars fall (a falling sweep), then a brighter "won" chime for testing
add(st["week"]+0.3,sweep(900,260,0.8,1),0.05)
for j,m in enumerate([76,81,88]): add(st["week"]+1.5+j*0.08,tone(note(m),0.6,5,(1,.3)),0.07)
# so: the notebook shuts, the flash card flips to a tick
add(st["so"]+0.15,noise(0.12,40),0.12); add(st["so"]+0.15,sub(0.3),0.25)
add(st["so"]+1.25,noise(0.25,14),0.06); add(st["so"]+1.42,tone(note(88),0.4,8,(1,.3)),0.06)
add(P,noise(0.4,6),0.1)
# outro, 92 bpm major
b2=60/92; pr=[[69,72,76],[65,69,72],[67,71,74],[64,67,71]]
for i in range(int((DUR-P)/b2)):
    t0=P+0.2+i*b2; ch=pr[(i//4)%4]
    for m in ch: add(t0,tone(note(m+12),b2*0.8,4,(1,.2)),0.025)
    add(t0,tone(note(ch[0]-12),b2,2,(1,.3)),0.08)
# the snap: phone rises, shutter click-clack, flash, the page splits into reels, the quiz comes forward and is tapped
R=st["reels"]; SNAP=R+0.9; LD=SNAP+0.06
add(R,noise(0.35,9)*np.linspace(1,0,int(SR*.35)),0.08)
add(SNAP-0.02,noise(0.02,200),0.35); add(SNAP+0.06,noise(0.03,150),0.28); add(SNAP+0.06,tone(note(96),0.3,12,(1,.2)),0.04)
add(LD+0.75,tone(note(83),0.6,4,(1,.3)),0.08); add(LD+0.7,noise(0.4,9),0.06)
add(LD+1.95,swell(0.4),0.12); add(LD+2.55,tone(note(91),0.12,30,(1,.3)),0.09); add(LD+2.6,tone(note(95),0.3,10,(1,.3)),0.05)
for j,m in enumerate([72,76,79,84]): add(st["cta"]+j*0.08,tone(note(m),1.2,2,(1,.3)),0.09)
# voice on top, the bed ducks under it
v,_=sf.read(f"{D}/voice.wav"); vv=np.zeros(N); vv[:min(N,len(v))]=v[:N]
env=np.convolve(np.abs(vv),np.ones(3600)/3600,"same"); m=out*(1-0.4*np.minimum(1,env/0.04))+vv*1.15
m*=np.minimum(1,tt/0.02)*np.minimum(1,(DUR-tt)/0.5); m/=np.abs(m).max()/0.9
sf.write(f"{D}/pre.wav",m.astype(np.float32),SR)
# two-pass loudnorm to -14 LUFS: measure, then apply with the measured values (single pass undershoots on short ads)
COMP="acompressor=threshold=-20dB:ratio=3:attack=4:release=90:makeup=3,"   # gentle, so the -1 dBTP ceiling doesn't hold it under -14
me=subprocess.run(["ffmpeg","-hide_banner","-i",f"{D}/pre.wav","-af",COMP+"loudnorm=I=-14:TP=-1:LRA=11:print_format=json","-f","null","-"],capture_output=True,text=True).stderr
me=json.loads(me[me.rindex("{"):me.rindex("}")+1])
af=COMP+f"loudnorm=I=-14:TP=-1:LRA=11:measured_I={me['input_i']}:measured_TP={me['input_tp']}:measured_LRA={me['input_lra']}:measured_thresh={me['input_thresh']}:offset={me['target_offset']}:linear=true"
subprocess.run(["ffmpeg","-v","error","-y","-i",f"{D}/pre.wav","-af",af,"-ar",str(SR),f"{D}/mix.wav"],check=True); os.remove(f"{D}/pre.wav")
print("ok", round(DUR,2))
