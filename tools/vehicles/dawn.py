"""Original street props for Seoul at first light.

blender -b -t 1 --factory-startup --python-exit-code 1 -P tools/vehicles/dawn.py -- art
node tools/vehicles/pack-dawn.mjs art public/models

Separate movable nodes, native metres. X along the street, q (glTF Z)
towards the kerb, h up. The models are all built about the origin and
the renderer installs each at a different surveyed point. Signs use
Noto Sans CJK KR, SIL OFL 1.1.
"""
import os,sys,math,random
from math import sin,cos,pi,radians,sqrt
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
import bpy
from PIL import Image,ImageFont,ImageDraw
import build_vehicles as v
from build_vehicles import P,V,X,Y,Z,O,cyl,box,grid,tube,lathe,poly,beam,oval,colour as c,metal,lin
tau=2*pi
ink=c('162333')
eclipse=c('101621')
white=c('f6f3e4')
bone=c('ebddbd')
bottle=c('154443')
jade=c('22726b')
jade2=c('3caf9f')
river=c('127b98')
blue=c('1b4e73')
navy=c('18334a')
red=c('c94331')
orange=c('e95c2b')
butter=c('ffc76b')
bread=c('d48131')
nut=c('653523')
milk=c('efe4cb')
oak=c('a9703d')
teak=c('89502e')
slate=c('4e6671')
iron=metal('677787')
tin=metal('bdc7c6')
brass=metal('d39c50')
shine=metal('f3db9b')
ash=c('94a4a2')
foliage=['1c6347','23734e','4c9854','6aa64b','6a9e45','3a8249']
A,B='Cafe','Bakehouse'

def signs(work):
    W,H=2048,1024
    img=Image.new('RGB',(W,H),'#141f28')
    pen=ImageDraw.Draw(img)
    fonts={}
    def face(text,x,y,w,h,fg,bg=None,serif=False):
        if bg:pen.rectangle((x,y,x+w,y+h),fill=bg)
        if serif not in fonts:
            name='NotoSerifCJK-Bold.ttc' if serif else 'NotoSansCJK-Bold.ttc'
            f=os.environ.get('DAWN_FONT','/usr/share/fonts/opentype/noto/'+name)
            fonts[serif]=ImageFont.truetype(f,176,index=1 if f.endswith('.ttc') else 0)
        font=fonts[serif]
        a,b,i,j=pen.textbbox((0,0),text,font=font)
        layer=Image.new('L',(i-a+2,j-b+2),0)
        ImageDraw.Draw(layer).text((1-a,1-b),text,fill=255,font=font)
        layer=layer.resize((w,h),Image.Resampling.LANCZOS)
        img.paste(fg,(x,y,x+w,y+h),layer)
    parchment='#fff4d9'; coal='#153331';sea='#185452'; brick='#c23a24';coral='#f86739'
    def badge(x,y,r,bg):
        pen.ellipse((x-r,y-r,x+r,y+r),fill=parchment)
        q=r*.61
        pen.ellipse((x-q,y-q*.94,x+q,y+q*1.06),fill=coral)
        for dz,col in [(0,bg),(.19,parchment),(.34,bg)]:
            pen.line([(x+r*j/80,y+r*(.11+dz-.14*cos(j*.043-1))) for j in range(-84,85)],fill=col,width=round(.122*r))
    # Offset each print from its neighbour to avoid mip fringes.
    pen.rectangle((0,0,1190,207),fill=sea)
    pen.line((29,184,1163,184),fill='#7faca3',width=2)
    badge(126,94,78,sea)
    face('잔 빛 커 피',253,29,500,128,parchment,serif=True)
    face('J A N B I T',833,52,287,33,parchment)
    face('COFFEE  STAND',831,112,291,25,'#a1d7b9')
    pen.rectangle((0,215,1190,433),fill=parchment)
    for j in range(3):
        x,y=106+35*j,320-10*j
        pen.ellipse((x-53,y-69,x+55,y+61),fill='#cb532a',outline=parchment,width=6)
        pen.line((x-3,y-38,x+4,y-26),fill='#f1a260',width=8)
    face('첫빛제과',279,255,488,132,brick,serif=True)
    face('THE FIRST LOAF',822,278,298,34,brick)
    face('B A K E R Y',823,333,237,27,'#863c20')
    pen.rectangle((0,443,1000,639),fill=coal)
    badge(102,536,69,coal)
    face('두 잔, 따뜻하게',230,474,684,81,parchment,serif=True)
    face('첫차와 함께 문을 엽니다   •   06 : 00',227,583,613,27,'#aad6be')
    pen.rectangle((0,650,1000,820),fill=brick)
    face('오늘 구운 빵',43,681,426,101,parchment)
    face('소금빵    식빵    크루아상',522,710,442,39,parchment)
    pen.rectangle((0,830,1000,1023),fill=sea)
    face('주문',47,871,208,100,parchment)
    face('받는 곳',536,878,357,94,parchment)
    pen.polygon([(440,899),(478,925),(440,952)],fill=coral)

    for k,base in [(0,parchment),(1,'#233637')]:
        x=1199+425*k
        fg=coal if k==0 else parchment
        accent=brick if k==0 else '#9bd4a9'
        pen.rectangle((x,0,x+416,673),fill=base)
        face('잔빛의 아침' if not k else '오늘의 커피',x+38,37,319,60,fg,serif=True)
        face('06:00  –  10:30' if not k else 'S I N G L E   O R I G I N',x+43,127,210,19,accent)
        pen.rectangle((x+37,170,x+380,172),fill=accent)
        items=[('아메리카노','3.0'),('카페라테','3.8'),('잣 크림 라테','4.5'),('보리차','2.0'),('오트 변경','0.5')] if not k else [('창가 블렌드','4.0'),('콜롬비아','4.5'),('에티오피아','5.0'),('디카페인','4.0'),('백설기','1.5')]
        for j,(what,price) in enumerate(items):
            y=207+68*j
            face(what,x+37,y,33*len(what.replace(' ','')),33,fg)
            face(price,x+309,y+2,60,28,fg)
        pen.rectangle((x+37,548,x+380,550),fill=accent)
        face('첫차 손님 · 두 잔은 한 세트' if not k else '테헤란로  |  역삼역 가는 길',x+36,589,336,25,accent)
    pen.rectangle((1011,683,2047,1024),fill='#ffa267')
    # Signed sunrise print over a fictionalised street skyline.
    pen.ellipse((1417,706,1659,948),fill='#fff389')
    rng=random.Random(617)
    for layer,col in enumerate(('#cd6c4d','#995149','#423456')):
        x=1011
        while x<2048:
            h=rng.uniform(809,921)+39*layer
            w=rng.randint(27,107)
            pen.rectangle((x,h,x+w,1024),fill=col)
            if w>47:
                for y in range(int(h)+14,1024,23):
                    for j in range(x+8,x+w-7,15):
                        if rng.random()>.6:pen.rectangle((j,y,j+6,y+6),fill='#ffd575')
            x+=w+2
    face('06:17',1042,721,159,48,parchment)
    face('서울   ·   역삼동',1050,790,211,30,parchment)
    path=work/'dawn-artwork.png'
    img.save(path,optimize=True)
    img=bpy.data.images.load(str(path))
    img.pack()
    return img

