"""Passenger version of Haru 217, in the same metre frame as build_bus.py.

x is measured from the gangway, q aft of the front edge, z up from
the road. No interior pieces on the ordinary distance vehicle.
"""
from math import sin,cos,pi
from build_vehicles import P, V, X,Y,Z, box,beam,grid,tube,cyl,oval,poly,colour as tone,lin
def lining(code):return tone(code,'Cabin')
def cloth(code):return tone(code,'Seat')

cream=lining('dadbcf')
ash=lining('72818a')
slate=lining('394652')
tile=lining('67737b')
iron=lining('28343b')
seal=lining('111b22')
white=lining('f0f6ef')
metal=tone('aab9b9')
yellow=lining('ffc549')
ruby=lining('db412d')
signal=lining('ff6754')
teal=lining('00aeac')
navy=lining('1a3e6b')
doors=[(.38,1.601),(4.556,5.947)]
side=[.124,.30,1.72,3.146,4.481,6.001,7.316,8.967,10.413,10.817]

def panels():
    # One shallow step to the rear axle platform. The ramp in the aisle
    # clears both tyre housings and stays level under the exit door.
    box(P(0,5.474,.281),(2.415,10.60,.179),iron,bevel=.031)
    box(P(0,3.49,.366),(2.393,6.52,.021),tile)
    for x in [-.318,.318]:
        box(P(x,3.644,.38),(.042,6.20,.006),lining('b0bcb9'))
    for i in range(2):
        q=6.04+i*.37
        height=.529+i*.144
        box(P(0,q+.193,(.375+height)*.5),(2.373,.395,height-.375),slate,bevel=.009)
        box(P(0,q+.198,height),(.917,.378,.017),ash)
        box(P(0,q+.027,height+.008),(.932,.049,.016),yellow)
    box(P(0,8.802,.585),(2.34,4.204,.438),iron)
    box(P(0,6.724,.795),(.89,.047,.046),yellow,bevel=.009)
    box(P(0,8.794,.812),(2.296,4.06,.018),tile)
    for s in [-1,1]:
        for q in [2.492,8.312]:
            # Independent sides with rounded top; the steering axle isn't
            # allowed to show through the low front vestibule.
            box(P(s*.905,q,.731),(.567,1.29,.746),slate,bevel=.099)
            box(P(s*.9,q,1.098),(.492,1.109,.041),ash,bevel=.014)
        groups=[(.177,10.732)] if s<0 else [(.18,doors[0][0]),(doors[0][1],doors[1][0]),(doors[1][1],10.746)]
        for a,b in groups:
            q=(a+b)*.5
            box(P(s*1.174,q,.868),(.103,b-a,1.02),cream)
            box(P(s*1.123,q,.497),(.02,b-a,.15),ash)
            box(P(s*1.149,q,1.367),(.145,b-a,.082),slate,bevel=.017)
            box(P(s*1.121,q,1.408),(.093,b-a-.009,.033),ash,bevel=.009)
            box(P(s*1.192,q,2.186),(.049,b-a,.043),iron)
        for q in side:
            if s>0 and any(lo<q<hi for lo,hi in doors):continue
            box(P(s*1.174,q,1.931),(.103,.071,1.094),seal,bevel=.01)
            box(P(s*1.128,q,1.935),(.038,.052,1.065),ash,bevel=.01)
        # An air duct, warm-white lamp diffusers, CCTV enclosures,
        # window vents and long cable rails with clipped joints.
        box(P(s*1.004,5.454,2.387),(.466,10.546,.19),cream,bevel=.046)
        box(P(s*.769,5.461,2.351),(.023,10.451,.049),ash)
        box(P(s*.633,5.463,2.445),(.172,10.324,.079),ash,bevel=.027)
        for i in range(7):
            q=1.287+1.412*i
            box(P(s*.632,q,2.407),(.137,1.369,.034),'Lamps',bevel=.014)
            box(P(s*.959,q,2.291),(.188,.63,.022),iron)
            for j in range(4):box(P(s*.959,q+.12*(j-1.5),2.279),(.173,.024,.01),ash)
        box(P(s*1.14,.277,1.404),(.142,.153,2.024),iron,bevel=.048)
    # Front, rear walls and wheel-side kick plates.
    box(P(0,.178,.706),(2.36,.135,.716),slate)
    box(P(0,10.744,1.063),(2.363,.179,1.06),ash)
    box(P(0,10.786,2.246),(2.313,.168,.418),cream)
    box(P(0,.267,2.344),(2.347,.193,.267),cream,bevel=.056)
    box(P(0,.346,2.23),(2.31,.093,.105),slate,bevel=.015)
    box(P(0,5.524,2.478),(1.284,10.218,.032),lining('edeedc'))
    for i in range(9):box(P(0,1.08+i*1.125,2.461),(1.142,.016,.019),metal)
    for q in [2.647,7.421]:
        box(P(0,q,2.438),(.811,1.042,.036),ash,bevel=.01)
        box(P(0,q,2.41),(.783,.982,.029),cream,bevel=.009)
        box(P(.207,q,2.387),(.043,.292,.022),ruby)

