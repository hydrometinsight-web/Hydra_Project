# Realistic pictures of the calculator cards. Usage: python3 cards-real.py slurry|acid|neutralisation|cementation|sx-staging|ree-separation|electrowinning scale samples out.png
import sys,os
NAME,_S,_N,_O=sys.argv[1:5]; HD=os.path.dirname(os.path.abspath(__file__))
sys.argv=['r',_S,_N,_O]; __file__=HD+'/ccd-real.py'
_c=open(__file__).read(); _setup=_c[_c.index("sc=bpy.context.scene; w=bpy"):]; exec(_c[:_c.index("reset(); SP=")])
from mathutils import noise as ns
def pad(w,d,cx=0,cy=0,step=2.4):
    box(cx,cy,-.32,w,d,.32,conc(),.07); j=mat('joint','#4b4945',0,.95); n=int(w/step)
    for i in range(1,n): box(cx-w/2+i*w/n,cy,0,.022,d-.05,.003,j,0)
    box(cx,cy+.1*d,0,w-.05,.022,.003,j,0)
def sleeve(x,y,s=.36): box(x,y,0,s,s,.12,conc(),.01)
def post(x,y,h): box(x,y,0,.09,.09,h,dark(),.005); box(x,y,h-.03,.24,.24,.035,dark(),.003); box(x,y,0,.28,.28,.07,conc(),.01)
def tank(x,y,R,H,liq,z=0,lev=.32,man=True,rz=0,s=1.0,rake=False):
    shell(x,y,z,R,H,paint(),.035); cyl(x,y,z+.07,R-.035,H-.07-lev,liq,0,128)
    for q in (.02,H*.34,H*.67): ring(x,y,z+q,R+.004,.007,steel())
    ring(x,y,z+H,R-.01,.045,steel())
    n=int(R*9)
    for k in range(n): a=k*2*pi/n; box(x+R*math.cos(a),y+R*math.sin(a),z,.1,.12,.13,dark(),.01,a)
    for k in range(4): a=k*pi/2+.6; box(x+(R-.14)*math.cos(a),y+(R-.14)*math.sin(a),z+.3,.2,.03,H-.42,steel(),0,a)      # baffles
    box(x,y,z+H+.08,2*R+.5,.62,.06,dark(),.006,rz); c,q=math.cos(rz),math.sin(rz)
    for k in (-1,1):
        ox,oy=-q*k*.3,c*k*.3; box(x+ox,y+oy,z+H-.04,2*R+.3,.06,.16,paint(),.006,rz); lrail((x-c*(R+.25)+ox,y-q*(R+.25)+oy),(x+c*(R+.25)+ox,y+q*(R+.25)+oy),z+H+.14,10,.42)
    motor(x,y,z+H+.14,s); cyl(x,y,z+H-lev-.2,.05,lev+.3,steel(),0,24)
    if man:
        cyl(x-R*.42,y-math.sqrt(R*R-(R*.42)**2)-.03,z+.55,.27,.14,steel(),.01,40,rot=(pi/2,0,0)); cyl(x-R*.42,y-math.sqrt(R*R-(R*.42)**2)-.11,z+.55,.31,.05,dark(),.01,40,rot=(pi/2,0,0))
def gauge(x,y,z,c): box(x,y,z-.2,.36,.36,.4,c,.04); box(x,y-.19,z-.05,.2,.03,.15,mat('scr','#0c1a22',0,.12,dirt=0),.006)
mud=lambda: mat('mud','#5b4632',0,.22,.35,3,.3,.25,dirt=0)
def flat(d): return d
def slurry():
    pad(8.8,4.9); x,y,R,H=-1.35,.55,1.7,2.5; tank(x,y,R,H,mud(),s=1.15); ladder(x-R-.06,y-.55,0,H+.14,pi/2)
    line([(-4.1,1.2,.05),(-4.1,1.2,H+.75),(x-.75,1.2,H+.75),(x-.75,1.2,H-.1)],.09,SP,a=False,b=False); sleeve(-4.1,1.2); valve(-4.1,1.2,1.2,.09)
    F=-1.5; line([(x+.35,y-R-.0+.05,.36),(x+.35,F,.36),(1.0,F,.36)],.09,SP); valve(.1,F,.36,.09,'x',(0,0,1)); lpump(1.18,F,0)
    line([(1.18,F,.56),(1.18,F,2.35),(3.7,F,2.35),(3.7,F,.05)],.085,SP,b=False); sleeve(3.7,F); gauge(1.18,F,1.25,yellow())
    collar((1.95,F,2.35),(1,0,0),.085); collar((2.65,F,2.35),(1,0,0),.085); cyl(2.3,F,2.35,.17,.52,mat('mag','#2f6d96',0,.35),.02,40,rot=(0,pi/2,0)); box(2.3,F,2.5,.2,.16,.26,mat('mag','#2f6d96'),.02)
    post(2.95,F,2.27); box(2.4,1.2,0,.9,.5,.08,conc(),.01); box(2.4,1.2,.08,.78,.36,1.35,mat('skid','#a3aaa8',.2,.45,0,1,0,.1,streak=.2),.02); box(2.4,1.01,.85,.4,.02,.3,mat('scr','#0c1a22',0,.12,dirt=0),.005)
    lrail((-4.2,-2.3),(4.2,-2.3),0,11,.42); man(2.4,.3,0,1.5,'#e06a12'); man(-2.6,-1.75,0,.4,'#c9d11a')