def art(obj,origin,width,height,rect,right=X,up=Z):
    p=origin
    r=right*width*.5; u=up*height*.5
    x,y,a,b=rect
    x/=2048;a/=2048;y=1-y/1024;b=1-b/1024
    poly([p-r+u,p+r+u,p+r-u,p-r-u],'Graphics',right.cross(up),obj,False,[(x,y),(a,y),(a,b),(x,b)])

def plant(obj,x,q,z,h,wide,salt=17):
    rng=random.Random(salt)
    p=P(x,q,z)
    lathe(p,Z,[(0,wide*.69),(.33*h,wide),(.36*h,wide+.009),(.39*h,wide+.009),(.39*h,wide*.81),(.34*h,wide*.81)],bone,obj,16,True)
    cyl(p+Z*h*.34,p+Z*h*.356,.88*wide,nut,obj,16)
    for j in range(23):
        a=2.3999*j
        up=.46+.1*rng.random()+.647*(j/23)**1.81
        side=.46-.405*(j/24)
        w=X*cos(a)+Y*sin(a)
        l=w.cross(Z)
        rows=[]
        for t in [0,.27,.63,.87,1]:
            m=p+w*h*side*t**1.2+Z*(h*(.328+t*(up-.32)+(.212-j*.004)*sin(t*pi*.927)))
            r=h*(.039+.03*side)*sin(max(t,.017)*3.095)**.73
            rows.append([m+l*r,m+Z*.28*r,m-l*r])
        col=foliage[rng.randint(0,5)]
        grid(rows,c(col),Z,obj)
        grid(rows,c(col),-Z,obj)

def shell(obj,w,d,base,accent):
    cafe=obj==A
    front=d*.5
    e=w*.5
    # Flat inside floor, deep foundation slab below the downhill corners.
    box(P(0,0,.015),(w-.12,d-.115,.434),ink,obj,bevel=.035)
    box(P(0,0,.259),(w-.025,d-.07,.082),base,obj,bevel=.017)
    box(P(0,0,.303),(w-.14,d-.125,.022),oak,obj)
    box(P(0,-front+.071,1.49),(w,.142,2.615),base,obj)
    for s in [-1,1]:
        box(P(s*(e-.072),0,1.458),(.144,d,2.557),base,obj)
        for j in range(int(10*d)):
            q=-front+.05+j*.10
            box(P(s*(e+.01),q,1.378),(.03,.095,2.185),[oak,teak,oak,bread,teak][j%5],obj)
        for q in [-front+.011,front-.007]:
            box(P(s*(e-.037),q,1.536),(.156,.127,2.68),base,obj,bevel=.016)
            box(P(s*(e-.043),q,.418),(.172,.146,.057),brass,obj)
        box(P(s*e,.026,1.857),(.109,1.37,.79),ink,obj,bevel=.018)
        art(obj,P(s*(e+.056),.026,1.857),1.301,.738,(1015,686,2044,1021),s*Y)
    # Cross members, roof coping, compressor and service grilles.
    box(P(0,0,2.758),(w+.137,d+.186,.191),base,obj,bevel=.022)
    box(P(0,0,2.854),(w-.128,d-.047,.036),iron,obj)
    box(P(0,0,2.887),(w+.236,d+.203,.06),accent,obj,bevel=.022)
    box(P(0,0,2.931),(w-.099,d-.081,.047),slate,obj)
    box(P(e-.871,-.41,3.06),(.933,.607,.259),ash,obj,bevel=.04)
    cyl(P(e-.871,-.41,3.171),P(e-.871,-.41,3.202),.246,ink,obj,26)
    for j in range(11):
        x=(j-5)*.044
        box(P(e-.871+x,-.41,3.212),(.009,2*sqrt(.24**2-x*x),.016),iron,obj)
    for j in range(13):box(P(e-1.263+j*.062,-.099,3.077),(.043,.013,.119),slate,obj)
    # The sign is lit from above by three goose-neck spotlights.
    h=2.685
    box(P(0,front+.094,h),(w+.021,.235,.607),ink,obj,bevel=.028)
    box(P(0,front+.23,h),(w-.127,.045,.53),base,obj,bevel=.012)
    bounds=(6,5,1185,203) if cafe else (6,219,1184,428)
    art(obj,P(0,front+.256,h),3.12 if cafe else 3.326,.511,bounds)
    for x in [-w*.291,0,w*.291]:
        tube([P(x,front+.131,2.957),P(x,front+.153,3.067),P(x,front+.194,3.122),
              P(x,front+.476,3.122),P(x,front+.502,3.084)],.018,ink,obj)
        p=P(x,front+.457,2.975);q=P(x,front+.506,3.088)
        cyl(p,q,.097,base,obj,12,.049)
        cyl(p-Z*.004,p,.086,'Light',obj,12)
    # Roll-up canvas and scalloped front valance.
    top=front+.126
    end=front+(.524 if cafe else .813)
    n=21 if cafe else 25
    for i in range(n):
        a,b=[(j/n-.5)*(w-.044) for j in (i,i+1)]
        col=base if i%2==0 else white
        if cafe:col=jade if i%2==0 else bottle
        rows=[]
        for t in [0,.22,.69,1]:
            rows.append([P(x,top+(end-top)*t,2.39-.169*t-.022*sin(t*pi)) for x in (a,b)])
        grid(rows,col,Z,obj)
        grid(rows,col,-Z,obj)
        grid([[P(a+(b-a)*u,end,2.222),P(a+(b-a)*u,end,2.139-.047*sin(pi*u))] for u in lin(0,1,7)],col,-Y,obj)
    for s in [-1,1]:
        x=s*(e-.089)
        beam(P(x,front,1.967),P(x,end,2.215),.034,.037,iron,obj)
    cyl(P(-e,end,2.204),P(e,end,2.204),.025,ink,obj,9)
    for x in [0,-1.04,1.04]:
        p=P(x,.275,2.656)
        cyl(p,p-Z*.36,.009,ink,obj,6)
        lathe(p,Z,[(-.476,.168),(-.469,.166),(-.375,.121),(-.348,.063),(-.302,.048)],brass,obj,17,True)
        oval(p-Z*.471,.101,.101,.057,'Light',obj,n=12,h=5)

