# Blender (bpy) source of public/hydrocore/tools/plant.webp. Usage: python3 plant.py 1 40 /tmp/plant.png
import sys,math,random
src=open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'tool-equipment.py')).read()
S,SPP,OUTP=float(sys.argv[1]),int(sys.argv[2]),sys.argv[3]
head,tail=src[:src.index("SC={'slurry'")],src[src.index("def light("):]
sys.argv=['r','plant',str(S),str(SPP)]
exec(head); exec(src[src.index('def light('):src.index('for n in names:')])
_slab=slab
def slab(*a): pass   # sub-assemblies stand on the shared pad
def group(fn,loc,rz=0,s=1):
    a=set(bpy.data.objects); fn(); n=[o for o in bpy.data.objects if o not in a]; e=bpy.data.objects.new('g',None); bpy.context.collection.objects.link(e)
    for o in n:
        if o.parent is None: o.parent=e
    e.location=loc; e.rotation_euler=(0,0,rz); e.scale=(s,)*3
def ew_cells():
    n0=set(bpy.data.objects); electrowinning()
    for o in list(bpy.data.objects):       # leave the crane out, the building has its own
        if o not in n0:
            zs=[(o.matrix_basis@Vector(c)).z for c in o.bound_box] if o.type in('MESH','CURVE') else []
            if zs and max(zs)>1.75: bpy.data.objects.remove(o)