def stones(cx,cy,R,H,n,seed=4):
    random.seed(seed); T=[]
    for k in range(4):
        bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=2,radius=1)
        for v in bm.verts: v.co*=1+.45*ns.noise(v.co*1.2+Vector((k*7,0,0)))
        T.append(_obj(bm,(0,-300,0),mat('ore','#7a5f48',0,.9,.6,8,0,.35) if k<3 else mat('mala','#2f7f5c',0,.75,.5,6,0,.3)).data)
    for i in range(n):
        a=random.random()*2*pi; q=random.random()**.5*1.04; h=prof(q)*H; s=random.random()**2.2*.12+.03; o=bpy.data.objects.new('st',T[3] if i%6==0 else T[i%3]); o.location=(cx+R*q*math.cos(a),cy+R*.8*q*math.sin(a),max(.02,h)); o.scale=(s,s*random.uniform(.7,1.2),s*random.uniform(.6,1)); o.rotation_euler=(a*3,q*9,a); bpy.context.collection.objects.link(o)
def prof(q): return 1 if q<.42 else max(0,1-(q-.42)/.58)
def heap(cx,cy,R,H):
    n=110; vs=[]
    for j in range(n):
        for i in range(n):
            u,v=2*i/(n-1)-1,2*j/(n-1)-1; q=math.hypot(u,v); vs.append((cx+R*u*1.06,cy+R*.8*v*1.06,prof(q*1.06)*H+(.05*ns.fractal((u*6,v*6,3),1,2,4) if q<1 else 0)-(.05 if q*1.06>=1 else 0)))
    me=bpy.data.meshes.new('h'); me.from_pydata(vs,[],[(j*n+i,j*n+i+1,(j+1)*n+i+1,(j+1)*n+i) for j in range(n-1) for i in range(n-1)]); o=bpy.data.objects.new('h',me); bpy.context.collection.objects.link(o); add(o,mat('ore','#7a5f48',0,.9,.6,8,0,.35)); stones(cx,cy,R,H,1500)
def acid():
    pad(10.4,5.2,.3); X,Y,r,L,zc=-2.35,.5,.95,3.5,1.6
    for (qx,qy,w,d) in ((X,Y-1.45,5.3,.13),(X,Y+1.45,5.3,.13),(X-2.65,Y,.13,3.03),(X+2.65,Y,.13,3.03)): box(qx,qy,0,w,d,.42,conc(),.02)
    am=mat('acid','#d6d7d2',0,.33,.02,3,.3,.03,streak=.08,dirt=.3); cyl(X,Y,zc,r,L,am,.02,128,rot=(0,pi/2,0))
    for k in (-1,1):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=96,ring_count=48,radius=r,location=(X+k*L/2,Y,zc)); o=bpy.context.object; o.scale=(.38,1,1); add(o,am); box(X+k*1.15,Y,0,.32,1.6,zc-.4,conc(),.03)
        for q in (1.15,.35): t=ring(X+k*q,Y,zc,r+.008,.02,steel()); t.rotation_euler=(0,pi/2,0)
    cyl(X-.6,Y,zc+r-.05,.27,.2,steel()); cyl(X-.6,Y,zc+r+.14,.33,.06,steel(),.01,48); pipe([(X+.6,Y,zc+r-.1),(X+.6,Y,zc+r+.42),(X+.85,Y,zc+r+.42),(X+.85,Y,zc+r+.3)],.05,steel())
    box(X+.1,Y,zc+r+.02,2.4,.5,.04,dark(),.004); lrail((X-1.1,Y+.25),(X+1.3,Y+.25),zc+r+.06,6,.4); ladder(X+L/2+.02,Y+r+.12,0,zc+r,0) if 0 else None
    fc=bpy.data.curves.new('f','FONT'); fc.body='H\u2082SO\u2084'; fc.size=.46; fc.extrude=.004; fc.align_x='CENTER'; fc.align_y='CENTER'; fc.materials.append(mat('blk','#15191f',0,.4)); t=bpy.data.objects.new('f',fc); t.location=(X-.1,Y-r-.012,zc+.02); t.rotation_euler=(pi/2,0,0); bpy.context.collection.objects.link(t)
    # pump in the bund, line over the wall to the heap
    px=X+2.05; line([(X+1.5,Y,zc-r+.04),(X+1.5,Y,.36),(X+1.5,Y-1.0,.36),(px-.5,Y-1.0,.36)],.06,steel()) if 0 else line([(X+1.62,Y-.35,zc-r+.12),(X+1.62,Y-.35,.36),(X+1.62,Y-1.0,.36),(X+1.62+.12,Y-1.0,.36)],.06,steel(),b=False); lpump(X+1.85,Y-1.0,0)
    HX,HY,HR,HH=3.2,.45,2.15,1.35; a=mat('apipe','#8f9b3a',0,.4); line([(X+1.85,Y-1.0,.56),(X+1.85,Y-1.0,1.0),(X+1.85,-1.75,1.0),(1.35,-1.75,1.0),(1.35,-1.75,HH+.12),(1.35,-.42,HH+.12),(HX-.95,-.42,HH+.12)],.055,a,b=False) if 0 else None
    line([(X+1.85,Y-1.0,.56),(X+1.85,Y-1.0,1.0),(.75,Y-1.0,1.0),(.75,Y,1.0),(.75,Y,HH+.35),(HX-.98,Y,HH+.35),(HX-.98,Y,HH+.08)],.055,steel(),b=False); valve(.2,Y-1.0,1.0,.055,'x',(0,-1,0)); post(.75,Y-.55,.94); post(1.35,Y,HH+.29) if 0 else None
    heap(HX,HY,HR,HH)
    line([(HX-.98,HY-.72,HH+.08),(HX-.98,HY+.72,HH+.08)],.05,mat('hdpe','#1d2022',0,.5),a=False,b=False)
    for k in range(9):
        yy=HY-.7+k*.175; w=math.sqrt(max(0,(HR*.42)**2-((yy-HY)/.8)**2)); pipe([(HX-.98,yy,HH+.07),(HX+max(.35,w),yy,HH+.07)],.014,mat('hdpe','#1d2022'))
        for m in range(7): cyl(HX-.75+m*.24,yy,HH+.045,.03,.012,mat('wet','#39281c',0,.1,dirt=0),0,12)
    man(.3,-1.65,0,1.8,'#e06a12'); lrail((-4.7,-2.4),(5.3,-2.4),0,13,.42)
