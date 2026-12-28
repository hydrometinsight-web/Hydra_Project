# Blender (bpy) source of public/hydrocore/tools/*.webp. Usage: python3 tool-equipment.py slurry,acid,ccd,neutralisation,sx,electrowinning .8 32
import os; OUT=os.environ.get('OUT','/tmp')
import bpy, math, sys, random
from mathutils import Vector
names=sys.argv[1].split(','); S=float(sys.argv[2]) if len(sys.argv)>2 else .5; SPP=int(sys.argv[3]) if len(sys.argv)>3 else 32
pi=math.pi
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); M.clear()
M={}
def hexc(h): 
    v=[int(h[i:i+2],16)/255 for i in (1,3,5)]; return [c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4 for c in v]+[1]
def mat(name,col,metal=0,rough=.4,bump=0,scale=6,coat=0,var=.0,alpha=1,trans=0):
    if name in M: return M[name]
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=hexc(col); b.inputs['Metallic'].default_value=metal; b.inputs['Roughness'].default_value=rough
    b.inputs['Coat Weight'].default_value=coat; b.inputs['Transmission Weight'].default_value=trans
    if bump or var:
        co=nt.nodes.new('ShaderNodeTexCoord'); n=nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=6
        nt.links.new(co.outputs['Object'],n.inputs['Vector'])
        if bump:
            bp=nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump; bp.inputs['Distance'].default_value=.05
            nt.links.new(n.outputs[0],bp.inputs['Height']); nt.links.new(bp.outputs[0],b.inputs['Normal'])
        if var:
            r=nt.nodes.new('ShaderNodeValToRGB'); c=hexc(col); r.color_ramp.elements[0].position=.3; r.color_ramp.elements[1].position=.72
            r.color_ramp.elements[0].color=[x*(1-var) for x in c[:3]]+[1]; r.color_ramp.elements[1].color=[min(1,x*(1+var)) for x in c[:3]]+[1]
            nt.links.new(n.outputs[0],r.inputs[0]); nt.links.new(r.outputs[0],b.inputs['Base Color'])
    M[name]=m; return m
def paint(): return mat('paint','#d3dbe2',0,.32,.03,3,.3,.06)
def steel(): return mat('steel','#b9c2ca',1,.28,.04,14)
def dark(): return mat('dark','#39424d',.6,.4)
def conc(): return mat('conc','#7d858d',0,.85,.25,9,0,.16)
def lime(): return mat('lime','#86c41a',0,.3,0,1,.4)
def yellow(): return mat('yellow','#e0ac1c',0,.38)
def blue(): return mat('blue','#0a6fae',0,.06,.10,2.2,.6,.12)
def slur(): return mat('slur','#6e543c',0,.3,.35,2.6,.3,.2)
def copper(): return mat('copper','#d27a4a',1,.3,.22,9,0,.1)
def org(): return mat('org','#b0641a',0,.2,.06,2,.7,.1)
def white(): return mat('white','#f2f1ec',0,.7,.25,7,0,.04)
def rock(): return mat('rock','#8a6f55',0,.85,.6,3,0,.35)
def add(o,m,bev=0,smooth=True):
    o.data.materials.append(m)
    if bev:
        b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=3; b.limit_method='ANGLE'; b.angle_limit=.6
    if smooth:
        for p in o.data.polygons: p.use_smooth=True
        bpy.context.view_layer.objects.active=o; o.select_set(True); bpy.ops.object.shade_auto_smooth(angle=.6); o.select_set(False)
    return o
def box(x,y,z,w,d,h,m,bev=.025,rz=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z+h/2),rotation=(0,0,rz)); o=bpy.context.object; o.scale=(w,d,h); bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); return add(o,m,min(bev,w/3,d/3,h/3))
def cyl(x,y,z,r,h,m,bev=.02,v=96,r2=None,rot=None):
    bpy.ops.mesh.primitive_cone_add(vertices=v,radius1=r,radius2=r if r2 is None else r2,depth=h,location=(x,y,z+h/2)); o=bpy.context.object
    if rot: o.location=(x,y,z); o.rotation_euler=rot
    return add(o,m,min(bev,h/4))
