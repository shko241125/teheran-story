"""Isol's new portrait surface. +Y forward, +Z up, in millimetres.
The animation interface uses a fixed oral pivot and eyelid travel. All
sections, including the underside of the jaw, belong to one skin.
"""
from actor_geometry import sin, cos, pi, radians, gauss, smooth, curve, lerp, shade, series, wmix
from math import sqrt
from functools import lru_cache
import actor_expression as expression
from han_form import data

land=data['landmarks']
# Derive a tapered jaw from the measured lateral sections. The canonical
# landmarks set relative widths, not an identity or a body ideal.
chin_ratio=land['chin']/land['cheek']
jaw_ratio=land['jaw']/land['cheek']
def width(z):
    return curve(data['jaw'],z)[0]

# Height, half-width, side depth, back, front, mental pad projection,
# angular falloff. The under-chin shadow rises towards the ears.
FACE=[
 (1376,80,-9,-67,48,0,2),(1414,55,-8,-59,42,0,2),
 (1431,45,-8,-52,36,0,2),(1446,39,-8,-47,33,0,2),
 (1460,35.8,-8,-45,31,0,2),(1474,34.3,-8,-44,30.5,0,2),
 (1484,34.1,-7.8,-44.4,30.8,0,2),(1489,34.4,-7.5,-45,33,1.4,4),
 (1491,34.7,-7.2,-45.2,36.4,4.3,6),(1493,35,-6.9,-45.5,42,9,7),
 (1495,35.4,-6.6,-46,54,19,7.6),(1497,36,-5.6,-46.4,61.6,25,7.4),
 (1500,36.8,-3,-47,67,26,6.5),(1505,38.7,.1,-48.2,70.5,21,5.4),
 (1510,41,3.5,-49.4,71.62,15.2,4.1),(1516,66*chin_ratio,6.3,-51,72.2,10.8,3.4),
 (1525,width(1525)*.824,9.12,-53.6,74,6.1,2.83),
 (1533,67.9*jaw_ratio,10.15,-56.2,75.2,3.8,2.6),
 (1545,width(1545)*.874,9.18,-62.6,75.58,1.69,2.23),
 (1556,63.6,6.9,-68,74.8,0,2),(1569,66.7,2,-74,73.9,0,2),
 (1581,67.7,-2.4,-80,72,0,2),(1594,67.4,-5.6,-83,71.2,0,2),
 (1607,67.1,-5.8,-84.6,73.7,0,2),(1623,66.8,-6.1,-84.2,74,0,2),
 (1641,63.4,-6.8,-80.2,68.5,0,2),(1657,56.4,-6.9,-72.6,58,0,2),
 (1672,44.3,-7.7,-59.4,43.6,0,2),(1686,27,-9.6,-40,23,0,2),
 (1692,9,-10,-21,1,0,2)]

@lru_cache(maxsize=4096)
def section(z):
    return curve(FACE,z)

def mouth_seam(x,cosine=cos):
    # Asymmetric commissures with two dips beneath the philtrum.
    return 1528+.49*cosine(.29*x)+1.04*(abs(x)/21)**3+.018*x

def relief(x,z):
    a=abs(x)
    def patch(u,v,w,h):return gauss(a,u,w)*gauss(z,v,h)
    # Cheek apex and orbital floor.
    y=6.3*patch(34,1568,17,14.3)+1.6*patch(28,1553,15,19)
    y-=3.08*patch(30,1590,13.6,6.5)+1.3*patch(51,1594,10,12)
    y+=1.18*patch(31,1582,12,2.58)+1.65*patch(31,1605,17,6)
    y-=.62*patch(30,1578,12,2)+1.08*patch(45,1540,12,14)
    # Narrow radix, continuous bridge, rounded lobule and separate alae.
    w=land['nose']*.18
    y+=11.3*patch(0,1573,w,16.7)+11.15*patch(0,1559,6.81,6.2)
    y+=6.73*patch(10.3,1555,4,4.1)+3.16*patch(0,1551,2.32,3.68)
    y-=3.17*patch(8,1552.6,2.52,1.64)+1.67*patch(15,1553,2.24,5.1)
    y+=.95*patch(3.7,1543,1.8,5.3)-.63*patch(0,1543,1.96,4.1)
    # Keep the jaw hinge and mouth opening independent of the chin.
    d=z-mouth_seam(x)
    y+=3.04*patch(0,1531,15.6,11.2)
    y+=3.86*gauss(a,5.2,7.24)*gauss(d,3.5,2.87)
    y+=4.68*gauss(a,4.1,8.85)*gauss(d,-3.4,2.9)
    y-=1.63*gauss(a,0,13.5)*gauss(d,.23,1.28)+1.75*patch(21,1529,3.6,3.8)
    y+=1.88*patch(0,1507,11,6.3)-1.82*patch(0,1517,10,2.86)
    return y+.47*gauss(x,-32,12)*gauss(z,1568,13)

def front(x,z):
    w,mid,back,peak,pad,k=section(z)
    c=sqrt(max(0,1-(x/w)**2))
    base=mid+(peak-mid-pad)*c**(.97-.27*smooth(1500,1550,z))+pad*c**k
    return base+relief(x,z)*smooth(.04,.6,c)*smooth(1497,1507,z)