def neutralisation():
    pad(9.6,4.9); X,Y,R=-2.75,.55,1.05; si=mat('silo','#c4c8c6',.1,.38,.03,3,.1,.05,streak=.3)
    for a in (pi/4,3*pi/4,5*pi/4,7*pi/4):
        px,py=X+.92*math.cos(a),Y+.92*math.sin(a); box(px,py,0,.13,.13,1.9,dark(),.01); box(px,py,0,.34,.34,.1,conc(),.01)
    for q in (-1,1): pipe([(X-.65*q,Y-.65,.15),(X+.65*q,Y-.65,1.7)],.025,dark()); pipe([(X+.65,Y-.65*q,.15),(X+.65,Y+.65*q,1.7)],.025,dark())
    cyl(X,Y,.85,.17,1.0,si,0,96,R); cyl(X,Y,1.85,R,2.1,si,.01,96)
    for z in (1.85,2.37,2.9,3.42,3.93): ring(X,Y,z,R+.004,.014,steel())
    cyl(X,Y,3.95,R,.22,si,.01,96,.4); rail(X,Y,3.95,R-.03,18,.4); box(X+.1,Y,4.15,.46,.46,.42,steel(),.02); ladder(X-R-.09,Y-.2,0,4.0,pi/2); line([(X-.7,Y-R-.12,.7),(X-.7,Y-R-.12,4.35),(X-.45,Y-.35,4.35),(X-.45,Y-.35,4.05)],.045,steel(),b=False); box(X-.7,Y-R-.12,.4,.05,.05,.3,dark(),0) if 0 else None
    TX,TY,TR,TH=1.35,.45,1.65,2.1; milk=mat('milk','#b9c0b4',0,.12,.15,4,.4,.08,dirt=0); tank(TX,TY,TR,TH,milk,s=1.1)
    # rotary valve and inclined screw to the tank
    box(X,Y,.62,.36,.36,.26,steel(),.02); a,b=Vector((X-.1,Y,.5)),Vector((TX-.75,TY+.75,TH+.62)); d=b-a; pipe([a,b],.14,steel()); q=a-d.normalized()*.3; c=cyl(*q,.13,.42,lime(),.02,32,rot=d.to_track_quat('Z','Y').to_euler()); line([b-d.normalized()*.18,b-d.normalized()*.18+Vector((0,0,-.72))],.1,steel(),a=False,b=False); t=.62; p=a+d*t; post(p.x,p.y,p.z-.13)
    # acid feed, neutral slurry out through the pump, pH panel
    line([(4.35,1.35,.05),(4.35,1.35,TH+.75),(TX+.75,1.35,TH+.75),(TX+.75,1.35,TH-.1)],.075,BP,a=False,b=False); sleeve(4.35,1.35); valve(4.35,1.35,1.2,.075)
    F=-1.6; line([(TX+.3,TY-TR+.03,.36),(TX+.3,F,.36),(2.45,F,.36)],.08,SP); lpump(2.62,F,0); line([(2.62,F,.56),(2.62,F,.85),(4.35,F,.85),(4.35,F,.05)],.075,SP,b=False); sleeve(4.35,F)
    post(-.75,-1.35,1.0); box(-.75,-1.38,.8,.4,.14,.5,mat('skid','#a3aaa8',.2,.45,0,1,0,.1),.02); box(-.75,-1.46,1.0,.26,.02,.17,mat('scr2','#8ff0c0',0,.2,emit=.6,dirt=0),.004); pipe([(-.75,-1.3,1.05),(-.75,-1.0,1.05),(-.05,-1.0,1.05),(-.05,TY-.95,1.05),(-.05,TY-.95,TH+.2),(.35,TY-.95,TH+.2),(.35,TY-.95,TH-.2)],.018,dark())
    man(-1.45,-1.75,0,.6,'#c9d11a'); man(TX+.85,TY,TH+.14,.5,'#e06a12'); lrail((-4.6,-2.3),(4.6,-2.3),0,12,.42)
