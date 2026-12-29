# Realistic versions of the plant picture. Usage: python3 plant-real.py A|B|C scale samples out.png
# HERO=1 with B or C gives the wide pair of the HydroCore page (same camera, 2400 x 1200)
# A = isolated pad in daylight, B = aerial of the site, C = the site after sunset
import sys,os,math,random
V,S,SPP,OUTP=sys.argv[1],float(sys.argv[2]),int(sys.argv[3]),sys.argv[4]
HERE=os.path.dirname(os.path.abspath(__file__))
src=open(HERE+'/tool-equipment.py').read(); pl=open(HERE+'/plant.py').read()
sys.argv=['r','plant',str(S),str(SPP)]
exec(src[:src.index("SC={'slurry'")]); exec(src[src.index('def light('):src.index('for n in names:')])
# ---------- direct mesh builders: bpy.ops re-evaluates the whole scene on every call
import bmesh
def _obj(bm,loc,m,bev=0,rot=None):
    me=bpy.data.meshes.new('m'); bm.to_mesh(me); bm.free(); o=bpy.data.objects.new('m',me); o.location=loc
    if rot: o.rotation_euler=rot
    bpy.context.collection.objects.link(o); return add(o,m,bev)
def add(o,m,bev=0,smooth=True):
    o.data.materials.append(m); me=o.data
    me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    if bev>0:
        b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=2; b.limit_method='ANGLE'; b.angle_limit=.6; b.harden_normals=True
    else: me.set_sharp_from_angle(angle=.6)
    return o
def box(x,y,z,w,d,h,m,bev=.025,rz=0):
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); bmesh.ops.scale(bm,vec=(w,d,h),verts=bm.verts); return _obj(bm,(x,y,z+h/2),m,min(bev,w/3,d/3,h/3),(0,0,rz) if rz else None)
def cyl(x,y,z,r,h,m,bev=.02,v=96,r2=None,rot=None):
    v=min(v,128) if r>1 else min(v,64) if r>.25 else min(v,28); bm=bmesh.new(); bmesh.ops.create_cone(bm,cap_ends=True,segments=v,radius1=r,radius2=r if r2 is None else r2,depth=h); return _obj(bm,(x,y,z) if rot else (x,y,z+h/2),m,min(bev,h/4) if r>.1 else 0,rot)
def ring(x,y,z,R,r,m):
    me=bpy.data.meshes.new('t'); A,B=(128,8) if R>1 else (48,8); vs=[((R+r*math.cos(b*2*pi/B))*math.cos(a*2*pi/A),(R+r*math.cos(b*2*pi/B))*math.sin(a*2*pi/A),r*math.sin(b*2*pi/B)) for a in range(A) for b in range(B)]
    me.from_pydata(vs,[],[(a*B+b,((a+1)%A)*B+b,((a+1)%A)*B+(b+1)%B,a*B+(b+1)%B) for a in range(A) for b in range(B)]); o=bpy.data.objects.new('t',me); o.location=(x,y,z); bpy.context.collection.objects.link(o); return add(o,m)
def shell(x,y,z,R,h,m,t=.05):   # open vessel, no boolean
    n=128; prof=[(R,0),(R,h),(R-t,h),(R-t,.06),(0,.06)]; me=bpy.data.meshes.new('s'); vs=[(p*math.cos(a*2*pi/n),p*math.sin(a*2*pi/n),q) for a in range(n) for p,q in prof]; k=len(prof)
    me.from_pydata(vs,[],[(a*k+i,((a+1)%n)*k+i,((a+1)%n)*k+i+1,a*k+i+1) for a in range(n) for i in range(k-1)]); o=bpy.data.objects.new('s',me); o.location=(x,y,z); bpy.context.collection.objects.link(o); return add(o,m)
