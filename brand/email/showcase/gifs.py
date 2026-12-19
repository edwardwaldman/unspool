import math
from PIL import Image, ImageDraw, ImageFont
import os
B=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','fonts')+'/'
PAPER=(15,29,24); SURF=(21,40,32); LINE=(36,64,47); INK=(233,240,228); MUTED=(142,165,149)
THREAD=(211,240,90); SAGE=(127,211,166); CORAL=(255,139,108); BUTTER=(242,211,107)
def F(n,s): return ImageFont.truetype(B+n,s)
UNB=lambda s:F('Unbounded-700.ttf',s); IS6=lambda s:F('InstrumentSans-600.ttf',s); IS4=lambda s:F('InstrumentSans-400.ttf',s)
ease=lambda t:1-(1-max(0,min(1,t)))**3
def bez(p0,p1,p2,p3,t):
    u=1-t;return tuple(u**3*a+3*u*u*t*b+3*u*t*t*c+t**3*d for a,b,c,d in zip(p0,p1,p2,p3))
def save(frames,durs,path,colors=48):
    # one global palette from a montage of sampled frames, no dithering (flat brand colours)
    W,H=frames[0].size; step=max(1,len(frames)//8); samp=frames[::step]
    m=Image.new('RGB',(W,H*len(samp)))
    for i,f in enumerate(samp): m.paste(f,(0,H*i))
    pal=m.quantize(colors=colors,method=Image.Quantize.MEDIANCUT,dither=Image.Dither.NONE)
    q=[f.quantize(palette=pal,dither=Image.Dither.NONE) for f in frames]
    q[0].save(path,save_all=True,append_images=q[1:],duration=durs,loop=0,optimize=True,disposal=1)

# ---------- HERO 1200x760 ----------
W,H=1200,690
cards=[(600,70,SAGE,'Why it matters'),(790,150,CORAL,'The big idea'),(980,150,BUTTER,'Quick check')]
CW,CH=170,302
page=(80,60,400,470)
def draw_card(d,x,y,acc,label,p=1.0):
    d.rectangle([x,y,x+CW,y+CH],fill=SURF,outline=LINE,width=2)
    for i in range(3):
        sx=x+12+i*50; d.rectangle([sx,y+12,sx+44,y+16],fill=LINE)
        if i==0: d.rectangle([sx,y+12,sx+int(44*p),y+16],fill=INK)
    d.rectangle([x+12,y+32,x+CW-12,y+150],fill=acc)
    cx,cy=x+CW//2,y+91; d.polygon([(cx-14,cy-18),(cx-14,cy+18),(cx+18,cy)],fill=PAPER)
    d.text((x+12,y+166),label,font=IS6(19),fill=INK)
    d.rectangle([x+12,y+200,x+CW-30,y+208],fill=MUTED); d.rectangle([x+12,y+218,x+CW-60,y+226],fill=MUTED)
    d.rectangle([x+12,y+252,x+70,y+278],fill=THREAD); d.text((x+20,y+254),'0:45',font=IS6(17),fill=PAPER)
def hero(t):
    im=Image.new('RGB',(W,H),PAPER); d=ImageDraw.Draw(im)
    # page slides up
    k=ease(t/0.6); off=int((1-k)*80)
    x0,y0,x1,y1=page; y0+=off; y1+=off
    d.rectangle([x0,y0,x1,y1],fill=INK)
    d.rectangle([x0,y0,x1,y0+46],fill=SURF); d.text((x0+18,y0+10),'chapter-3.pdf',font=IS6(20),fill=INK)
    d.text((x1-70,y0+12),'1/40',font=IS6(18),fill=MUTED)
    lines=[]
    for i in range(10):
        ly=y0+72+i*32; lw=[250,270,230,260,210,270,240,180,260,150][i]
        lines.append((x0+24,ly,lw))
    pulled=[2,5,8]
    for i,(lx,ly,lw) in enumerate(lines):
        if i in pulled:
            j=pulled.index(i); st=0.9+j*0.75
            if t>st: continue
            d.rectangle([lx,ly,lx+lw,ly+12],fill=THREAD)
        else: d.rectangle([lx,ly,lx+lw,ly+12],fill=(201,214,204))
    # threads + travelling chips + cards
    for j,i in enumerate(pulled):
        st=0.9+j*0.75; lx,ly,lw=lines[i]; cx,cy,acc,lab=cards[j]
        cy=cy+j*40
        p0=(lx+lw,ly+6); p3=(cx,cy+CH//2); p1=(p0[0]+160,p0[1]-120+j*60); p2=(p3[0]-140,p3[1]+110)
        tt=(t-st)/0.7
        if tt<=0: continue
        n=int(60*min(1,tt))+1
        pts=[bez(p0,p1,p2,p3,s/60) for s in range(n)]
        if len(pts)>1: d.line(pts,fill=THREAD,width=5,joint='curve')
        if tt<1:
            hx,hy=pts[-1]; d.rectangle([hx-30,hy-7,hx+30,hy+7],fill=THREAD)
    for j,i in enumerate(pulled):
        st=0.9+j*0.75; cx,cy,acc,lab=cards[j]; cy=cy+j*40; tt=(t-st)/0.7
        if tt>=1:
            k=ease((tt-1)/0.4); s=0.6+0.4*k
            cw,ch=int(CW*s),int(CH*s)
            if k<1:
                d.rectangle([cx,cy+(CH-ch)//2,cx+cw,cy+(CH+ch)//2],fill=SURF,outline=THREAD,width=3)
            else:
                prog=min(1,max(0,(t-st-1.1)/2.2)); draw_card(d,cx,cy,acc,lab,prog)
    # headline
    k=ease((t-3.3)/0.5)
    if k>0:
        f=UNB(50); a='One document '; b='into reels'
        wa=d.textlength(a,font=f); wb=d.textlength(b,font=f); x=(W-wa-wb)/2; y=585+int((1-k)*30)
        lay=Image.new('RGB',(W,H),PAPER); ld=ImageDraw.Draw(lay)
        ld.text((x,y),a,font=f,fill=INK); ld.text((x+wa,y),b,font=f,fill=THREAD)
        mask=Image.new('L',(W,H),0); ImageDraw.Draw(mask).rectangle([0,570,W,H],fill=255)
        im.paste(lay.crop((0,570,W,H)),(0,570))
        u=ease((t-3.8)/0.6)
        if u>0:
            pts=[]
            for s in range(int(80*u)+1):
                q=s/80; px=x+wa+q*wb; py=y+72+4*math.sin(q*math.pi*3)
                pts.append((px,py))
            if len(pts)>1: d.line(pts,fill=THREAD,width=5,joint='curve')
    return im
fr=[];du=[]
T=0.0;dt=1/15
while T<4.6:
    fr.append(hero(T)); du.append(int(dt*1000)); T+=dt
du[-1]=2600
save(fr,du,'hero.gif',colors=40)

# ---------- REEL 540x960 ----------
RW,RH=540,960
words='Your cells run on tiny power plants.'.split()
def wrap(d,txt,f,maxw):
    out=[];cur=''
    for w in txt.split():
        tst=(cur+' '+w).strip()
        if d.textlength(tst,font=f)<=maxw: cur=tst
        else: out.append(cur);cur=w
    out.append(cur);return out
def reel(t):
    im=Image.new('RGB',(RW,RH),PAPER); d=ImageDraw.Draw(im)
    seg=(RW-60-3*10)/4
    for i in range(4):
        sx=30+i*(seg+10); d.rectangle([sx,28,sx+seg,34],fill=LINE)
        fill=0
        if t<4.2 and i==0: fill=min(1,t/4.2)
        elif t>=4.2 and i==0: fill=1
        elif t>=4.2 and i==1: fill=min(1,(t-4.2)/4)
        if fill>0: d.rectangle([sx,28,sx+seg*fill,34],fill=INK)
    d.text((30,56),'CHAPTER 3 · CELLS',font=IS6(22),fill=MUTED)
    if t<4.2:
        d.rectangle([30,100,RW-30,520],fill=SAGE)
        # mitochondrion-ish flat motif
        cx,cy=RW//2,310; pul=4*math.sin(t*4)
        d.rectangle([cx-150,cy-70-pul,cx+150,cy+70+pul],fill=PAPER)
        for i in range(6):
            x=cx-120+i*48; d.line([(x,cy-50),(x+20,cy),(x,cy+50)],fill=SAGE,width=10)
        # karaoke captions
        f=UNB(40); n=min(len(words),int(t/0.45)+1)
        lines=wrap(d,' '.join(words),f,RW-80); y=590; wi=0
        for ln in lines:
            x=40
            for w in ln.split():
                ww=d.textlength(w,font=f)
                if wi<n:
                    if wi==n-1: d.rectangle([x-8,y-4,x+ww+8,y+58],fill=THREAD); d.text((x,y),w,font=f,fill=PAPER)
                    else: d.text((x,y),w,font=f,fill=INK)
                x+=ww+d.textlength(' ',font=f); wi+=1
            y+=70
    else:
        q=t-4.2
        d.rectangle([30,100,RW-30,RH-60],fill=SURF,outline=LINE,width=2)
        d.text((60,130),'QUICK CHECK',font=IS6(22),fill=THREAD)
        for i,ln in enumerate(wrap(d,'What makes most of a cell\u2019s energy?',UNB(34),RW-120)):
            d.text((60,175+i*50),ln,font=UNB(34),fill=INK)
        opts=['Nucleus','Mitochondria','Ribosome']
        for i,o in enumerate(opts):
            y=360+i*110; ok=(i==1 and q>1.4); pick=(i==1 and q>0.9)
            bg=SAGE if ok else (INK if pick else PAPER)
            d.rectangle([60,y,RW-60,y+88],fill=bg,outline=(SAGE if ok else LINE),width=2)
            d.text((90,y+24),o,font=IS6(32),fill=PAPER if (ok or pick) else INK)
            if ok: d.line([(RW-130,y+46),(RW-112,y+64),(RW-84,y+26)],fill=PAPER,width=8)
        if q>2.0:
            k=ease((q-2.0)/0.4)
            yy=700+int((1-k)*20)
            d.text((60,yy),'Why',font=IS6(24),fill=THREAD)
            for i,ln in enumerate(wrap(d,'Mitochondria turn food into ATP, the fuel every cell spends.',IS4(28),RW-120)):
                d.text((60,yy+36+i*38),ln,font=IS4(28),fill=INK)
    return im
fr=[];du=[];T=0.0
while T<8.2:
    fr.append(reel(T)); du.append(67); T+=1/15
du[-1]=1800
save(fr,du,'reel.gif',colors=32)
