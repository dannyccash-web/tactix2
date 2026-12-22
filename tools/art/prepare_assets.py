"""Turns the raw Tactix visual assets into game-ready files. Run from the folder holding A/ (see README)."""
import cv2,numpy as np,os,sys
OUT=sys.argv[1]; A='A/'; HR='../assets_in/'
os.makedirs(OUT,exist_ok=True)
def w(n,im,q=88): cv2.imwrite(f'{OUT}/{n}.webp',np.clip(im,0,255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,q])
def bleed(im,it=12):
    c=im[...,:3].astype(np.float32); a=im[...,3].astype(np.float32)/255
    acc=c*(a[...,None]>.6); wt=(a>.6).astype(np.float32); o=acc.copy(); got=wt.copy()
    for s in (2,4,8,16):
        b=cv2.GaussianBlur(acc,(0,0),s); bw=cv2.GaussianBlur(wt,(0,0),s); f=(got==0)&(bw>1e-3)
        o[f]=(b/np.maximum(bw,1e-4)[...,None])[f]; got[f]=1
    return np.dstack([o,a*255])
def hsv(c): return cv2.cvtColor(np.clip(c,0,255).astype(np.uint8),cv2.COLOR_BGR2HSV)
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def redden(im):
    c=im[...,:3].astype(np.float32); h=hsv(c); H,S,V=h[...,0],h[...,1],h[...,2]
    l=c@np.array([.114,.587,.299],np.float32)
    glow=ss(110,170,V.astype(np.float32))*((H>78)&(H<104)&(S>110))
    glow=cv2.GaussianBlur(glow.astype(np.float32),(0,0),1.2)[...,None]
    leather=((H<16)&(S>85)).astype(np.float32); leather=cv2.GaussianBlur(leather,(0,0),2)[...,None]
    t=(ss(48,112,cv2.GaussianBlur(l,(0,0),1.5))*(1-.72*ss(120,190,l)))[...,None]*.93
    red=np.stack([l*.34,l*.40,l*1.30+6],-1); grey=np.stack([l*.80,l*.80,l*.90],-1)
    o=grey*(1-t)+red*t; o=o*(1-leather*.8)+c*leather*.8
    o=o*(1-glow)+np.stack([V*.12,V*.52,V*1.05],-1).astype(np.float32)*glow
    return np.dstack([o,im[...,3].astype(np.float32)])
def lift(im,g=.82,gain=1.12):
    o=im.astype(np.float32).copy(); o[...,:3]=255*(o[...,:3]/255)**g*gain; return np.clip(o,0,255)
# ---- battlefield sprites: 4 views, feet at y=620, head centred at x=360 on 720x640
def place(cell):
    a=cell[...,3]>40; ys=np.where(a.any(1))[0]; top,bot=ys[0],ys[-1]
    hx=np.where(a[top:top+70].any(0))[0].mean()
    out=np.zeros((640,720,4),np.float32); M=np.float32([[1,0,360-hx],[0,1,620-bot]])
    return cv2.warpAffine(cell.astype(np.float32),M,(720,640),out,cv2.INTER_LINEAR)
for u in ('infantry','sniper','elite'):
    s=cv2.imread(f'{A}sprites/azure_{u}_sprite_sheet.png',-1)
    cells=[s[:618,:627],s[:618,627:],s[618:,:627],s[618:,627:]]
    v=[place(c) for c in cells]
    sheet=np.vstack([np.hstack(v[:2]),np.hstack(v[2:])])
    w(f'spr_azure_{u}',bleed(lift(sheet)),86); w(f'spr_verm_{u}',bleed(redden(lift(sheet,.74,1.2))),86)
    f=v[0]; a=f[...,3]>40; ys=np.where(a.any(1))[0]; xs=np.where(a.any(0))[0]
    c=cv2.resize(bleed(f)[ys[0]-4:ys[-1]+6,xs[0]-4:xs[-1]+6],None,fx=1.6,fy=1.6,interpolation=cv2.INTER_LANCZOS4)
    b=cv2.GaussianBlur(c,(0,0),1.6); c[...,:3]=c[...,:3]*1.7-b[...,:3]*.7; w(f'full_{u}',c,90)