def cementation():
    pad(10.4,5.0,.1); sol=('#1d6fb0','#5f9fc4','#b4ccd0'); R=1.32; H=1.75; TX=(-2.75,.35,3.45); Z=(.9,.6,.3); Y=.6
    for n,x in enumerate(TX):
        box(x,Y,0,2.9,2.9,Z[n],conc(),.02); tank(x,Y,R,H,mat('so%d'%n,sol[n],0,.04,.12,5,.6,.12,dirt=0),z=Z[n],lev=.34,man=False,s=.95)
        # grains of cement metal seen at the surface near the shaft
        if n<2: box((x+TX[n+1])/2,Y-.62,Z[n]+H-.42,TX[n+1]-x-1.95,.36,.3,paint(),.01); box((x+TX[n+1])/2,Y-.62,Z[n]+H-.36,TX[n+1]-x-2.0,.28,.2,mat('so%d'%n,sol[n]),0)
        F=Y-R-.45; line([(x+.35,Y-R*.96,Z[n]+.25),(x+.35,F,Z[n]+.25),(x+.35,F,.22),(x+.35,-1.55,.22)],.06,SP,b=False); valve(x+.35,F,Z[n]*.5+.32,.06) if n<2 else None
    line([(TX[0]+.35,-1.55,.22),(TX[2]+.35,-1.55,.22)],.07,SP,a=False,b=False) if 0 else None
    # underflow header to the cement pump and skip
    line([(TX[0]+.2,-1.55,.22),(1.0,-1.55,.22)],.075,SP,a=True,b=False); line([(TX[2]+.5,-1.55,.22),(3.1,-1.55,.22)],.075,SP,b=False)
    bx,by=2.05,-1.62; skid=yellow(); box(bx,by,.05,2.0,.9,.07,dark(),.01)
    for (qx,qy,w,d) in ((bx,by-.45,2.0,.05),(bx,by+.45,2.0,.05),(bx-1,by,.05,.95),(bx+1,by,.05,.95)): box(qx,qy,.05,w,d,.5,skid,.008)
    cem=mat('cem','#a5532f',.35,.6,.9,12,0,.4); n=70; vs=[(bx-.95+1.9*i/(n-1),by-.42+.84*j/(n-1),.32+.38*(max(0,1-(2*i/(n-1)-1)**2)*max(0,1-(2*j/(n-1)-1)**2))**.6+.05*ns.fractal((i*.12,j*.08,1),1,2,4)) for j in range(n) for i in range(n)]
    me=bpy.data.meshes.new('ce'); me.from_pydata(vs,[],[(j*n+i,j*n+i+1,(j+1)*n+i+1,(j+1)*n+i) for j in range(n-1) for i in range(n-1)]); o=bpy.data.objects.new('ce',me); bpy.context.collection.objects.link(o); add(o,cem)
    # iron powder hopper over tank 1
    hx,hy=-4.35,1.35; h=Z[0]+H+1.35
    for a in (pi/4,3*pi/4,5*pi/4,7*pi/4): box(hx+.42*math.cos(a),hy+.42*math.sin(a),0,.09,.09,h+.5,dark(),.006)
    cyl(hx,hy,h-.1,.11,.6,paint(),0,64,.5); shell(hx,hy,h+.5,.5,.5,paint(),.025); cyl(hx,hy,h+.55,.47,.32,mat('iron','#4a4d50',.5,.6,.8,20,0,.3),0,64); a,b=Vector((hx,hy,h-.16)),Vector((TX[0]-.55,Y+.62,Z[0]+H+.75)); pipe([a,b],.1,steel()); d=(b-a).normalized(); cyl(*(a-d*.28),.1,.36,lime(),.02,32,rot=d.to_track_quat('Z','Y').to_euler()); line([b-d*.12,b-d*.12+Vector((0,0,-.8))],.075,steel(),a=False,b=False)
    # feed and barren solution
    line([(-4.75,-.15,.05),(-4.75,-.15,Z[0]+H+.6),(TX[0]-.55,-.15,Z[0]+H+.6),(TX[0]-.55,-.15,Z[0]+H-.2)],.075,BP,a=False,b=False); sleeve(-4.75,-.15); valve(-4.75,-.15,1.1,.075)
    line([(TX[2]+R-.02,Y,Z[2]+H-.5),(5.0,Y,Z[2]+H-.5),(5.0,Y,.05)],.08,steel(),b=False); sleeve(5.0,Y); man(-1.2,-1.95,0,.7,'#e06a12'); man(TX[1]+.8,Y,Z[1]+H+.14,.2,'#c9d11a'); lrail((-4.95,-2.35),(5.15,-2.35),0,13,.42)
