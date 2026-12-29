# Realistic CCD card picture (public/hydrocore/tools/ccd.webp). Usage: python3 ccd-real.py scale samples out.png
import sys,os
A=sys.argv[:]; sys.argv=['r','A',A[1],A[2],A[3]]
__file__=os.path.abspath(__file__); _s=open(os.path.dirname(__file__)+'/plant-real.py').read()
exec(_s[:_s.index("SITE=V in 'BC'")])
def thickener(x,y,z,R,water):
    legs=14
    for i in range(legs):
        a=i*2*pi/legs+.11; px,py=x+(R-.14)*math.cos(a),y+(R-.14)*math.sin(a); box(px,py,0,.1,.1,z,dark(),.008,a); box(px,py,0,.26,.26,.1,conc(),.02,a)
        b=a+pi/legs; q=(R-.14)*math.cos(pi/legs); t=2*(R-.14)*math.sin(pi/legs); box(x+q*math.cos(b),y+q*math.sin(b),z-.09,.06,t,.08,dark(),.004,b)
    cyl(x,y,z-.5,.17,.5,paint(),0,128,R-.02); shell(x,y,z,R,.66,paint(),.04)
    # launder outside the wall, with its water and notched weir
    for h in (.2,.62): ring(x,y,z+h,R+.17,.014,steel())
    n=128; pr=[(R,.24),(R+.17,.24),(R+.17,.62),(R+.145,.62),(R+.145,.27),(R,.27)]; me=bpy.data.meshes.new('la'); k=len(pr)
    me.from_pydata([(p*math.cos(a*2*pi/n),p*math.sin(a*2*pi/n),q) for a in range(n) for p,q in pr],[],[(a*k+i,((a+1)%n)*k+i,((a+1)%n)*k+i+1,a*k+i+1) for a in range(n) for i in range(k-1)]); o=bpy.data.objects.new('la',me); o.location=(x,y,z); bpy.context.collection.objects.link(o); add(o,paint())
    w=mat('w'+water,water,0,.03,.10,5,.6,.12,dirt=0); cyl(x,y,z+.27,R+.15,.17,w,0,128); cyl(x,y,z+.06,R-.045,.54,w,0,128)
    for i in range(96): a=i*2*pi/96; box(x+(R-.02)*math.cos(a),y+(R-.02)*math.sin(a),z+.64,.035,.07,.045,steel(),0,a)
    for i in range(16): a=i*2*pi/16; box(x+(R+.02)*math.cos(a),y+(R+.02)*math.sin(a),z,.05,.03,.25,paint(),.004,a)
    # feed well, bridge, drive, rake torque tube
    shell(x,y,z+.3,.42,.55,paint(),.025); cyl(x,y,z+.36,.4,.3,mat('mudw','#6f6a58',0,.12,.15,6,.4,.2,dirt=0),0,64)
    box(x,y,z+.86,2*R+.75,.4,.05,dark(),.006)
    for q in (-.2,.2):
        lrail((x-R-.37,y+q),(x+R+.37,y+q),z+.91,12,.42); box(x,y+q,z+.72,2*R+.4,.05,.17,paint(),.006)
        for e in (-1,1): box(x+e*(R+.05),y+q,z+.55,.07,.07,.2,dark(),.004)
    motor(x,y,z+.92,.72); box(x+.42,y,z+.91,.3,.26,.24,mat('skid','#8c9698',.2,.45,0,1,0,.1),.02); cyl(x,y,z+.35,.05,.6,steel(),0,24)
def lpump(x,y,hy):   # slurry pump, suction from the left, discharge up
    box(x+.18,y,0,1.0,.46,.12,conc(),.015); cyl(x,y,.36,.2,.17,dark(),.03,48,rot=(0,pi/2,0)); cyl(x-.12,y,.36,.12,.1,steel(),.01,32,rot=(0,pi/2,0)); cyl(x+.42,y,.36,.15,.46,lime(),.03,40,rot=(0,pi/2,0)); box(x+.42,y,.12,.36,.26,.12,dark(),.01); box(x+.17,y,.3,.16,.16,.12,steel(),.01)