# ---------- weathered materials in world space
def mat(name,col,metal=0,rough=.4,bump=0,scale=6,coat=0,var=.0,alpha=1,trans=0,streak=0,dirt=.45,emit=0):
    if name in M: return M[name]
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']; L=nt.links; N=nt.nodes.new
    b.inputs['Metallic'].default_value=metal; b.inputs['Coat Weight'].default_value=coat*.4; b.inputs['Transmission Weight'].default_value=trans
    if emit: b.inputs['Emission Color'].default_value=hexc(col); b.inputs['Emission Strength'].default_value=emit
    g=N('ShaderNodeNewGeometry')
    def noise(sc,det=8,vec=None):
        n=N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=sc; n.inputs['Detail'].default_value=det; n.inputs['Roughness'].default_value=.62
        mp=N('ShaderNodeMapping'); mp.inputs['Scale'].default_value=vec or (1,1,1); L.new(g.outputs['Position'],mp.inputs[0]); L.new(mp.outputs[0],n.inputs['Vector']); return n.outputs[0]
    def rng(s,a,b_,c,d):
        r=N('ShaderNodeMapRange'); L.new(s,r.inputs[0]); [setattr(r.inputs[i+1],'default_value',v) for i,v in enumerate((a,b_,c,d))]; return r.outputs[0]
    def mul(c,f,tint=(0,0,0,1)):   # f 1 = keep, 0 = tint
        x=N('ShaderNodeMix'); x.data_type='RGBA'; L.new(f,x.inputs[0]); x.inputs[6].default_value=tint
        if isinstance(c,list): x.inputs[7].default_value=c
        else: L.new(c,x.inputs[7])
        return x.outputs[2]
    base=hexc(col); br=[v*.30+t for v,t in zip(base[:3],(.018,.013,.009))]+[1]
    c=mul(base,rng(noise(.9),.35,.62,1-max(var,.1)*1.2,1),br)
    c=mul(c,rng(noise(14),.3,.6,1-max(var,.08),1),br)
    if streak: c=mul(c,rng(noise(3.2,6,(2.4,2.4,.16)),.36,.6,1-streak,1),(.13,.085,.05,1))
    if dirt and not os.environ.get('NOAO'):
        ao=N('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value=.35; ao.samples=1
        c=mul(c,rng(ao.outputs['AO'],.25,.95,1-dirt,1),(.05,.04,.032,1))
    L.new(c,b.inputs['Base Color'])
    L.new(rng(noise(5),.3,.7,max(.03,rough*.75),min(1,rough*1.45)),b.inputs['Roughness'])
    bp=N('ShaderNodeBump'); bp.inputs['Strength'].default_value=max(bump,.05); bp.inputs['Distance'].default_value=.03; L.new(noise(scale*1.6),bp.inputs['Height']); L.new(bp.outputs[0],b.inputs['Normal'])
    M[name]=m; return m
def paint(): return mat('paint','#c9cbc6',0,.4,.03,3,.2,.05,streak=.24)
def steel(): return mat('steel','#a9adb0',1,.36,.05,14,var=.12)
def dark(): return mat('dark','#33383d',.3,.55,.05,20,var=.15)
def conc(): return mat('conc','#8d8a83',0,.88,.3,9,0,.3,dirt=.55)
def lime(): return mat('lime','#5d8f1c',0,.38,0,1,.2,.1)
def yellow(): return mat('yellow','#d39a12',0,.45,0,1,0,.12)
def blue(): return mat('blue','#1d5a78',0,.05,.12,3,.6,.1,dirt=0)
def copper(): return mat('copper','#c0714a',1,.38,.25,9,0,.25)
def org(): return mat('org','#6e3a10',0,.07,.05,2,.7,.12,dirt=0)
def slab(*a): pass   # sub-assemblies stand on the shared pad
body=pl[pl.index('def group('):pl.index('tail=tail.replace')]
# muted service colours, clad walls
for a,b in (("'#0f7fc0'","'#2a648a'"),("'#8b6a48'","'#7c6248'"),("'#c9731e'","'#b3672a'"),("'#86c41a'","'#6b8f33'"),("'#aebbc7',.2,.4","'#a7adb0',.35,.45,streak=.35"),("'#4c5964',.3,.4","'#59605f',.35,.5,streak=.2"),("'#c9d0d5',0,.7","'#b9b6a8',0,.8,var=.4")): body=body.replace(a,b)
body=body.replace("cyl(ax,ay,zc,r,Lh,paint()","cyl(ax,ay,zc,r,Lh,mat('acid','#d6d7d2',0,.33,.02,3,.3,.03,streak=.08,dirt=.3)").replace("add(o,paint()); box(ax+k*.95","add(o,M['acid']); box(ax+k*.95"); body=body.replace("fc.size=.46","fc.size=.4")
# ---------- piping: every line starts and ends on equipment
i0=body.index("    # pipe rack"); i1=body.index("    # tankhouse:"); body=body[:i0]+"    piping()\n"+body[i1:]
def collar(p,d,r):
    q=Vector(d).normalized().to_track_quat('Z','Y').to_euler(); cyl(*p,r*1.7,r*.5,steel(),0,28,rot=q)
def line(pts,r,c,a=True,b=True):   # a, b: flange at the start / end
    pipe(pts,r,c); P=[Vector(p) for p in pts]
    for on,p,q in ((a,P[0],P[1]),(b,P[-1],P[-2])):
        if on: d=(q-p).normalized(); collar(p+d*r*1.6,d,r); collar(p+d*r*2.2,d,r)
def valve(x,y,z,r,axis='z',hw=(0,-1,0)):
    d={'z':(0,0,1),'y':(0,1,0),'x':(1,0,0)}[axis]; v=Vector((x,y,z)); D=Vector(d)
    for k in (-1.5,1.5): collar(v+D*r*k,d,r)
    h=Vector(hw); cyl(*v,r*1.35,r*2.4,dark(),0,24,rot=D.to_track_quat('Z','Y').to_euler()); pipe([v,v+h*r*4],r*.28,steel()); t=ring(*(v+h*r*4),r*1.5,r*.2,mat('hw','#a3261c',0,.4)); t.rotation_euler=h.to_track_quat('Z','Y').to_euler()
def piping():
    RY=.95; bp,sp_,op,gp=mat('bpipe','#2a648a',0,.35),mat('spipe','#7c6248',0,.45),mat('opipe','#b3672a',0,.35),mat('gpipe','#6b8f33',0,.35); st=steel()
    for x in [-10.6+2.36*k for k in range(6)]+[2.0]:
        for q in (-.55,.55): box(x,RY+q,0,.13,.13,2.45,dark(),.008); box(x,RY+q,0,.34,.34,.1,conc(),.01)
        for z in (1.6,2.3): box(x,RY,z,.13,1.36,.12,dark(),.008)
    for q in (-.55,.55):
        for z in (1.62,2.32): box(-4.3,RY+q,z,12.7,.07,.09,dark(),.004)
    for y_ in (2.6,4.0):
        for q in (-.52,.42): box(1.9+q,y_,0,.13,.13,2.45,dark(),.008)
        box(1.85,y_,2.3,1.2,.13,.12,dark(),.008)
    TX=[-9.2,-5.6,-2.0]
    # raffinate: settler to leach tank 1
    line([(.2,-1.76,.5),(.2,-1.35,.5),(.2,-1.35,2.52),(.2,.67,2.52),(-9.5,.67,2.52),(-9.5,.67,3.05),(-9.5,2.3,3.05)],.1,st); valve(.2,-1.35,1.1,.1)
    # strong electrolyte: settler to the cells
    line([(.9,-1.76,.75),(.9,-1.35,.75),(.9,-1.35,2.95),(.9,1.22,2.95),(.9,1.22,2.5),(1.75,1.22,2.5),(1.75,5.02,2.5),(2.8,5.02,2.5),(2.8,5.02,.8),(4.28,5.02,.8)],.08,op); valve(.9,-1.35,1.1,.08); collar((2.22,5.02,2.5),(1,0,0),.1)
    # lean electrolyte: cells back to the SX
    line([(4.28,2.9,.8),(3.1,2.9,.8),(3.1,2.9,2.5),(3.1,4.72,2.5),(2.03,4.72,2.5),(2.03,.97,2.5),(-.3,.97,2.5),(-.3,.97,2.95),(-.3,-1.35,2.95),(-.3,-1.35,.75),(-.3,-1.76,.75)],.08,bp); valve(-.3,-1.35,1.1,.08); collar((2.22,4.72,2.5),(1,0,0),.1)
    # leach slurry: tank 3 to the thickener feed well
    line([(-2.6,2.36,2.14),(-2.6,.85,2.14),(-2.6,.85,1.81),(-8.02,.85,1.81),(-8.02,.85,2.14),(-8.02,.1,2.14),(-8.02,.1,2.75),(-8.02,-3.13,2.75),(-8.02,-3.13,1.85)],.08,sp_,b=False)
    box(-8.02,-.72,0,.1,.1,2.66,dark(),.005); box(-8.02,-.72,2.62,.26,.12,.05,dark(),.004); box(-8.02,-.72,0,.3,.3,.08,conc(),.01)
    # clear overflow (PLS): thickener launder to the first mixer
    line([(-6.69,-1.66,1.72),(-6.69,.1,1.72),(-6.69,.1,2.14),(-6.69,1.07,2.14),(-6.69,1.07,1.79),(-.9,1.07,1.79),(-.9,1.07,2.14),(-.9,-1.35,2.14),(-.9,-1.35,.9),(-.9,-1.86,.9)],.075,bp); valve(-.9,-1.35,1.4,.075)
    # between the two mixers
    line([(-1.9,-2.53,.45),(-2.35,-2.53,.45),(-2.35,-4.47,.45),(-1.9,-4.47,.45)],.08,st)
    # acid: tank, pump, header, three tanks
    line([(7.45,-4.3,.72),(7.45,-4.3,.3),(6.95,-4.3,.3)],.055,st); box(6.7,-4.3,0,.75,.34,.12,conc(),.01); cyl(6.9,-4.3,.3,.13,.13,dark(),.02,32,rot=(0,pi/2,0)); cyl(6.58,-4.3,.3,.11,.4,lime(),.02,32,rot=(0,pi/2,0))
    line([(6.9,-4.3,.42),(6.9,-4.3,1.0),(5.6,-4.3,1.0),(5.6,-1.3,1.0),(5.6,-1.3,1.8),(5.6,.05,1.8),(2.9,.05,1.8),(2.9,.63,1.8),(TX[0]+.1,.63,1.8),(TX[0]+.1,.63,2.14),(TX[0]+.1,2.23,2.14)],.055,st); valve(6.9,-4.3,.72,.055)
    for x in TX[1:]: line([(x+.1,.63,1.8),(x+.1,.63,2.14),(x+.1,2.23,2.14)],.05,st,a=False)
    for x,y,h in ((5.6,-3.1,.94),(5.6,-1.75,.94),(5.6,.05,1.74),(3.6,.05,1.74)): box(x,y,0,.09,.09,h,dark(),.005); box(x,y,h-.03,.22,.22,.03,dark(),.003); box(x,y,0,.26,.26,.07,conc(),.01)
    # process air: blower skid to the tanks
    box(-11.05,1.28,0,.62,.8,.1,dark(),.01); box(-11.05,1.28,.1,.56,.7,.6,mat('skid','#8c9698',.2,.45,0,1,0,.1),.03); 
    line([(-11.05,1.28,.7),(-11.05,1.28,1.79),(TX[2]+.6,1.28,1.79),(TX[2]+.6,1.28,1.5),(TX[2]+.6,2.36,1.5)],.06,gp)
    for x in TX[:2]: line([(x+.6,1.28,1.79),(x+.6,1.28,1.5),(x+.6,2.36,1.5)],.05,gp,a=False)
    # thickener underflow leaves the pad to the residue area
    line([(-4.4,-5.3,.62),(-4.4,-5.3,.85),(-4.4,-6.12,.85),(-4.4,-6.12,.28),(-11.0,-6.12,.28),(-11.0,-6.12,.05)],.07,mat('spipe','#7c6248'),b=False); box(-11.0,-6.12,0,.4,.4,.14,conc(),.01)
    for x in (-9.6,-7.8,-6.0): box(x,-6.12,0,.16,.34,.21,conc(),.01)
    # hall ventilation to the stack
    line([(2.3,5.75,1.7),(.35,5.75,1.7)],.17,st,b=False)
exec(body); src_el=electrowinning
def electrowinning(): mat('el','#1b5f8c',0,.05,.06,3,.6,.1,dirt=0); mat('poly','#6f716e',0,.7,.2,8,0,.12); src_el()
def thick(x,y,z,R,first=False):   # greenish clear water, dark launder
    for i in range(12):
        a=i*pi/6+.2; box(x+(R-.12)*math.cos(a),y+(R-.12)*math.sin(a),0,.09,.09,z,dark(),.01,a)
    cyl(x,y,z-.42,.16,.5,paint(),0,128,R-.02); shell(x,y,z,R,.62,paint(),.045)
    cyl(x,y,z+.06,R-.05,.42,mat('clr','#33595a',0,.03,.10,5,.6,.15,dirt=0),0,128)
    for r in (R-.2,): 
        l=ring(x,y,z+.5,r,.022,steel()); l.scale=(1,1,3)
    cyl(x,y,z+.25,.36,.4,steel(),.01); bridge(x,y,z+.7,2*R+.12,.34); motor(x,y,z+.77,.62); pipe([(x,y,z-.4),(x,y,.22)],.07,steel())
_box=box
def sx():        # closed front walls, organic seen from above, covers on half
    b0=_box
    def b(x,y,z,w,d,h,m,bev=.025,rz=0): return b0(x,y,z,w,d,h,m,bev,rz)
    slab(8.6,4.4); wall=mat('frp','#a9aca2',0,.55,.04,5,0,.1,streak=.4)
    for (y,z) in ((1.05,0),(-1.05,0)):
        x0,L_,W,H=-1.1,4.9,1.65,1.05
        for (bx,by,w,d) in ((x0+L_/2,y+W/2,L_,.07),(x0+L_/2,y-W/2,L_,.07),(x0,y,.07,W),(x0+L_,y,.07,W)): b(bx,by,z+.12,w,d,H,wall,.012)
        b(x0+L_/2,y,z,L_+.1,W+.1,.13,conc(),.02)
        for i in range(12):
            for q in (-1,1): b(x0+L_*i/11*.985+.035,y+q*(W/2+.045),z+.12,.045,.06,H,wall,.008)
        for q in (-1,1): b(x0+L_/2,y+q*W/2,z+1.13,L_+.08,.13,.05,wall,.008)
        b(x0+L_/2,y,z+.2,L_-.1,W-.1,.72,org(),.004)
        for k in range(5): b(x0+L_-.32-.5*k,y,z+1.17,.47,W+.06,.05,wall,.015)      # covers
        b(x0+.5,y,z+.3,.04,W-.12,.8,steel(),.005)
        mx=x0-.85; b(mx,y,z,1.45,1.45,1.6,paint(),.03); b(mx,y,z+1.56,1.55,1.55,.07,dark(),.01); motor(mx,y,z+1.63,1.0)
        for q in (-1,1): lrail((mx-.72,y+q*.72),(mx+.72,y+q*.72),z+1.63,4,.42)
        lrail((x0,y+W/2+.06),(x0+L_,y+W/2+.06),z+1.18,10,.42) if y>0 else None
        b(x0-.06,y,z+.85,.3,.7,.3,paint(),.02)
    pipe([(3.8,-.6,.35),(4.02,-.6,.35),(4.02,.55,.35),(3.8,.55,.35)],.07,M['opipe'] if 'opipe' in M else mat('opipe','#b3672a',0,.35)); 
    ladder(-1.95,-1.8,0,1.6,0)
def man(x,y,z=0,rz=0,vest='#e06a12',s=.68):
    c,q=math.cos(rz),math.sin(rz); P=lambda a,b:(x+c*a-q*b,y+q*a+c*b); tr=mat('trou','#26303d',0,.9); ve=mat('v'+vest,vest,0,.8); sk=mat('skin','#8a5f45',0,.6); hv=mat('refl','#d7d9cf',0,.4); hm=mat('helm','#e6e4da',0,.3)
    for k in (-.055,.055): a=P(0,k*1); cyl(a[0],a[1],z,.042,.33*s/.68,tr,.01,16,.05)
    cyl(x,y,z+.32,.085,.25,ve,.03,24,.1); cyl(x,y,z+.42,.097,.02,hv,.0,24); 
    for k in (-1,1): a=P(.02,k*.115); e=P(.09,k*.12); pipe([(a[0],a[1],z+.55),(a[0],a[1],z+.42),(e[0],e[1],z+.33)],.028,ve)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.055,location=(x,y,z+.625)); add(bpy.context.object,sk); bpy.ops.mesh.primitive_uv_sphere_add(radius=.068,location=(x,y,z+.65)); o=bpy.context.object; o.scale=(1.1,1,.75); add(o,hm)