def precipitation():
    # three tanks at rising pH: iron, then aluminium, then nickel hydroxide
    pad(10.4,5.0,.1); R=1.32; H=1.75; TX=(-3.0,.1,3.2); Z=(.9,.6,.3); Y=.55; liq=(('#8a3f16','#b06a3a'),('#b9c3bd','#d8ddd6'),('#2f8f5b','#5fb98a'))
    for n,x in enumerate(TX):
        box(x,Y,0,2.9,2.9,Z[n],conc(),.02); tank(x,Y,R,H,mat('pr%d'%n,liq[n][0],0,.12,.14,5,.4,.1,dirt=0),z=Z[n],lev=.3,man=False,s=.95)
        if n<2: box((x+TX[n+1])/2,Y-.62,Z[n]+H-.42,TX[n+1]-x-1.95,.36,.3,paint(),.01); box((x+TX[n+1])/2,Y-.62,Z[n]+H-.36,TX[n+1]-x-2.0,.28,.2,mat('pr%d'%n,liq[n][0]),0)
        # solids out at the foot, into a skip of their own colour
        F=Y-R-.42; line([(x+.3,Y-R*.96,Z[n]+.25),(x+.3,F,Z[n]+.25),(x+.3,F,.72)],.06,SP,b=False)
        bx,by=x+.3,-1.62; sk=yellow()
        box(bx,by,.05,1.5,.86,.06,dark(),.01)
        for (qx,qy,w,d) in ((bx,by-.43,1.5,.05),(bx,by+.43,1.5,.05),(bx-.75,by,.05,.91),(bx+.75,by,.05,.91)): box(qx,qy,.05,w,d,.46,sk,.008)
        cm=mat('ck%d'%n,liq[n][1],0,.8,.9,12,0,.3); q=54; vs=[(bx-.71+1.42*i/(q-1),by-.4+.8*j/(q-1),.3+.36*(max(0,1-(2*i/(q-1)-1)**2)*max(0,1-(2*j/(q-1)-1)**2))**.6+.05*ns.fractal((i*.12+n*9,j*.09,1),1,2,4)) for j in range(q) for i in range(q)]
        me=bpy.data.meshes.new('ck'); me.from_pydata(vs,[],[(j*q+i,j*q+i+1,(j+1)*q+i+1,(j+1)*q+i) for j in range(q-1) for i in range(q-1)]); o=bpy.data.objects.new('ck',me); bpy.context.collection.objects.link(o); add(o,cm)
        # pH probe and its panel on each tank
        px=x-R-.12; box(px,Y-R+.28,Z[n]+.75,.12,.34,.44,mat('skid','#a3aaa8',.2,.45,0,1,0,.1),.02); box(px-.07,Y-R+.28,Z[n]+.92,.02,.24,.16,mat('scr2','#8ff0c0',0,.2,emit=.6,dirt=0),.004)
    # alkali header over the tanks with a drop and a valve for each
    hy,hz=Y+.95,Z[0]+H+1.15; line([(-4.85,hy,.05),(-4.85,hy,hz),(TX[2]+.55,hy,hz)],.07,LM,a=False,b=False); sleeve(-4.85,hy)
    for n,x in enumerate(TX): line([(x+.55,hy,hz),(x+.55,hy,Z[n]+H-.12)],.05,LM,a=False,b=False); valve(x+.55,hy,Z[n]+H+.62,.05)
    line([(-4.75,-.1,.05),(-4.75,-.1,Z[0]+H+.55),(TX[0]-.6,-.1,Z[0]+H+.55),(TX[0]-.6,-.1,Z[0]+H-.2)],.075,BP,a=False,b=False); sleeve(-4.75,-.1); valve(-4.75,-.1,1.1,.075)
    line([(TX[2]+R-.02,Y,Z[2]+H-.5),(4.98,Y,Z[2]+H-.5),(4.98,Y,.05)],.08,steel(),b=False); sleeve(4.98,Y); man(-1.45,-1.85,0,.7,'#e06a12'); man(TX[1]+.8,Y,Z[1]+H+.14,.2,'#c9d11a'); lrail((-4.95,-2.35),(5.15,-2.35),0,13,.42)
def text(s,x,y,z,size,m,rot=(pi/2,0,0)):
    fc=bpy.data.curves.new('f','FONT'); fc.body=s; fc.size=size; fc.extrude=.003; fc.align_x='CENTER'; fc.align_y='CENTER'; fc.materials.append(m); t=bpy.data.objects.new('f',fc); t.location=(x,y,z); t.rotation_euler=rot; bpy.context.collection.objects.link(t)
def ph():
    # sampling station: a leach tank, its analyser and a row of samples in the colours of an indicator
    pad(9.4,4.8); X,Y,R,H=-2.35,.4,1.55,2.05; tank(X,Y,R,H,mat('am','#b5651d',0,.05,.12,4,.6,.1,dirt=0),s=1.05)
    line([(-4.45,.5,.05),(-4.45,.5,H+.75),(X-.8,.5,H+.75),(X-.8,.5,H-.15)],.075,BP,a=False,b=False); sleeve(-4.45,.5); valve(-4.45,.5,1.2,.075)
    cx,cy=1.35,.95; cab=mat('cab','#d7dbd8',.1,.35,.02,3,.2,.05); box(cx,cy,0,.2,.2,1.1,dark(),.01); box(cx,cy,0,1.0,.7,.06,dark(),.01); box(cx,cy,1.0,2.3,.42,1.55,cab,.05); box(cx-.1,cy-.215,1.45,1.75,.02,.85,mat('scr0','#07131a',0,.1,dirt=0),.01)
    text('pH 1.18',cx-.1,cy-.232,1.95,.4,mat('dig','#93f0a0',0,.2,emit=2.2,dirt=0)); text('25 \u00b0C   10 g/L',cx-.1,cy-.232,1.6,.15,mat('dig2','#7cc8f5',0,.2,emit=1.6,dirt=0))
    for k,c in enumerate(('#93D419','#d39a12','#c23a2a')): cyl(cx+.95,cy-.22,1.6+k*.27,.05,.04,mat('b%d'%k,c,0,.3,emit=.3,dirt=0),.005,24,rot=(pi/2,0,0))
    # two electrodes hang in the tank, cables run to the cabinet
    for q in (-.16,.16):
        ex,ey=X+.95,Y-.55+q; cyl(ex,ey,H-.75,.045,1.15,mat('el','#22292e',0,.3),.01,32); cyl(ex,ey,H+.4,.06,.18,lime(),.01,32); pipe([(ex,ey,H+.58),(ex,ey,H+.95),(cx-.6+q,ey,H+.95),(cx-.6+q,cy,H+.95),(cx-.6+q,cy,2.5)],.018,dark())
    box(X+.95,Y-.55,H+.26,.2,.66,.05,steel(),.005)
    # bench with samples
    bx,by=1.55,-1.1; top=steel(); box(bx,by,.86,4.7,.95,.07,top,.01); 
    for sx in (-1,1):
        for sy in (-1,1): box(bx+sx*2.2,by+sy*.38,0,.08,.08,.86,dark(),.005)
    box(bx,by,.3,4.4,.8,.04,top,.005)
    for k,c in enumerate(('#b3201c','#d9541a','#e6a417','#8db021','#2f8f4a','#1f7f96','#2b4fa0','#6a3a95')):
        x=bx-2.0+k*.57; g=mat('gl','#e6f2f4',0,.03,alpha=1,trans=1,dirt=0); cyl(x,by,.94,.19,.5,mat('s%d'%k,c,0,.08,.02,3,.7,.05,dirt=0),.02,48); cyl(x,by,1.44,.19,.12,mat('s%d'%k,c),.02,48,.09); cyl(x,by,1.56,.085,.1,steel(),.01,32); cyl(x,by,1.62,.11,.09,dark(),.01,32); box(x,by-.186,1.08,.2,.02,.17,mat('lab','#f1f2ee',0,.6,dirt=0),.002); text(str(k+1),x,by-.2,1.165,.13,mat('blk','#15191f',0,.4))
    man(3.95,.7,0,2.6,'#e06a12'); lrail((-4.5,-2.2),(4.5,-2.2),0,12,.42)
