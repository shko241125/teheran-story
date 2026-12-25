"""Haru 217. An original low-floor city bus for the recovery line.
The chassis is rigid, the wheel assemblies on the two axles and four door leaves
are independent animation nodes. Work in metres, with X right, Y ahead, Z up.

blender -b -t 1 --factory-startup --python-exit-code 1 \
  -P tools/vehicles/build_bus.py -- --work art/vehicles
node tools/vehicles/pack_bus.mjs art/vehicles public/models

Uses the mesh writer and material conventions of build_vehicles. Hangul is
rasterized with Noto Sans CJK (OFL 1.1). No operator marks or vehicle meshes.
"""
from pathlib import Path
import sys, os, argparse, math, json
from math import pi, cos, sin, sqrt
sys.path.insert(0,str(Path(__file__).resolve().parent))
import bpy
import build_vehicles as v
from build_vehicles import P, X,Y,Z, O, V, lin, box, grid, cyl, oval, tube, lathe, poly, tri_fan
from PIL import Image, ImageFont, ImageDraw

length=10.94
half=1.231
axes=[2.492,8.312]
r=.496
doors=[(.38,1.601),(4.556,5.947)]
trim=v.colour
cream=trim('e5eaed')
pearl=trim('c3d0d8')
silver=trim('97a7b6')
alloy=trim('a5b0bf')
black=trim('101620')
rub=trim('1d2026')
rim=trim('c2c9cc')
steel=trim('687689')
white=trim('edf6ff')
amber=trim('ffb039')
red=trim('ee2935')
aqua=trim('48e8ce')
yellow=trim('ffd55a')
blue='Paint'
glass='Window'
sticker='Graphics'
stop='Brake'