def wheel(x,y,r=.19,w=.13):
    cyl(x,y,r,r,w,mat('tyre','#1b1b1c',0,.9),.03,40,rot=(pi/2,0,0)); cyl(x,y,r,r*.55,w+.012,steel(),.01,24,rot=(pi/2,0,0))
def pickup(loc,rz):
    def f():
        w=mat('car','#d9dad6',0,.22,0,1,1); gl=mat('glass','#12181d',0,.06,dirt=0)
        box(0,0,.17,2.0,.72,.24,w,.05); box(.12,0,.4,.85,.64,.27,gl,.09); box(.1,0,.62,.68,.6,.06,w,.03); box(-.62,0,.3,.72,.6,.12,dark(),.01)
        for q in (-.33,.33): box(-.62,q,.38,.74,.045,.12,w,.015)
        for x in (.62,-.62):
            for q in (-.33,.33): wheel(x,q,.155,.1)
        for q in (-.25,.25): box(1.0,q,.29,.03,.12,.07,mat('lamp','#fff4dc',0,.2,emit=2 if V!='C' else 30),.01)
    group(f,loc,rz)
def tanker(loc,rz):
    def f():
        cab=mat('cab','#a8332a',0,.28,0,1,1,.08); gl=mat('glass','#12181d',0,.06,dirt=0)
        box(1.85,0,.3,.72,.92,.85,cab,.09); box(2.18,0,.72,.08,.82,.32,gl,.03); box(1.95,0,.75,.36,.945,.26,gl,.03); box(2.2,0,.24,.08,.92,.2,dark(),.02)
        box(0,0,.3,4.3,.34,.12,dark(),.01); cyl(-.35,0,.86,.44,3.4,steel(),.12,96,rot=(0,pi/2,0))
        for x in (-1.6,-.8,0,.8): t=ring(x,0,.86,.445,.018,steel()); t.rotation_euler=(0,pi/2,0)
        box(-.35,0,1.29,2.6,.26,.03,dark(),.005); [cyl(x,0,1.3,.12,.09,steel(),.01,32) for x in (-1.1,-.3,.5)]
        for x in (1.75,.75,-1.05,-1.5,-1.95):
            for q in (-.4,.4): wheel(x,q,.2,.16)
    group(f,loc,rz)
