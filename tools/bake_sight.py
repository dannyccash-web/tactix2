"""Measures what blocks a view, and writes src/sightdata.js. Run again after changing an obstacle's 3D model or a soldier sheet:
   python3 tools/bake_sight.py [map ...]        (needs numpy, opencv, playwright; build index.html first)
Name maps to measure only those and keep the others as they are.
Obstacles: the real triangles cut into small blocks (2.5 cm across, 3 to 4 cm tall), leaving out transparent parts of the texture, so gaps,
           overhangs and broken windows can be seen through.
Soldiers:  which parts of each sprite are solid, for the four poses they stand in."""
import sys, json, base64, numpy as np, cv2, os
from playwright.sync_api import sync_playwright
R = os.path.abspath(os.path.join(os.path.dirname(__file__), '..')); CELL = .025; b64 = lambda a: base64.b64encode(bytes(a)).decode()
def capture(board):
    """the level's triangles inside the board's edge, as [which barrel stack or -1, alpha test, x y z u v ...]"""
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); g = b.new_page(viewport={'width': 640, 'height': 400})
        g.add_init_script("window.__noPause=true;localStorage.setItem('tactix2.v2.settings',JSON.stringify({briefed2:true,quality:'low'}))"); g.goto('file://' + R + '/Tactix_offline.html'); g.wait_for_selector('.start')
        g.keyboard.press('Enter'); g.wait_for_timeout(300); g.keyboard.press('Enter'); g.wait_for_timeout(300); g.click(f'[data-b={board}]'); g.keyboard.press('Enter'); g.wait_for_timeout(300); g.keyboard.press('Enter'); g.wait_for_timeout(300)
        g.click('[data-f=cinfantry]'); g.click('text=READY'); g.wait_for_function('window.__battle', timeout=90000)
        got = g.evaluate("""([LX,LZ])=>{const res=[];__battle.gfx.world.scene.traverse(m=>{if(!m.isMesh||m.isInstancedMesh||m.material.transparent||m.material.isShaderMaterial||m.userData.soldier||!m.geometry.attributes.position||!m.castShadow)return;m.updateWorldMatrix(true,false);const p=m.geometry.attributes.position,uv=m.geometry.attributes.uv,ix=m.geometry.index,n=ix?ix.count:p.count,v=m.position.clone(),V=[];for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld);V.push([v.x,v.y,v.z])}
      const out=[];for(let t=0;t<n;t+=3){const a=[0,1,2].map(k=>ix?ix.getX(t+k):t+k);if(a.some(i=>Math.abs(V[i][0])>LX||Math.abs(V[i][2])>LZ))continue;for(const i of a)out.push(...V[i],uv?uv.getX(i):0,uv?uv.getY(i):0)}
      const f=new Uint8Array(new Float32Array(out).buffer);let s='';for(let i=0;i<f.length;i+=30000)s+=String.fromCharCode(...f.subarray(i,i+30000));res.push([m.userData.barrel??-1,m.material.alphaTest||0,btoa(s)])});return res}""", [HX - .5, HZ - .5]); b.close(); return got
alpha = cv2.imread(R + '/assets/tx_suv.webp', -1)[..., 3]; AH, AW = alpha.shape; SHAPES, OBSTACLES, HEIGHTS, old = {}, {}, {}, {}
for l in open(R + '/src/sightdata.js') if len(sys.argv) > 1 else []:
    if l.startswith('export const ') and '{' in l: k, v = l[13:].split(' = ', 1); old[k] = json.loads(v.rstrip()[:-1])