def economics():
    # one plant at four levels of definition: staked ground, foundations, steel and vessels, running plant
    X=(-4.05,-1.35,1.35,4.05); G=(.1,.35,.6,.85)
    for n,x in enumerate(X): box(x,0,-.18,2.55,3.6,.18+G[n],conc() if n else mat('soil','#7a6248',0,.9,.5,7,0,.3),.03)
    x,g=X[0],G[0]; rope=mat('rope','#e8e4da',0,.6); st=[(-.85,-1.2),(.85,-1.2),(.85,1.2),(-.85,1.2)]
    for a,b in st: box(x+a,b,g,.06,.06,.5,mat('wood','#a37f4f',0,.8),.004); box(x+a,b,g+.42,.065,.065,.1,mat('rtip','#d9541a',0,.5),.003)
    for k in range(4): a,b=st[k],st[(k+1)%4]; pipe([(x+a[0],a[1],g+.36),(x+b[0],b[1],g+.36)],.01,rope)
    man(x+.1,-.2,g,.5,'#e06a12')
    x,g=X[1],G[1]
    for a,b,r in ((-.45,.55,.62),(.55,-.55,.5)): cyl(x+a,b,g,r,.16,conc(),.01,64); ring(x+a,b,g+.16,r-.12,.02,dark())
    for a in (-.95,.95):
        for b in (-1.4,0,1.4): box(x+a,b,g,.28,.28,.22,conc(),.01); [box(x+a+q,b+w,g+.22,.03,.03,.16,dark(),0) for q in (-.07,.07) for w in (-.07,.07)]
    def frame(x,g,h,m):
        for a in (-1,1):
            for b in (-1.4,0,1.4): box(x+a,b,g,.11,.11,h,m,.004)
            box(x+a,0,g+h-.1,.1,2.9,.12,m,.004); box(x+a,0,g+h*.5,.08,2.9,.09,m,.004)
        for b in (-1.4,0,1.4): box(x,b,g+h-.1,2.1,.1,.12,m,.004)
    x,g=X[2],G[2]; red=mat('primer','#8d3b26',0,.55,.05,8,0,.15); frame(x,g,2.3,red); cyl(x-.35,.6,g,.55,1.25,steel(),.02,96); cyl(x+.35,-.6,g,.42,.95,steel(),.02,96); man(x+.6,-1.62,g,.3,'#c9d11a')
    x,g=X[3],G[3]; frame(x,g,3.0,yellow()); tank(x-.05,.45,.78,1.45,mat('el2','#2f8f5b',0,.06,.12,5,.6,.1,dirt=0),z=g,man=False,s=.6); cyl(x+.45,-.85,g,.42,1.7,paint(),.02,96); cyl(x+.45,-.85,g+1.7,.42,.2,paint(),.02,96,.12); cyl(x-.5,-.95,g,.3,2.2,lime(),.02,64)
    line([(x-.5,-.95,g+2.2),(x-.5,-.95,g+2.55),(x+.45,-.95,g+2.55),(x+.45,-.85,g+1.9)],.05,steel(),a=False,b=False); lrail((x-1.2,-1.72),(x+1.2,-1.72),g,3,.36); man(x-.95,-1.45,g,.4,'#e06a12')
    gold=mat('gold','#d8a531',1,.24,.04,8,.2,.06,dirt=0)
    for n,q in enumerate((2,5,9,14)):
        for k in range(q): cyl(X[n]+.75,-2.35,.0+k*.075,.34,.066,gold,.012,64)
        box(X[n]+.75,-2.35,-.18,.95,.95,.18,conc(),.02)