def cut(o,x,y,z,w,d,h,rz=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z),rotation=(0,0,rz)); c=bpy.context.object; c.scale=(w,d,h); c.hide_render=True; c.hide_viewport=True
    b=o.modifiers.new('c','BOOLEAN'); b.object=c; b.operation='DIFFERENCE'; b.solver='EXACT'
    # boolean before bevel
    while o.modifiers.find('c')>0: o.modifiers.move(o.modifiers.find('c'),o.modifiers.find('c')-1)
    b.name='cc'
def pipe(pts,r,m,flange=False):
    c=bpy.data.curves.new('p','CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=8; c.use_fill_caps=True
    P=[Vector(p) for p in pts]; out=[P[0]]
    for i in range(1,len(P)-1):
        a,b,d=P[i-1],P[i],P[i+1]; k=min(r*2.4,(a-b).length*.48,(d-b).length*.48); s=b+(a-b).normalized()*k; e=b+(d-b).normalized()*k
        out+= [s*(1-t)**2+b*2*t*(1-t)+e*t*t for t in [j/8 for j in range(9)]]
    out.append(P[-1]); sp=c.splines.new('POLY'); sp.points.add(len(out)-1)
    for q,p in zip(sp.points,out): q.co=(*p,1)
    sp.use_smooth=True; o=bpy.data.objects.new('p',c); c.materials.append(m); bpy.context.collection.objects.link(o)
    if flange:
        for a,b in ((P[0],P[1]),(P[-1],P[-2])):
            d=(b-a).normalized(); q=d.to_track_quat('Z','Y').to_euler(); p=a+d*r*.6; cyl(p.x,p.y,p.z,r*1.6,r*.7,steel(),.005,48,rot=q)
    return o
def ring(x,y,z,R,r,m):
    bpy.ops.mesh.primitive_torus_add(major_radius=R,minor_radius=r,major_segments=128,minor_segments=12,location=(x,y,z)); return add(bpy.context.object,m)
def rail(x,y,z,R,n=20,h=.42,a0=0,a1=2*pi):
    pts=[(x+R*math.cos(a0+(a1-a0)*i/72),y+R*math.sin(a0+(a1-a0)*i/72)) for i in range(73)]
    for k in (h,h*.55): pipe([(p[0],p[1],z+k) for p in pts],.014,yellow())
    for i in range(n+1):
        a=a0+(a1-a0)*i/n; pipe([(x+R*math.cos(a),y+R*math.sin(a),z),(x+R*math.cos(a),y+R*math.sin(a),z+h)],.014,yellow())
def lrail(a,b,z,n=8,h=.42):
    a,b=Vector((*a,z)),Vector((*b,z))
    for k in (h,h*.55): pipe([a+Vector((0,0,k)),b+Vector((0,0,k))],.014,yellow())
    for i in range(n+1):
        p=a.lerp(b,i/n); pipe([p,p+Vector((0,0,h))],.014,yellow())
def motor(x,y,z,s=1):
    cyl(x,y,z,.2*s,.1*s,dark(),.01); cyl(x,y,z+.1*s,.15*s,.2*s,steel()); cyl(x,y,z+.3*s,.17*s,.42*s,lime(),.03)
    for i in range(14):
        a=i*2*pi/14; box(x+.175*s*math.cos(a),y+.175*s*math.sin(a),z+.34*s,.05*s,.012*s,.32*s,lime(),0,a)
    cyl(x,y,z+.72*s,.15*s,.07*s,dark(),.02); box(x+.2*s,y,z+.42*s,.1*s,.13*s,.16*s,dark(),.01)
def ladder(x,y,z0,z1,rz=0,w=.3):
    c,s=math.cos(rz),math.sin(rz); L=lambda t,z:(x+c*t,y+s*t,z)
    for t in (-w/2,w/2): pipe([L(t,z0),L(t,z1+.35)],.018,yellow())
    k=z0+.12
    while k<z1: pipe([L(-w/2,k),L(w/2,k)],.012,yellow()); k+=.17
def slab(w=8.6,d=4.3): box(0,0,-.24,w,d,.24,conc(),.06)
def impeller(x,y,z,r):
    cyl(x,y,z-.05,.08,.12,steel())
    for i in range(4):
        a=i*pi/2+.35; o=box(x+r*.55*math.cos(a),y+r*.55*math.sin(a),z-.02,r*.9,.2,.03,steel(),.005,a); o.rotation_euler=(.55,0,a)
def shell(x,y,z,R,h,m,t=.05):
    o=cyl(x,y,z,R,h,m,.012,160); i=cyl(x,y,z+.06,R-t,h+.2,m,0,160); i.hide_render=True; i.hide_viewport=True; i.modifiers.clear()
    b=o.modifiers.new('hol','BOOLEAN'); b.object=i; b.solver='EXACT'; o.modifiers.move(o.modifiers.find('hol'),0); return o
def bridge(x,y,z,L,w=.5,rz=0):
    c,s=math.cos(rz),math.sin(rz)
    box(x,y,z,L,w,.07,dark(),.01,rz)
    for k in (-1,1):
        ox,oy=-s*k*w/2,c*k*w/2; lrail((x-c*L/2+ox,y-s*L/2+oy),(x+c*L/2+ox,y+s*L/2+oy),z+.07,int(L/.4),.36)
        box(x+ox,y+oy,z-.1,L,.05,.17,paint(),.01,rz)

def slurry():
    slab(7.8,3.9); x=-.7; R=1.55; H=2.5
    o=shell(x,0,0,R,H,paint()); cut(o,x+.45,-1.5,1.2,2.3,2.4,1.75)
    cyl(x,0,.07,R-.06,1.72,slur(),.01,160)
    cyl(x,0,.065,R-.05,.5,mat('bed','#33281f',0,.7,.8,6,0,.3),.01,160)
    random.seed(2); pm=mat('grain','#cdb592',0,.6,.3,8)
    for i in range(170):
        a=random.uniform(-2.9,-.2); zz=.55+1.2*random.random()**1.5; q=R-.065
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=random.uniform(.02,.05),location=(x+q*math.cos(a),q*math.sin(a),zz)); add(bpy.context.object,pm)
    ring(x,0,H,R-.02,.045,steel()); ring(x,0,.09,R+.02,.05,steel()); ring(x,0,1.3,R,.022,steel()) if 0 else None
    bridge(x,0,H+.12,2*R+.5,.7); motor(x,0,H+.19,1.25); cyl(x,0,.75,.055,H-.5,steel()); impeller(x,0,.85,1.0); 
    pipe([(x-R-.55,.9,0),(x-R-.55,.9,H+.42),(x-1.0,.9,H+.42),(x-1.0,.9,H-.1)],.1,steel(),True)
    # density gauge and pump on the outlet
    pipe([(x+R-.05,.35,.35),(2.0,.35,.35)],.12,steel(),True); box(2.55,.35,0,1.5,.75,.14,dark()); 
    cyl(2.2,.35,.42,.33,.34,lime(),.04,rot=(pi/2,0,0)); cyl(2.85,.35,.42,.2,.75,lime(),.03,rot=(0,pi/2,0)); cyl(3.25,.35,.42,.17,.08,dark(),.01,rot=(0,pi/2,0))
    pipe([(2.2,.35,.7),(2.2,.35,2.2),(3.8,.35,2.2)],.1,steel(),True)
    box(2.2,.35,1.25,.42,.42,.46,yellow(),.05); box(2.2,.12,1.36,.24,.03,.22,mat('scr','#0c1a22',0,.15),.01)
    ladder(x-R-.06,-.5,0,H,pi/2)