def face_mesh(m,atlas,seam):
    # Each row has an adaptive angular grid. The small stations surrounding
    # the mouth share their centre points with the lip cavity.
    levels=[1376,1414,1431,1437,1442,1446,1452,1460,1467,1474,1479,1484,1487,1489,
            1491,1492,1493,1494,1495,1496,1497,1498.5,1500,1502,1504,1506,1509,1512,
            1515,1517,1519,1520.5,1522,1523.5,1525,1526,1527,1528,1529,1530,1531,1532,
            1533,1534,1535.5,1537,1539,1541,1543,1545,1547,1549,1550,1551,1552,1553,1554,
            1555,1556,1557,1558.5,1560,1562,1564,1566,1569,1572,1575,1577,1579,1581,1583,
            1585,1587,1589,1591,1593,1595,1597,1599,1602,1605,1608,1612,1617,1623,1631,
            1641,1650,1657,1665,1672,1679,1686,1692]
    rows=[]
    for z in levels:
        if 1517<=z<=1541:
            degrees=list(range(0,29,2))+[32,37,43,49,55,62,69,76,83,90]
        elif 1541<z<1566:
            degrees=list(range(0,19))+[21,24,27,31,36,42,48,54,60,67,74,82,90]
        elif 1566<=z<=1605:
            degrees=list(range(0,49,2))+[52,57,63,70,77,84,90]
        else:
            degrees=list(range(0,91,5 if 1485<=z<=1516 else 6))
        degrees.extend([102,119,138,158])
        degrees+=[180]+[360-v for v in degrees[:0:-1]]
        w,mid,back,*_=section(z)
        row=[]
        for angle in degrees:
            theta=radians(angle)
            c=cos(theta);a=abs((theta+pi)%(2*pi)-pi)
            x=w*sin(theta)
            h=z
            if c>0 and abs(z-1528)<10:
                h+=(seam(x)-1528)*smooth(25,20,abs(x))*smooth(10,2,abs(z-1528))
            y=front(x,h) if c>1.e-6 else mid+(mid-back)*c
            tendon=gauss(a,.38+1.06*smooth(1411,1547,z),.14)*smooth(1525,1491,z)
            y+=c*(1.76*tendon-1.64*gauss(a,0,.24)*gauss(z,1438,13))
            x+=sin(theta)*1.76*tendon
            core=series(z,[(1380,'Chest'),(1460,'Neck'),(1529,'Head')])
            skin=expression.skin(x,z) if c>0 else 'Head'
            bone=wmix(core,skin,smooth(1483,1495,z)*smooth(.04,.89,c))
            tone=.88+.12*smooth(-.6,.3,c)-.185*gauss(z,1489+37*sin(theta)**2,11)*smooth(-.3,.4,c)
            v=lerp(1482,h,smooth(1481,1499,z)*smooth(-.49,0,c))
            row.append(m.pt((x,y,h),bone,shade('ffffff',tone),atlas(x,v)))
        upper=expression.split_mouth(m,row,front,seam,True) if z==1528 else row
        rows.append((degrees+[360],row+[row[0]],upper+[upper[0]]))
    m.poly(rows[0][1][:-1],'Portrait',False,False)
    m.poly(rows[-1][1][:-1],'Portrait',True,False)
    for (low,_,a),(high,b,_) in zip(rows,rows[1:]):
        i=j=0
        while i<len(a)-1 or j<len(b)-1:
            u=low[i+1] if i+1<len(a) else 361
            v=high[j+1] if j+1<len(b) else 361
            patch=[a[i],b[j]]
            if v<=u:
                j+=1
                patch.append(b[j])
            if u<=v:
                i+=1
                patch.append(a[i])
            m.poly(patch,'Portrait')


def fringe(m,swept):
    """Asymmetric airy fringe. Two fans grow from the crown. Outer
    ribbons leave the forehead and taper beside the cheekbones."""
    import numpy as np

    rng=np.random.default_rng(134)
    for side in (-1,1):
        for j in range(13):
            u=j/12
            edge=smooth(.48,1,u)
            spread=u**.68+.033*sin(2.2*j)
            angle=-.143+side*(.037+(.64 if side<0 else .855)*spread)
            end=-9+side*((52 if side<0 else 65)*spread+7.4+1.64*sin(j*2.2))
            z0=1612+10*sin(4.2*j)+rng.uniform(-6,6)-edge*(74+18*cos(j))
            width=.83+1.7*edge+1.94*(.5+.5*cos(j*2.85))
            rows=[]
            # Trace the very same parametric patch as the scalp. Start
            # beneath the cap and peel away at different crown latitudes.
            for i,t in enumerate((.24,.16,.092,.044,.014,0)):
                a=angle-side*(.058+.26*spread)*(t/.24)**.82
                radius=(-2.7,-.2,.85,1.97,3.44,4.38)[i]+.51*cos(j)
                w=width*(.58+.54*i/5)
                row=[]
                for k in (-1,0,1):
                    theta=a+k*w/73
                    p=swept(theta,t,radius-.26*w*k*k)
                    col=shade('402b29',.96+.15*cos(j)-.068*k*k)
                    row.append(m.pt(p,'Head',col,(.48+theta/(2*pi),t+.43)))
                rows.append(row)
            root=swept(angle,0,radius)
            for i in range(1,8):
                f=i/7
                h=lerp(root.z,z0,f)
                x=lerp(root.x,end,1-(1-f)**1.52)+side*(.61+1.48*edge)*sin(pi*f)
                x+=side*1.16*sin(j*1.13+f*3.25)*f
                w=width*(1.056-smooth(.04,.99,f))
                row=[]
                for k in (-1,0,1):
                    px=x+w*k
                    arch=81-.0067*px**2+4.3*sin(pi*f)-5*smooth(1595,1532,h)
                    y=lerp(root.y-.009*px*w*k,arch,smooth(0,.67,f))+.82*sin(pi*f)
                    y+=.39*cos(4*j)*f-.34*w*k*k
                    col=shade('47322d',1.04+.17*cos(j)-.093*k*k)
                    row.append(m.pt((px,y,h),'Head',col,
                                   (.48+(angle+k*w/73)/(2*pi),.43-.39*f)))
                rows.append(row)
            m.grid(rows,False,flip=True,mat='Hair')
