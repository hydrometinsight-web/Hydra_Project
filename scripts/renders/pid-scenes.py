# Pictures for the PFD & P&ID card. First: rsvg-convert -w 1680 pid.svg -o pid.png (and for "screen" a 1600x900 screenshot of the editor as ui.png)
# usage: python3 pid-scenes.py desk|board|screen SCALE SPP out.png   (live card: desk 1.1 72)
import sys,math,os
H=os.path.dirname(os.path.abspath(__file__)); src=open(H+'/tool-equipment.py').read(); NAME,S,SPP,OUTP=sys.argv[1],float(sys.argv[2]),int(sys.argv[3]),sys.argv[4]
head,tail=src[:src.index("SC={'slurry'")],src[src.index("def light("):]
sys.argv=['r',NAME,str(S),str(SPP)]; exec(head)
def tex(name,file,rough=.75,emit=0):
    m=mat(name,'#ffffff',0,rough); nt=m.node_tree; b=nt.nodes['Principled BSDF']; im=nt.nodes.new('ShaderNodeTexImage'); im.image=bpy.data.images.load(H+'/'+file); im.interpolation='Cubic'
    nt.links.new(im.outputs[0],b.inputs['Base Color'])
    if emit: nt.links.new(im.outputs[0],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=emit
    return m
def sheet(w,h,m,z=lambda u,v:0,n=60):
    """A sheet of paper; z gives its height, so it can curl."""
    V=[((i/n-.5)*w,(j/n-.5)*h,z(i/n,j/n)) for j in range(n+1) for i in range(n+1)]; F=[(j*(n+1)+i,j*(n+1)+i+1,(j+1)*(n+1)+i+1,(j+1)*(n+1)+i) for j in range(n) for i in range(n)]
    me=bpy.data.meshes.new('sh'); me.from_pydata(V,[],F); uv=me.uv_layers.new()
    for p in me.polygons:
        p.use_smooth=True
        for li in p.loop_indices: v=me.loops[li].vertex_index; uv.data[li].uv=((v%(n+1))/n,(v//(n+1))/n)
    me.materials.append(m); o=bpy.data.objects.new('sh',me); bpy.context.collection.objects.link(o); return o
def oak():
    if 'oak' in M: return M['oak']
    m=mat('oak','#b98a56',0,.42,0,1,.15); nt=m.node_tree; b=nt.nodes['Principled BSDF']; N=nt.nodes.new; L=nt.links.new
    co=N('ShaderNodeTexCoord'); mp=N('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(.35,5.5,1); L(co.outputs['Object'],mp.inputs[0])
    n=N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=2.2; n.inputs['Detail'].default_value=9; n.inputs['Distortion'].default_value=1.1; L(mp.outputs[0],n.inputs['Vector'])
    r=N('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.32; r.color_ramp.elements[0].color=hexc('#7d5630'); r.color_ramp.elements[1].position=.68; r.color_ramp.elements[1].color=hexc('#c99a63'); L(n.outputs[0],r.inputs[0]); L(r.outputs[0],b.inputs['Base Color'])
    bp=N('ShaderNodeBump'); bp.inputs['Strength'].default_value=.12; bp.inputs['Distance'].default_value=.03; L(n.outputs[0],bp.inputs['Height']); L(bp.outputs[0],b.inputs['Normal']); return m
def top(w,d): box(0,0,-.2,w,d,.2,oak(),.05)
def group(n0,loc,rot):
    e=bpy.data.objects.new('e',None); bpy.context.collection.objects.link(e)
    for o in set(bpy.data.objects)-n0-{e}:
        if o.parent is None: o.parent=e
    e.location=loc; e.rotation_euler=rot; return e
def paperroll(x,y,z,L,r,rz,band=None):
    pm=mat('paper','#eef0f0',0,.8,.03,4)
    q=(pi/2,0,rz+pi/2)
    # a spiral seen from the end
    c=bpy.data.curves.new('sp','CURVE'); c.dimensions='3D'; c.extrude=L/2; c.bevel_depth=.004; sp=c.splines.new('POLY'); N=260; sp.points.add(N-1)
    for i,p in enumerate(sp.points): a=i/N*2*pi*3.6; k=r*(.62+.38*i/N); p.co=(k*math.cos(a),k*math.sin(a),0,1)
    c.materials.append(pm); o=bpy.data.objects.new('sp',c); o.location=(x,y,z+r); o.rotation_euler=q; bpy.context.collection.objects.link(o)
    if band: 
        t=cyl(0,0,0,r*1.02,.13,band,0,64); t.location=(x,y,z+r); t.rotation_euler=q
def pencil(x,y,z,rz,col):
    n0=set(bpy.data.objects); cyl(0,0,.07,.062,1.25,col,.004,6,rot=(0,pi/2,0)); cyl(.71,0,.07,.062,.17,mat('tip','#d9b48a',0,.7),0,24,.012,rot=(0,pi/2,0)); cyl(-.67,0,.07,.06,.1,steel(),0,24,rot=(0,pi/2,0)); cyl(-.76,0,.07,.055,.1,mat('rub','#d98c8c',0,.7),.02,24,rot=(0,pi/2,0)); group(n0,(x,y,z),(0,0,rz))
def board():
    slab(8.0,4.7); n0=set(bpy.data.objects); W,D=5.9,3.95; wd=mat('board','#33404f',.2,.45)
    box(0,0,0,W,D,.12,wd,.03); box(0,-D/2-.03,.02,W,.08,.2,steel(),.01)
    o=sheet(5.1,3.606,tex('sheet','pid.png')); o.location=(0,.1,.128)
    for x,y in ((-2.5,1.86),(2.5,1.86),(-2.5,-1.66),(2.5,-1.66)): box(x,y,.13,.36,.15,.012,lime(),.003,.6 if x*y<0 else -.6)
    box(0,-1.5,.16,W+.1,.17,.05,steel(),.01)
    for x in (-W/2,W/2): box(x,-1.5,.12,.16,.34,.12,dark(),.02)
    group(n0,(-.65,.35,1.95),(.74,0,0)); a=.74
    yb,zb=.35+1.35*math.cos(a),1.95+1.35*math.sin(a); yf,zf=.35-1.35*math.cos(a),1.95-1.35*math.sin(a)
    for x in (-2.7,1.4):
        box(x,.35,0,.2,3.0,.12,dark(),.02); box(x,yb,.1,.14,.14,zb-.1,dark(),.01); box(x,yf,.1,.14,.14,zf-.1,dark(),.01)
    box(-.65,yb,.6,4.1,.1,.1,dark(),.01)
    # bin with rolled drawings
    x,y=3.2,-.55; shell(x,y,0,.5,1.15,dark(),.03); ring(x,y,1.15,.485,.03,steel()); 
    for k,(dx,dy,t1,t2,L) in enumerate(((-.16,.12,.13,-.1,2.5),(.18,.08,-.08,.12,2.2),(.0,-.2,.12,.09,1.9))):
        n1=set(bpy.data.objects); paperroll(0,0,-.15,L,.15,0,lime() if k==1 else mat('band','#1583c6',0,.4)); group(n1,(x+dx,y+dy,.1+L/2),(t1,pi/2+t2,0))
def screen():
    top(7.6,4.5); n0=set(bpy.data.objects); w,h=6.0,3.375; blk=mat('shell','#1a1f26',.5,.38)
    # monitor, upright in its own frame: x across, z up
    box(0,.06,-h/2-.1,w+.2,.14,h+.2,blk,.05); box(0,.2,-.9,2.6,.22,1.9,blk,.08)
    o=sheet(w,h,tex('scr','ui.png',.35,.95)); o.rotation_euler=(pi/2,0,0); o.location=(0,-.016,0)
    group(n0,(0,.75,2.55),(-.2,0,0))
    box(0,1.2,.05,.5,.16,2.2,steel(),.04); box(0,1.0,0,2.1,1.25,.07,steel(),.03)
    # keyboard
    n1=set(bpy.data.objects); box(0,0,0,3.3,1.12,.1,mat('kb','#c4ccd4',.6,.35),.04); km=mat('key','#20262e',0,.5)
    for r in range(5):
        if r==0:
            xs=[(-1.42,.2),(-1.18,.2),(-.94,.2),(-.0,1.55),(.98,.2),(1.22,.2),(1.46,.2)]
        else: xs=[(-1.47+i*.226,.19) for i in range(14)]
        for i,(x,ww) in enumerate(xs): box(x,-.42+r*.21,.09,ww,.175,.05,lime() if (r==3 and i==0) else km,.018)
    group(n1,(-.55,-1.25,0),(.05,0,0))
    # mouse on a mat
    box(2.35,-1.2,0,1.35,1.3,.02,mat('pad','#222a34',0,.8),.01)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64,ring_count=32,radius=1,location=(2.35,-1.2,.05)); m=bpy.context.object; m.scale=(.23,.37,.2); add(m,paint()); cyl(2.35,-1.0,.235,.05,.05,lime(),.01,32,rot=(0,pi/2,0))
def desk():
    top(8.0,5.1); cur=lambda u,v:.012+.55*max(0,(u-.93)/.07)**2*0+.10*max(0,1-u/.10)**2+.16*max(0,(v-.9)/.1)**2
    n0=set(bpy.data.objects); o=sheet(6.1,4.314,tex('sheet','pid.png'),cur,90); o.location=(-.55,.05,.01)
    # hard hat
    hx,hy=2.75,1.35; hm=lime(); bpy.ops.mesh.primitive_uv_sphere_add(segments=128,ring_count=64,radius=1,location=(hx,hy,.12)); d=bpy.context.object; d.scale=(.78,.95,.78); bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); add(d,hm); cut(d,hx,hy,-.9,4,4,2.04)
    bpy.ops.mesh.primitive_cylinder_add(vertices=128,radius=1,depth=.055,location=(hx,hy-.16,.13)); br=bpy.context.object; br.scale=(.88,1.13,1); bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); add(br,hm,.025)
    for k,wd in ((0,.2),(-.27,.07),(.27,.07)):
        P=[(hx+k,hy+.95*math.cos(a)*(1-k*k*.9),.12+.79*math.sin(a)*math.sqrt(1-(k/.8)**2)) for a in [pi*(.06+.88*i/40) for i in range(41)]]
        pipe(P,wd/2*.55 if k else .085,hm)
    # rolled drawings, scale ruler, pencil
    paperroll(-.6,2.3,0,4.6,.2,.0,mat('band','#1583c6',0,.4)) ; paperroll(-1.1,1.93,0,3.6,.16,.05,lime())
    n1=set(bpy.data.objects); me=bpy.data.meshes.new('tri'); L=3.0; me.from_pydata([(-L/2,-.16,0),(-L/2,.16,0),(-L/2,0,.27),(L/2,-.16,0),(L/2,.16,0),(L/2,0,.27)],[],[(0,1,2),(5,4,3),(0,3,4,1),(1,4,5,2),(2,5,3,0)]); t=bpy.data.objects.new('tri',me); bpy.context.collection.objects.link(t); add(t,mat('ruler','#f4f5f3',0,.4),.01,False)
    for i in range(49):
        q=i%8==0; o=box(0,0,0,.012,.10 if q else .055,.004,mat('ink','#1c2733',0,.6),0); f=-L/2+.1+i*(L-.2)/48; s=.045 if not q else .066; o.location=(f,-.16+s*.51,s*.86+.004); o.rotation_euler=(math.atan2(.27,.16),0,0)
    group(n1,(-1.2,-2.32,.0),(0,0,.0))
    pencil(1.75,-1.95,.03,.32,yellow())
tail=tail.replace("f'{OUT}/{n}.png'","OUTP")
if NAME=='desk': tail=tail.replace('d=Vector((.42,-1,.62))','d=Vector((.36,-1,1.0))')
if NAME=='screen': tail=tail.replace('d=Vector((.42,-1,.62))','d=Vector((.36,-1,.42))')
exec(tail)