def vestibules():
    for k,(a,b) in enumerate(doors):
        q=(a+b)*.5;span=b-a
        box(P(.62,q,.307),(1.246,span,.126),ash)
        box(P(.626,q,.378),(1.221,span-.022,.026),tile)
        box(P(1.195,q,.382),(.09,span-.022,.026),yellow)
        box(P(1.206,q,.251),(.079,span-.015,.059),metal)
        for j in range(5):
            box(P(1.105-j*.037,q,.393),(.017,span-.157,.005),slate)
        for i,h in enumerate([a,b]):
            t=1 if not i else -1
            box(P(1.173,h-t*.03,1.437),(.09,.09,2.21),seal,bevel=.018)
            x=.916 if i else 1.032
            qv=h+.074*t
            cyl(P(x,qv,.389),P(x,qv,2.45),.021,yellow,n=10)
            for v in [.39,2.25]:cyl(P(x,qv,v),P(x,qv,v+.063),.032,iron,n=9)
            tube([P(.472,qv,1.343),P(.463,qv,.97),P(.514,qv,.913),P(x,qv,.913)],.021,yellow,n=8)
            cyl(P(.472,qv,.38),P(.472,qv,1.368),.019,metal,n=8)
            if (not k and i) or (k and not i):
                # Card reader has a status band, display and target pad.
                box(P(.912,qv,1.569),(.167,.214,.279),iron,bevel=.027)
                for side in [-1,1]:
                    box(P(.912+side*.086,qv,1.579),(.01,.188,.20),seal)
                    box(P(.912+side*.094,qv,1.625),(.013,.162,.059),teal)
                    p=P(.912+side*.09,qv,1.525)
                    cyl(p,p+X*side*.014,.047,white,n=13)
                    cyl(p,p+X*side*.016,.032,navy,n=11)
                box(P(.912,qv,1.709),(.065,.159,.012),'Lamps')
        cyl(P(.548,a+.034,2.213),P(.548,b-.034,2.213),.023,yellow,n=9)
        box(P(1.115,q,2.406),(.224,span+.043,.212),cream,bevel=.032)
        box(P(1.181,q,2.362),(.079,span+.051,.07),seal)
        box(P(1.246,q,2.545),(.088,span+.055,.074),seal,bevel=.018)
        box(P(1.252,q,2.523),(.109,.417,.021),'Lamps')
        box(P(.975,q,2.385),(.07,.406,.127),iron,bevel=.021)
        for h in [-.122,0,.122]:box(P(.94,q+h,2.382),(.018,.079,.059),ruby,bevel=.006)