def settler(x0,y,L,W,H,cover,oc,wall):
    for (bx,by,w,d) in ((x0+L/2,y+W/2,L,.07),(x0+L/2,y-W/2,L,.07),(x0,y,.07,W),(x0+L,y,.07,W)): box(bx,by,.1,w,d,H,wall,.01)
    box(x0+L/2,y,0,L+.12,W+.16,.11,conc(),.02); n=int(L/.42)
    for i in range(n+1):
        for q in (-1,1): box(x0+.02+(L-.04)*i/n,y+q*(W/2+.045),.1,.045,.055,H,wall,.006)
    for q in (-1,1): box(x0+L/2,y+q*W/2,H+.09,L+.08,.13,.045,wall,.006)
    box(x0+L/2,y,.2,L-.1,W-.1,H-.36,oc,.004)
    for i in range(2): box(x0+.35+.22*i,y,.4,.03,W-.12,H-.42,steel(),0)          # picket fences
    box(x0+L-.62,y,H-.3,.05,W-.1,.26,wall,0); box(x0+L-.33,y,H-.17,.52,W-.1,.02,mat('aq','#1d6fa0',0,.05,.1,4,.5,.1,dirt=0),0)
    for k in range(cover): box(x0+L-1.0-.52*k,y,H+.13,.49,W+.06,.045,wall,.012)
def sxs():
    pad(10.4,7.2,.2); wall=mat('frp','#b3b6ac',0,.5,.04,5,0,.08,streak=.3); oc=mat('org','#a3560f',0,.06,.06,2,.7,.12,dirt=0); x0=-1.4; L=5.9; W=1.6; H=1.05; Y=(2.15,0,-2.15)
    for n,y in enumerate(Y):
        settler(x0,y,L,W,H,3,oc,wall)
        for m,mx in enumerate((x0-.82,x0-2.22)):
            box(mx,y,0,1.3,1.3,1.62-.0*m,paint(),.02); box(mx,y,1.62,1.38,1.38,.06,dark(),.006); motor(mx,y,1.68,.95)
            for q in (-1,1): lrail((mx-.68,y+q*.66),(mx+.68,y+q*.66),1.68,4,.42)
        box(x0-.05,y,.78,.3,.7,.3,paint(),.02); lrail((x0+.05,y+W/2+.05),(x0+L,y+W/2+.05),H+.14,11,.42)
        # organic to the next stage and aqueous back, along the settler end and the mixer end
        xe=x0+L+.03
        if n<2: line([(xe,y-.35,.62),(xe+.42,y-.35,.62),(xe+.42,Y[n+1]+.35,.62),(xe,Y[n+1]+.35,.62)],.08,mat('opipe','#b3672a',0,.35)); line([(x0-2.88,y-.3,.4),(x0-3.25,y-.3,.4),(x0-3.25,Y[n+1]+.3,.4),(x0-2.88,Y[n+1]+.3,.4)],.075,BP)
    line([(x0-2.88,Y[0]+.3,.4),(x0-3.4,Y[0]+.3,.4),(x0-3.4,Y[0]+1.15,.4),(x0-3.4,Y[0]+1.15,.05)],.075,BP,b=False) if 0 else None
    for y,c in ((Y[0]+.35,mat('opipe','#b3672a',0,.35)),(Y[2]-.35,BP)): line([(x0+L+.03,y,.62),(x0+L+.62,y,.62),(x0+L+.62,y,.05)],.075,c,b=False); sleeve(x0+L+.62,y,.3)
    ladder(x0-.82,Y[2]-.72,0,1.68,0); man(-.2,-3.25,0,.9,'#e06a12'); man(x0-2.6,Y[1]+.35,1.68,.4,'#c9d11a',.62); lrail((-4.9,-3.5),(5.3,-3.5),0,13,.42)