def espresso(obj,x,q,h):
    def pt(a,b,z):return P(x+a,q+b,h+z)
    # A copper twin-group espresso machine with pressure gauge and steam wand.
    box(pt(0,0,.039),(.91,.492,.078),tin,obj,bevel=.022)
    box(pt(0,-.139,.253),(.865,.249,.434),red,obj,bevel=.046)
    box(pt(0,.022,.387),(.89,.473,.196),jade,obj,bevel=.041)
    box(pt(0,.262,.384),(.783,.039,.093),ink,obj,bevel=.013)
    for i in range(23):box(pt(.034*(i-11),.116,.086),(.015,.201,.009),slate,obj)
    for s in [-1,1]:
        a=s*.169
        cyl(pt(a,.165,.241),pt(a,.165,.299),.07,tin,obj,16)
        cyl(pt(a,.165,.217),pt(a,.165,.246),.058,ink,obj,16)
        cyl(pt(a,.165,.193),pt(a,.165,.238),.018,tin,obj,7)
        cyl(pt(a,.165,.239),pt(a+.181*s,.273,.232),.016,ink,obj,8)
        cyl(pt(a+.065*s,.207,.238),pt(a+.181*s,.273,.232),.021,teak,obj,8)
        tube([pt(.352*s,.196,.287),pt(.351*s,.193,.22),pt(.315*s,.183,.167),pt(.338*s,.154,.107)],.007,tin,obj,6)
        for i in range(4):
            xx=a+.042*(i-1.5)
            cyl(pt(xx,.271,.397),pt(xx,.289,.397),.013,white if i<3 else orange,obj,9)
        for j in range(3):
            xx=a+.092*(j-1)
            for k in range(2):
                u=pt(xx,.052,.49+k*.055)
                cyl(u,u+Z*.065,.036,white,obj,10,.033)
                tube([u+X*.031+Z*.051,u+X*.053+Z*.045,u+X*.053+Z*.018,u+X*.033+Z*.011],.005,white,obj,5)
    cyl(pt(0,.276,.386),pt(0,.295,.386),.058,brass,obj,20)
    cyl(pt(0,.295,.386),pt(0,.298,.386),.048,white,obj,20)
    cyl(pt(.024,.303,.416),pt(0,.303,.386),.004,ink,obj,6)
    for k in range(7):
        u=pt(.035*cos(k*.54),.3,.386+.035*sin(k*.54))
        cyl(u,u-Y*.006,.003,ink,obj,5)

