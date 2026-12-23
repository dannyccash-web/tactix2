"""Danny's soldier sheets, single renders and start-screen layers -> game files. Run from a folder holding
{a,v}_{unit}.png (single renders), {as_*.jpg, vs_*.png} (4x2 sheets), fg.png, bg.jpg. Arg: assets folder."""
import cv2,numpy as np,sys,os
OUT=sys.argv[1]; CW,CH=768,576; K=CW/512
def w(n,im,q): cv2.imwrite(f'{OUT}/{n}.webp',np.clip(im,0,255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,q])
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def key_white(im):                                   # white background -> transparency, holes included
    im=im.astype(np.float32); mn=im.min(2); near=(mn>232).astype(np.uint8)
    n,l,s,_=cv2.connectedComponentsWithStats(near,connectivity=4); bg=np.zeros(near.shape,np.uint8); H,W=near.shape
    edge=set(np.unique(np.concatenate([l[0],l[-1],l[:,0],l[:,-1]])))-{0}
    for i in range(1,n):
        if i in edge or (s[i,4]>10 and mn[l==i].mean()>247): bg[l==i]=1
    band=cv2.dilate(bg,np.ones((5,5),np.uint8)); a=np.where(band>0,np.clip((250-mn)/95,0,1),1.); a[bg>0]=0
    c=(im-(1-a[...,None])*255)/np.maximum(a[...,None],.12); return np.dstack([np.clip(c,0,255),a*255])
def bleed(im):
    c=im[...,:3]; a=im[...,3]/255; m=(a>.55).astype(np.float32); acc=c*m[...,None]; o=acc.copy(); got=m.copy()
    for s in (1.5,4,10):
        b=cv2.GaussianBlur(acc,(0,0),s); q=cv2.GaussianBlur(m,(0,0),s); f=(got==0)&(q>1e-3); o[f]=(b/np.maximum(q,1e-4)[...,None])[f]; got[f]=1
    return np.dstack([o,im[...,3]])
def premul(im,fn):                                   # resample without dark or light fringes
    p=im.astype(np.float32).copy(); p[...,:3]*=p[...,3:]/255; p=fn(p); a=np.clip(p[...,3:],1,255); p[...,:3]=np.clip(p[...,:3]*255/a,0,255); p[...,3]=np.clip(p[...,3],0,255); return p
def warp(c,mx,my): return premul(c,lambda p:cv2.remap(p,mx.astype(np.float32),my.astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT))
yy,xx=np.mgrid[:CH,:CW].astype(np.float32)
def front_run(c,side):                               # lift one leg of the standing frame, as if striding at you
    hip,cx=182*K,256*K; k=ss(-9*K,9*K,(xx-cx)*side); t=np.maximum(yy-hip,0); return warp(c,xx,np.where(yy>hip,hip+t*(1+k*.19),yy))
def back_idle(a,b,dxa,dxb):                          # planted left leg from one stride, planted right leg from the other
    A=warp(a,xx+dxa*K*ss(170*K,235*K,yy),yy); B=warp(b,xx+dxb*K*ss(170*K,235*K,yy),yy); k=ss(-3*K,3*K,xx-256*K)*ss(165*K,190*K,yy); k=k[...,None]
    P=lambda q:np.dstack([q[...,:3]*q[...,3:]/255,q[...,3]]); o=P(A)*(1-k)+P(B)*k; al=np.clip(o[...,3:],1,255); return np.dstack([np.clip(o[...,:3]*255/al,0,255),o[...,3]])
for t,pre in (('azure','as'),('verm','vs')):
    for u in ('infantry','sniper','elite') if t=='azure' else ('infantry','sniper','grenadier'):
        white=os.path.exists(f'{pre}_{u}.jpg')      # sheet on white; otherwise already cut out
        if white: s=key_white(cv2.resize(cv2.imread(f'{pre}_{u}.jpg'),(4096,1536),interpolation=cv2.INTER_AREA))
        else: s=cv2.imread(f'{pre}_{u}.png',-1).astype(np.float32); s[...,3]=np.clip((s[...,3]-16)/(228-16),0,1)*255
        s=premul(s,lambda p:cv2.resize(p,(CW*4,CH*2),interpolation=cv2.INTER_AREA if white else cv2.INTER_CUBIC))
        f=[s[r*CH:(r+1)*CH,c*CW:(c+1)*CW] for r in (0,1) for c in range(4)]
        f+=[front_run(f[0],-1),front_run(f[0],1),back_idle(f[6],f[7],*{'infantry':(8,-6),'sniper':(10,-6),'elite':(9,-6),'grenadier':(9,-6)}[u]),np.zeros((CH,CW,4),np.float32)]
        o=np.vstack([np.hstack(f[i:i+4]) for i in (0,4,8)]); o=bleed(o)
        if not white: b=cv2.GaussianBlur(o[...,:3],(0,0),1.3); o[...,:3]=np.clip(o[...,:3]*1.8-b*.8,0,255)
        w(f'spr_{t}_{u}',o,86)
        # single renders: squad hero, portrait and unit tile
        r=cv2.imread(f'{t[0]}_{u}.png',-1).astype(np.float32); r[...,3]=np.where(r[...,3]<40,0,r[...,3]); n,l,st,_=cv2.connectedComponentsWithStats((r[...,3]>0).astype(np.uint8)); r[...,3]*=(l==1+np.argmax(st[1:,4]))
        x,y,ww,hh,_=st[1+np.argmax(st[1:,4])]; c=r[y:y+hh,x:x+ww]; hx=np.where((c[:200,:,3]>90).any(0))[0].mean()
        if t=='azure': k=1300/hh; w(f'full_{u}',bleed(premul(c,lambda p:cv2.resize(p,None,fx=k,fy=k,interpolation=cv2.INTER_AREA))),90)
        S=int(hh*.34); x0=int(hx-S*.52); pad=cv2.copyMakeBorder(c,60,0,S,S,cv2.BORDER_CONSTANT,value=(0,0,0,0)); q=pad[0:S,x0+S:x0+2*S]; w(f'por_{t}_{u}',bleed(premul(q,lambda p:cv2.resize(p,(420,420),interpolation=cv2.INTER_AREA))),88)
        if t=='azure':
            WW,HH=688,312; S2=int(hh*.52); q=pad[int(-0+20):int(20+S2*HH/WW),:][:, int(S+hx-S2*.5):int(S+hx+S2*.5)]; q=premul(q,lambda p:cv2.resize(p,(WW,HH),interpolation=cv2.INTER_AREA)); g=np.dstack([np.full((HH,WW),v,np.float32) for v in (46,40,34)])*(.55+.6*np.exp(-((np.mgrid[:HH,:WW][1]-WW*.42)/230)**2-((np.mgrid[:HH,:WW][0]-HH*.35)/190)**2))[...,None]
            a=q[...,3:]/255; w(f'unit_{u}',np.clip(q[...,:3]*1.35+6,0,255)*a+g*(1-a),90)
fg=cv2.imread('fg.png',-1).astype(np.float32); fg[...,3]=np.where(fg[...,3]<20,0,fg[...,3]); w('start_fg',bleed(premul(fg,lambda p:cv2.resize(p,(2560,1441),interpolation=cv2.INTER_AREA))),88)
w('start_bg',cv2.resize(cv2.imread('bg.jpg'),(2560,1441),interpolation=cv2.INTER_AREA),84)