def acid():
    slab(8.4,3.7); r=.95; L=4.1; zc=1.75; x=-.75; y=.45
    cyl(x,y,zc,r,L,paint(),.02,128,rot=(0,pi/2,0))
    for k in (-1,1):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=96,ring_count=48,radius=r,location=(x+k*L/2,y,zc)); o=bpy.context.object; o.scale=(.38,1,1); add(o,paint())
        o=box(x+k*1.25,y,0,.34,1.75,zc-.35,conc(),.03)
        for q in (-1.25,1.25): 
            t=ring(x+q,y,zc,r+.01,.03,steel()); t.rotation_euler=(0,pi/2,0)
    cyl(x-.6,y,zc+r-.05,.26,.2,steel()); cyl(x-.6,y,zc+r+.14,.31,.06,steel()); pipe([(x+.7,y,zc+r-.1),(x+.7,y,zc+r+.5)],.07,steel(),True)
    box(x+.2,y,zc+r+.02,3.1,.55,.05,dark(),.01) if 0 else None
    # hazard diamond
    for s,m,dz in ((.62,mat('blk','#15191f',0,.4),0),(.55,mat('haz','#f3f3ef',0,.4),-.012)):
        o=box(x+.72,y-r-.02+dz,zc-s/2,s,.02,s,m,.004); o.rotation_euler=(0,pi/4,0)
    me=bpy.data.meshes.new('t'); k=.55/math.sqrt(2)*.93; me.from_pydata([(-k,0,0),(k,0,0),(0,0,-k)],[],[(0,1,2)]); t=bpy.data.objects.new('t',me); t.location=(x+.72,y-r-.055,zc); me.materials.append(M['blk']); bpy.context.collection.objects.link(t)
    fc=bpy.data.curves.new('f','FONT'); fc.body='H\u2082SO\u2084'; fc.size=.4; fc.extrude=.004; fc.align_x='CENTER'; fc.align_y='CENTER'; fc.materials.append(M['blk']); t=bpy.data.objects.new('f',fc); t.location=(x-.5,y-r-.03,zc+.02); t.rotation_euler=(pi/2,0,0); t.scale=(.0001,)*3 if 0 else (1,1,1); bpy.context.collection.objects.link(t)
    pipe([(x+L/2-.3,y,zc-r+.05),(x+L/2-.3,y,.4),(x+L/2-.3,y-1.1,.4),(x+L/2+.55,y-1.1,.4)],.075,steel(),True)
    xx=x+L/2+.95; box(xx,y-1.1,0,1.0,.55,.12,dark()); cyl(xx-.2,y-1.1,.4,.24,.26,lime(),.03,rot=(pi/2,0,0)); cyl(xx+.25,y-1.1,.4,.15,.55,lime(),.03,rot=(0,pi/2,0))
    # ore heap with drip line
    random.seed(4); hx,hy=3.1,.35
    cyl(hx,hy,0,1.12,1.25,rock(),.0,64,.1)
    for i in range(330):
        a=random.random()*2*pi; q=random.random()**.6; rr=1.2*q; z=1.27*(1-q)
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=random.uniform(.05,.14),location=(hx+rr*math.cos(a),hy+rr*math.sin(a),max(.04,z)),rotation=(a,q*9,a*3)); o=bpy.context.object; o.scale=(1,random.uniform(.6,1),random.uniform(.6,1)); add(o,rock() if i%4 else mat('mala','#2f8a63',0,.7,.5,4,0,.3),.012,False)
    pipe([(xx-.2,y-1.1,.62),(xx-.2,y-1.1,2.35),(hx,hy,2.35),(hx,hy,1.75)],.06,steel(),True)
