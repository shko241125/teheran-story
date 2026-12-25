"""Expression controls for the close-up rigs, authored in millimetres.

All controls are independent children of Head. None are baked into the movement
clips, so the runtime can layer a directed performance over any existing action.
"""
from actor_geometry import V, Z, gauss, smooth, tint, wmix, shade, cos, sin

def rig(table):
    # A separate table prevents the body animation baker from keying controls.
    origins={
        'FaceJaw':(0,6,1549), 'FaceLip':(0,81,1532),
        'FaceSmileR':(20,75,1530), 'FaceSmileL':(-20,75,1530),
        'FaceBrowR':(31,70,1604), 'FaceBrowL':(-31,70,1604),
        'FaceLids':(0,67,1586), 'FaceGaze':(0,68,1590)
    }
    return {**table, **{key:(V(p),V(p)+Z*5,'Head') for key,p in origins.items()}}

def brow(x,z):
    weight=smooth(2,16,abs(x))*smooth(62,43,abs(x))*smooth(1596,1603,z)*smooth(1625,1610,z)
    return wmix('Head','FaceBrowR' if x>0 else 'FaceBrowL',weight)

def skin(x,z,upper=False):
    if z>=1596:return brow(x,z)
    ax=abs(x)
    w='Head'
    if z<1528 or z==1528 and not upper:
        # A rotating mandibular hinge pulls the chin and lower lip together.
        jaw=smooth(51,22,ax)*smooth(1541,1512,z)
        jaw=max(jaw,smooth(23,12,ax))
        w=wmix(w,'FaceJaw',jaw)
    elif z<1546:
        w=wmix(w,'FaceLip',smooth(23,11,ax)*smooth(1546,1534,z))
    # Pull the corners laterally, upwards and slightly back. Fade through
    # the cheeks so a broad smile does not stretch a single ring.
    amount=smooth(3,22,ax)*smooth(44,21,ax)*gauss(z,1531,10.8)
    amount+=.17*gauss(ax,32,10)*gauss(z,1554,10)*smooth(1,14,ax)
    return wmix(w,'FaceSmileR' if x>0 else 'FaceSmileL',min(1,amount))

def split_mouth(mesh,row,profile,seam,isol=False):
    """Split the opening only, with welded corner endpoints.

    A folding cavity follows the rim of the aperture. The teeth remain
    fixed to the maxilla as the jaw opens. All surfaces reuse Skin.
    """
    upper=row.copy()
    n=len(row)
    # Circular ring starts on the centreline and winds around the cranium.
    indices=[k%n for k in range(-n//4,n//4+1)
             if abs(mesh.verts[row[k%n]].x)<22 and mesh.verts[row[k%n]].y>50]
    bands=[[],[],[]]
    for i in indices:
        low=row[i]
        p=mesh.verts[low]
        x=p.x
        t=smooth(21,5,abs(x))
        if i in (indices[0],indices[-1]):
            # The two ends share the same vertex on both sides.
            w=skin(x,1528,True)
            mesh.weights[low]=w
            high=low
        else:
            gap=(.012 if isol else .085)*t
            high=mesh.pt(p+Z*gap,skin(x,1528,True),'ffffff',mesh.uv[low])
            mesh.verts[low]-=Z*gap
            upper[i]=high
        a=mesh.weights[high]; b=mesh.weights[low]
        f=wmix(a,b,.14); g=wmix(a,b,.76)
        p=mesh.verts[high].lerp(mesh.verts[low],.5)
        deep=p+V((0,-5.81,.071*t))
        tongue=p+V((0,-4.6,-.049*t))
        hue=tint('491e22','a7424b',smooth(13,3,abs(x)))
        bands[0].append([mesh.pt(mesh.verts[high],a,'71303a'),mesh.pt(deep,f,'331119')])
        bands[1].append([mesh.pt(deep,f,'260f18'),mesh.pt(tongue,g,'44121a')])
        bands[2].append([mesh.pt(tongue,g,hue),mesh.pt(mesh.verts[low],b,'752d3a')])
    for band in bands:mesh.grid(band,False,mat='Skin')
    # Four incisors and the visible edges of two canines. Individual
    # rounded crowns nest behind the lip, with the arc following the face.
    for side in (-1,1):
        for start,end,height in ((.036,6.46,2.12),(6.52,11.72,1.76),(11.79,15.72,1.45)):
            tooth=[]
            for phase in (-1,-.71,0,.71,1):
                x=side*(start+(phase+1)*.5*(end-start))
                z=1528.29-.0018*x*x+(.41 if isol else 0)
                y=profile(x,seam(x))-2.18-.16*phase*phase
                tooth.append([mesh.pt((x,y-.28,z-height+.325*phase**4),'Head',shade('c2aba0' if isol else 'ecd7c3',1-.13*phase**4)),
                              mesh.pt((x,y,z-.67),'Head',shade('d4bca8' if isol else 'e7cfbb',1-.09*phase**4)),
                              mesh.pt((x,y-.39,z+2.2),'Head','8d5a52')])
            mesh.grid(tooth,False,flip=side>0,mat='Skin')
    return upper

def neck(mesh,weights,base):
    """Shadow below the mandible, and paired tendons towards the clavicles."""
    def colour(p,a,k):
        front=cos(a)
        # A warm occlusion gradient survives diffuse-only street lighting.
        under=smooth(1451,1496,p.z)
        tone=.85+.104*front-.16*under+.032*gauss(p.z,1462,9)
        return tint(shade(base,tone),'985c4c',.22*under)
    def muscles(p,a,k):
        side=abs(sin(a));front=smooth(.01,.48,cos(a))
        path=.32+.53*smooth(1420,1502,p.z)
        curve=2.8*gauss(side,path,.108)-1.12*gauss(side,path-.23,.13)
        curve+=1.25*gauss(side,0,.17)*gauss(p.z,1464,11)
        return p+V((sin(a),cos(a),0))*(curve*front)
    mesh.loft([(1377,0,-5,83,65),(1414,0,-4,68,59),(1438,0,-4,54,49),
               (1453,0,-4,48,45),(1471,0,-4,45,43),(1488,0,-3,45,42),
               (1503,0,-1,47,44),(1524,0,2,49,45),(1547,0,6,52,45)],
              20,weights,colour,'Skin',deform=muscles)
