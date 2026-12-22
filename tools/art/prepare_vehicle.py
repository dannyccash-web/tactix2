"""Vehicle sheet -> one texture atlas and a normal map. The body shape itself is in src/suv.js. Args: sheet.png, assets folder."""
import cv2,numpy as np,sys
S=cv2.imread(sys.argv[1],-1).astype(np.float32); H,W=S.shape[:2]; A=S[...,3].copy(); yy,xx=np.mgrid[:H,:W]
WH={'lf':(148,267),'lr':(595,267),'rr':(941,268),'rf':(1389,268)}
m=A.copy(); m[xx<0]=0
for c in WH.values(): m[(xx-c[0])**2+(yy-c[1])**2<76**2]=0           # wheels become real geometry
for x0,x1,c in ((20,405,213.5),(1130,1515,1321)):                      # front and rear: drop the tyres
    r=(xx>=x0)&(xx<=x1); d=abs(xx-c); top=yy>(578 if c<900 else 588)
    m[r&top&(d>158)]=0; m[r&(yy>(640 if c<900 else 622))&(d>112)]=0
t=(xx>420)&(xx<1100)&(yy>380)&(yy<720); m[t&((yy<423)|(yy>687))]=0       # overhead: drop tyres and mirrors
m[(yy>326)&(yy<372)&((xx>300)&(xx<452)|(xx>1084)&(xx<1246))]=0; m[yy>727]=0
# atlas: views stay where they are; swatches below; whole wheels parked in the space of the unused swatches
o=S.copy(); o[...,3]=m; o[727:]=0
o[792:977,19:222]=S[792:977,19:222]; o[792:977,887:1086]=S[792:977,887:1086]; o[792:977,1318:1518]=S[792:977,1318:1518]
for n,(k,c) in enumerate(WH.items()):
    s=S[c[1]-77:c[1]+77,c[0]-77:c[0]+77].copy(); q=np.hypot(*np.mgrid[-77:77,-77:77]); s[...,3]*=(q<75.5); x=240+n*160; o[800:954,x:x+154]=s
o[...,3]=np.where(o[...,3]>=60,255,0)
c=o[...,:3]; a=(o[...,3]>200).astype(np.float32); acc=c*a[...,None]; out=acc.copy(); got=a.copy()
for s in (2,5,12):
    bb=cv2.GaussianBlur(acc,(0,0),s); bw=cv2.GaussianBlur(a,(0,0),s); g=(got==0)&(bw>1e-3); out[g]=(bb/np.maximum(bw,1e-4)[...,None])[g]; got[g]=1
K=1.3333333; im=cv2.resize(np.clip(out,0,255),None,fx=K,fy=K,interpolation=cv2.INTER_LANCZOS4); al=cv2.resize(cv2.GaussianBlur(o[...,3],(0,0),.7),None,fx=K,fy=K,interpolation=cv2.INTER_CUBIC)
cv2.imwrite(sys.argv[2]+'/tx_suv.webp',np.clip(np.dstack([im,al]),0,255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,86])
l=cv2.GaussianBlur(np.clip(out,0,255),(0,0),1)@np.array([.114,.587,.299],np.float32); dx=np.gradient(l,axis=1)/255*3; dy=np.gradient(l,axis=0)/255*3
n=np.dstack([np.ones_like(l),dy,-dx]); n/=np.linalg.norm(n,axis=2,keepdims=True); cv2.imwrite(sys.argv[2]+'/nm_suv.webp',n*127.5+127.5,[cv2.IMWRITE_WEBP_QUALITY,78])