def reetrain():
    pad(12.2,6.4); wall=mat('frp','#b7bab1',0,.5,.04,5,0,.06,streak=.25); oc=mat('org','#c4650a',0,.12,.06,2,.7,.12,dirt=0); n=9; w=1.16; op=mat('opipe','#b3672a',0,.35)
    aqs=('#5f9a86','#7a8f9a','#9a7f98')
    for s in (-1,1):
        y0=s*1.72; L=1.75; H=.72
        for i in range(n):
            x=-4.95+i*w*1.065
            for q in (-1,1): box(x+q*w/2,y0,.1,.05,L,H,wall,.006)
            for q in (-1,1): box(x,y0+q*L/2,.1,w,.05,H,wall,.006)
            box(x,y0,0,w+.07,L+.07,.1,conc(),.01); box(x,y0+s*.22,.15,w-.05,L-.5,H-.24,oc,0); box(x,y0-s*(L/2-.22),.15,w-.05,.4,H-.21,mat('aq%d'%(i//3),aqs[i//3],0,.05,.1,5,.5,.1,dirt=0),0); box(x,y0-s*(L/2-.44),H-.2,w-.05,.035,.2,wall,0)
            my=y0+s*(-1)*(-1)*(L/2+.36) if 0 else y0-s*(L/2+.36)
            box(x,my,0,.62,.62,1.05,paint(),.02); box(x,my,1.05,.68,.68,.05,dark(),.004); motor(x,my,1.1,.5)
            box(x,y0-s*(L/2+.03),H-.12,.34,.14,.2,wall,.01)
        X=[-4.95+i*w*1.065 for i in range(n)]; ye=y0+s*(L/2+.22)
        for z,c in ((.24,BP),(.5,op)):
            line([(X[0]-.35,ye,z),(X[-1]+.95,ye,z),(X[-1]+.95,ye,.04)],.05,c,b=False,a=False)
            for i in range(0,n,1): line([(X[i]+(.2 if c is BP else -.2),ye,z),(X[i]+(.2 if c is BP else -.2),y0+s*(L/2+.02),z)],.035,c,a=False)
        sleeve(X[-1]+.95,ye,.3)
    box(0,0,.0,11.3,.62,.02,mat('walk','#5b5f5c',.2,.7),0); man(-3.6,-3.0,0,.3,'#e06a12'); man(5.2,-.6,0,2.4,'#c9d11a')
def ew():
    pad(10.2,6.2); cw=mat('cellw','#7d7f7a',0,.65,.2,8,0,.12); el=mat('el','#1b6396',0,.05,.06,4,.6,.12,dirt=0); lead=mat('lead','#55595c',.6,.55,.1,8); cu=copper(); L,W,H=7.2,1.75,1.3
    n=15; Y=(1.25,-.75); xs=[-L/2+.6+i*(L-1.2)/(n-1) for i in range(n)]
    for c,y in enumerate(Y):
        for (bx,by,w,d) in ((0,y+W/2,L+.36,.18),(0,y-W/2,L+.36,.18),(-L/2-.09,y,.18,W),(L/2+.09,y,.18,W)): box(bx,by,0,w,d,H,cw,.02)
        box(0,y,.1,L,W-.18,H-.24,el,0)
        for q in (-1,1): box(0,y+q*W/2,H,L+.1,.12,.06,cu,.006)
        for i,x in enumerate(xs):
            lift=1.35 if c==1 and i in (8,9,10) else 0
            if lift or i in (7,11) or c==0 or 1: box(x,y,.22+lift,.05,W-.42,.98 if lift else .9,cu,.006); box(x,y,1.12+lift,.022,W-.44,.26,steel(),0); box(x,y,H+.06+lift,.05,W+.26,.055,steel(),.006)
            if i<n-1: ax=(x+xs[i+1])/2; box(ax,y,.25,.02,W-.44,1.15,lead,0); box(ax,y,H+.06,.045,W+.2,.045,lead,.005)
        line([(-L/2-.16,y,.75),(-L/2-.55,y,.75),(-L/2-.55,y,.3)],.07,BP,b=False); line([(L/2+.16,y,.95),(L/2+.55,y,.95),(L/2+.55,y,.3)],.07,mat('opipe','#b3672a',0,.35),b=False)
    line([(-L/2-.55,Y[0]+.3,.3),(-L/2-.55,-2.4,.3),(-L/2-.55,-2.4,.05)],.09,BP,b=False,a=True); line([(L/2+.55,Y[0]+.3,.3),(L/2+.55,-2.4,.3),(L/2+.55,-2.4,.05)],.09,mat('opipe','#b3672a'),b=False); sleeve(-L/2-.55,-2.4,.32); sleeve(L/2+.55,-2.4,.32)
    for x in [-L/2+L*i/8 for i in range(9)]: box(x,Y[1]-W/2-.13,0,.14,.1,H,cw,.02)
    # gantry crane carrying three cathodes on a lifting beam
    gx=xs[9]; y=Y[1]; zt=4.0
    for sx in (-1,1):
        yy=.25+sx*2.75
        for k in (-.6,.6): pipe([(gx+k,yy,.16),(gx+k*.35,yy,zt)],.06,yellow()); cyl(gx+k,yy,.12,.12,.1,dark(),.01,28,rot=(pi/2,0,0))
        box(gx,yy,.2,1.5,.12,.14,yellow(),.01); box(0,yy,0,9.8,.09,.05,steel(),0)
    for k in (-.21,.21): box(gx+k,.25,zt,.12,5.9,.32,yellow(),.01)
    box(gx,y,zt+.32,.75,.62,.12,dark(),.01); cyl(gx-.05,y,zt+.58,.17,.6,lime(),.02,40,rot=(0,pi/2,0)); 
    for k in (-.3,.3): pipe([(gx,y+k*.4,zt+.35),(gx,y+k,3.05)],.012,steel())
    box(gx,y,2.95,.62,.9,.12,yellow(),.01); 
    for i in (8,9,10):
        for q in (-.55,.55): pipe([(xs[i],y+q*.7,2.96),(xs[i],y+q,H+.1+1.35)],.014,steel())
    random.seed(3)
    for k in range(2):
        px=-2.9+k*1.15; box(px,-2.45,0,.95,.85,.1,mat('wood','#7d6040',0,.8,.3,8,0,.2),.008)
        for q in range(9): box(px,-2.45,.1+q*.05,.9,.8,.042,cu,.004,random.uniform(-.02,.02))
    man(.1,-2.45,0,2.0,'#e06a12'); man(4.0,-2.55,0,1.4,'#c9d11a')
F={'slurry':(slurry,8.8,1.35),'acid':(acid,10.4,.9),'neutralisation':(neutralisation,9.6,1.75),'cementation':(cementation,10.4,1.3),'precipitation':(precipitation,10.4,1.35),'ph':(ph,9.6,1.3),'project-economics':(economics,11.6,1.25),'sx-staging':(sxs,10.6,.6),'ree-separation':(reetrain,12.2,.3),'electrowinning':(ew,10.2,1.5)}[NAME]
reset(); SP=mat('spipe','#7c6248',0,.45); BP=mat('bpipe','#2a648a',0,.35); LM=mat('lpipe','#d9dcd6',0,.4); F[0]()
exec(_setup.replace("Vector((0,-.2,1.0))","Vector((0,0,%f))"%F[2]).replace("cam.lens=104","cam.lens=%f"%(1290/F[1])).replace("int(900*S)","int(1250*S)"))
