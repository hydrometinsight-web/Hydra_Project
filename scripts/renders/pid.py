# usage: python3 pid.py S SPP out.png   (drawing board with a P&ID sheet; pid.svg -> pid.png first)
import sys,math,os
H=os.path.dirname(os.path.abspath(__file__)); T=H+'/tool-equipment.py'
src=open(T if os.path.exists(T) else H+'/r.py').read(); S,SPP,OUTP=float(sys.argv[1]),int(sys.argv[2]),sys.argv[3]
head,tail=src[:src.index("SC={'slurry'")],src[src.index("def light("):]
sys.argv=['r','pid',str(S),str(SPP)]; exec(head)
def pid():
    slab(8.4,4.6); n0=set(bpy.data.objects)
    W,D=5.3,3.5; wd=mat('board','#33404f',.2,.45)
    box(0,0,0,W,D,.12,wd,.03); box(0,-D/2-.03,.02,W,.08,.2,steel(),.01)
    # sheet with the drawing
    w,h=4.55,3.217; me=bpy.data.meshes.new('sh'); me.from_pydata([(-w/2,-h/2,.128),(w/2,-h/2,.128),(w/2,h/2,.128),(-w/2,h/2,.128)],[],[(0,1,2,3)])
    uv=me.uv_layers.new(); 
    for i,c in enumerate(((0,0),(1,0),(1,1),(0,1))): uv.data[i].uv=c
    m=mat('sheet','#ffffff',0,.75); im=m.node_tree.nodes.new('ShaderNodeTexImage'); im.image=bpy.data.images.load(os.environ.get('PID_PNG',H+'/pid.png')); m.node_tree.links.new(im.outputs[0],m.node_tree.nodes['Principled BSDF'].inputs['Base Color']); me.materials.append(m)
    o=bpy.data.objects.new('sh',me); o.location=(-.1,.05,0); bpy.context.collection.objects.link(o)
    for x,y in ((-2.3,1.6),(2.1,1.6),(-2.3,-1.5),(2.1,-1.5)): box(x,y,.125,.34,.14,.012,lime(),.003,.6 if x*y<0 else -.6)
    # parallel ruler and pencil
    box(0,-1.18,.15,W+.1,.2,.05,steel(),.01); 
    for x in (-W/2,W/2): box(x,-1.18,.12,.16,.34,.12,dark(),.02)
    cyl(1.25,-1.62,.2,.055,.95,yellow(),.004,6,rot=(0,pi/2,.1)); cyl(1.78,-1.567,.2,.055,.16,mat('tip','#d9b48a',0,.7),0,24,.012,rot=(0,pi/2,.1))
    e=bpy.data.objects.new('e',None); bpy.context.collection.objects.link(e)
    for o in set(bpy.data.objects)-n0-{e}:
        if o.parent is None: o.parent=e
    a=.72; e.rotation_euler=(a,0,0); e.location=(-.75,.25,1.75)
    # stand
    yb,zb=.25+1.2*math.cos(a),1.75+1.2*math.sin(a); yf,zf=.25-1.2*math.cos(a),1.75-1.2*math.sin(a)
    for x in (-2.75,1.25):
        box(x,.25,0,.2,2.7,.12,dark(),.02); box(x,yb,.1,.14,.14,zb-.1,dark(),.01); box(x,yf,.1,.14,.14,zf-.1,dark(),.01)
    box(-.75,yb,.55,4.0,.1,.1,dark(),.01)
    # the same line, built: pump, control valve
    px,py=3.0,-1.25; box(px,py,0,1.25,.75,.16,dark()); cyl(px-.2,py,.52,.32,.34,lime(),.03,rot=(pi/2,0,0)); cyl(px+.32,py,.52,.2,.7,lime(),.03,rot=(0,pi/2,0))
    pipe([(px-.2,py,.8),(px-.2,py,1.35),(px-.2,1.55,1.35),(px-.2,1.55,.02)],.09,steel(),True)
    vy=.2; cyl(px-.2,vy,1.35,.2,.4,mat('bl','#1583c6',0,.3,0,1,.4),.02,48,rot=(pi/2,0,0)); cyl(px-.2,vy,1.5,.05,.42,steel()); cyl(px-.2,vy,1.86,.3,.1,mat('bl','#1583c6'),.03,64); cyl(px-.2,vy,1.96,.27,.12,mat('bl','#1583c6'),.05,64,.12)
tail=tail.replace("f'/home/claude/hc3d/out/{n}.png'","OUTP").replace("f'{OUT}/{n}.png'","OUTP")
exec(tail)