def seat(x,q,z,cloth_key=0,facing=1,driver=False):
    """z at the cushion top. Fitted tubular support, injection-moulded
    back shell, non-flat woven panels and separate grab rail."""
    d=facing
    axes=(X,Y*d,Z)
    centre=P(x,q,z)
    def local(a,b,c):
        return centre+X*a+Y*b*d+Z*c
    fabric=[cloth('2263a0'),cloth('119b98'),cloth('c34d65'),cloth('e29731'),cloth('303b48')][cloth_key]
    stitch=[cloth('65a5da'),cloth('73dfc8'),cloth('f899a8'),cloth('ffd688'),cloth('637481')][cloth_key]
    cover=slate if driver else ash
    # Mounts are a folded sheet under the cushion, fixed either to
    # the plinth or the air suspension under the driver.
    box(local(0,0,-.101),(.425,.423,.069),cover,axes=axes,bevel=.027)
    # Fit stems vertically to the individual floor or wheel cover.
    foot_level=(.75 if driver else .491 if z<1.1 else .864 if 7<q and z<1.35 else
                .889 if z<1.30 else 1.115)
    h=max(.108,z-.112-foot_level)
    box(local(0,0,-.095-h*.5),(.184 if driver else .068,.307,h),slate,axes=axes,bevel=.012)
    box(local(0,0,-.092-h),(.304,.348,.044),iron,bevel=.011)
    box(local(0,.011,-.038),(.421,.411,.076),fabric,axes=axes,bevel=.031)
    be=.115 if not driver else .15
    toBack=V((0,-d*sin(be),cos(be)))
    front=V((0,d*cos(be),sin(be)))
    up=(X,front,toBack)
    hip=local(0,-.193,.005)
    box(hip+toBack*.29-front*.021,(.438,.078,.683),cover,axes=up,bevel=.032)
    box(hip+toBack*.29+front*.029,(.39,.074,.569),fabric,axes=up,bevel=.027)
    box(hip+toBack*.48+front*.057,(.345,.035,.044),stitch,axes=up,bevel=.015)
    # Distinct woven stripe on the seat back and separate, softly rounded bolster.
    for s in [-1,1]:
        box(hip+toBack*.268+front*.056+X*.169*s,(.046,.04,.371),stitch,axes=up,bevel=.012)
        box(local(.178*s,.041,-.004),(.031,.291,.012),stitch,bevel=.004)
        box(hip+toBack*.189-front*.063+X*.161*s,(.018,.012,.354),slate,axes=up)
    if driver:
        for s in [-1,1]:
            cyl(local(.102*s,-.263,.61),local(.102*s,-.28,.752),.012,metal,n=8)
        box(local(0,-.279,.803),(.322,.128,.215),fabric,axes=up,bevel=.052)
        return
    hoop=[(a,c) for a,c in [(-.16,.566),(-.16,.681),(-.139,.711),(-.107,.728),(.109,.728),(.139,.708),(.16,.679),(.16,.566)]]
    tube([hip+X*a+toBack*c-front*.015 for a,c in hoop],.0175,yellow,n=7)
    # Recessed handhold on the back. Keep clear of the next passenger's knees.
    box(hip+toBack*.436-front*.061,(.268,.021,.055),slate,axes=up,bevel=.008)
    box(hip+toBack*.441-front*.075,(.217,.019,.013),metal,axes=up)

def seats():
    for s in [-1,1]:
        # Wheel-top seats over the front hubs face the aisle through
        # backward and forward pairs. Lower priority seats stay at kerb level.
        box(P(s*.895,2.518,1.102),(.494,.876,.053),slate,bevel=.019)
        seat(s*.887,2.903,1.373,3,-1)
        # Trailing foot ledge reaches the shoe, leaving the space below
        # open for the boots of the passenger on the lower seat.
        box(P(s*.873,3.287,.866),(.466,.438,.054),ash,bevel=.018)
        box(P(s*.873,3.304,.894),(.408,.378,.009),iron)
        box(P(s*.873,3.505,.881),(.461,.022,.031),yellow,bevel=.009)
        for i in range(4):
            box(P(s*.873,3.19+i*.067,.898),(.382,.011,.003),slate)
        seat(s*.887,2.126,1.373,0)
        box(P(.89*s,4.043,.43),(.484,.653,.128),ash,bevel=.021)
        seat(.897*s,4.043,.879,2 if s<0 else 1)
        box(P(s*.435,6.637,.742),(.421,.276,.157),slate,bevel=.012)
        for q in [7.181,7.903,8.625,9.35,10.186]:
            for x in [.435,.903]:
                over=x>.59 and 7.75<=q<=8.82
                h=1.36 if over else 1.323
                if not over:box(P(x*s,q,.841),(.437,.49,.084),slate,bevel=.01)
                seat(s*x,q,h,0 if q>7.5 else 1)
        box(P(s*.899,6.495,.721),(.537,.78,.342),slate,bevel=.012)
        seat(s*.895,6.481,1.273,3,1)
    # Accessible bay opposite the centre exit, with two fold-up cushions.
    for q in [4.98,5.61]:
        box(P(-1.082,q,.987),(.095,.521,.889),slate,bevel=.037)
        box(P(-1.021,q,1.176),(.088,.439,.404),cloth('337080'),bevel=.029)
        box(P(-.926,q,.891),(.092,.419,.36),cloth('338b9a'),bevel=.035)
        cyl(P(-.977,q-.231,.733),P(-.977,q+.231,.733),.027,metal,n=8)
    tube([P(-.62,4.682,.391),P(-.62,4.682,1.045),P(-.68,4.682,1.125),P(-1.118,4.682,1.128)],.028,yellow,n=9)
    box(P(-.886,5.244,.387),(.035,1.134,.01),yellow)
    box(P(-.303,5.244,.387),(.035,1.134,.01),yellow)
    for q in [4.684,5.80]:box(P(-.598,q,.387),(.61,.029,.01),yellow)