def thick(x,y,z,R,first=False):
    for i in range(8):
        a=i*pi/4+.2; box(x+(R-.12)*math.cos(a),y+(R-.12)*math.sin(a),0,.1,.1,z,dark(),.01,a)
    o=cyl(x,y,z-.42,.16,.5,paint(),0,128,R-.02)
    sh=shell(x,y,z,R,.62,paint(),.045)
    t=mat('liq%d'%round(x*10),{0:'#0a6aae',1:'#3f9ccb',2:'#93c9de'}[0 if x<-1.5 else 1 if x<1.2 else 2],0,.05,.08,2.5,.6,.08)
    cyl(x,y,z+.06,R-.05,.44,t,0,128)
    l=ring(x,y,z+.52,R-.17,.035,steel()); l.scale=(1,1,1.8)
    cyl(x,y,z+.3,.3,.36,steel(),.01); bridge(x,y,z+.7,2*R+.12,.34); motor(x,y,z+.77,.75)
    pipe([(x,y,z-.4),(x,y,.22)],.07,steel())
def ccd():
    slab(8.3,3.8); X=[-2.75,0,2.75]; Z=[.75,1.12,1.49]
    for x,z in zip(X,Z): thick(x,.1,z,1.22)
    for i in (1,2):
        pipe([(X[i]-1.2,-.45,Z[i]+.36),(X[i]-1.45,-.45,Z[i]+.36),(X[i]-1.45,-.45,Z[i]+.05),(X[i-1]+.95,-.45,Z[i-1]+.62)],.065,mat('bpipe','#0f7fc0',0,.3,0,1,.4))
        pipe([(X[i-1],.1,.22),(X[i-1],-1.5,.22),(X[i]-.5,-1.5,.22),(X[i]-.5,-1.35,.22),(X[i]-.5,-1.35,Z[i]+.85),(X[i]-.1,-.2,Z[i]+.85),(X[i]-.1,-.2,Z[i]+.6)],.055,mat('spipe','#8b6a48',0,.4,0,1,.3))
        box(X[i-1]+1.1,-1.5,0,.5,.34,.1,dark()); cyl(X[i-1]+1.0,-1.5,.22,.15,.17,lime(),.02,rot=(pi/2,0,0)); cyl(X[i-1]+1.25,-1.5,.22,.1,.3,lime(),.02,rot=(0,pi/2,0))