def cafe():
    obj=A
    shell(obj,4.327,2.396,bottle,brass)
    # Pickup aligns to Han's cup centres at z = +1.393. The 14 mm
    # foot correction applied to player root is included in the top.
    box(P(0,1.055,.632),(4.069,.367,.75),bottle,obj)
    for i in range(48):
        x=(i-23.5)*.084
        box(P(x,1.243,.627),(.076,.036,.723),(teak,oak,oak,c('a7633d'))[i%4],obj)
    box(P(0,1.258,.293),(4.095,.052,.043),brass,obj)
    box(P(0,1.248,1.001),(4.059,.571,.067),ink,obj,bevel=.021)
    box(P(0,1.258,1.036),(4.087,.564,.037),milk,obj,bevel=.01)
    for j in range(3):
        box(P(0,1.524-j*.007,1.052),(.97,.004,.006),brass,obj)
    box(P(0,1.37,1.062),(.721,.261,.022),teak,obj,bevel=.006)
    box(P(0,1.27,.659),(1.934,.059,.421),shine,obj,bevel=.012)
    art(obj,P(0,1.303,.659),1.881,.364,(5,449,996,635))
    # Striped tile wall, walnut shelves and two printed, framed menus.
    box(P(0,-1.017,1.477),(4.147,.108,2.199),jade,obj)
    for i in range(18):
        for j in range(6):
            box(P(.223*(i-8.5),-.954,1.389+.135*j),(.219,.014,.13),[jade,bottle,c('1e665c'),jade][(i+5*j)%4],obj)
    for x0,q in ((-1.301,0),(-.605,1)):
        box(P(x0,-.868,1.84),(.659,.111,1.041),teak,obj,bevel=.021)
        art(obj,P(x0,-.808,1.84),.61,.978,(1204+q*425,6,1611+q*425,667))
    box(P(1.03,-.937,1.958),(1.651,.088,.571),oak,obj,bevel=.025)
    art(obj,P(1.03,-.888,1.958),1.582,.503,(1014,688,2040,1020))
    for h in [1.258,1.549]:
        box(P(1.013,-.816,h),(1.725,.291,.043),teak,obj)
        for i in range(8):
            x=.336+.191*i
            p=P(x,-.833,h+.022)
            if i in (0,6):
                plant(obj,x,-.835,h+.025,.301,.061,i+8)
            else:
                tin0=[milk,jade,red,bone,ash,orange,bone,white][i]
                cyl(p,p+Z*.195,.063,tin0,obj,11)
                cyl(p+Z*.183,p+Z*.201,.064,brass,obj,11)
                cyl(p+Z*.066,p+Z*.085,.064,ink,obj,11)
    box(P(0,-.727,.817),(4.02,.481,1.009),oak,obj)
    box(P(0,-.708,1.311),(4.02,.506,.044),milk,obj)
    # Workbench on the customer's left, with grinder, tamp station and jug.
    box(P(-1.659,.268,.81),(.597,1.413,1.039),teak,obj)
    box(P(-1.659,.268,1.311),(.639,1.455,.039),tin,obj)
    espresso(obj,-1.25,.763,1.055)
    p=P(-1.833,.933,1.055)
    box(p+Z*.057,(.235,.287,.11),ink,obj,bevel=.026)
    lathe(p,Z,[(.077,.083),(.317,.068),(.336,.091),(.359,.091),(.399,.077)],slate,obj,12,True)
    lathe(p,Z,[(.361,.051),(.467,.116),(.644,.119)],nut,obj,15,True)
    for i in range(3):cyl(p+Z*(.499+i*.065),p+Z*(.508+i*.065),.119,teak,obj,12)
    cyl(p+Z*.643,p+Z*.668,.128,ink,obj,15)
    # Register, screen, sign and cups.
    box(P(1.053,1.217,1.08),(.423,.237,.058),slate,obj,bevel=.019)
    cyl(P(1.053,1.217,1.092),P(1.053,1.221,1.261),.041,tin,obj,9)
    box(P(1.051,1.24,1.342),(.491,.059,.321),ink,obj,bevel=.021)
    art(obj,P(1.051,1.274,1.345),.441,.266,(515,838,976,1014))
    for i in range(3):
        p=P(-.465-.108*i,1.192,1.056)
        n=7+i*2
        cyl(p,p+Z*(.104+.012*n),.039,white,obj,12,.044)
        for j in range(n):
            h=.102+.012*j
            cyl(p+Z*h,p+Z*(h+.004),.047,bone,obj,11)
    plant(obj,1.737,1.081,1.054,.777,.156)
    # Pass-through panel and hinged A board at the west end.
    panel=P(-1.552,1.429,1.291)
    box(panel,(.548,.042,.404),ink,obj,bevel=.022)
    art(obj,panel-Y*.022,.501,.329,(17,433+20,978,632))
    for s in [-1,1]:
        x=1.003*s
        p=P(x,1.026,2.115)
        for u in [-1,1]:cyl(p+X*(u*.214),p+X*(u*.214)+Z*.402,.005,brass,obj,5)
        box(p,(.59,.047,.234),jade,obj,bevel=.019)
        art(obj,p-Y*.026,.535,.191,(20,835,346,1011) if s<0 else (523,846,968,1013))

def pastry(obj,x,q,z,kind,diced):
    p=P(x,q,z)
    if kind==0:
        # Croissant, curled flaky layers.
        for j in range(-2,3):
            b=p+X*(j*.033)+Y*(.012*j*j)+Z*(.045-.007*j*j)
            k=1-.071*j*j
            oval(b,.051*k,.059*k,.049*k,bread if j%2 else butter,obj,8,5,.92)
    elif kind==1:
        # Pullman loaf, top scoring marks cut on the bias.
        box(p+Z*.048,(.198,.148,.096),butter,obj,bevel=.024)
        for i in range(-1,2):
            oval(p+Z*.093+X*.055*i,.049,.073,.044,bread,obj,9,5,.9)
    else:
        p+=Z*.04
        oval(p,.115,.058,.043,bread if diced else nut,obj,10,5)
        for i in [-1,0,1]:
            tube([p+X*(i*.054+t*.011)+Y*t*.029+Z*(.042-.01*t*t-.005*i*i) for t in [-1.,0.,1.]],.0039,
                 butter if diced else milk,obj,5)