def handrails():
    for s in [-1,1]:
        x=s*.495
        centre=P(x,.885,2.303)
        cyl(centre,P(x,10.382,2.303),.022,yellow,n=12)
        for q in [1.713,3.136,4.489,5.988,7.325,9.02,10.22]:
            cyl(P(x,q,2.315),P(x,q,2.474),.022,metal,n=8)
            cyl(P(x,q,2.429),P(x,q,2.464),.044,iron,n=9)
            cyl(P(x,q-.042,2.303),P(x,q+.041,2.303),.03,iron,n=9)
        for q in [1.695,3.16,4.423,5.992,6.878]:
            # Rail feet stand inboard of front/rear hubs, away from the
            # swept volume of the door leaves.
            cyl(P(x,q,.386),P(x,q,2.314),.02,yellow,n=9)
            short=.390 if q<5.99 else .812
            cyl(P(x,q,short),P(x,q,short+.055),.037,iron,n=8)
            cyl(P(x,q,1.605),P(x,q,1.643),.023,iron,n=8)
            if q in [3.16,4.423,5.992,6.878]:
                # Sealed request buttons with raised centre and contrasting edge.
                box(P(x,q,1.389),(.07,.093,.159),seal,bevel=.023)
                pt=P(x-s*.032,q,1.394)
                cyl(pt,pt-X*.014*s,.037,white,n=11)
                cyl(pt-X*.013*s,pt-X*.022*s,.028,ruby,n=11)
        for i,q in enumerate([1.19,2.002,2.439,2.862,3.316,4.021,4.81,5.187,5.602,6.239,6.642]):
            drop=.177 if i%3 or q>5.99 else .245
            c=P(x,q,2.294)
            box(c,(.061,.073,.068),iron,bevel=.008)
            box(c-Z*drop*.5,(.014,.047,drop),slate)
            box(c-Z*drop,(.047,.067,.052),iron,bevel=.011)
            ring=c-Z*(drop+.011)
            tube([ring+y*Y-h*Z for y,h in [(0,0),(-.033,.011),(-.093,.121),(-.082,.146),(-.061,.154),(.062,.154),(.086,.143),(.091,.123),(.031,.009)]],
                .013,cream if i%4 else yellow,n=7,closed=True)


