"""Cuts the Vermillion Grenadier out of the three-soldier team image. usage: cut_grenadier.py trio.png out.png
He stands in front, so nothing covers him. The outline is traced by hand and then tightened to the painted edge."""
import sys, cv2, numpy as np
src = cv2.imread(sys.argv[1], -1); a = src[..., 3]
P = [(490,0),(700,0),(700,170),(712,200),(748,238),(757,279),(770,327),(763,342),(767,360),(771,379),(780,395),(795,421),(808,450),(812,492),(841,513),(863,540),(863,562),(844,589),(820,600),(794,587),(778,590),(746,584),(722,560),(716,570),(734,612),(742,613),(748,628),(754,712),(750,731),(741,737),(737,755),(747,769),(762,812),(742,867),(734,872),(734,899),(738,918),(732,989),(727,1041),(738,1083),(738,1100),(814,1140),(815,1195),(700,1215),(610,1195),(530,1240),(390,1240),(392,1170),(399,1144),(401,1112),(398,1085),(402,1000),(400,990),(407,960),(404,911),(397,884),(372,900),(366,912),(364,895),(372,862),(352,857),(340,877),(342,850),(354,820),(377,768),(360,754),(371,724),(402,668),(411,650),(413,618),(424,590),(422,560),(425,525),(445,490),(448,479),(414,463),(411,449),(399,449),(377,420),(372,401),(382,372),(392,347),(382,337),(390,312),(381,298),(399,227),(412,200),(419,186),(470,168)]
poly = np.zeros(a.shape, np.uint8); cv2.fillPoly(poly, [np.array(P, np.int32)], 255)
E = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * n + 1, 2 * n + 1))
sure, maybe = cv2.erode(poly, E(5)), cv2.dilate(poly, E(4))
m = np.full(a.shape, cv2.GC_BGD, np.uint8); m[maybe > 0] = cv2.GC_PR_BGD; m[poly > 0] = cv2.GC_PR_FGD; m[sure > 0] = cv2.GC_FGD; m[a < 40] = cv2.GC_BGD
bgr = (src[..., :3].astype(np.float32) * 1.7).clip(0, 255).astype(np.uint8)
cv2.grabCut(bgr, m, None, np.zeros((1, 65)), np.zeros((1, 65)), 3, cv2.GC_INIT_WITH_MASK)
# trust the image's own edge where there is empty space beside him, the tightened outline where another soldier is behind
k = np.isin(m, (cv2.GC_FGD, cv2.GC_PR_FGD)).astype(np.uint8) * 255
near = cv2.dilate((a < 40).astype(np.uint8) * 255, E(6)); k[(near > 0) & (poly > 0)] = 255
k = cv2.morphologyEx(cv2.morphologyEx(k, cv2.MORPH_OPEN, E(1)), cv2.MORPH_CLOSE, E(2)); n, l, s, _ = cv2.connectedComponentsWithStats(k); k = (l == 1 + s[1:, 4].argmax()).astype(np.uint8) * 255
out = src.copy(); out[..., 3] = np.minimum(a, cv2.GaussianBlur(k, (3, 3), .8)); cv2.imwrite(sys.argv[2], out)