def bakery():
    obj=B
    shell(obj,5.353,2.73,red,white)
    box(P(0,-1.231,1.419),(5.185,.047,2.409),nut,obj)
    for x in [-2,-1,0,1,2]:
        for z in [.961,1.513,2.064]:
            box(P(x,-1.021,z),(.968,.369,.081),teak,obj)
            box(P(x,-1.117,z+.216),(.862,.114,.294),oak,obj)
            for j in range(5):
                xx=x+.161*(j-2)
                box(P(xx,-.954,z+.199),(.15,.149,.291),white if j==2 else bread,obj,bevel=.018)
                box(P(xx,-.954,z+.187),(.153,.159,.112),red if j%3==1 else bone,obj)
    # Floor cabinet with oak fronts and curved brass pulls.
    box(P(0,.831,.588),(5.058,.715,.592),teak,obj)
    for j in range(6):
        x=.828*(j-2.5)
        box(P(x,1.179,.574),(.797,.092,.513),oak,obj,bevel=.024)
        box(P(x,1.231,.573),(.71,.016,.425),teak,obj,bevel=.019)
        tube([P(x+t*.119,1.244+.043*sin(pi*(t+1)/2),.687) for t in lin(-1,1,5)],.011,brass,obj,8)
    box(P(0,.918,.899),(5.113,.805,.091),bone,obj,bevel=.019)
    for j in range(5):
        x=.887*(j-2)
        for k,z in enumerate([.959,1.267]):
            box(P(x,.927,z),(.856,.55,.044),teak,obj)
            box(P(x,.955,z+.021),(.826,.523,.029),milk,obj)
            box(P(x,1.197,z+.041),(.813,.031,.085),oak,obj)
            box(P(x,1.219,z+.049),(.169,.025,.064),white,obj)
            for t in [-.022,0,.022]:box(P(x,1.235,z+.051+t*.59),(.112,.01,.006),ink,obj)
            for col in range(3):
                kind=(k+j)%3
                pastry(obj,x+.25*(col-1),.985+(j%2)*.038,z+.034,kind,j%2)
    for i in [-1,1]:
        for xx in [2.285,1.318,.441]:
            for q in [.735,1.16]:cyl(P(i*xx,q,.902),P(i*xx,q,1.452),.016,brass,obj,8)
    box(P(0,.916,1.474),(4.653,.557,.061),teak,obj)
    box(P(0,1.044,1.581),(2.055,.034,.367),red,obj)
    art(obj,P(0,1.066,1.581),2.049,.348,(5,655,991,812))
    for s in [-1,1]:plant(obj,s*1.861,1.01,1.509,.623,.135,12+s)


    # An actual sectional shutter. The renderer moves successive blades
    # through these rails and around the hidden 103 mm drum.
    for s in [-1,1]:
        p=P(2.494*s,1.394,1.208)
        box(p,(.139,.203,1.935),iron,obj,bevel=.017)
        box(p-Y*.111,(.102,.056,1.905),tin,obj)
        box(p+X*(-s*.045)-Y*.009,(.061,.098,1.894),ink,obj)
        box(p-Y*.148-Z*.336,(.074,.045,.133),ink,obj)
        for j,col in enumerate([red,jade2]):
            d=p-Y*.182-Z*(.308+j*.06)
            cyl(d,d-Y*.01,.021,col,obj,10)
    box(P(0,1.307,2.235),(5.114,.388,.343),iron,obj,bevel=.026)
    box(P(0,1.501,2.211),(5.081,.034,.243),bone,obj,bevel=.017)
    # Local pivot of each moving element is expressed in the GLB itself.
    m='Slat'
    p=P(0,1.432,2.034)
    v.pivots[m]=p
    for z,h,d,mat in [(0,.079,.019,c('b6c6cf')),(-.036,.013,.028,c('8c999e')),(.037,.01,.021,c('dfd8c7'))]:
        box(p+Z*z,(4.882,d,h),mat,m)
    for x in [-2.271,-1.137,0,1.137,2.271]:
        cyl(p+X*x-Y*.009,p+X*x-Y*.013,.006,slate,m,6)
    m='Handle'
    p=P(0,1.432,.374)
    v.pivots[m]=p
    box(p,(4.868,.069,.102),slate,m,bevel=.01)
    for s in [-1,1]:
        u=p+X*s*.721
        tube([u+X*x-Y*z for x,z in [(-.17,0),(-.17,.095),(-.136,.112),(.136,.112),(.17,.095),(.17,0)]],.016,tin,m,9)

def plume(obj,a,b,width,colour,sweep=0,thick=.0016,normal=Z):
    f=(b-a).normalized()
    side=f.cross(normal).normalized()
    upper=[];lower=[]
    for u,k in [(0,.47),(.34,.92),(.74,1),(.925,.83),(1,.179)]:
        p=a.lerp(b,u)+normal*(sweep*sin(u*pi))
        top=p+normal*(thick*k)
        bottom=p-normal*(thick*k)
        d=side*(k*width*.5)
        upper.append([p-d,top,p+d])
        lower.append([p-d,bottom,p+d])
    grid(upper,colour,normal,obj)
    grid(lower,colour,-normal,obj)
    for j in [0,-1]:
        poly([*upper[j],lower[j][1]],colour,f*j if j else -f,obj)