# ---- aiming renders + portraits
for u,n,head in (('infantry','soldier',(480,0,1240,760)),('sniper','sniper',(560,0,1160,600)),('elite','elite',(560,0,1330,770))):
    s=cv2.imread(f'{HR}tactix_{n}.png',-1); a=s[...,3]>60; ys=np.where(a.any(1))[0]; xs=np.where(a.any(0))[0]
    x0,y0,x1,y1=head; p=cv2.resize(bleed(s[max(0,ys[0]-20):][y0:y1,x0:x1]),(420,420),interpolation=cv2.INTER_AREA); w(f'por_{u}',p,88); w(f'por_verm_{u}',redden(lift(p,.85,1.1)),88)
    c=s[ys[0]:ys[-1]+1,xs[0]:xs[-1]+1]; k=760/c.shape[0]; c=cv2.resize(c,None,fx=k,fy=k,interpolation=cv2.INTER_AREA)
    ha=c[:80,:,3]>60; hx=np.where(ha.any(0))[0].mean(); print(u,'aim',c.shape,'headx',hx)
    W=1024; o=np.zeros((768,W,4),np.float32); ox=int(330-hx); x0=max(0,-ox)
    cw=min(c.shape[1]-x0,W-max(0,ox)); o[6:766,max(0,ox):max(0,ox)+cw]=c[:,x0:x0+cw]
    w(f'aim_azure_{u}',bleed(lift(o,.95,.86)),84); w(f'aim_verm_{u}',bleed(redden(lift(o,.9,1))),84)