poles=[]
def pole(x,y,h=4.6,tgt=(0,0)):
    cyl(x,y,0,.055,h,steel(),.0,24,.035); a=math.atan2(tgt[1]-y,tgt[0]-x); e=(x+.5*math.cos(a),y+.5*math.sin(a),h); pipe([(x,y,h-.03),e],.025,steel()); box(e[0],e[1],h-.05,.3,.14,.06,dark(),.01,a)
    if V=='C': box(e[0],e[1],h-.065,.24,.1,.012,mat('led','#ffe3b5',emit=60),0,a)
    poles.append((e[0],e[1],h-.12,x+2.2*math.cos(a),y+2.2*math.sin(a)))
def details():
    random.seed(11); tar=mat('joint','#4b4945',0,.95)
    for x in range(-9,11,3): box(x,0,.0,.025,13.2,.003,tar,0)
    for y in (-4.4,-2.2,2.0,4.6): box(0,y,.0,23.2,.025,.003,tar,0)
    asp=mat('asp','#4a4a4a',0,.8,.4,40,0,.25,dirt=0); box(0,-.35,.0,23.3,1.25,.006,asp,0)
    for k in range(20): box(-11+k*1.15,-.35,.006,.55,.035,.002,mat('wl','#b9b6a8',0,.8,var=.4),0)
    # leach tank details: weld courses, manway bolts, agitator gearbox platforms, launders, level gauges
    TX=[-9.2,-5.6,-2.0]
    for n,x in enumerate(TX):
        h=3.9-n*.3
        for q in range(1,6): ring(x,3.7,.14+h*q/6,1.503,.006,steel())
        for k in range(14): a=k*2*pi/14; cyl(x+.5+.27*math.cos(a),3.7-1.5-.17,.95+.27*math.sin(a),.018,.05,steel(),.004,8,rot=(pi/2,0,0))
        pipe([(x-.9,2.42,.5),(x-.9,2.42,h-.2)],.022,steel()); box(x-.9,2.38,1.2,.12,.07,.2,dark(),.01)
        cyl(x-.6,4.5,h+.19,.13,.35,paint(),.01,32); box(x+.0,3.2,h+.19,.32,.32,.05,steel(),.01)
        for k in range(10): a=k*2*pi/10; box(x+1.5*math.cos(a),3.7+1.5*math.sin(a),.14,.12,.12,.1,dark(),.01,a)   # anchor chairs
    # valves and pumps on the rack drops
    for x,y in ((-8.2,-.9),(-4.6,-.6),(1.2,-1.0)): pass
    # cable tray on top of the rack
    for q in (-.5,.5): box(-4.4,.95+q*.5-.0,2.95,13,.02,.08,steel(),0) if 0 else None
    # switch room on a plinth
    def eroom():
        w=mat('ehouse','#b4b7b3',.1,.5,0,1,0,.08,streak=.3); box(0,0,.25,2.9,1.2,1.05,w,.03); box(0,0,1.3,3.0,1.3,.06,dark(),.01)
        for k in range(12): box(-1.35+k*.245,-.61,.3,.02,.02,.95,w,0)
        box(.95,-.615,.27,.36,.03,.8,mat('door','#4a5a63',0,.5),.005); box(-.7,-.66,.7,.5,.16,.36,dark(),.02); box(0,-.66,.7,.5,.16,.36,dark(),.02)
        for q in (-1.3,0,1.3): box(q,0,0,.2,1.1,.25,conc(),.01)
        for k in range(3): box(.95,-.72-.12*k,.17-.07*k,.4,.12,.05,steel(),0)
    group(eroom,(1.2,-5.75,0),0,.8) if 0 else group(eroom,(-1.2,-5.85,0),0,.72)
    # tote tanks and drums
    for k in range(3):
        x,y=3.0+k*.62,-6.0; box(x,y,.06,.5,.42,.42,mat('ibc','#cfd6d2',0,.35,0,1,.2),.03); box(x,y,0,.54,.46,.06,dark(),0)
        for z in (.12,.27,.44): 
            for q in (-1,1): box(x,y+q*.225,z,.53,.012,.012,steel(),0); box(x+q*.265,y,z,.012,.45,.012,steel(),0)
    for k in range(6): cyl(5.1+.2*(k%3),-6.1+.2*(k//3),0,.085,.31,mat('drum','#2d5877',0,.4,0,1,0,.2,streak=.3),.01,24)
    for p in ((-3.6,-.95,1.2,'#e06a12'),(-3.3,-1.1,2.9,'#c9d11a'),(3.75,1.55,-1.3,'#c9d11a'),(6.2,-1.5,.4,'#e06a12'),(-10.2,.4,2,'#e06a12')): man(p[0],p[1],0,p[2],p[3])
    man(-5.75,3.05,3.79,.6,'#e06a12'); man(-1.72,-2.75-.2,1.51,.2,'#c9d11a',.6) if 0 else None
    pickup((6.9,-.68,0),0); pickup((-3.1,-.05,0),pi)
    for a in ((-11.3,1.7),(-4.0,-2.0),(3.9,-1.0),(11.2,1.2),(11.2,-6.2),(-11.2,-6.2)): pole(*a,tgt=(0,-1.5 if abs(a[0])>5 else 6*(-1 if a[1]>-1.5 else 1)))
def full_roof():
    bx,by,bw,bd,bh=6.6,4.05,8.6,4.5,3.0; X=bw/2+.18
    me=bpy.data.meshes.new('rf2'); me.from_pydata([(-X,0,1.06),(X,0,1.06),(X,-bd/2-.25,.14),(-X,-bd/2-.25,.14)],[],[(0,1,2,3)]); o=bpy.data.objects.new('rf2',me); o.location=(bx,by,bh); bpy.context.collection.objects.link(o); me.materials.append(M['roof']); o.modifiers.new('s','SOLIDIFY').thickness=.07
    box(bx,by,bh+1.05,bw+.4,.3,.05,M['roof'],.01)
    lamp=mat('hall','#ffd9a0',emit=14 if V=='C' else 4,dirt=0)
    for k in range(4): box(bx-3.1+k*2.05,by-.9,bh-.1,.7,.12,.04,lamp,0)
SITE=V in 'BC'
def ground():
    import numpy as np
    n=420; X0,X1,Y0,Y1=-130,130,-60,330
    from mathutils import noise as ns
    xs=np.sign(np.linspace(-1,1,n))*np.abs(np.linspace(-1,1,n))**1.9*130; ys=-60+390*np.linspace(0,1,n)**1.7
    ix=np.abs(xs)
    v=[];f=[]
    for y in ys:
        for x in xs:
            d=max(abs(x)-14,0,abs(y)-9); k=min(1,d/12); far=max(0,min(1,(y-45)/140)); side=max(0,min(1,(abs(x)-26)/80))
            z=-.32+k*(.16*ns.noise((x*.35,y*.35,0))+.06*ns.noise((x*1.7,y*1.7,3)))+(far*58+side*7)*max(0,.5+.75*ns.fractal((x*.018+3,y*.018,1.7),.9,2.1,7))*min(1,far*1.7+side)
            v.append((x,y,z))
    for j in range(n-1):
        for i in range(n-1): a=j*n+i; f.append((a,a+1,a+n+1,a+n))
    me=bpy.data.meshes.new('gr'); me.from_pydata(v,[],f); o=bpy.data.objects.new('gr',me); bpy.context.collection.objects.link(o)
    m=mat('soil','#a58a69',0,.95,.7,5,0,.38,dirt=0); nt=m.node_tree; L=nt.links; bs=nt.nodes['Principled BSDF']; out=nt.nodes['Material Output']
    cd=nt.nodes.new('ShaderNodeCameraData'); r=nt.nodes.new('ShaderNodeMapRange'); r.inputs[1].default_value=45; r.inputs[2].default_value=330; r.inputs[4].default_value=.72; em=nt.nodes.new('ShaderNodeEmission'); em.inputs[0].default_value=(.50,.60,.72,1) if V=='B' else (.030,.040,.075,1); em.inputs[1].default_value=1.0; mx=nt.nodes.new('ShaderNodeMixShader')
    L.new(cd.outputs['View Distance'],r.inputs[0]); L.new(r.outputs[0],mx.inputs[0]); L.new(bs.outputs[0],mx.inputs[1]); L.new(em.outputs[0],mx.inputs[2]); L.new(mx.outputs[0],out.inputs[0])
    add(o,m)
    if os.environ.get('HERO'):   # plain beyond the terrain, so no sky shows below the horizon
        me=bpy.data.meshes.new('far'); me.from_pydata([(-1400,40,-3),(1400,40,-3),(1400,1400,-3),(-1400,1400,-3)],[],[(0,1,2,3)]); q=bpy.data.objects.new('far',me); bpy.context.collection.objects.link(q); add(q,m)
    ns2=nt.nodes.new('ShaderNodeTexNoise'); ns2.inputs['Scale'].default_value=.11; ns2.inputs['Detail'].default_value=9; ns2.inputs['Roughness'].default_value=.7; gg=nt.nodes.new('ShaderNodeNewGeometry'); L.new(gg.outputs['Position'],ns2.inputs['Vector']); cr=nt.nodes.new('ShaderNodeValToRGB'); e=cr.color_ramp.elements; e[0].position=.34; e[0].color=(.42,.34,.28,1); e[1].position=.66; e[1].color=(1.0,.93,.84,1)
    old=bs.inputs['Base Color'].links[0].from_socket; mm=nt.nodes.new('ShaderNodeMix'); mm.data_type='RGBA'; mm.blend_type='MULTIPLY'; mm.inputs[0].default_value=1; L.new(ns2.outputs[0],cr.inputs[0]); L.new(old,mm.inputs[6]); L.new(cr.outputs[0],mm.inputs[7]); L.new(mm.outputs[2],bs.inputs['Base Color'])
    # access road, stockpiles, stones and scrub
    ro=mat('road','#7d7060',0,.95,.4,12,0,.3,dirt=0); box(-30,-.35,-.30,37,2.0,.1,ro,.03); box(30,-.35,-.30,37,2.0,.1,ro,.03)
    from mathutils import noise as ns
    random.seed(5)
    def heap(x,y,r,h,m):
        bpy.ops.mesh.primitive_cone_add(vertices=160,radius1=r,radius2=.05,depth=h,location=(x,y,h/2-.4)); o=bpy.context.object; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.subdivide(number_cuts=22); bpy.ops.object.mode_set(mode='OBJECT')
        for q in o.data.vertices: p=q.co; q.co=p+Vector((p.x,p.y,.4)).normalized()*.22*ns.fractal((p.x*1.6+x,p.y*1.6,p.z*1.6),1,2,4)
        add(o,m)
    ore=mat('ore','#77695a',0,.95,.9,7,0,.4,dirt=0); heap(-10,17,4.6,3.3,ore); heap(-17.5,18.5,3.8,2.7,ore); 
    # conveyor to the stockpile
    a,b=Vector((-2.2,13.2,.5)),Vector((-10,17,3.6)); d=b-a; bpy.ops.mesh.primitive_cube_add(size=1,location=(a+b)/2); o=bpy.context.object; o.scale=(d.length,.5,.32); o.rotation_euler=(0,-math.atan2(d.z,math.hypot(d.x,d.y)),math.atan2(d.y,d.x)); add(o,steel())
    for t in (.3,.6,.85): p=a.lerp(b,t); [pipe([(p.x+q,p.y,-.3),(p.x,p.y,p.z-.1)],.05,dark()) for q in (-.5,.5)]
    box(-1.6,13,-.3,2.2,1.8,2.2,mat('clad','#a7adb0',.35,.45,streak=.35),.03)
    # process water ponds
    w=mat('pond','#2c5f63',0,.04,.08,3,0,.05,dirt=0); li=mat('liner','#1d2022',0,.5)
    for (x,y,a_,c_) in ((12,17,8,5),(22,17.5,8,5.5)):
        for (qx,qy,ww,dd) in ((x,y+c_/2,a_+.8,.8),(x,y-c_/2,a_+.8,.8),(x-a_/2,y,.8,c_),(x+a_/2,y,.8,c_)): box(qx,qy,-.4,ww,dd,.5,li,.3)
        box(x,y,-.4,a_,c_,.3,w,0)
    st=[]
    for k in range(3):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3,radius=1,location=(0,-400,0)); o=bpy.context.object
        for q in o.data.vertices: q.co*=1+.5*ns.noise(q.co*1.3+Vector((k*9,0,0)))
        add(o,mat('stone','#8f7a62',0,.95,.6,6,0,.3,dirt=0) if k<2 else mat('scrub','#66623f',0,.95,1,25,0,.5,dirt=0)); st.append(o)
    for k in range(5200):
        y=random.uniform(-26,95); x=random.uniform(-75,75)
        if (abs(x)<12.6 and abs(y)<7.6) or abs(y+.35)<1.5 or (7<x<27 and 13<y<21): continue
        t=random.choice(st+[st[2]]); s=random.random()**3*.22+.03; s=s*1.6 if t is st[2] else s; o=bpy.data.objects.new('s',t.data); o.location=(x,y,-.33+s*.3); o.scale=(s,s*random.uniform(.7,1.3),s*random.uniform(.5,.9)); o.rotation_euler=(0,0,random.uniform(0,6)); bpy.context.collection.objects.link(o)
import time; T0=time.time()
reset(); plant(); details(); full_roof(); print('BUILT',time.time()-T0,len(bpy.data.objects),flush=True)
if SITE: ground(); print('SITE',time.time()-T0,flush=True)
sc=bpy.context.scene; w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; nt=w.node_tree; bg=nt.nodes['Background']
sun=bpy.data.lights.new('sun','SUN'); so=bpy.data.objects.new('sun',sun); bpy.context.collection.objects.link(so)
el,az={'A':(42,-125),'B':(26,-160),'C':(4,75)}[V]; el,az=math.radians(el),math.radians(az); sd=Vector((math.cos(el)*math.cos(az),math.cos(el)*math.sin(az),math.sin(el))); so.rotation_euler=sd.to_track_quat('Z','Y').to_euler()
if V=='C':
    # dusk gradient
    tc=nt.nodes.new('ShaderNodeTexCoord'); sp=nt.nodes.new('ShaderNodeSeparateXYZ'); rp=nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(tc.outputs['Generated'],sp.inputs[0]); nt.links.new(sp.outputs[2],rp.inputs[0]); nt.links.new(rp.outputs[0],bg.inputs[0]); e=rp.color_ramp.elements
    e[0].position=0; e[0].color=(.24,.11,.075,1); e[1].position=.6; e[1].color=(.02,.04,.11,1); q=e.new(.12); q.color=(.16,.12,.17,1); q=e.new(.28); q.color=(.05,.08,.17,1); bg.inputs[1].default_value=1.0; sun.energy=.0
else:
    sk=nt.nodes.new('ShaderNodeTexSky'); types=[i.identifier for i in sk.bl_rna.properties['sky_type'].enum_items]; sk.sky_type='MULTIPLE_SCATTERING' if 'MULTIPLE_SCATTERING' in types else 'NISHITA'; sk.sun_disc=False; sk.sun_elevation=el; sk.sun_rotation=pi/2-az; nt.links.new(sk.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=.16 if V=='A' else .13
    sun.energy={'A':3.4,'B':4.6}[V]; sun.color=(1,.95,.87) if V=='A' else (1,.84,.64); sun.angle=math.radians(.7)
if V=='C':
    for x,y,z,tx,ty in poles:
        l=bpy.data.lights.new('sp','SPOT'); l.energy=950; l.color=(1,.80,.55); l.spot_size=2.2; l.spot_blend=.6; l.shadow_soft_size=.12; o=bpy.data.objects.new('sp',l); o.location=(x,y,z); o.rotation_euler=(Vector((tx,ty,0))-Vector((x,y,z))).to_track_quat('-Z','Y').to_euler(); bpy.context.collection.objects.link(o)
    light((6.6,3.6,2.85),6,900,(1,.80,.55),(6.6,3.4,0))
    for x,h in ((-9.2,3.9),(-5.6,3.6),(-2,3.3)):
        l=bpy.data.lights.new('p','POINT'); l.energy=130; l.color=(1,.88,.7); l.shadow_soft_size=.05; o=bpy.data.objects.new('p',l); o.location=(x+.8,2.9,h+1.3); bpy.context.collection.objects.link(o); cyl(x+.8,2.9,h+.2,.02,1.15,steel(),0,12)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.07,location=(.35,5.75,6.5)); add(bpy.context.object,mat('beacon','#ff2a12',emit=60))
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); bpy.context.collection.objects.link(co); sc.camera=co; cam.clip_end=1500
tgt,d,lens={'A':((0,.1,1.0),Vector((.38,-1,.56)).normalized()*60,80),'B':((.2,1.0,3.1),Vector((.40,-1,.31)).normalized()*34,45),'C':((.2,1.0,3.1),Vector((.40,-1,.29)).normalized()*34,45)}[V]
co.location=Vector(tgt)+d; co.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler(); cam.lens=lens
if SITE: cam.dof.use_dof=False
r=sc.render; r.engine='CYCLES'; sc.cycles.samples=SPP; sc.cycles.use_denoising=True; sc.cycles.max_bounces=6; sc.cycles.sample_clamp_indirect=4; sc.cycles.adaptive_threshold=.02; r.film_transparent=not SITE
r.resolution_x=int(1800*S); r.resolution_y=int((1013 if SITE else 1000)*S); r.image_settings.file_format='PNG'; r.image_settings.color_mode='RGBA'
sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure={'A':.15,'B':.4,'C':.8}[V]
if os.environ.get('HERO'):   # wide frame for the HydroCore page: one camera for B and C, plant on the right
    tgt,d=Vector((.2,1.0,2.2)),Vector((.40,-1,.33)).normalized()*34; co.location=tgt+d; co.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler()
    cam.lens=31; cam.shift_x=-.17; cam.shift_y=.035; r.resolution_x,r.resolution_y=int(2400*S),int(1200*S)
print('RENDER',time.time()-T0,flush=True); r.filepath=OUTP; bpy.ops.render.render(write_still=True)