def operator():
    c=-.635
    box(P(-.616,1.028,.428),(1.035,1.527,.112),slate,bevel=.024)
    box(P(c,1.214,.624),(.51,.479,.271),iron,bevel=.023)
    seat(c,1.215,1.013,4,driver=True)
    # 217's tall console has a forward slope under the windshield.
    box(P(-.536,.38,.877),(1.201,.394,.482),slate,bevel=.056)
    box(P(-.549,.466,1.096),(1.206,.563,.161),iron,bevel=.046)
    box(P(-.559,.452,1.187),(1.117,.271,.081),seal,bevel=.034)
    box(P(-.541,.678,1.125),(.926,.158,.214),slate,bevel=.027)
    box(P(-.647,.759,1.146),(.421,.018,.118),seal)
    # The two side clocks sit on the inward-facing surface.
    for s in [-1,1]:
        p=P(-.647+.134*s,.768,1.146)
        cyl(p,p-Y*.009,.051,metal,n=18)
        cyl(p-Y*.008,p-Y*.012,.044,navy,n=18)
        beam(p-Y*.015,p-Y*.015+X*.019*s+Z*.023,.007,.007,signal)
    for i in range(4):
        box(P(-.639,.769,1.118+i*.018),(.07+i*.014,.011,.007),teal)
        box(P(-.241+i*.036,.76,1.097),(.023,.021,.056),ruby if i==3 else seal,bevel=.004)
    # Reinforced steering column and shallow wheel. Independent location
    # of each spoke preserves wheel centre as viewed from the front step.
    hub=P(c,.798,1.319)
    az=V((0,-.494,.869)).normalized()
    by=az.cross(X)
    cyl(P(c,.681,.916),hub,.051,iron,n=14)
    cyl(hub-az*.051,hub,.103,ash,n=18)
    cyl(hub-az*.019,hub+az*.029,.092,seal,n=19)
    cyl(hub+az*.029,hub+az*.033,.027,metal,n=12)
    tube([hub+(X*cos(a)+by*sin(a))*.222 for a in lin(0,2*pi,32)[:-1]],.019,seal,n=8,closed=True)
    for i in [-1,1]:
        beam(hub,hub+.215*X*i,.047,.029,iron)
        beam(hub-.056*by+.022*X*i,hub-.206*by+.059*X*i,.039,.029,iron)
        box(P(c+.105*i,.652,.562),(.093,.113,.049),seal,bevel=.012)
    box(P(-1.061,.927,.978),(.139,.71,.125),iron,bevel=.013)
    for i in range(7):box(P(-1.058,.703+i*.048,1.045),(.088,.026,.015),ash if i else signal)
    # Clear sneeze guard, framed side gate and a slim rear partition.
    for q in [.553,1.707]:
        cyl(P(-.117,q,.42),P(-.117,q,2.453),.025,slate,n=10)
    box(P(-.117,1.131,.788),(.047,1.116,.675),ash,bevel=.018)
    for z in [1.135,2.129]:box(P(-.117,1.129,z),(.051,1.175,.041),seal,bevel=.011)
    poly([P(-.117,q,z) for q,z in [(.55,1.14),(1.71,1.14),(1.71,2.13),(.55,2.13)]],'Sheet',X)
    box(P(-.625,1.699,1.016),(1.016,.06,.945),ash,bevel=.021)
    box(P(-.614,1.694,2.141),(1.013,.06,.058),metal)
    poly([P(x,1.699,z) for x,z in [(-1.15,1.47),(-.118,1.47),(-.118,2.13),(-1.15,2.13)]],'Sheet',-Y)
    # Passenger information display and a curved stop-request light.
    box(P(.056,1.759,2.182),(1.212,.126,.342),seal,bevel=.047)
    box(P(.055,1.824,2.185),(1.141,.019,.278),iron,bevel=.006)
    for x in [-.383,.397]:
        cyl(P(x,1.741,2.321),P(x,1.741,2.459),.023,metal,n=8)
    box(P(.043,1.829,2.012),(.372,.02,.049),ruby,bevel=.009)