# ---- weapon
g=cv2.imread('weapon.png',-1).astype(np.float32); yy,xx=np.mgrid[:g.shape[0],:g.shape[1]]
g[...,3]*=~((xx>830)&(yy<205+(xx-830)*.395-0)) if False else 1
line=np.interp(xx,[250+590,900,940,1005,1025,1082],[196,212,232,254,283,296]); clip=(xx>842)&(yy<line); g[...,3][clip]=0
g[...,3]=np.where(xx>835,cv2.GaussianBlur(g[...,3],(0,0),.8),g[...,3]); w('weapon',bleed(g),92)
# ---- textures
at=cv2.imread(A+'industrial_battlefield_texture_atlas.png'); X=[(8,279),(288,557),(565,835),(843,1115)]; Y=[(5,254),(291,530),(567,806),(843,1073),(1110,1364)]
names=[['wall','pave','wet','aggregate'],['barrier','hazard','steel','corrugated'],['rust','rebar','glass','cracked'],['crate','hardware','vehicle','tire'],['fabric','rubble','dirt','grating']]
seam={'wall','pave','wet','aggregate','steel','corrugated','rust','rubble','dirt','glass','vehicle','fabric'}
rng=np.random.default_rng(4)
def tile(t):
    h,wd=t.shape[:2]; s=np.roll(t,(h//2,wd//2),(0,1)); y,x=np.mgrid[:h,:wd]
    m=np.maximum(abs(x-wd/2)/(wd/2),abs(y-h/2)/(h/2)); k=ss(.62,.96,m.astype(np.float32))[...,None]
    return t*(1-k)+s*k
for r,row in enumerate(names):
    for c,n in enumerate(row):
        if n in('rebar','cracked','hardware','tire'): continue
        t=at[Y[r][0]+3:Y[r][1]-3,X[c][0]+3:X[c][1]-3].astype(np.float32)
        if n in seam: t=tile(t)
        sz=1024 if n in('pave','rubble','wall') else 512
        t=cv2.resize(t,(sz,sz),interpolation=cv2.INTER_LANCZOS4)
        g=rng.normal(0,1,(sz,sz)).astype(np.float32); g=cv2.GaussianBlur(g,(0,0),.7,borderType=cv2.BORDER_REFLECT_101)*2+cv2.GaussianBlur(g,(0,0),2)*4
        b=cv2.GaussianBlur(t,(0,0),2.5); t=t+(t-b)*.35+g[...,None]*(3 if sz>512 else 2.5)
        w('tx_'+n,t,84)
        if n in('pave','wall','steel','crate','corrugated','rubble','barrier'):
            l=cv2.GaussianBlur(np.clip(t,0,255).astype(np.uint8),(0,0),1.2)@np.array([.114,.587,.299]); l=l.astype(np.float32)
            dx=(np.roll(l,-1,1)-np.roll(l,1,1))/255*3.2; dy=(np.roll(l,-1,0)-np.roll(l,1,0))/255*3.2
            nn=np.dstack([np.ones_like(l),dy,-dx]); nn/=np.linalg.norm(nn,axis=2,keepdims=True); w('nm_'+n,nn*127.5+127.5,82)
# ---- skyline band (mirror-repeats round the horizon)
b=cv2.imread(A+'backgrounds/first_person_gameplay_background.png'); s=b[0:285,482:1522].copy()
m=np.zeros(s.shape[:2],np.uint8); m[134:285,692:770]=255; s[134:285,692:770]=cv2.resize(s[134:285,604:690],(78,151)); s=cv2.resize(s,None,fx=1.6,fy=1.6,interpolation=cv2.INTER_LANCZOS4).astype(np.float32)
h=s.shape[0]; al=ss(0,95,np.arange(h,dtype=np.float32)); al=np.repeat(al[:,None],s.shape[1],1)*255; w('skyline',np.dstack([s,al]),86)
# ---- menu art
for n,o in (('start_screen','bg_start'),('team_select','bg_team'),('build_squad','bg_squad')): w(o,cv2.imread(f'{A}backgrounds/{n}_background.png'),90)
m=cv2.GaussianBlur(cv2.imread(A+'backgrounds/game_type_select_background.png'),(0,0),9); w('bg_mode',cv2.resize(m,None,fx=.5,fy=.5),84)
gs=cv2.imread(A+'game screens/tactix_game_select_screen.png'); ml=gs[217:629,49:832].copy()
# hide the painted tick; the live one is drawn in the same place
ml[0:62,700:783]=cv2.GaussianBlur(cv2.resize(ml[62:100,700:783],(83,62)),(0,0),9); w('card_melee',ml,90); w('card_ctf',gs[216:629,855:1621],90)
ts=cv2.imread(A+'game screens/tactix_team_select_screen.png')
for n,(x0,x1),boxes in (('azure',(32,346),[(48,790,232,838)]),('vermillion',(362,669),[(376,790,640,838)]),('phlox',(684,993),[(752,800,930,830),(818,743,856,794)]),('magma',(1008,1317),[(1078,800,1254,830),(1142,743,1180,794)]),('virent',(1332,1642),[(1404,800,1578,830),(1468,743,1506,794)])):
    t=ts.copy(); mk=np.zeros(t.shape[:2],np.uint8)
    for a0,b0,a1,b1 in boxes:
        r=t[b0:b1,a0:a1]; mk[b0:b1,a0:a1]=cv2.dilate(((r.max(2)>92)*255).astype(np.uint8),np.ones((7,7)))
    t=cv2.inpaint(t,mk,5,cv2.INPAINT_TELEA); w('team_'+n,t[676:846,x0:x1],90)
sq=cv2.imread(A+'game screens/tactix_squad_screen.png')
for n,(y0,y1) in (('infantry',(214,337)),('sniper',(357,481)),('elite',(500,625)),('med',(671,782))): w('unit_'+n,sq[y0:y1,38:313],92)
# ---- squad hangar without the painted Elite
im=cv2.imread(A+'backgrounds/build_squad_background.png').astype(np.float32); H,W=im.shape[:2]
P=[(20,780,900),(110,758,940),(150,684,970),(330,684,1040),(450,684,1050),(520,680,1035),(700,594,1040),(780,588,1045),(905,664,1016)]; ys=[p[0] for p in P]
mk=np.zeros((H,W),np.float32)
for y in range(16,908): mk[y,int(np.interp(y,ys,[p[1] for p in P])):int(np.interp(y,ys,[p[2] for p in P]))]=1
src=im.copy(); src[:,560:1080]=im[:,1040:1560][:, ::-1]*.0+0
wall=im[:, 1040:1240]; patch=np.hstack([wall[:,::-1],wall,wall[:,::-1]])[:,:520].copy(); patch[:700]*=.82
patch[430:700]=patch[400:430].mean(0,keepdims=True)*np.linspace(1,1.25,270)[:,None,None]
patch[700:]=im[700:,1040:1560]; patch[660:745]=cv2.GaussianBlur(patch,(0,0),7)[660:745]
src[:,560:1080]=patch; k=cv2.GaussianBlur(mk,(0,0),7)[...,None]; w('bg_squad_clean',im*(1-k)+src*k,90)
# ---- logo with the II built from the logo's own I
L=cv2.imread(A+'logos/tactix_logo.png',-1); a=L[...,3]>40; ys=np.where(a.any(1))[0]; xs=np.where(a.any(0))[0]; c=L[ys[0]:ys[-1]+1,xs[0]:xs[-1]+1]
I=c[:300,1346:1446]; o=np.zeros((372,2150,4),np.uint8); o[:,:1868]=c; o[:300,1925:2025]=I; o[:300,2045:2145]=I; w('logo',o,92)
lt=o[:344].copy(); lt[308:,300:]=0; al=np.clip(lt[...,3].astype(np.float32),0,255); fl=np.dstack([np.full(al.shape,214.),np.full(al.shape,226.),np.full(al.shape,232.),al])
w('wordmark',cv2.resize(fl[:,:1868],None,fx=.3,fy=.3,interpolation=cv2.INTER_AREA),92)
for n in('azure','vermillion'):
    L=cv2.imread(A+f'logos/{n}_team_logo.png',-1); a=L[...,3]>40; ys=np.where(a.any(1))[0]; xs=np.where(a.any(0))[0]; c=L[ys[0]:ys[-1]+1,xs[0]:xs[-1]+1]; w('logo_'+n,cv2.resize(c,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA),92)
