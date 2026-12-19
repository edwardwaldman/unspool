# Music + effects under voice.wav -> mix.wav (paths relative to this folder). Based on hypergamy/mix.py.
#   brand/ads/tools/.venv/bin/python brand/ads/teen-sleep-clock/mix.py
import json, os, numpy as np, soundfile as sf
D = os.path.dirname(os.path.abspath(__file__))
tl=json.load(open(f"{D}/web/tl.json")); DUR=tl["dur"]; SR=24000; N=int(SR*DUR); out=np.zeros(N); rng=np.random.default_rng(11); tt=np.arange(N)/SR
st={l["shot"]:l["s"]-0.12 for l in tl["lines"]}; L={l["shot"]:l for l in tl["lines"]}; note=lambda m:440*2**((m-69)/12)
def add(t0,x,g):
    a=int(t0*SR); b=min(N,a+len(x))
    if 0<=a<N: out[a:b]+=x[:b-a]*g
def tone(f,d,dec=5,h=(1,.5,.25)):
    t=np.arange(int(SR*d))/SR; return sum(a*np.sin(2*np.pi*f*(i+1)*t) for i,a in enumerate(h))*np.exp(-t*dec)
def noise(d,dec=6): t=np.arange(int(SR*d))/SR; return rng.standard_normal(len(t))*np.exp(-t*dec)
def kick(): kk=np.arange(int(SR*.2))/SR; return np.sin(2*np.pi*(50+60*np.exp(-kk*30))*kk)*np.exp(-kk*14)
def swell(d): t=np.arange(int(SR*d))/SR; return np.convolve(rng.standard_normal(len(t)),np.ones(40)/40,"same")*np.sin(np.pi*t/d)**2
def bell(d):  # school bell: inharmonic partials, struck about 18 times a second
    t=np.arange(int(SR*d))/SR; b=sum(a*np.sin(2*np.pi*f*t) for f,a in ((1180,1),(2650,.6),(3480,.4),(4900,.2)))
    return b*(0.55+0.45*np.sign(np.sin(2*np.pi*18*t)))*np.minimum(1,(d-t)/0.25)*np.minimum(1,t/0.01)
P=st["learned"]
# explainer pulse, 100 bpm, minor (the template's bed)
b=60/100; prog=[[57,60,64],[53,57,60],[55,59,62],[52,55,59]]
for i in range(int(P/(b/2))):
    t0=i*b/2; ch=prog[(i//8)%4]
    add(t0,tone(note(ch[i%3]+12),b*0.9,4,(1,.25)),0.04)
    if i%8==0: add(t0,tone(note(ch[0]-24),b*4,0.8,(1,.5,.2)),0.09)
    if i%2==0 and t0>0.4: add(t0,kick(),0.13)
    if i%4==2: add(t0,noise(.08,40),0.03)
# card pops and whooshes on every fact
for k in ["melatonin","clock","need","school"]: add(st[k]+0.05,tone(note(81),0.15,18,(1,.3)),0.08); add(st[k],noise(0.3,12),0.06)
# 1 hook: the bedside clock ticking at 11:00
for j in range(int((st["melatonin"]-0.1)/0.5)): add(0.05+j*0.5,tone(2600 if j%2 else 2100,0.03,120,(1,)),0.07)
add(0.0,tone(note(45),2.5,1.2,(1,.4)),0.08)
# 2 melatonin: the curve slides later (a soft whoosh and shimmer)
add(st["melatonin"]+0.5,swell(1.0),0.25)
for j,m in enumerate([76,79,83,88]): add(st["melatonin"]+0.6+j*0.18,tone(note(m),0.5,6,(1,.2)),0.035)
# 3 body clock: winding ticks while the window slides 2 hours
for j in range(14): add(st["clock"]+0.45+j*0.065,tone(1500+j*25,0.03,90,(1,)),0.05)
add(st["clock"]+1.1,tone(note(84),0.4,8,(1,.3)),0.06)
# 4 sleep need: the battery filling, one blip per hour
for j in range(9): add(st["need"]+0.25+j*0.1,tone(note(64+j*2),0.12,22,(1,.3)),0.05)
add(st["need"]+1.15,tone(note(88),0.4,8,(1,.3)),0.06)
# 5 school: the bell
add(st["school"]+0.35,bell(1.1),0.035)
add(P,noise(0.4,6),0.1)
# outro, 92 bpm major
b2=60/92; pr=[[69,72,76],[65,69,72],[67,71,74],[64,67,71]]
for i in range(int((DUR-P)/b2)):
    t0=P+0.2+i*b2; ch=pr[(i//4)%4]
    for m in ch: add(t0,tone(note(m+12),b2*0.8,4,(1,.2)),0.025)
    add(t0,tone(note(ch[0]-12),b2,2,(1,.3)),0.08)
# 7 the snap: phone rises, shutter click-clack, flash, the page splits into reels
R=st["reels"]; SNAP=R+0.95
add(R,noise(0.35,9)*np.linspace(1,0,int(SR*.35)),0.08)
add(SNAP-0.02,noise(0.02,200),0.35); add(SNAP+0.06,noise(0.03,150),0.28); add(SNAP+0.06,tone(note(96),0.3,12,(1,.2)),0.04)
add(SNAP+0.06+0.75,tone(note(83),0.6,4,(1,.3)),0.08); add(SNAP+0.06+0.7,noise(0.4,9),0.06)
for j,m in enumerate([72,76,79,84]): add(st["cta"]+j*0.08,tone(note(m),1.2,2,(1,.3)),0.09)
v,_=sf.read(f"{D}/voice.wav"); vv=np.zeros(N); vv[:min(N,len(v))]=v[:N]
env=np.convolve(np.abs(vv),np.ones(3600)/3600,"same"); m=out*(1-0.4*np.minimum(1,env/0.04))+vv*1.15
m*=np.minimum(1,tt/0.05)*np.minimum(1,(DUR-tt)/0.5); m/=np.abs(m).max()/0.93
sf.write(f"{D}/mix.wav",m.astype(np.float32),SR); print("ok", round(DUR,2))