def neutralisation():
    slab(7.6,3.7); x,y=-2.1,.3
    for a in (pi/4,3*pi/4,5*pi/4,7*pi/4): 
        px,py=x+.95*math.cos(a),y+.95*math.sin(a); box(px,py,0,.12,.12,1.75,dark(),.01)
    for k in (-1,1): 
        pipe([(x-.67*k,y-.67,.1),(x+.67*k,y-.67,1.6)],.025,dark())
    cyl(x,y,.75,.18,.95,paint(),0,128,1.0); cyl(x,y,1.7,1.0,1.5,paint(),.02,128); ring(x,y,1.7,1.0,.04,steel()); ring(x,y,2.45,1.0,.02,steel()); cyl(x,y,3.2,1.0,.22,paint(),.02,128,.35)
    rail(x,y,3.2,.97,16,.34); box(x+.1,y+.05,3.38,.4,.4,.34,steel()); ladder(x-1.02,y-.2,0,3.2,pi/2)
    # screw feeder
    d=Vector((1.7,0,1.75)); L=(d.length); o=cyl(x+.95,y,1.55,.15,2.55,steel(),.01,64,rot=(0,math.atan2(1.9,1.65),0)); motor(x+2.15,y,2.55,.6) if 0 else None
    box(x,y,.55,.46,.46,.3,steel())
    # reactor
    tx,ty,R,H=1.45,.1,1.45,1.95
    o=shell(tx,ty,0,R,H,paint()); cut(o,tx+.42,ty-1.45,.93,2.15,2.2,1.35)
    cyl(tx,ty,.07,R-.06,1.45,mat('gyp','#8fbcc6',0,.15,.15,2.5,.5,.12),.01,160)
    cyl(tx,ty,.066,R-.05,.45,white(),.01,160)
    ring(tx,ty,H,R-.02,.04,steel()); bridge(tx,ty,H+.12,2*R+.4,.6); motor(tx,ty,H+.19,1.1); cyl(tx,ty,.6,.05,H-.35,steel()); impeller(tx,ty,.72,.9)
    box(x+1.95,y,H+.22,.34,.34,.34,steel()); pipe([(x+1.95,y,H+.3),(x+2.3,y,H-.1)],.12,steel())
    cyl(3.55,-.9,0,.05,1.2,steel()); box(3.55,-.95,1.05,.46,.14,.36,paint(),.03); box(3.55,-1.03,1.12,.34,.02,.22,mat('scr2','#8ff0c0',0,.3),.005)