def plant():
    clad=mat('clad','#aebbc7',.2,.4); roof=mat('roof','#4c5964',.3,.4)
    for n,s in (('clad',30),('roof',26)):   # corrugated sheet
        m=M[n]; nt=m.node_tree; g=nt.nodes.new('ShaderNodeNewGeometry'); sp=nt.nodes.new('ShaderNodeSeparateXYZ'); ad=nt.nodes.new('ShaderNodeMath'); k=nt.nodes.new('ShaderNodeMath'); w=nt.nodes.new('ShaderNodeMath'); b=nt.nodes.new('ShaderNodeBump')
        k.operation='MULTIPLY'; k.inputs[1].default_value=s; w.operation='SINE'; b.inputs['Distance'].default_value=.05; b.inputs['Strength'].default_value=.8; L=nt.links
        L.new(g.outputs['Position'],sp.inputs[0]); L.new(sp.outputs[0],ad.inputs[0]); L.new(sp.outputs[1],ad.inputs[1]); L.new((sp.outputs[0] if n=='roof' else ad.outputs[0]),k.inputs[0]); L.new(k.outputs[0],w.inputs[0]); L.new(w.outputs[0],b.inputs['Height']); L.new(b.outputs[0],nt.nodes['Principled BSDF'].inputs['Normal'])
    box(0,0,-.45,23.4,13.4,.45,conc(),.09)
    # painted walkways
    wl=mat('wl','#c9d0d5',0,.7); 
    for y in (-.62,-.08): box(0,y,.0,22.4,.05,.008,wl,0)
    # leach tanks in cascade, with a common walkway
    TX=[-9.2,-5.6,-2.0]; R=1.5; y=3.7
    box(-5.6,y,0,11.0,4.0,.14,conc(),.03)
    for n,x in enumerate(TX):
        h=3.9-n*.3; cyl(x,y,.14,R,h,paint(),.02,160)
        for z in (.2,h*.38,h*.7,h+.12): ring(x,y,z,R+.012,.03,steel())
        cyl(x,y,h+.14,R+.08,.05,dark(),.01,96); rail(x,y,h+.19,R+.04,20,.42); box(x,y,h+.2,2*R,.5,.14,paint(),.02); motor(x,y,h+.32,1.7)
        cyl(x+.5,y-R-.02,.95,.27,.12,steel(),.01,48,rot=(pi/2,0,0)); cyl(x+.5,y-R-.09,.95,.31,.05,dark(),.01,48,rot=(pi/2,0,0))
        pipe([(x+.95,y+.6,h),(x+.95,y+.6,h+1.1)],.09,steel())
        if n<2: box((x+TX[n+1])/2,y-.2,h-.45,.85,.36,.3,paint(),.02); box((x+TX[n+1])/2,y-.95,h+.0,1.2,.55,.06,dark(),.01); lrail((x+1.15,y-1.22),(TX[n+1]-1.15,y-1.22),h+.06,3)
    ladder(TX[0]-R-.08,y-.3,.1,4.05,pi/2)
    # stack behind
    cyl(.35,5.75,0,.3,6.4,paint(),.0,64,.22); 
    for z in (5.9,5.2): cyl(.35,5.75,z,.245,.28,mat('red','#b2402f',0,.4),.005,64)
    # thickener
    group(lambda:thick(-1.6,0,1.35,2.35),(-6.6,-3.4,0)); cyl(-8.2,-3.4,0,2.6,.05,conc(),.01,96); rail(-8.2,-3.4,1.97,2.39,30,.34)
    pipe([(-8.2,-3.4,.2),(-5.3,-3.4,.2),(-5.3,-5.3,.2),(-4.6,-5.3,.2)],.08,mat('spipe','#8b6a48',0,.4,0,1,.3)); box(-4.2,-5.3,0,1.0,.55,.12,dark()); cyl(-4.4,-5.3,.4,.24,.26,lime(),.03,rot=(pi/2,0,0)); cyl(-3.95,-5.3,.4,.15,.55,lime(),.03,rot=(0,pi/2,0))
    # solvent extraction
    group(sx,(.55,-3.5,0),0,.92)
    # pipe rack
    RY=.95
    for x in [-10.6+2.36*k for k in range(6)]+[2.0]:
        for q in (-.42,.42): box(x,RY+q,0,.13,.13,2.45,dark(),.008)
        for z in (1.6,2.3): box(x,RY,z,.13,1.1,.12,dark(),.008)
    bp,sp_,op,gp=mat('bpipe','#0f7fc0',0,.3,0,1,.4),mat('spipe','#8b6a48'),mat('opipe','#c9731e',0,.35,0,1,.3),mat('gpipe','#86c41a',0,.35,0,1,.3)
    for z,row in ((1.72,((-.32,.08,steel()),(-.1,.09,sp_),(.12,.07,bp),(.33,.07,gp))),(2.42,((-.28,.12,steel()),(.02,.08,bp),(.27,.08,op)))):
        for dy,q,c in row: pipe([(-11,RY+dy,z+q),(3.1 if z>2 else 2.75,RY+dy,z+q),(3.1 if z>2 else 2.75,3.2+dy,z+q)]+([(3.1,3.2+dy,z+q)] if z<2 else []),q,c) if 0 else pipe([(-11,RY+dy,z+q),(2.05-dy,RY+dy,z+q),(2.05-dy,5.2,z+q)],q,c)
    for x,dy,z,c,yy in ((-8.2,-.1,1.81,sp_,-.9),(-4.6,.12,1.79,bp,-.6),(-1.6,.02,2.5,bp,-1.2),(1.2,.27,2.5,op,-1.0)): pipe([(x,RY+dy,z),(x,yy,z),(x,yy,1.05 if c is sp_ else .1)],.065,c,True)
    for x in (-5.6,-2.0): pipe([(x-.3,2.25,.6),(x-.3,RY+.33,.6),(x-.3,RY+.33,1.75)],.06,steel(),True)
    for y_ in (2.9,4.9):
        for q in (-.42,.42): box(2.05+q,y_,0,.13,.13,2.45,dark(),.008)
        for z in (1.6,2.3): box(2.05,y_,z,1.1,.13,.12,dark(),.008)
    # tankhouse: back and side walls, half roof, cells in view
    bx,by,bw,bd,bh=6.6,4.05,8.6,4.5,3.0
    box(bx,by,0,bw+.2,bd+.2,.12,conc(),.02)
    box(bx,by+bd/2,.12,bw,.1,bh,clad,0); box(bx+bw/2,by,.12,.1,bd,bh,clad,0); box(bx-bw/2,by+bd*.27,.12,.1,bd*.46,bh,clad,0)
    for k in range(5):
        x=bx-bw/2+k*bw/4; box(x,by-bd/2,.12,.13,.13,bh,yellow(),.01)
        pipe([(x,by-bd/2,bh+.1),(x,by,bh+.95)],.055,yellow()); pipe([(x,by+bd/2,bh+.1),(x,by,bh+.95)],.055,yellow())
    box(bx,by-bd/2,bh+.04,bw+.1,.13,.16,yellow(),.01); box(bx,by,bh+.88,bw+.1,.12,.14,yellow(),.01)
    me=bpy.data.meshes.new('rf'); X=bw/2+.18; me.from_pydata([(-X,0,1.06),(X,0,1.06),(X,bd/2+.25,.14),(-X,bd/2+.25,.14)],[],[(0,1,2,3)]); o=bpy.data.objects.new('rf',me); o.location=(bx,by,bh); bpy.context.collection.objects.link(o); me.materials.append(roof); so=o.modifiers.new('s','SOLIDIFY'); so.thickness=.07
    for x in (bx-2.4,bx,bx+2.4): cyl(x,by+.75,bh+.72,.24,.3,steel(),.02,48); cyl(x,by+.75,bh+1.0,.33,.06,steel(),.01,48)
    for yy in (by-1.05,by+1.05): group(ew_cells,(bx,yy-.1,.12),0,.72) if 1 else None
    for z,yy in ((bh-.45,by-bd/2+.2),(bh-.45,by+bd/2-.25)): box(bx,yy,z,bw-.2,.14,.16,dark(),.01)
    box(bx+1.6,by,bh-.3,.3,bd-.4,.2,yellow(),.02); box(bx+1.6,by-.5,bh-.42,.55,.5,.3,lime(),.04)
    light((bx,by-1.2,bh-.1),3.2,260,(1,.86,.68),(bx,by+.2,0))
    # copper cathode ready to ship
    random.seed(3)
    for k in range(3):
        box(4.3+k*1.05,.75,0,.72,.72,.1,mat('wood','#8a6a47',0,.8,.3,8,0,.2),.01)
        for q in range(8): box(4.3+k*1.05,.75,.1+q*.065,.68,.68,.052,copper(),.004,random.uniform(-.025,.025))
    # acid tank in its bund
    ax,ay=8.6,-4.3
    for (qx,qy,w,d) in ((ax,ay-1.35,5.0,.14),(ax,ay+1.35,5.0,.14),(ax-2.5,ay,.14,2.84),(ax+2.5,ay,.14,2.84)): box(qx,qy,0,w,d,.42,conc(),.02)
    r,Lh,zc=.8,2.9,1.45; cyl(ax,ay,zc,r,Lh,paint(),.02,128,rot=(0,pi/2,0))
    for k in (-1,1):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=96,ring_count=48,radius=r,location=(ax+k*Lh/2,ay,zc)); o=bpy.context.object; o.scale=(.38,1,1); add(o,paint()); box(ax+k*.95,ay,0,.3,1.4,zc-.3,conc(),.03); t=ring(ax+k*.95,ay,zc,r+.01,.028,steel()); t.rotation_euler=(0,pi/2,0)
    cyl(ax-.5,ay,zc+r-.05,.22,.18,steel()); cyl(ax-.5,ay,zc+r+.12,.27,.05,steel())
    fc=bpy.data.curves.new('f','FONT'); fc.body='H\u2082SO\u2084'; fc.size=.46; fc.extrude=.004; fc.align_x='CENTER'; fc.align_y='CENTER'; fc.materials.append(mat('blk','#15191f',0,.4)); t=bpy.data.objects.new('f',fc); t.location=(ax,ay-r-.03,zc+.02); t.rotation_euler=(pi/2,0,0); bpy.context.collection.objects.link(t)
    # fence posts of the front edge
    lrail((-11.4,-6.45),(11.4,-6.45),0,24,.5)
tail=tail.replace("f'{OUT}/{n}.png'","OUTP").replace("(-5,-7,9),5,1100","(-12,-17,22),12,6800").replace("(8,-3,5),4,420","(20,-8,12),9,2400").replace("(2,8,7),5,900","(4,20,17),12,5200").replace("+d*30","+d*60").replace("RX,RY=1200,int(1200/asp)","RX,RY=1800,int(1800/asp)")
exec(tail)