# half the area measured, in metres, then how high and in how many layers. The Factory is measured up to a soldier standing on a walkway.
for board, HX, HZ, TALL, LAYERS in (('sector', 18, 13.5, 2.112, 64), ('refinery', 23, 19, 2.112, 64), ('factory', 14.1, 27.4, 4.8, 128)):
    HEIGHTS[board] = [TALL, LAYERS]
    if len(sys.argv) > 1 and board not in sys.argv[1:]: SHAPES[board] = old['SHAPES'][board]; OBSTACLES[board] = old['OBSTACLES'][board]; continue
    got = capture(board); NX, NZ = int(2 * HX / CELL), int(2 * HZ / CELL); layers = {}
    for barrel, at, s in got:
        if barrel not in layers: layers[barrel] = (np.zeros((NZ, NX), np.float32), np.zeros((NZ, NX, LAYERS), bool))
        H, V = layers[barrel]; T = np.frombuffer(base64.b64decode(s), np.float32).reshape(-1, 3, 5).astype(np.float64)
        if LAYERS > 64: T = T[T[:, :, 1].min(1) < TALL - .1] # nothing up here is in anyone's way
        for t in T:
            e = max(np.linalg.norm(t[1, :3] - t[0, :3]), np.linalg.norm(t[2, :3] - t[0, :3]), np.linalg.norm(t[2, :3] - t[1, :3])); n = max(1, int(np.ceil(e / .011)))
            i, j = np.meshgrid(np.arange(n + 1), np.arange(n + 1)); k = i + j <= n; u, v = i[k] / n, j[k] / n; P = t[0] + u[:, None] * (t[1] - t[0]) + v[:, None] * (t[2] - t[0])
            if at: P = P[alpha[np.clip(((1 - P[:, 4]) * AH).astype(int), 0, AH - 1), np.clip((P[:, 3] * AW).astype(int), 0, AW - 1)] > 127] # only the SUV is cut out by its texture
            x = ((P[:, 0] + HX) / CELL).astype(int); z = ((P[:, 2] + HZ) / CELL).astype(int); np.maximum.at(H, (z, x), P[:, 1]); V[z, x, np.clip((P[:, 1] / TALL * LAYERS).astype(int), 0, LAYERS - 1)] = True
    names = sorted(layers)
    for b in names: H, V = layers[b]; low = H < .36; low &= np.abs((np.arange(NX) + .5) * CELL - HX)[None] < (11.2 if board == 'factory' else 1e9); H[low] = 0; V[H == 0] = False # loose rubble doesn't hide anyone; the low ends of the Factory's ramps, out past 11.2 m, do
    prof, ids = np.unique(np.concatenate([np.zeros((1, LAYERS // 8), np.uint8)] + [np.packbits(layers[b][1], axis=2).reshape(-1, LAYERS // 8) for b in names]), axis=0, return_inverse=True); ids = ids.ravel()[1:].reshape(len(names), NZ, NX); assert not prof[0].any() and len(prof) < 65536; print(board, len(prof), 'column shapes'); out = []
    for l, b in enumerate(names):
        n, lab, st, _ = cv2.connectedComponentsWithStats((cv2.morphologyEx(layers[b][0], cv2.MORPH_CLOSE, np.ones((9, 9))) > 0).astype(np.uint8))
        if b >= 0: lab = (lab > 0).astype(lab.dtype); x, z, w, h = cv2.boundingRect(lab.astype(np.uint8)); st = np.array([[0] * 5, [x, z, w, h, 9999]]); n = 2 # a barrel stack is one obstacle
        for i in range(1, n):
            x, z, w, h, a = st[i]
            if a < 400: continue
            q = ids[l][z:z + h, x:x + w].copy(); q[lab[z:z + h, x:x + w] != i] = 0; r = []; f = q.ravel(); k = 0
            while k < len(f):
                m = k
                while m < len(f) and m - k < 255 and f[m] == f[k]: m += 1
                r += [m - k, int(f[k]) & 255, int(f[k]) >> 8]; k = m
            out.append({**dict(x=round(x * CELL - HX, 4), z=round(z * CELL - HZ, 4), w=int(w), h=int(h), d=b64(r)), **({'b': int(b)} if b >= 0 else {})}); print('  obstacle', b if b >= 0 else '', [round(float(v), 2) for v in (x * CELL - HX, z * CELL - HZ, w * CELL, h * CELL)])
    SHAPES[board] = b64(prof.astype(np.uint8)); OBSTACLES[board] = out
M = {}
for t, l in (('azure', ('infantry', 'sniper', 'elite')), ('verm', ('infantry', 'sniper', 'grenadier')), ('xyr', ('infantry', 'sniper', 'shock_trooper'))):
    for u in l:
        s = cv2.imread(f'{R}/assets/spr_{t}_{u}.webp', -1)[..., 3] > 107
        M[f'{t}_{u}'] = {f: b64(np.packbits(s[f // 4 * 576:f // 4 * 576 + 576, f % 4 * 768:f % 4 * 768 + 768].reshape(48, 12, 64, 12).mean((1, 3)) > .5)) for f in (0, 3, 5, 10)}
open(R + '/src/sightdata.js', 'w').write('// Made by tools/bake_sight.py. Do not edit by hand.\nexport const CELL = %s;\nexport const TALL = %s;\nexport const SHAPES = %s;\nexport const OBSTACLES = %s;\nexport const MASKS = %s;\n' % (CELL, json.dumps(HEIGHTS), json.dumps(SHAPES), json.dumps(OBSTACLES), json.dumps(M))); print(os.path.getsize(R + '/src/sightdata.js') // 1024, 'KB')