def cementation():
    slab(8.6,4.2); cem=mat('cem','#b9623a',.35,.62,.9,9,0,.35)
    sol=['#1277c4','#5aa9d2','#b4d3de']; R,H=1.12,1.75; TX=(-2.55,-.02,2.51); y=.45
    for n,x in enumerate(TX):
        z=.72-n*.28
        for i in range(6):
            a=i*pi/3+.3; box(x+(R-.14)*math.cos(a),y+(R-.14)*math.sin(a),0,.12,.12,z+.05,dark(),.01,a)
        o=shell(x,y,z,R,H,paint()); cut(o,x+.3,y-R,z+.92,1.62,1.7,1.2)
        cyl(x,y,z+.07,R-.05,1.33,mat('sol%d'%n,sol[n],0,.08,.08,2.4,.6,.08),.01,160)
        cyl(x,y,z+.066,R-.045,.2+.05*n,cem,.02,160)                       # cement settles on the floor
        random.seed(7+n)
        for i in range(120):                                               # copper coated grains at the cut face
            a=random.uniform(-2.0,-.75); q=R-.045+random.uniform(0,.012); h=.32+1.02*random.random()**1.6
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=random.uniform(.018,.04),location=(x+q*math.cos(a),y+q*math.sin(a),z+h)); add(bpy.context.object,copper(),0,False)
        ring(x,y,z+H,R-.02,.035,steel()); bridge(x,y,z+H+.08,2*R+.25,.5); motor(x,y,z+H+.15,.95); cyl(x,y,z+.5,.045,H-.35,steel()); impeller(x,y,z+.62,.7)
        if n<2: box((x+TX[n+1])/2,y,z+1.28,.5,.4,.24,paint(),.02)
    # iron powder hopper with a screw feeder over tank 1
    hx,hy=-3.55,1.35; iron=mat('iron','#4b5058',.6,.5,.7,14,0,.25)
    for a in (pi/4,3*pi/4,5*pi/4,7*pi/4): px,py=hx+.42*math.cos(a),hy+.42*math.sin(a); box(px,py,0,.08,.08,3.35,dark(),.01)
    cyl(hx,hy,2.95,.12,.6,paint(),0,96,.5); shell(hx,hy,3.55,.5,.5,paint(),.03); cyl(hx,hy,3.6,.46,.34,iron,0,96); cyl(hx,hy,3.94,.46,.2,iron,0,96,.03)
    pipe([(hx,hy,2.98),(hx,hy,2.8),(hx+.55,hy-.45,2.8)],.1,steel()); cyl(hx+.55,hy-.45,2.72,.03,.2,iron,0,24)
    # discharge and the cement in a tray
    pipe([(TX[2]+R-.02,y,1.35),(3.95,y,1.35),(3.95,y,.12)],.1,steel(),True)
    bx,by=2.35,-1.5
    box(bx,by,0,2.0,.85,.1,dark(),.01)
    for (qx,qy,w,d) in ((bx,by-.42,2.0,.05),(bx,by+.42,2.0,.05),(bx-1,by,.05,.89),(bx+1,by,.05,.89)): box(qx,qy,.05,w,d,.36,yellow(),.01)
    from mathutils import noise as ns
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=90,y_subdivisions=40,size=1,location=(bx,by,.2)); o=bpy.context.object; o.scale=(1.92,.78,1); bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    for v in o.data.vertices: u=max(0,1-(v.co.x/1.0)**2)*max(0,1-(v.co.y/.42)**2); v.co.z=.42*u**.7+.07*ns.fractal((v.co.x*5,v.co.y*5,2),1,2,4)
    add(o,cem)
    pipe([(-4.15,y-.2,1.95),(-3.62,y-.2,1.95)],.09,mat('bpipe','#0f7fc0',0,.3,0,1,.4),True)