def safety(graphic):
    # Stickers are placed against the mouldings, in the passenger's
    # coordinate frame. Direction is the outward normal of the sign.
    def plaque(point,right,w,h,bounds):
        pts=[point+right*(a*w*.5)+Z*(b*h*.5) for a,b in [(-1,1),(1,1),(1,-1),(-1,-1)]]
        graphic(pts,right.cross(Z),bounds)
    # Bulkhead placards and a bracket mounted extinguisher in the
    # dead space in front of the left wheel cover.
    plaque(P(-.803,1.733,1.09),X,.537,.267,(1029,218,1540,468))
    plaque(P(-.372,1.734,1.269),X,.205,.092,(1029,489,1263,588))
    c=P(-.378,1.848,.405)
    cyl(c,c+Z*.487,.079,ruby,n=16)
    cyl(c+Z*.486,c+Z*.546,.044,ruby,n=12)
    cyl(c+Z*.501,c+Z*.57,.023,metal,n=10)
    for z in [.03,.447]:
        cyl(c+Z*z,c+Z*(z+.035),.085,iron,n=13)
        box(c+Z*z+Y*.073,(.185,.081,.047),iron,bevel=.009)
    box(c+Z*.573-X*.041,(.155,.041,.021),seal,bevel=.007)
    box(c+Z*.614-X*.039,(.163,.038,.019),ruby,bevel=.007)
    box(c+Z*.244-Y*.077,(.084,.009,.171),white,bevel=.003)
    box(c+Z*.306-Y*.082,(.088,.008,.027),teal)
    tube([c+Z*.556,c+X*.064+Z*.539,c+X*.105+Z*.478,c+X*.115+Z*.197],
         .012,iron,n=8)
    gauge=c+Z*.54-Y*.043
    cyl(gauge,gauge-Y*.026,.026,white,n=9)
    cyl(gauge-Y*.026,gauge-Y*.028,.016,teal,n=9)
    for k,(a,b) in enumerate(doors):
        q=b-.074 if not k else a+.074
        # The two display bezels face the gangway and the open door.
        for s in [-1,1]:
            x=.912+s*.102
            plaque(P(x,q,1.625),s*Y,.152,.055,(1619+k*219,489,1817+k*219,587))
    for s in [-1,1]:
        # Local posters on the lower panel and in the accessible zone.
        q=3.631
        box(P(s*1.101,q,1.071),(.032,.514,.435),ash,bevel=.018)
        plaque(P(s*1.083,q,1.071),-s*Y,.475,.395,
               (1029,609,1521,1018) if s<0 else (1545,609,2041,1018))
        for i,q in enumerate([2.54,4.012,6.716,9.188]):
            # Window notice printed on an opaque spot-white layer.
            label=(1556,219,2043,469) if i<2 else (1029,219,1540,469)
            plaque(P(s*1.112,q,1.544),-s*Y,.305,.149,label)
        for i,q in enumerate([4.481,8.967]):
            # Recessed hammer with two steel tips and retention strap.
            box(P(s*1.104,q,1.875),(.055,.082,.285),iron,bevel=.012)
            c=P(s*1.061,q,1.757)
            cyl(c,c+Z*.201,.018,signal,n=9)
            cyl(c+Z*.014,c+Z*.037,.023,ruby,n=9)
            cyl(c+Z*.082,c+Z*.107,.022,yellow,n=8)
            h=c+Z*.183
            cyl(h-Y*.049,h+Y*.049,.023,ruby,n=9)
            cyl(h-Y*.061,h+Y*.061,.014,metal,n=8)
            plaque(P(s*1.067,q,2.049),-s*Y,.201,.063,(1282,490,1601,587))
    # Route diagrams on the long cable ducts, at head height.
    for q in [2.916,5.25,7.765,9.37]:
        box(P(-.789,q,2.257),(.059,1.236,.244),ash,bevel=.012)
        plaque(P(-.756,q,2.257),Y,1.204,.221,(1029,4,2042,197))
    box(P(.962,5.25,2.201),(.038,.733,.169),ash,bevel=.014)
    plaque(P(.939,5.25,2.201),-Y,.71,.159,(516,789,1019,892))

def furnish(graphic):
    panels()
    vestibules()
    operator()
    seats()
    handrails()
    safety(graphic)


def seat_ao(body):
    """Store short-range corner shading in the existing trim colours.
    Ignore glass, signage and moving leaves. Cosine-weighted directions
    sample a physical 38 cm hemisphere around each seat/lining vertex."""
    from mathutils.bvhtree import BVHTree
    from math import sqrt
    m=body.data
    names=[mat.name for mat in m.materials]
    attr=m.color_attributes['Tint']
    faces=[tuple(face.vertices) for face in m.polygons if names[face.material_index] not in
           ('Window','Sheet','Graphics','Lamps')]
    verts=[v.co.copy() for v in m.vertices]
    bvh=BVHTree.FromPolygons(verts,faces)
    probes=[]
    samples=18
    for i in range(samples):
        phi=i*2.39996323
        a=(i+.35)/samples
        probes.append(V((sqrt(a)*cos(phi),sqrt(a)*sin(phi),sqrt(1-a))))
    memo={}
    values=[]
    for face in m.polygons:
        kind=names[face.material_index]
        if kind not in ('Cabin','Seat'):continue
        for i in face.loop_indices:
            idx=m.loops[i].vertex_index
            n=m.corner_normals[i].vector.normalized()
            key=(idx,round(n.x*16),round(n.y*16),round(n.z*16))
            if key not in memo:
                p=verts[idx]+n*.0025
                frame=Z.rotation_difference(n)
                occ=0
                for d in probes:
                    direction=frame@d
                    _,normal,_,l=bvh.ray_cast(p,direction,.38)
                    if l is not None and normal.dot(direction)<.025:
                        occ+=1-l/.38
                memo[key]=.995-.65*occ/samples
            shade=memo[key]
            c=attr.data[i]
            a,b,d,f=c.color
            c.color=(a*shade,b*shade,d*min(1,shade+.04*(1-shade)),f)
            values.append(shade)
    print('Cushion AO',len(memo),min(values),sum(values)/len(values),max(values),flush=True)
