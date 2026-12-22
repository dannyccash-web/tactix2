import cv2,numpy as np
im=cv2.imread('A/backgrounds/first_person_gameplay_background.png'); H,W=im.shape[:2]
poly=np.load('gunpoly.npy').copy()
m=np.zeros((H,W),np.uint8); cv2.fillPoly(m,[poly],255)
k=lambda n:cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(n,n))
g=np.full((H,W),cv2.GC_BGD,np.uint8)
big=cv2.dilate(m,k(23)); small=cv2.erode(m,k(27),borderValue=255)
g[big>0]=cv2.GC_PR_BGD; g[m>0]=cv2.GC_PR_FGD; g[small>0]=cv2.GC_FGD
# ground gap between arm and rifle
gap=np.array([[1085,745],[1108,722],[1126,722],[1127,830],[1140,880],[1160,915],[1160,941],[1080,941],[1082,870]])
gm=np.zeros((H,W),np.uint8); cv2.fillPoly(gm,[gap],255)
g[(cv2.dilate(gm,k(13))>0)]=cv2.GC_PR_FGD; g[gm>0]=cv2.GC_PR_BGD; g[cv2.erode(gm,k(17),borderValue=255)>0]=cv2.GC_BGD
b=np.zeros((1,65));f=np.zeros((1,65))
cv2.grabCut(im,g,None,b,f,8,cv2.GC_INIT_WITH_MASK)
a=np.where((g==1)|(g==3),255,0).astype(np.uint8)
n,l,s,_=cv2.connectedComponentsWithStats(a); a=np.where(l==1+np.argmax(s[1:,4]),255,0).astype(np.uint8)
inv=255-a; n,l,s,_=cv2.connectedComponentsWithStats(inv)
for i in range(1,n):
  if s[i,4]<900: a[l==i]=255
a=cv2.morphologyEx(a,cv2.MORPH_OPEN,k(5)); a=cv2.morphologyEx(a,cv2.MORPH_CLOSE,k(5))
a=cv2.erode(a,k(3),borderValue=255); a=cv2.GaussianBlur(a,(0,0),1.1)
glass=np.zeros((H,W),np.uint8); cv2.fillPoly(glass,[np.array([[1205,352],[1243,352],[1246,399],[1207,401]])],255)
glass=cv2.GaussianBlur(glass,(0,0),1.5)
a=(a*(1-0.78*glass/255.)).astype(np.uint8)
o=np.dstack([im,a]); cv2.imwrite('weapon_full.png',o); crop=o[325:941,590:1672]; cv2.imwrite('weapon.png',crop)
bg=np.full(crop.shape[:2]+(3,),(120,40,160),np.uint8); al=crop[...,3:]/255.
cv2.imwrite('wp.png',(crop[...,:3]*al+bg*(1-al)).astype(np.uint8))
