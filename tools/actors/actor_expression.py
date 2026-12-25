"""Expression controls for the three close-up rigs, authored in millimetres.

All controls are independent children of Head. None are baked into the movement
clips, so the runtime can layer a directed performance over any existing action.
"""
from actor_geometry import V, Z, gauss, smooth, tint, wmix, shade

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
        jaw=max(jaw,smooth(21,8,ax))
        w=wmix(w,'FaceJaw',jaw)
    elif z<1546:
        w=wmix(w,'FaceLip',smooth(21,8,ax)*smooth(1546,1534,z))
    # Pull the corners laterally, upwards and slightly back. Fade through
    # the cheeks so a broad smile does not stretch a single ring.
    amount=smooth(1,20,ax)*smooth(42,22,ax)*gauss(z,1530,8.7)
    amount+=.17*gauss(ax,32,10)*gauss(z,1554,10)*smooth(1,14,ax)
    return wmix(w,'FaceSmileR' if x>0 else 'FaceSmileL',min(1,amount))

def split_mouth(mesh,row):
    """Split the opening only, with welded corner endpoints.

    A recessed strip closes the mouth from every view. Its top row of teeth
    recedes behind the lip when closed. It reuses the existing Skin material.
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
        t=smooth(21,10,abs(x))
        if i in (indices[0],indices[-1]):
            # The two ends share the same vertex on both sides.
            w=skin(x,1528,True)
            mesh.weights[low]=w
            high=low
        else:
            high=mesh.pt(p+Z*(.085*t),skin(x,1528,True),'ffffff',mesh.uv[low])
            mesh.verts[low]-=Z*(.085*t)
            upper[i]=high
        # Duplicating the internal colour boundaries preserves the dark
        # cavity and a short enamel edge under smooth GPU skinning.
        a=mesh.weights[high]; b=mesh.weights[low]
        f=wmix(a,b,.28); g=wmix(a,b,.78)
        enamel=smooth(16.2,9.8,abs(x))
        c=tint('552129','d9bbae',enamel)
        d=tint('491923','edcec0',enamel)
        p=mesh.verts[high].lerp(mesh.verts[low],.5)
        tooth=p+V((0,-1.94,.035*t))
        deep=p+V((0,-3.44,-.048*t))
        bands[0].append([mesh.pt(mesh.verts[high],a,shade(c,.73)),mesh.pt(tooth,f,d)])
        bands[1].append([mesh.pt(tooth,f,'41151b'),mesh.pt(deep,g,'2d1017')])
        bands[2].append([mesh.pt(deep,g,'692330'),mesh.pt(mesh.verts[low],b,'7b3138')])
    for band in bands:mesh.grid(band,False,mat='Skin')
    return upper