def doves():
    obj='Dove'
    plum=c('586374');soft=c('9da8b8');quill=c('313c4d'); down=c('798898')
    feet=c('d4606f')
    def o(m,p,r,t,n=13,h=6,axes=(X,Y,Z)):
        oval(P(*p),*r,t,m,n,h,axes=axes)
    o(obj,(0,.024,.104),(.053,.108,.059),down,17,8)
    o(obj,(0,-.022,.106),(.052,.066,.059),plum)
    for i in range(-4,5):
        a=P(.006*i,.055,.108)
        b=P(.0123*i,.216-.0015*i*i,.082+.0008*i*i)
        plume(obj,a,b,.022,plum if i%3 else quill,.006)
        plume(obj,a.lerp(b,.833)-Z*.0005,b,.021,quill)
    # Crop with a band of iridescent contour feathers.
    rows=[]
    levels=[(-.023,.102,.043,.063),(-.042,.124,.043,.046),(-.053,.139,.039,.039),
            (-.063,.156,.031,.034),(-.067,.168,.028,.029),(-.069,.181,.026,.027),(-.07,.186,.023,.026)]
    colours=[plum,quill,c('5d4868'),c('236360'),c('126d69'),plum]
    for q,h,r,t in levels:
        rows.append([P(r*cos(a),q-t*sin(a),h) for a in lin(0,tau,17)[:-1]])
    grid(rows,lambda i,j:colours[i] if j%4 or i<2 else [quill,plum,c('855a83'),c('317976'),c('2d8981'),plum][i],obj=obj,loop=True,flip=True)
    obj='Head'
    v.pivots[obj]=P(0,-.066,.161)
    o(obj,(0,-.076,.186),(.0287,.033,.028),plum,17,9)
    o(obj,(0,-.104,.184),(.016,.016,.01),white,10,5)
    cyl(P(0,-.104,.181),P(0,-.135,.173),.0095,quill,obj,9,.0011)
    cyl(P(0,-.106,.176),P(0,-.132,.172),.006,slate,obj,7,.0017)
    for s in [-1,1]:
        e=P(s*.025,-.089,.189)
        for r,col,shift in [(.0087,ink,0),(.0079,bone,.0011),(.0067,orange,.0021),(.004,ink,.0027)]:
            a=e+X*s*shift
            cyl(a,a+s*X*.0013,r,col,obj,12)
        o(obj,(s*.0294,-.0905,.191),(.0008,.0013,.0012),white,6,3)
    obj='Feet'
    v.pivots[obj]=P(0,.016,.064)
    for s in [-1,1]:
        p=P(s*.0179,.009,.006)
        tube([p,p+P(0,.012,.022),p+P(-.004*s,-.011,.063)],.0041,feet,obj,7)
        for j in [-1,0,1,2]:
            u=p+P((j if j<2 else -.18)*.019,.02 if j==2 else -.025-.011*(j==0),-.003)
            tube([p,(p+u)*.5+Z*.0016,u],.0027,feet,obj,5)
            cyl(u,u+(u-p)*.19,.0025,slate,obj,4,.0004)

    for s,k in [(-1,'L'),(1,'R')]:
        obj='Fold'+k
        o(obj,(s*.043,.029,.124),(.021,.084,.039),soft,12,7)
        for j in range(7):
            a=P(s*(.048+.009*sin(j*.6)),-.01+j*.003,.104+.007*j)
            b=P(s*(.033+.001*j),.177-.0056*j,.095+.004*j)
            plume(obj,a,b,.017,quill if j<3 else down,.005,.002,X*s)
        for j in range(6):
            a=P(s*.047,-.034+.005*j,.136+.003*j)
            b=P(s*.057,.083-.006*j,.104+.009*j)
            plume(obj,a,b,.019,soft,.008,.002,X*s)
        for j in range(2):
            tube([P(s*.059,.038+.024*j,.152),P(s*.064,.042+.024*j,.129),P(s*.059,.082+.024*j,.098)],.0048,quill,obj,6)
        obj='Wing'+k
        p=P(s*.033,-.021,.136)
        v.pivots[obj]=p
        o(obj,(.074*s,.005,.134),(.069,.051,.016),soft,10,5)
        grid([[P(s*span,q,z),P(s*span,.5*(q+r),z+.004),P(s*span,r,z-.009)] for span,q,r,z in [
              (.042,-.03,.099,.133),(.126,-.045,.099,.136),(.178,-.043,.09,.137),
              (.235,-.024,.062,.139),(.279,-.007,.031,.14),(.293,.002,.016,.14)]],soft,Z,obj)
        grid([[P(s*span,q,z),P(s*span,.5*(q+r),z-.011),P(s*span,r,z-.009)] for span,q,r,z in [
              (.042,-.03,.099,.133),(.126,-.045,.099,.136),(.178,-.043,.09,.137),
              (.235,-.024,.062,.139),(.279,-.007,.031,.14),(.293,.002,.016,.14)]],down,-Z,obj)
        # Primary fan and trailing barred coverts.
        for j in range(10):
            a=P(s*(.067+j*.007),-.019,.14)
            b=P(s*(.128+.0198*j),.154-.005*j-.00122*j*j,.104+.005*j)
            plume(obj,a,b,.044,down if j<5 else quill,.009,.0026)
        for j in range(10):
            a=P(s*(.042+j*.015),-.032,.142)
            b=P(s*(.055+j*.019),.123-j*.008,.117+j*.003)
            plume(obj,a,b,.041,soft if j<7 else plum,.011,.0027)
        for j in range(2):
            tube([P(s*(.171+j*.018),-.045,.142),P(s*(.173+j*.023),.005,.155),P(s*(.159+j*.023),.074,.137)],.0045,quill,obj,6)
        tube([P(s*.048,-.032,.136),P(s*.081,-.047,.135),P(s*.19,-.043,.144),P(s*.277,-.008,.147)],.0075,soft,obj,7)

FO=V((0,.551,.342))
RE=V((0,-.556,.342))
AX=V((0,-.111,.299))
ST=V((0,.403,.869))
post=c('106d75')
enamel=c('21acac')
hazelnut=c('64372c')
tyre=c('20232a')
def spoke_wheel(origin,name):
    v.pivots[name]=origin
    # Double-walled 700C rim and a tan-wall, shallow tread endurance tyre.
    profile=[(-.011,.291),(-.014,.303),(-.013,.307),(-.021,.319),(-.019,.332),
             (-.012,.339),(0,.342),(.012,.339),(.019,.332),(.021,.319),(.013,.307),(.014,.303),(.011,.291),(-.011,.291)]
    rim=metal('829398')
    wall=c('c89459')
    lathe(origin,X,profile,lambda i,j:rim if i in (0,1,10,11,12) else wall if i in (2,3,8,9) else tyre,name,56)
    for s in [-1,1]:
        tube([origin+V((s*.017,.311*cos(t),.311*sin(t))) for t in lin(0,tau,40)[:-1]],.0022,white,name,4,True)
        tube([origin+V((s*.012,.291*cos(t),.291*sin(t))) for t in lin(0,tau,40)[:-1]],.0018,tin,name,4,True)
        a=origin+X*(s*.043)
        cyl(a-X*.013,a+X*.013,.025,tin,name,12)
        for i in range(14):
            ang0=(2*i+(s+1)*.5)*tau/28
            ang1=ang0+(.52 if i%2==0 else -.52)
            a=origin+V((s*.037,.023*cos(ang1),.023*sin(ang1)))
            b=origin+V((s*.006,.297*cos(ang0),.297*sin(ang0)))
            cyl(a,b,.00117,rim,name,4)
            cyl(a.lerp(b,.929),b,.0022,tin,name,4)
        # Short reflectors and a threaded valve.
        p=origin+Z*(s*.204)
        box(p,(.012,.026,.092),butter,name,bevel=.004)
        for d in [-1,1]:
            box(p+Z*.035*d,(.015,.027,.013),orange,name)
    cyl(origin-X*.059,origin+X*.059,.015,iron,name,12)
    cyl(origin-Y*.294,origin-Y*.252,.0038,tin,name,7)
    # Stamped six-arm brake rotor.
    o=origin-X*.043
    lathe(o,X,[(-.001,.063),(-.001,.078),(.001,.078),(.001,.063),(-.001,.063)],tin,name,29)
    for i in range(6):
        a=i*tau/6
        u=V((0,cos(a),sin(a)))
        t=u.cross(X)
        beam(o+u*.02,o+u*.068+t*.024,.012,.004,tin,name,X)
        cyl(o+u*.072,o+u*.072-X*.0024,.0039,iron,name,6)
    for j in range(25):
        # Raised alternating shoulder lugs.
        a=j*tau/25
        for s in [-1,1]:
            u=V((0,cos(a),sin(a)));t=u.cross(X)
            box(origin+u*.337+X*.011*s,(.012,.017,.004),tyre,name,(X,t,u))