def sx():
    slab(8.6,4.4)
    for j,(y,z) in enumerate(((1.05,.0),(-1.05,.0))):
        x0=-1.1; L=4.9; W=1.65; H=1.05
        # settler, front wall in glass-like cut
        for (bx,by,w,d) in ((x0+L/2,y+W/2,L,.07),(x0,y,.07,W),(x0+L,y,.07,W)): box(bx,by,z+.12,w,d,H,paint(),.012)
        box(x0+L/2,y-W/2,z+.12,L,.07,.16,paint(),.012); box(x0+L/2,y,z,L+.1,W+.1,.13,dark(),.02)
        for i in range(8): box(x0+L*i/7*.985+.035,y-W/2,z+.12,.055,.08,H,paint(),.01)
        box(x0+L/2,y-W/2,z+.12+H-.07,L,.09,.08,paint(),.012)
        box(x0+L/2,y-.01,z+.14,L-.1,W-.1,.5,blue(),.004); box(x0+L/2,y-.01,z+.64,L-.1,W-.1,.28,org(),.004)
        box(x0+.55,y,z+.3,.05,W-.12,.85,steel(),.005); box(x0+L-.5,y,z+.45,.05,W-.12,.68,steel(),.005)
        mx=x0-.85; box(mx,y,z,1.45,1.45,1.6,paint(),.03); box(mx,y,z+1.56,1.55,1.55,.07,dark(),.01); motor(mx,y,z+1.63,1.15)
        for q in (-1,1): lrail((mx-.72,y+q*.72),(mx+.72,y+q*.72),z+1.63,4,.34)
        box(x0-.06,y,z+.85,.3,.7,.3,paint(),.02)
    pipe([(3.8,-.6,.35),(4.02,-.6,.35),(4.02,.55,.35),(3.8,.55,.35)],.07,mat('opipe','#c9731e',0,.35,0,1,.3))
    pipe([(-3.95,-1.05,.4),(-2.6,-1.05,.4)],.09,steel(),True); pipe([(-3.95,1.05,.4),(-2.6,1.05,.4)],.09,steel(),True)
    ladder(-1.95,-1.8,0,1.6,0)
def ree():
    # A long rare earth train: two banks of small mixer-settlers back to back
    slab(9.4,5.7); n=8; w=1.02
    for (y0,s) in ((-1.48,-1),(1.48,1)):
        for i in range(n):
            x=-4.0+i*1.14+.0; L=1.55; H=.62
            for q in (-1,1): box(x+q*w/2,y0,.1,.05,L,H,paint(),.01)
            box(x,y0+L/2,.1,w,.05,H,paint(),.01); box(x,y0-L/2,.1,w,.05,.14 if s<0 else H,paint(),.01)
            box(x,y0,0,w+.06,L+.06,.11,dark(),.02)
            box(x,y0,.12,w-.06,L-.05,.27,blue(),.003); box(x,y0,.39,w-.06,L-.05,.2,org(),.003)
            my=y0-s*(L/2+.33) if s>0 else y0+(L/2+.33)
            box(x,my,0,.6,.56,.95,paint(),.03); box(x,my,.93,.66,.62,.05,lime() if (i+(s>0))%4==0 else dark(),.01); motor(x,my,.98,.5)
    pipe([(-4.75,-2.42,.3),(4.55,-2.42,.3)],.055,mat('opipe','#c9731e',0,.35,0,1,.3)); pipe([(-4.75,2.48,.3),(4.55,2.48,.3)],.055,steel())