def lettering(work):
    # Separate non-touching trims avoid texture bleed when mipmaps are small.
    image=Image.new('RGB',(2048 if inside else 1024,1024),'#071421')
    brush=ImageDraw.Draw(image)
    bp='#1350c7'
    led='#08111b'
    white='#f5fafe'
    font_path=os.environ.get('VEHICLE_KO_FONT','/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc')
    face=ImageFont.truetype(font_path,142,index=1 if font_path.endswith('.ttc') else 0)
    def lettering(x,y,w,h,words,col,back):
        l,t,b,d=brush.textbbox((0,0),words,font=face)
        temp=Image.new('RGB',(b-l+8,d-t+8),back)
        ImageDraw.Draw(temp).text((4-l,4-t),words,font=face,fill=col)
        image.paste(temp.resize((w,h),Image.Resampling.LANCZOS),(x,y))
    lettering(20,26,295,129,'217','#ffad21',led)
    lettering(370,28,587,64,'삼성   선릉   역삼','#b4ff7d',led)
    lettering(390,108,550,37,'T E H E R A N    R O',white,led)
    brush.rectangle((0,192,1023,386),fill=bp)
    lettering(27,212,259,151,'217',white,bp)
    lettering(341,222,631,76,'테헤란로 순환',white,bp)
    lettering(344,325,449,33,'HARU    CITY    LINE','#bbecff',bp)
    brush.rectangle((0,399,1023,596),fill='#ecf7f5')
    lettering(42,433,924,67,'우리 동네 초록불은','#163565','#ecf7f5')
    lettering(42,513,931,57,'당신이 연결합니다','#087273','#ecf7f5')
    brush.rectangle((0,604,528,776),fill='#ffd143')
    lettering(16,619,203,51,'서울 75','#133a38','#ffd143')
    lettering(21,684,490,81,'빛  0217','#133a38','#ffd143')
    brush.rectangle((532,604,1023,775),fill=white)
    lettering(546,636,459,94,'H A R U','#152940',white)
    brush.rectangle((0,784,1023,896),fill=bp)
    lettering(36,799,433,83,'타는 문',white,bp)
    lettering(545,799,446,83,'내리는 문',white,bp)
    brush.rectangle((0,903,1023,1023),fill='#132333')
    lettering(25,921,962,88,'비상 전원 운행 중','#ffbe42','#132333')
    if inside:
        # One extra column in the close LOD only. All inches of text
        # on the safety gear and maps share the exterior draw call.
        ink='#133252';red='#d13b32';bay='#083069';milk='#f4fbff'
        teal='#0a8a7b';mint='#c5ffe1';warm='#ffcd46'
        brush.rectangle((1024,0,2047,201),fill=milk)
        brush.rectangle((1024,0,1213,201),fill=bp)
        lettering(1055,36,131,57,'217',white,bp)
        lettering(1052,113,129,34,'테헤란로',white,bp)
        brush.rectangle((1237,17,2033,46),fill=bay)
        lettering(1261,23,282,18,'하루 순환  /  주요 정류장',white,bay)
        brush.line((1275,97,1983,97),fill=teal,width=14)
        for i,(word,major) in enumerate([('강남경찰서',0),('삼성역',1),('포스코',0),('선릉역',1),('상록회관',0),('역삼역',1)]):
            x=1276+141*i;rad=23 if major else 13
            brush.ellipse((x-rad,97-rad,x+rad,97+rad),fill=milk,outline=teal,width=7)
            if major:lettering(x-6,88,12,18,'2',teal,milk)
            width=len(word)*24
            lettering(x-width//2,142,width,28,word,ink,milk)
        brush.rectangle((1024,214,1545,474),fill=warm)
        brush.rectangle((1024,214,1545,305),fill=ink)
        lettering(1064,235,436,43,'안전하게 내리는 법',milk,ink)
        lettering(1057,329,455,44,'완전히 멈춘 다음',ink,warm)
        lettering(1057,396,455,45,'자리에서 일어나세요',ink,warm)
        brush.rectangle((1552,214,2047,474),fill='#fff2ee')
        brush.rectangle((1552,214,2047,302),fill=red)
        lettering(1594,233,402,51,'교통약자 배려석',white,red)
        lettering(1584,332,420,43,'필요한 분께 자리를',ink,'#fff2ee')
        lettering(1584,393,420,42,'양보해 주세요',red,'#fff2ee')
        brush.rectangle((1024,484,1267,592),fill=red)
        lettering(1045,507,200,58,'소화기',white,red)
        brush.rectangle((1279,484,1605,592),fill=red)
        lettering(1292,511,302,48,'비상 망치',white,red)
        for i,key in enumerate(['승차','하차']):
            x=1614+i*219
            brush.rectangle((x,484,x+209,592),fill=ink)
            lettering(x+36,506,137,60,key,mint,ink)
        # Two local exhibition posters. Flat shapes retain their colours
        # when seen from the opposite end of the coach.
        brush.rectangle((1024,604,1528,1023),fill=bay)
        lettering(1068,648,252,24,'시민 사진전 공모',mint,bay)
        lettering(1063,698,415,63,'세 장의 서울',milk,bay)
        brush.ellipse((1314,804,1471,961),fill=warm)
        for j in range(10):
            x=1024+j*52
            y=815+int(36*sin(j*5.37))+26*(j%3)
            brush.rectangle((x,y,x+38,1023),fill=teal if j%3 else milk)
            for k in range(2):
                for row in range(4):
                    x0=x+9+k*15;y0=y+12+21*row
                    brush.rectangle((x0,y0,x0+6,y0+12),fill=bay)
        brush.rectangle((1537,604,2047,1023),fill='#f2ebdb')
        brush.rectangle((1537,604,2047,672),fill=teal)
        lettering(1567,625,444,22,'강남의 소리를 모읍니다',white,teal)
        lettering(1581,712,405,64,'동네 소리함',ink,'#f2ebdb')
        for j in range(46):
            x=1571+10*j
            extent=12+int(51*abs(cos(j*.45)*sin(j*.178)))
            brush.line((x,869-extent,x,869+extent),fill=teal if j<31 else red,width=6)
        lettering(1621,955,332,30,'선릉역  ·  역삼역',ink,'#f2ebdb')
    name=work/('haru-cabin-graphics.png' if inside else 'haru-graphics.png')
    image.save(name,optimize=True)
    img=bpy.data.images.load(str(name))
    img.pack()
    return img

def graphic(pts,normal,bounds,obj='Body'):
    a,b,c,d=bounds
    size=2048 if inside else 1024
    u=a/size;w=c/size;t=1-b/1024;h=1-d/1024
    poly(pts,sticker,normal,obj,False,[(u,t),(w,t),(w,h),(u,h)])
def flank(s,q0,q1,bottom,top,material,x=half,obj='Body',bounds=None):
    if s>0 and obj=='Body' and not lod and not bounds and x>1.165 and bottom<2.52:
        for low,high in doors:
            if q1<=low or q0>=high:continue
            if q0<low:flank(s,q0,low,bottom,top,material,x,obj)
            if q1>high:flank(s,high,q1,bottom,top,material,x,obj)
            return
    a,b=(q1,q0) if s>0 else (q0,q1)
    pts=[P(x*s,q,z) for q,z in [(a,top),(b,top),(b,bottom),(a,bottom)]]
    if bounds:graphic(pts,s*X,bounds,obj)
    else:poly(pts,material,s*X,obj)
def fascia(front,q,w,z0,z1,m,x=0,bounds=None):
    sign=1 if front else -1
    pts=[P(x+w*.5*u*sign,q,z) for u,z in [(1,z1),(-1,z1),(-1,z0),(1,z0)]]
    if bounds:graphic(pts,Y*sign,bounds)
    else:poly(pts,m,Y*sign)
def setup(work,low,passenger=False):
    global lod,inside
    lod=low
    inside=passenger
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.context.scene.unit_settings.system='METRIC'
    bpy.context.scene.name='Haru 217'+(' distance' if lod else '')
    v.L=length;v.LOW=False;v.pivots={v.B:O};v.meshes={};v.MATS={}
    for side in [-1,1]:
        for i in [0,1]:v.pivots[v.wheel(side,i)]=P(1.052*side,axes[i],r)
    for k,(a,b) in enumerate(doors):
        for j in range(2):v.pivots['leaf_%d_%d'%(k,j)]=P(half-.02,a+(b-a)*j,1.36)
    v.make_material(blue,'1758c8',.254,.41,.32)
    if inside:
        v.make_material(glass,'375872',.101,.21,.27,alpha=.39)
        v.make_material('Seat','ffffff',.82,.0,vertex=True)
        v.make_material('Cabin','ffffff',.59,.054,vertex=True)
        v.make_material('Sheet','bedde0',.132,.18,.18,alpha=.235)
        v.make_material('Lamps','dbedf7',.18,.09,glow=('deedff',1.5))
    else:v.make_material(glass,'1b3146',.143,.36,.31)
    v.make_material('Trim','ffffff',.48,.32,vertex=True)
    v.make_material(sticker,'ffffff',.50,.08,image=lettering(work))
    v.make_material(stop,'bc1620',.33,.08,glow=('ff0d19',.3))
    if not lod:v.make_material('Day','d8f6ff',.21,.21,glow=('dfedff',.89))

def tread(s,i):
    n=12 if lod else 28
    p=P(s*1.052,axes[i],r)
    key='Body' if lod else v.wheel(s,i)
    def disk(a,b,rad,m,steps=n):
        cyl(p+X*s*a,p+X*s*b,rad,m,key,steps)
    prof=[(-.154,.302),(-.147,.456),(-.108,r),(.106,r),(.154,.452),(.157,.307)]
    if lod:prof=[(-.14,.465),(.115,r),(.15,.449),(.15,.29)]
    lathe(p,X*s,prof,rub,key,n)
    disk(-.131,.153,.301,steel)
    lathe(p,X*s,[(.161,.311),(.177,.294),(.17,.259),(.15,.239)],rim,key,n)
    disk(.149,.186,.139,alloy,n)
    disk(.181,.211,.09,steel,12)
    if lod:return
    for j in range(10):
        a=(j+.5)*pi*.2
        radial=Z*cos(a)+Y*sin(a)
        pt=p+s*X*.163+radial*.209
        cyl(pt,pt+s*X*.012,.032,black,key,7)
        pt=p+s*X*.189+radial*.112
        cyl(pt,pt+s*X*.023,.017,rim,key,6)
    if i==1:
        pt=p-X*s*.291
        lathe(pt,X*s,[(-.131,.37),(-.119,r),(.102,r),(.133,.384)],rub,key,24)
    for offset in [-.067,0,.067]:
        lathe(p,X*s,[(offset-.005,r+.00032),(offset+.006,r+.00032)],black,key,n)

def coachwork():
    # The curved brow narrows at both ends. The centre portion stays flush
    # along the entry doors, preserving the clear aperture across the gangway.
    if not inside:
        box(P(-.43,length/2,.657),(.947,length-.228,.835),rub,bevel=.04)
        box(P(-.56,length/2,1.592),(1.217,length-.489,1.79),black,bevel=.045)
        for a,b in [(.203,doors[0][0]),(doors[0][1],doors[1][0]),(doors[1][1],length-.248)]:
            box(P(.518,.5*(a+b),.657),(.758,b-a,.835),rub)
            box(P(.603,.5*(a+b),1.592),(1.092,b-a,1.79),black)
    box(P(0,length/2,2.634),(2.358,length-.402,.318),cream,bevel=.054)
    for s in [-1,1]:
        # Cut out each well. The portion above the arch has continuous
        # quads over the crown; the shaded inside is a separate sweep.
        gap=.592
        for q0,q1 in [(.124,axes[0]-gap),(axes[0]+gap,axes[1]-gap),(axes[1]+gap,length-.12)]:
            flank(s,q0,q1,.315,1.15,blue)
            flank(s,q0,q1,.238,.315,black,half-.01)
            poly([P(s*x,q,.238) for x,q in [(.72,q0),(.72,q1),(half,q1),(half,q0)]],rub,-Z)
        for k,q in enumerate(axes):
            arc=[(q-gap,.238)]+[(q-gap*cos(a),r+gap*sin(a)) for a in lin(0,pi,9 if lod else 21)]+[(q+gap,.238)]
            outer=[(q+(u-q)*.965,r+(z-r)*.965) for u,z in arc]
            edge=[P(s*half,x,z) for x,z in arc]
            grid([edge,[P(s*half,x,1.15) for x,z in arc]],blue,s*X)
            grid([edge,[P(s*(half+.014),x,z) for x,z in outer]],black,s*X)
            grid([[P(s*f,x,z) for x,z in outer] for f in [half+.014,.804]],rub,target=-Z)
            tread(s,k)
        flank(s,.124,length-.12,1.15,1.293,blue)
        flank(s,.124,length-.12,1.29,1.408,cream)
        flank(s,.124,length-.12,1.408,2.568,glass)
        flank(s,.124,length-.12,2.568,2.623,black)
        flank(s,.124,length-.12,2.623,2.702,blue)
        stations=[.124,.30,1.72,3.146,4.481,6.001,7.316,8.967,10.413,length-.123]
        for j,q in enumerate(stations):
            bar=.112 if j in [0,len(stations)-1] else .063
            flank(s,q-bar*.5,q+bar*.5,1.397,2.601,black,half+.008)
            if j==0 or lod:continue
            a=stations[j-1]+.035;b=q-.035
            flank(s,a,b,2.169,2.198,black,half+.011)
            flank(s,(a+b)*.5-.012,(a+b)*.5+.012,2.198,2.563,black,half+.011)
            # Deep band below each tinted sliding window. A reflection at
            # the lip breaks the mirror at pedestrian eye level.
            flank(s,a,b,1.38,1.432,black,half+.008)
            flank(s,a,b,1.429,1.436,steel,half+.011)
            if j>=3:flank(s,a+.05,a+.135,2.422,2.496,amber,half+.014)
        flank(s,3.117,4.513,.813,1.197,blue,half+.017,bounds=(4,196,1018,382))
        flank(s,6.061,7.318,1.117,1.229,cream,half+.018,bounds=(4,907,1017,1020))
        # Thick white lower line kicks up to meet the rear wheel housing.
        grid([[P(half*s+s*.01,q,z+h) for q,z in [(5.99,.402),(6.53,.682),(7.536,.682)]] for h in [0,.144]],cream,s*X)
        grid([[P(half*s+s*.009,q,z+h) for q,z in [(5.99,.565),(6.53,.846),(7.536,.846)]] for h in [0,.043]],aqua,s*X)
        flank(s,3.154,4.532,.402,.546,cream,half+.011)
        flank(s,3.154,4.532,.566,.609,aqua,half+.012)
        if s<0:flank(s,4.53,5.998,.402,.546,cream,half+.011)
        if not lod:
            for q in [1.77,3.14,4.01,4.36,5.98,7.29,9.075,10.63]:
                flank(s,q-.004,q+.006,.319,1.27,trim('112f60'),half+.006)
            for q in [.24,1.68,3.195,4.288,6.147,7.49,9.241,10.595]:
                flank(s,q-.055,q+.055,.499,.542,amber,half+.018)
            for q in [3.62,4.174,9.88]:
                box(P(s*1.24,q,1.036),(.026,.146,.047),silver,bevel=.01)
            for j in range(12):
                flank(s,9.347,10.53,.534+.030*j,.551+.030*j,black,half+.013)
            flank(s,9.257,10.56,1.071,1.19,cream,half+.016,bounds=(535,609,1019,771))
            box(P(s*1.232,length*.5,2.72),(.042,length-.43,.047),silver,bevel=.009)
    # Roof shoulders, low rooftop battery box with louvres and vents.
    box(P(0,length/2,2.811),(2.433,length-.278,.242),cream,bevel=.094)
    box(P(0,5.53,3.017),(2.146,7.824,.318),pearl,bevel=.079)
    box(P(0,5.57,3.163),(2.076,7.645,.081),cream,bevel=.023)
    for s in [-1,1]:
        box(P(s*1.081,5.53,3.031),(.046,7.395,.129),steel)
        if lod:continue
        for q in [2.566,3.928,5.294,8.537]:
            box(P(.751*s,q,3.219),(.427,.911,.036),silver,bevel=.013)
            for j in range(6):
                box(P(.751*s,q-.329+.128*j,3.234),(.36,.064,.015),black)
        for q in [6.368,7.518]:
            p=P(s*.52,q,3.198)
            cyl(p,p+Z*.021,.433,steel,n=16)
            cyl(p+Z*.02,p+Z*.023,.375,black,n=16)
            for j in range(5):
                a=j*pi*.2
                u=V((cos(a),sin(a),0))
                v.beam(p+Z*.032-u*.39,p+Z*.032+u*.39,.013,.01,alloy)

def boarding():
    for k,(a,b) in enumerate(doors):
        for j in range(2):
            start=a+(b-a)*.5*j
            end=start+(b-a)*.5
            ob='Body' if lod else 'leaf_%d_%d'%(k,j)
            def door(z0,z1,m,edge=0,add=0):
                flank(1,start+edge,end-edge,z0,z1,m,1.249+add,ob)
            if inside:
                for el in [start+.023,end-.023]:
                    box(P(1.228,el,1.38),(.064,.046,2.28),black,ob,bevel=.009)
                for z,h in [(.318,.156),(1.2,.29),(2.481,.078)]:
                    box(P(1.226,(start+end)*.5,z),(.066,end-start-.044,h),rub,ob)
            else:door(.24,2.52,black)
            door(.352,2.446,glass,.048,.006)
            door(1.057,1.347,blue,.012,.011)
            door(.31,.406,blue,.036,.012)
            if lod:continue
            for i in [start+.063,end-.063]:
                box(P(1.258,i,.767),(.021,.019,.447),steel,ob)
            door(.24,.28,silver,.015,.014)
            door(.304,.339,yellow,.04,.014)
            door(2.334,2.35,silver,.058,.011)
            for i in (start+.03,end-.03):
                box(P(1.262,i,1.681),(.029,.014,1.246),black,ob)
            door(1.667,1.711,black,.043,.015)
            # Split the legend between sliding leaves.
            x=3+509*k+253*(1-j)
            flank(1,start+.014,end-.014,1.075,1.331,blue,1.264,ob,(x,786,x+252,894))
            if not inside:box(P(1.18,(start+end)*.5,1.26),(.068,end-start-.008,2.01),rub,ob)
        if not lod and not inside:
            # Recessed threshold and gangway. Door leaves reveal a separate
            # modelled vestibule with handrails, card validator and step.
            center=(a+b)*.5
            width=b-a
            box(P(.629,center,.264),(1.246,width,.166),steel)
            box(P(.62,center,.359),(1.214,width-.022,.032),trim('777777'))
            box(P(1.195,center,.381),(.085,width-.022,.015),yellow)
            box(P(1.206,center,.251),(.079,width-.015,.059),silver)
            box(P(.177,center,1.43),(.054,width,2.25),trim('223443'))
            flank(1,a+.058,b-.058,1.398,2.213,glass,.214)
            for q in [a,b]:
                box(P(.719,q,1.427),(.999,.034,2.162),silver)
                box(P(.75,q,1.036),(.83,.038,1.43),steel)
                box(P(1.207,q,1.421),(.075,.056,2.181),black)
                inward=.11 if q==a else -.11
                cyl(P(.931,q+inward,.373),P(.931,q+inward,2.551),.021,yellow,n=9)
                tube([P(.465,q+inward,1.56),P(.452,q+inward,1.01),P(.521,q+inward,.947),P(.925,q+inward,.947)],.02,yellow,n=8)
            cyl(P(.513,a+.034,2.314),P(.513,b-.034,2.314),.022,yellow,n=8)
            box(P(.957,b-.113,1.219),(.128,.201,.261),black,bevel=.022)
            box(P(1.024,b-.113,1.267),(.016,.167,.076),aqua)
            box(P(1.024,b-.113,1.161),(.014,.107,.071),cream)
            box(P(1.246,(a+b)*.5,2.545),(.088,b-a+.055,.074),black,bevel=.018)
            box(P(1.252,(a+b)*.5,2.523),(.108,.417,.02),white)

def ends():
    # Rounded corners are continuous through the glass, skirts and livery.
    for front in [True,False]:
        sign=1 if front else -1
        def inset(z):
            return (.007+.105*max(0,z-1.016)) if front else .033
        def at(q):
            return q if front else length-q
        def position(x,z,out=0):
            return P(x,at(inset(z)+(x/half)**4*.109-out),z)
        xs=lin(-half,half,8 if lod else 20)
        horizon=[(.241,.322,black),(.322,.423,blue),(.423,.53,black if front else blue),(.53,.949,blue),(.949,1.06,black), (1.06,2.553,glass),(2.553,2.64,black),(2.64,2.781,blue),(2.781,2.89,cream)]
        for a,b,m in horizon:
            grid([[position(x,z) for x in xs] for z in [a,b]],'Sheet' if inside and m==glass else m,target=Y*sign)
            for s in [-1,1]:
                lines=[]
                for z in [a,b]:
                    aa=position(half*s,z);bb=P(half*s,at(.20),z)
                    lines.append(sorted([aa,bb],key=lambda v:v.y))
                grid(lines,black if a>1 and b<2.62 else m,X*s)
        for s in [-1,1]:
            if front:
                # outer lamps recessed in a carbon surround
                f=position(.916*s,.690,.015)
                box(f,(.43,.064,.288),black,bevel=.022)
                box(f+V((.008*s,.035,.093)),(.373,.024,.038),white if lod else 'Day')
                box(f+V((.174*s,.034,.021)),(.033,.024,.158),white if lod else 'Day')
                if not lod:
                    box(f+V((-.043*s,.055,-.107)),(.273,.017,.018),amber)
                    for x in [-.046,.083]:
                        pt=f+X*x*s
                        cyl(pt+Y*.025,pt+Y*.063,.064,alloy,n=13)
                        cyl(pt+Y*.053,pt+Y*.066,.044,'Day',n=12)
            else:
                f=position(1.051*s,.89,.018)
                box(f,(.242,.074,.886),black,bevel=.031)
                for j in range(4):
                    box(f+V((.0,-.059,j*.199-.296)),(.176,.042,.162),[red,cream,stop,amber][j],bevel=.013 if not lod else 0)
                box(position(.834*s,2.739,.008),(.337,.071,.07),stop)
            if not lod:
                box(position(.964*s,2.791,.012),(.157,.067,.029),amber,bevel=.008)
                box(position(.967*s,.354,.013),(.179,.037,.045),white if front else red)
        # Front and rear destination boards. Yellow plates below the badge.
        if front:
            box(P(0,.129,2.432),(2.245,.097,.447),black,bevel=.024 if not lod else 0)
            fascia(True,.078,2.095,2.247,2.615,sticker,bounds=(4,3,1019,180))
            box(P(0,.022,.666),(.853,.077,.353),black,bevel=.018 if not lod else 0)
            fascia(True,-.018,.642,.543,.761,sticker,bounds=(5,607,524,773))
            fascia(True,-.014,.531,.836,.922,sticker,bounds=(536,609,1020,770))
            if not lod:
                for s in [-1,1]:
                    a=position(.57*s,1.013,.037);b=position(.29*s,1.293,.04)
                    v.beam(a,b,.029,.031,black)
                    v.beam(position(.153*s,1.239,.053),position(.939*s,1.411,.055),.028,.023,black)
                    # mirror arm and casing
                    a=P(1.159*s,.247,2.572);b=P(1.386*s,-.029,2.438);c=b-Z*.371
                    tube([a,b,c],.035,black,n=7)
                    box(c,(.171,.207,.476),black,bevel=.048)
                    box(c-Y*.098,(.142,.018,.391),glass,bevel=.008)
        else:
            box(P(0,length-.011,2.244),(2.113,.087,.497),black,bevel=.026 if not lod else 0)
            fascia(False,length+.036,2.024,2.064,2.423,sticker,bounds=(5,4,1018,179))
            box(P(0,length-.031,1.273),(1.667,.091,.5),white,bevel=.021 if not lod else 0)
            fascia(False,length+.019,1.612,1.049,1.49,sticker,bounds=(4,402,1019,593))
            fascia(False,length+.014,.513,1.725,1.856,sticker,bounds=(536,609,1022,770))
            fascia(False,length+.043,.639,.426,.651,sticker,bounds=(5,607,525,773))
            if not lod:
                for j in range(6):
                    fascia(False,length-.027,1.57,.73+.042*j,.751+.042*j,black)
                for x in [-.75,-.615,.615,.75]:fascia(False,length-.016,.097,.482,.536,silver,x)

def build(work,low,passenger=False):
    setup(work,low,passenger)
    coachwork()
    ends()
    boarding()
    if inside:
        from coach_interior import furnish
        furnish(graphic)
    for name,mesh in v.meshes.items():mesh.emit(name)
    bpy.context.view_layer.update()
    if inside:
        from coach_interior import seat_ao
        seat_ao(bpy.data.objects['Body'])
    places=[o.matrix_world@p.co for o in bpy.context.scene.objects for p in o.data.vertices]
    size=[[min(p[i] for p in places),max(p[i] for p in places)] for i in range(3)]
    stats={o.name:sum(len(f.vertices)-2 for f in o.data.polygons) for o in bpy.context.scene.objects}
    print('RAW',size,flush=True)
    assert abs(size[2][0])<.001 and 3.18<size[2][1]<3.32
    assert size[1][1]-size[1][0]<11.22 and size[0][1]-size[0][0]<2.97
    name='haru-cabin' if inside else 'haru-low' if lod else 'haru'
    print(name,'BOUNDS',size,'TRIANGLES',sum(stats.values()),stats,flush=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(work/(name+'.blend')),compress=True)
    bpy.ops.export_scene.gltf(filepath=str(work/(name+'.glb')),export_format='GLB',export_apply=False,
        export_animations=False,export_yup=True,export_texcoords=True,export_normals=True,
        export_vertex_color='MATERIAL',export_cameras=False,export_lights=False,
        export_copyright='Teheran Blackout | Original electric city bus. Graphics use Noto Sans CJK KR.',
        export_extras=False,export_image_format='AUTO',export_materials='EXPORT')
    (work/(name+'.json')).write_text(json.dumps({'bounds':size,'triangles':stats,'axles':axes,'radius':r},indent=1))

if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('--work',type=Path,default=Path('art/vehicles'))
    cli.add_argument('--cabin-only',action='store_true')
    args=cli.parse_args(sys.argv[sys.argv.index('--')+1:])
    root=args.work.resolve()
    root.mkdir(parents=True,exist_ok=True)
    if not args.cabin_only:
        build(root,False)
        build(root,True)
    build(root,False,True)
