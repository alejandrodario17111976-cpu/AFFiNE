import json, os, re, glob
M = {}
for d in sorted(glob.glob('modelos/*/')):
    n = d.split('/')[-2]
    obj = glob.glob(d + '*.obj')[0]
    mtl = glob.glob(d + '*.mtl')
    mats = {}
    cur = None
    for line in open(mtl[0]).read().splitlines() if mtl else []:
        p = line.strip().split(None, 1)
        if not p: continue
        k, v = p[0], (p[1] if len(p) > 1 else '')
        if k == 'newmtl': cur = mats.setdefault(v, {}); continue
        if cur is None: continue
        if k == 'map_Kd': cur['base'] = v
        elif k == 'adobe_map_normal': cur['normal'] = v
        elif k == 'adobe_map_roughness': cur['rough'] = v
        elif k == 'map_Pm': cur['metal'] = v
        elif k == 'Kd': cur['kd'] = [float(x) for x in v.split()]
        elif k == 'Pr': cur['pr'] = float(v)
        elif k == 'Pm': cur['pm'] = float(v)
    usados = sorted(set(re.findall(r'^usemtl (\S+)', open(obj).read(), re.M)))
    texs = [os.path.relpath(f, d) for f in glob.glob(d + '**/*.png', recursive=True)]
    salida = {}
    for u in usados:
        m = dict(mats.get(u) or (list(mats.values())[0] if len(mats) == 1 else {}))
        clave = re.sub(r'_(Mat|MatSG|MatSG1|mat)$', '', u).lower()
        for slot, pal in (('base', r'basecolor|diffuse'), ('normal', r'normal'), ('rough', r'roughness'), ('metal', r'metallic')):
            if slot in m: continue
            c = [t for t in texs if re.search(pal, t, re.I)]
            c2 = [t for t in c if clave.split('_')[-1] in t.lower()] if (len(c) > 1 or len(usados) > 1) else c
            if c2: m[slot] = c2[0]
        salida[u] = m
    M[n] = {'obj': os.path.relpath(obj, '.'), 'dir': d, 'mats': salida}
json.dump(M, open('manifiesto.json', 'w'), indent=1)
for n, v in M.items():
    print(n, {k: sorted(x.keys()) for k, x in v['mats'].items()})