def ccd3():
    box(0,-.2,-.35,14.6,6.1,.35,conc(),.07)
    j=mat('joint','#4b4945',0,.95)
    for x in (-4.9,-2.45,0,2.45,4.9): box(x,-.2,0,.022,6.05,.003,j,0)
    for y in (-1.9,1.3): box(0,y,0,14.5,.022,.003,j,0)
    y=.45; R=1.8; X=(-4.35,0,4.35); Z=(1.05,1.4,1.75); C=('#1f6f96','#5b9bb0','#a9c6cb')
    for x,z,c in zip(X,Z,C): thickener(x,y,z,R,c); cyl(x,y,0,.7,.04,conc(),0,64)
    F=-2.35
    for i,(x,z) in enumerate(zip(X,Z)):
        # underflow to its pump
        line([(x,y,z-.46),(x,y,.36),(x,F,.36),(x+.62,F,.36)],.075,SP,a=True); valve(x,F+.75,.36,.075,'y',(0,0,1)); lpump(x+.78,F,0)
        if i<2:
            xn,zn=X[i+1],Z[i+1]; h=zn+1.2; g=x+2.17
            line([(x+.78,F,.56),(x+.78,F,.8),(g,F,.8),(g,-.75,.8),(g,-.75,h),(xn-.24,-.75,h),(xn-.24,y-.27,h),(xn-.24,y-.27,zn+.68)],.075,SP,b=False); box(g+.16,-.75,0,.08,.08,h-.1,dark(),.004); box(g+.08,-.75,h-.16,.24,.1,.05,dark(),.003)
            # overflow by gravity to the feed well before
            zl=zn+.36; line([(xn-R-.15,y-.33,zl),(x+.27,y-.33,zl),(x+.27,y-.33,z+.68)],.085,BP,b=False)
        else: line([(x+.78,F,.56),(x+.78,F,.8),(6.75,F,.8),(6.75,F,.05)],.075,SP,b=False); box(6.75,F,0,.36,.36,.12,conc(),.01)
    h=Z[0]+1.2; line([(-6.75,-.75,.05),(-6.75,-.75,h),(X[0]-.24,-.75,h),(X[0]-.24,y-.27,h),(X[0]-.24,y-.27,Z[0]+.68)],.085,SP,a=False,b=False); box(-6.75,-.75,0,.36,.36,.12,conc(),.01); valve(-6.75,-.75,1.0,.085)
    h=Z[2]+1.2; line([(6.75,y-.33,.05),(6.75,y-.33,h),(X[2]+.27,y-.33,h),(X[2]+.27,y-.33,Z[2]+.68)],.07,BP,a=False,b=False); box(6.75,y-.33,0,.36,.36,.12,conc(),.01); valve(6.75,y-.33,1.0,.07)
    # PLS from the first launder
    line([(X[0]-1.35,y-R*.72-.1,Z[0]+.27),(X[0]-1.35,y-R*.72-.1,.3),(X[0]-1.35,F,.3),(-6.75,F,.3),(-6.75,F,.05)],.085,BP,b=False); box(-6.75,F,0,.36,.36,.12,conc(),.01)
    ladder(X[0]+R+.42,y+.35,0,Z[0]+.86,pi/2) if 0 else None
    for x,z in zip(X,Z): ladder(x-R-.42,y,0,z+.86,pi/2)
    lrail((-7.1,-3.1),(7.1,-3.1),0,18,.42)
    man(-1.6,-1.75,0,-1.2,'#e06a12'); man(X[1]+1.15,y,Z[1]+.91,.4,'#c9d11a'); man(3.35,-2.6,0,2.4,'#c9d11a')
reset(); SP=mat('spipe','#7c6248',0,.45); BP=mat('bpipe','#2a648a',0,.35)
ccd3()
sc=bpy.context.scene; w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; nt=w.node_tree; bg=nt.nodes['Background']; el,az=math.radians(42),math.radians(-125)
sk=nt.nodes.new('ShaderNodeTexSky'); T=[i.identifier for i in sk.bl_rna.properties['sky_type'].enum_items]; sk.sky_type='MULTIPLE_SCATTERING' if 'MULTIPLE_SCATTERING' in T else 'NISHITA'; sk.sun_disc=False; sk.sun_elevation=el; sk.sun_rotation=pi/2-az; nt.links.new(sk.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=.17
sun=bpy.data.lights.new('sun','SUN'); sun.energy=3.4; sun.color=(1,.95,.87); sun.angle=math.radians(.7); so=bpy.data.objects.new('sun',sun); bpy.context.collection.objects.link(so); so.rotation_euler=Vector((math.cos(el)*math.cos(az),math.cos(el)*math.sin(az),math.sin(el))).to_track_quat('Z','Y').to_euler()
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); bpy.context.collection.objects.link(co); sc.camera=co; d=Vector((.42,-1,.62)).normalized()*48; co.location=Vector((0,-.2,1.0))+d; co.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler(); cam.lens=104
r=sc.render; r.engine='CYCLES'; sc.cycles.samples=SPP; sc.cycles.use_denoising=True; sc.cycles.max_bounces=6; r.film_transparent=True; r.resolution_x,r.resolution_y=int(1400*S),int(900*S); r.image_settings.file_format='PNG'; r.image_settings.color_mode='RGBA'
sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure=.15
r.filepath=OUTP; bpy.ops.render.render(write_still=True)