def roadster():
    obj='Bicycle'
    spoke_wheel(FO,'Front')
    spoke_wheel(RE,'Rear')
    seat=P(0,.226,.787)
    lower=P(0,-.462,.686)
    v.pivots['Fork']=ST
    v.pivots['Crank']=AX
    # TIG-welded curved mixte frame in enamel with two pinstripes.
    cyl(AX,seat,.0219,post,obj,13,.017)
    cyl(AX-X*.053,AX+X*.053,.032,tin,obj,13)
    cyl(lower,ST,.026,enamel,obj,13)
    tube([AX,P(0,.01,.315),P(0,-.146,.347),P(0,-.26,.394),P(0,-.356,.481),lower],.029,enamel,obj,14)
    tube([P(0,.153,.502),P(0,.047,.531),P(0,-.114,.575),P(0,-.236,.629),P(0,-.417,.793)],.017,post,obj,11)
    for s in [-1,1]:
        for h,r in [(0,.004),(.006,.002)]:
            tube([P(s*.029,0,.315+h),P(s*.029,-.146,.347+h),P(s*.029,-.26,.394+h),P(s*.029,-.356,.481+h),P(s*.029,-.44,.647+h)],
                 r,white if h else butter,obj,5)
        p=RE+X*s*.061
        tube([seat-Z*.054,seat+P(s*.034,.069,-.121),p],.011,post,obj,9)
        tube([AX+X*.026*s,AX+X*.052*s-Y*.13,p],.014,post,obj,9)
        cyl(p-X*.016,p+X*.014,.012,iron,obj,8)
        # A small rear rack with a rolled courier sack.
        tube([p,P(s*.061,.687,.705),P(s*.062,.67,.727),P(s*.061,.375,.727),seat-Z*.032],.009,tin,obj,7)
        tube([p+Z*.066,P(s*.061,.465,.726)],.008,tin,obj,6)
        tube([FO+X*.059*s,FO+X*.047*s+P(0,.031,.226),lower-Z*.022],.014,enamel,'Fork',11)
        cyl(FO+X*s*.05,FO+X*s*.069,.014,tin,'Fork',8)
        for m,centre in [('Fork',FO),('Bicycle',RE)]:
            box(centre+P(-.047,.054,.063),(.037,.064,.062),slate,m,bevel=.009)
        # Separate fender arcs above each tyre.
    for m,centre,span in [('Fork',FO,(-.578,1.394)),('Bicycle',RE,(-1.342,1.791))]:
        rows=[]
        for a in lin(*span,25):
            up=V((0,-sin(a),cos(a)))
            rows.append([centre+X*x+up*r for x,r in [(-.028,.354),(-.021,.364),(0,.368),(.021,.364),(.028,.354)]])
        grid(rows,post,obj=m,flip=True)
        grid(rows,enamel,obj=m)
        for s in [-1,1]:
            v0=V((0,-sin(span[1]-.08),cos(span[1]-.08)))
            tube([centre+X*s*.057,centre+X*s*.032+v0*.36],.0032,iron,m,6)
    box(P(0,.543,.72),(.181,.366,.039),post,obj,bevel=.009)
    for i in [-1,0,1]:cyl(P(i*.047,.371,.743),P(i*.047,.71,.743),.005,tin,obj,6)
    for q in [.492,.687]:
        tube([P(-.079,q,.737),P(-.079,q,.818),P(.079,q,.818),P(.079,q,.737)],.009,nut,obj,6)
    box(P(0,.585,.781),(.156,.286,.074),butter,obj,bevel=.02)
    box(P(0,.729,.782),(.082,.008,.03),white,obj)
    # Saddle rails, wrap and adjusting bolt.
    cyl(seat-Z*.041,seat+P(0,.021,.066),.014,tin,obj,12)
    cyl(seat-Z*.041,seat+Z*.003,.023,ink,obj,10)
    for s in [-1,1]:
        tube([P(s*.053,.308,.851),P(s*.039,.241,.821),P(s*.018,.166,.846)],.006,iron,obj,7)
    oval(P(0,.247,.857),.087,.088,.026,hazelnut,obj,14,7,.84)
    oval(P(0,.171,.861),.043,.093,.019,hazelnut,obj,11,6)
    # Drivetrain. Pedal platforms remain parallel to the ground.
    for rad,tint in [(.089,iron),(.077,slate),(.026,tin)]:
        o=AX+X*.063
        lathe(o,X,[(-.003,rad*.88),(-.003,rad),(.003,rad),(.003,rad*.88),(-.003,rad*.88)],tint,'Crank',29)
    for j in range(5):
        a=j*tau/5
        u=V((0,cos(a),sin(a)))
        beam(o+u*.009,o+u*.088,.016,.007,tin,'Crank',X)
    for j in range(4):
        p=RE+X*(.036+j*.006)
        cyl(p,p+X*.004,.063-j*.008,iron,obj,14)
    for s,k in [(-1,'L'),(1,'R')]:
        p=AX+P(.063*s,0,-s*.172)
        beam(AX+X*.061*s,p,.024,.013,iron,'Crank',X)
        cyl(p,p+X*.071*s,.008,iron,'Crank',10)
        pedal='Pedal'+k
        hub=p+X*.045*s
        v.pivots[pedal]=hub
        box(hub,(.092,.076,.019),ink,pedal,bevel=.005)
        for d in [-1,1]:
            box(hub+Y*.039*d,(.071,.005,.012),butter,pedal)
            tube([AX+X*.063+Z*.088*d,RE+X*.054+Z*.044*d],.003,iron,obj)
    lathe(AX+X*.072,X,[(0,.014),(.009,.019),(.009,.013)],tin,'Crank',10,True)
    # Stem and swept bars, both brake lines actually run behind the basket.
    obj='Fork'
    cyl(ST,ST+P(0,.019,.135),.015,tin,obj,13)
    cyl(ST+P(0,.017,.129),P(0,-.473,1.024),.019,iron,obj,12)
    tube([P(a,-.473+.063*(abs(a)/.192)**1.4,1.024+.058*(abs(a)/.192)**2) for a in lin(-.192,.192,8)],.013,tin,obj,11)
    for s in [-1,1]:
        p=P(.183*s,-.416,1.079)
        tip=P(.316*s,-.384,1.087)
        cyl(p,tip,.0193,hazelnut,obj,15)
        for u in [.023,.11,.82,.947,.99]:
            b=p.lerp(tip,u)
            cyl(b,b+X*s*.004,.021,brass,obj,9)
        tube([p,p+Y*.053-Z*.018,tip-X*s*.018+Y*.059-Z*.026],.006,iron,obj,7)
        tube([p,p+V((.032*s,.059,-.018)),p+V((.044*s,.162,-.147)),
             P(.08*s,-.489,.725),P(.03*s,-.406,.716)],.003,ink,obj,5)
    # Brass bell, clapper and lever to the left of the grip.
    p=P(-.167,-.461,1.126)
    v.pivots['Bell']=p
    cyl(p-Z*.073,p,.007,iron,obj,9)
    lathe(p,Z,[(0,.037),(.004,.039),(.017,.037),(.027,.028),(.033,.015),(.034,.005)],brass,'Bell',19,True)
    cyl(p+Z*.032,p+Z*.039,.006,tin,'Bell',9)
    tube([p-X*.043,p-X*.059-Y*.029,p-X*.047-Y*.039],.004,ink,'Bell',6)
    oval(p-X*.046,.007,.007,.008,tin,'Bell',8,4)
    # Steel basket with a wood slat bottom and two bundles of newspapers.
    box(P(0,-.681,.8),(.327,.222,.021),teak,obj,bevel=.006)
    for z in [.81,.866,.928,.994]:
        d=z-.8
        a=.163+.13*d;b=.111+.09*d
        tube([P(s*a,-.681+j*b,z) for s,j in [(-1,-1),(1,-1),(1,1),(-1,1)]],.0055 if z==.994 else .003,iron,obj,6,True)
    for s in [-1,1]:
        for j in range(-5,6):cyl(P(.032*j,-.681+.113*s,.81),P(.0375*j,-.681+.129*s,.994),.0026,iron,obj,5)
        for j in range(-3,4):cyl(P(.164*s,-.681+.028*j,.81),P(.188*s,-.681+.0325*j,.994),.0026,iron,obj,5)
        beam(ST-Z*.038,P(s*.152,-.582,.799),.013,.018,tin,obj)
        cyl(P(s*.045,-.439,.664),P(s*.154,-.718,.795),.005,iron,obj,6)
        b=P(s*.076,-.676,.844)
        box(b,(.128,.204,.06),white,obj,bevel=.008)
        box(b+Z*.032,(.134,.204,.009),bone,obj)
        for j in range(6):box(b+V((.006,.081-.028*j,.039)),(.096,.006,.002),slate,obj)
        box(b+Z*.041,(.011,.206,.007),red,obj)
    cyl(P(0,-.806,.894),P(0,-.841,.894),.047,iron,obj,14)
    cyl(P(0,-.841,.894),P(0,-.845,.894),.037,'Light',obj,14)
    cyl(P(0,.745,.704),P(0,.757,.704),.032,red,'Bicycle',11)