def electrowinning():
    slab(8.2,4.0); L,W,H=6.6,2.2,1.35; x,y=0,.15
    for (bx,by,w,d) in ((x,y+W/2,L,.2),(x-L/2,y,.2,W+.2),(x+L/2,y,.2,W+.2)): box(bx,by,0,w,d,H,mat('poly','#5b6672',0,.55,.2,8,0,.1),.03)
    f=box(x,y-W/2,0,L,.2,H,M['poly'],.03); cut(f,x+.0,y-W/2,.95,L-1.0,.6,1.1)
    box(x,y,.0,L-.1,W-.1,.12,M['poly']); 
    e=box(x,y,.1,L-.22,W-.21,1.02,mat('el','#1583bd',0,.05,.06,3,.6,.1),.003); cut(e,x,y-W/2-.35,1.0,L-1.0,1.4,1.5)
    for k in (-1,1): box(x,y+k*(W/2+.02),H,L,.13,.07,copper(),.012)
    n=11
    for i in range(n):
        px=x-L/2+.55+i*(L-1.1)/(n-1); 
        lift=.95 if i==7 else 0
        box(px,y,.25+lift,.09,W-.55,1.0,copper(),.02); box(px,y,1.2+lift,.035,W-.6,.22,steel(),.005); box(px,y,1.42+lift,.07,W+.3,.07,steel(),.01)
        if i<n-1: 
            ax=px+(L-1.1)/(n-1)/2; box(ax,y,.25,.035,W-.6,1.12,mat('lead','#59626c',.7,.5,.1,8),.005); box(ax,y,1.42,.05,W+.2,.06,mat('lead','#59626c'),.01)
    px=x-L/2+.55+7*(L-1.1)/(n-1)
    # crane
    for k in (-1,1): pipe([(px,y+k*.8,2.42),(px,y+k*.8,2.8)],.018,steel()); box(px,y+k*.8,2.36,.13,.1,.16,yellow(),.02)
    box(px,y,2.78,.22,2.0,.16,yellow(),.03); pipe([(px,y,2.9),(px,y,3.2)],.03,dark()); box(px,y,3.05,.5,.5,.3,lime(),.05); box(x,y,3.36,L+.9,.26,.26,yellow(),.02); box(x,y,3.34,L+.9,.5,.04,yellow(),.01); box(x,y,3.6,L+.9,.5,.04,yellow(),.01)
    for k in (-1,1): 
        for q in (-1,1): pipe([(x+k*(L/2+.45),y+q*1.0,0),(x+k*(L/2+.45),y,3.4)],.06,yellow())
SC={'slurry':(9.0,1.25),'acid':(8.9,1.2),'ccd':(9.2,.95),'neutralisation':(9.6,1.75),'sx':(8.9,.8),'electrowinning':(10.0,1.95),'ree':(9.6,.8)}
def light(loc,size,power,col,tgt=(0,0,1)):
    l=bpy.data.lights.new('l','AREA'); l.size=size; l.energy=power; l.color=col; o=bpy.data.objects.new('l',l); o.location=loc; o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); bpy.context.collection.objects.link(o)
for n in names:
    reset(); globals()[n]()
    sc=bpy.context.scene; w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.42,.55,.75,1); w.node_tree.nodes['Background'].inputs[1].default_value=.35
    light((-5,-7,9),5,1100,(1,.95,.88)); light((8,-3,5),4,420,(.75,.87,1)); light((2,8,7),5,900,(.8,.9,1))
    cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; co=bpy.data.objects.new('c',cam); d=Vector((.42,-1,.62)).normalized(); co.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler(); bpy.context.collection.objects.link(co); sc.camera=co; bpy.context.view_layer.update()
    R=co.rotation_euler.to_matrix(); ux,uy=R@Vector((1,0,0)),R@Vector((0,1,0)); P=[]
    dg=bpy.context.evaluated_depsgraph_get()
    for o in bpy.data.objects:
        if o.hide_render or o.type not in('MESH','CURVE'): continue
        e=o.evaluated_get(dg); me=e.to_mesh(); P+=[(o.matrix_world@v.co) for v in me.vertices]; e.to_mesh_clear()
    U=[p.dot(ux) for p in P]; V=[p.dot(uy) for p in P]; wu,hv=max(U)-min(U),max(V)-min(V)
    co.location=ux*((max(U)+min(U))/2)+uy*((max(V)+min(V))/2)+d*30; asp=wu/hv; cam.ortho_scale=max(wu,hv)*1.02
    RX,RY=1200,int(1200/asp); print('SIZE',n,round(asp,2))
    r=sc.render; r.engine='CYCLES'; sc.cycles.samples=SPP; sc.cycles.use_denoising=True; sc.cycles.max_bounces=5; r.film_transparent=True; r.resolution_x=int(RX*S); r.resolution_y=int(RY*S); r.image_settings.file_format='PNG'; r.image_settings.color_mode='RGBA'
    sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure=.25
    r.filepath=f'{OUT}/{n}.png'; bpy.ops.render.render(write_still=True)
