"""Team select art, the Vermillion squad images and the first-person weapons. Run from the folder holding {a,v}_{unit}.png (v_grenadier.png comes from cut_grenadier.py),
team_bg.jpg, team_fg_{azure,vermillion}.png, weapon_{azure,verm}_{unit}.png, health_pack.png. Args: assets folder."""
import cv2,numpy as np,sys
sys.path.insert(0,__file__.rsplit('/',1)[0]); OUT=sys.argv[1]
def w(n,im,q): cv2.imwrite(f'{OUT}/{n}.webp',np.clip(im,0,255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,q])
def bleed(im):
    c=im[...,:3]; m=(im[...,3]>140).astype(np.float32); acc=c*m[...,None]; o=acc.copy(); got=m.copy()
    for s in (1.5,4,10):
        b=cv2.GaussianBlur(acc,(0,0),s); q=cv2.GaussianBlur(m,(0,0),s); f=(got==0)&(q>1e-3); o[f]=(b/np.maximum(q,1e-4)[...,None])[f]; got[f]=1
    return np.dstack([o,im[...,3]])
def size(im,wh):
    p=im.astype(np.float32).copy(); p[...,:3]*=p[...,3:]/255; p=cv2.resize(p,wh,interpolation=cv2.INTER_AREA); a=np.clip(p[...,3:],1,255); p[...,:3]=np.clip(p[...,:3]*255/a,0,255); return p
w('team_bg',cv2.resize(cv2.imread('team_bg.jpg'),(2560,1441),interpolation=cv2.INTER_AREA),86)
for t in ('azure','vermillion'):
    f=cv2.imread(f'team_fg_{t}.png',-1).astype(np.float32); f[...,3]=np.where(f[...,3]<24,0,f[...,3]); c=np.full((1220,1300,4),0,np.float32); h,ww=f.shape[:2]; ys=np.where(f[...,3].max(1)>120)[0]; cut0=max(0,ys[-1]-1212); f=f[cut0:]; h-=cut0; ys=ys-cut0; c[1212-ys[-1]:1212-ys[-1]+h,:ww][:1220-(1212-ys[-1])]=f[:1220-(1212-ys[-1])]; w('team_fg_'+t,bleed(c),90)
def cut(n):
    r=cv2.imread(n,-1).astype(np.float32); r[...,3]=np.where(r[...,3]<40,0,r[...,3]); _,l,st,_=cv2.connectedComponentsWithStats((r[...,3]>0).astype(np.uint8)); k=1+np.argmax(st[1:,4]); r[...,3]*=l==k; x,y,ww,hh,_=st[k]; c=r[y:y+hh,x:x+ww]; return c,ww,hh,np.where((c[:200,:,3]>90).any(0))[0].mean()
def bust(c,hh,hx,WW,HH,frac,at,top,bg,gain):      # head-and-shoulders crop on a softly lit backdrop
    S=int(hh*frac); P=S*2; pad=cv2.copyMakeBorder(c,P,0,P,P,cv2.BORDER_CONSTANT,value=(0,0,0,0)); x0=int(P+hx-S*at); y0=int(P-S*HH/WW*top); q=size(pad[y0:y0+int(S*HH/WW),x0:x0+S],(WW,HH)); yy,xx=np.mgrid[:HH,:WW]; g=np.dstack([np.full((HH,WW),v,np.float32) for v in bg])*(.45+.8*np.exp(-((xx-WW*at)/(WW*.33))**2-((yy-HH*.35)/(HH*.62))**2))[...,None]; a=q[...,3:]/255; return np.clip(q[...,:3]*gain+6,0,255)*a+g*(1-a)
for t,n in (('a_elite','azure'),('v_grenadier','vermillion')):
    c,_,hh,hx=cut(f'{t}.png'); w('team_'+n,bust(c,hh,hx,644,362,.365,.5,-.035,(72,58,30) if n=='azure' else (26,28,72),1.4),90)
for u in ('infantry','sniper','grenadier'):
    c,ww,hh,hx=cut(f'v_{u}.png'); k=1300/hh; w('full_verm_'+u,bleed(size(c,(int(ww*k),1300))),90); w('unit_verm_'+u,bust(c,hh,hx,688,312,.52,.5,.06,(34,34,50),1.25),90)
# first-person weapons, one per soldier type; each is a full 1672 x 941 frame
for u in ('azure_infantry','azure_sniper','azure_elite','verm_infantry','verm_sniper'):
    g=cv2.imread(f'weapon_{u}.png',-1).astype(np.float32); g[...,3]=np.where(g[...,3]<16,0,g[...,3]); w('weapon_'+u,bleed(g),88)

# Locked teams (from the old mockup): slide the figure left so the head is centred, keeping the coloured corners in place. Run once on the original crops.
def centre(n,head):
    im=cv2.imread(f'{OUT}/{n}.webp'); im=cv2.resize(im,(644,354),interpolation=cv2.INTER_LANCZOS4); H,W=im.shape[:2]; yy,xx=np.mgrid[:H,:W].astype(np.float32); tl=((xx+yy)<62); br=((W-xx+H-yy)<62); hole=(tl|br).astype(np.uint8); clean=cv2.inpaint(im,cv2.dilate(hole,np.ones((3,3))),7,cv2.INPAINT_TELEA)
    d=head*W-W/2; a=W*.86-d; mx=np.where(xx<a,xx+d,(a+d)+(xx-a)*(W-1-a-d)/(W-1-a)); o=cv2.remap(clean,mx.astype(np.float32),yy,cv2.INTER_LINEAR); m=cv2.GaussianBlur(hole.astype(np.float32),(0,0),1)[...,None]; w(n,o*(1-m)+im*m,90)
if len(sys.argv)>2: centre('team_phlox',.625); centre('team_magma',.595); centre('team_virent',.62)
# health pack: a clean cut-out for the detail card, and the same thing on a soft backdrop for the tile
h=cv2.imread('health_pack.png',-1).astype(np.float32); h[...,3]=np.where(h[...,3]<40,0,h[...,3]); _,l,st,_=cv2.connectedComponentsWithStats((h[...,3]>0).astype(np.uint8)); k=1+np.argmax(st[1:,4]); h[...,3]*=l==k; x,y,ww,hh,_=st[k]; h=h[y:y+hh,x:x+ww]; print('health pack',ww,hh)
w('item_med',bleed(size(h,(900,int(900*hh/ww)))),90)
WW,HH=764,312; t=284; q=size(h,(int(t*ww/hh),t)); c=np.zeros((HH,WW,4),np.float32); x0=(WW-q.shape[1])//2; c[(HH-t)//2:(HH-t)//2+t,x0:x0+q.shape[1]]=q; yy,xx=np.mgrid[:HH,:WW]; g=np.dstack([np.full((HH,WW),v,np.float32) for v in (44,42,40)])*(.45+.8*np.exp(-((xx-WW/2)/230)**2-((yy-HH*.45)/190)**2))[...,None]; a=c[...,3:]/255; w('unit_med',np.clip(c[...,:3]*1.35+4,0,255)*a+g*(1-a),90)