def main():
    work=Path(sys.argv[sys.argv.index('--')+1]).resolve()
    work.mkdir(exist_ok=True,parents=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.context.scene.unit_settings.system='METRIC'
    bpy.context.scene.name='Daybreak'
    v.L=0;v.LOW=False;v.pivots={};v.meshes={};v.MATS={}
    v.make_material('Trim','ffffff',.593,.018,vertex=True)
    v.make_material('Alloy','ffffff',.36,.52,.09,vertex=True)
    v.make_material('Graphics','ffffff',.514,image=signs(work))
    v.make_material('Light','fff4da',.343,glow=('ffddae',1.26))
    cafe()
    bakery()
    doves()
    roadster()
    for name,g in v.meshes.items():
        obj=g.emit(name)
    bpy.context.view_layer.update()
    stats={o.name:sum(len(p.vertices)-2 for p in o.data.polygons) for o in bpy.context.scene.objects}
    print('TRIANGLES',sum(stats.values()),stats,flush=True)
    bpy.ops.export_scene.gltf(filepath=str(work/'dawn.glb'),export_format='GLB',export_apply=False,
        export_animations=False,export_yup=True,export_texcoords=True,export_normals=True,
        export_vertex_color='MATERIAL',export_cameras=False,export_lights=False,
        export_copyright='Teheran-ro Blackout | Original street props. Signs use Noto Sans CJK KR.',
        export_extras=False,export_image_format='AUTO',export_materials='EXPORT')

    # Lay out the source file for editing. The exported game nodes above
    # retain the separate, local pivots the renderer expects.
    for obj in list(bpy.context.scene.objects):
        if obj.name==A:delta=P(-2.76,0,0)
        elif obj.name in (B,'Slat','Handle'):delta=P(2.98,0,0)
        elif obj.name in ('Dove','Head','Feet','WingR','WingL','FoldR','FoldL'):
            delta=P(.709,3.465,0)
            if obj.name.startswith('Fold'):obj.hide_set(True)
        else:delta=P(0,3.112,0)
        obj.location+=delta
        obj['offset']=list(delta)
    bpy.ops.wm.save_as_mainfile(filepath=str(work/'dawn.blend'),compress=True)

if __name__=='__main__':main()
