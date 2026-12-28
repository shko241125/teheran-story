"""Isol's bare hands. Units are mm in the character's rest frame."""
from math import sin, radians
from mathutils import Quaternion
from mathutils.bvhtree import BVHTree
from mathutils.interpolate import poly_3d_calc
from actor_geometry import V, clamp, smooth, shade, tint, gauss, wmix, series, curve
from actor_motion import side, rot, H
from offshift import daypose


def trim(face):
    # The reconstructed fingers are fused together in the source.
    # Cut within the pink cuff. The rolled hem covers the open edge.
    for v in face.verts:
        x,_,z=v.co
        if abs(x)>367 and (abs(x)-157)*.546+(1339-z)*.838>490:
            return True
    return False


def finger_rig(table):
    # Reuse the two existing finger controls and move the distal pivot
    # under the proximal fold. Both wrists keep the original bind frame.
    for s in (-1,1):
        e=side(s)
        knuckle=V((241*s,23,758))
        middle=V((240*s,23,728))
        table['Digits'+e]=(knuckle,middle,'Hand'+e)
        table['Tips'+e]=(middle,V((231*s,23,691)),'Digits'+e)


def performance(table,action,t):
    f=daypose(table,action,t)
    for s in (-1,1):
        e=side(s)
        crossing=1-t if action=='Exit' else t
        grip=1 if action=='Drive' else 0
        if action in ('Enter','Exit'):
            grip=smooth(.28 if s==1 else .55,1,crossing)
        h=f.q['Hand'+e]
        if grip>0:
            # Match the rim normal from build_vehicles.py. The line of
            # knuckles tracks the inclined wheel rather than world up.
            bend=rot(70)@rot(0,-s*6)
            pivot=V((s*201,515,H+340))+rot(70)@V((0,26,-4))
            wrist=pivot-bend@V((0,6,-84))
            h=h.slerp(bend,grip)
            target=f.j['Hand'+e].lerp(wrist,grip)
            pole=f.j['Forearm'+e]-f.j['Arm'+e]
            pole=pole.normalized().lerp(V((s*.40,-.32,-1)),grip)
            f.ik('Arm'+e,'Forearm'+e,'Hand'+e,target,pole,h)
            for joint,a in [('Digits',44),('Tips',102)]:
                name=joint+e
                f.set(name,f.q[name].slerp(rot(70)@rot(0,a*s),grip))
        f.set('Thumb'+e,h@rot(-4*grip,s*(51*grip-2),3*s*grip))
    return f


def nail(mesh, rows, points, outward, radius):
    """Sculpt the last ten rings of a finger as one continuous nail and pad.

    The central five columns carry the crown. The next column to each side
    rolls into the lateral nail fold. Use the same vertices as the skin so
    the cuticle stays watertight during gripping and thumb opposition.
    """
    start,tip=points[-10],points[-1]
    axis=(tip-start).normalized()
    centre=rows[-6]
    # The sweep transports its frame. Find the nearest dorsal column rather
    # than assuming one winding for the thumb and both mirrored hands.
    mid=max(range(len(centre)),key=lambda j:(mesh.verts[centre[j]]-points[-6]).dot(outward))
    radial=mesh.verts[centre[mid]]-points[-6]
    normal=(radial-axis*axis.dot(radial)).normalized()
    lateral=normal.cross(axis)
    # Width, height and end curvature are fractions of distal finger radius.
    # Heights include the eponychium, groove, plate, pale edge and lower pad.
    section=[
        (.93,.99,.11,0.,'dfa698'),
        (.93,.959,.14,.45,'ca8278'),(.97,.98,.1,1.,'e6a298'),
        (1.,1.,0.,1.,'d38680'),(.95,.963,-.11,1.,'d4847f'),
        (.90,.955,-.12,1.,'f1d4c2'),(.83,.92,-.12,.98,'f9e2d2'),
        (.65,.54,-.06,0.,'bf7066')]
    for k,(row,p,(width,height,arc,sheen,hue)) in enumerate(zip(rows[-9:-1],points[-9:-1],section)):
        centre=start+axis*(p-start).dot(axis)
        for j in range(-3,4):
            i=row[(mid+j)%len(row)]
            x=j/2.
            edge=x*x
            # The narrow dark fold is continuous with the side of the pad.
            if abs(j)==3:
                old=mesh.verts[i]
                bank=centre+radius*(lateral*(.79*width*j/3)+normal*(.55*height)+axis*arc*.62)
                mesh.verts[i]=old.lerp(bank,.72)
                mesh.vertex_colors[i]=tint('d19786','b96761',.36*sheen)
                continue
            crown=height*(1.-.17*edge)
            mesh.verts[i]=centre+radius*(lateral*(.676*width*x)+normal*crown+axis*arc*edge)
            lunula=.43*(1.-edge) if k==2 else 0.
            tone=tint(hue,'fce1d4',lunula)
            mesh.vertex_colors[i]=tint(tone,'b5635b',.14*edge)
            # glTF inverts V. The game reads U as nail coverage and 1-V
            # as skin crease depth on the shared Han_Detail material.
            mesh.uv[i]=(sheen,0.)


def thumb_web(mesh, palm, ids):
    """Feather colour and shading through the web into the thumb."""
    triangles=[]
    normals={}
    for row,lower in zip(palm,palm[1:]):
        for j in range(len(row)):
            a,b,c,d=row[j-1],lower[j-1],lower[j],row[j]
            for tri in ((a,b,c),(a,c,d)):
                p,q,r=[mesh.verts[i] for i in tri]
                n=(q-p).cross(r-p).normalized()
                for i in tri:
                    normals.setdefault(i,V())
                    normals[i]+=n
                triangles.append(tri)
    for n in normals.values():n.normalize()
    tree=BVHTree.FromPolygons(mesh.verts,triangles,all_triangles=True)
    for i in ids:
        p=mesh.verts[i]
        if p.z<782:continue
        hit,_,index,d=tree.find_nearest(p,10.)
        if hit is None:continue
        tri=triangles[index]
        w=poly_3d_calc([mesh.verts[j] for j in tri],hit)
        normal=V()
        color=V()
        for j,t in zip(tri,w):
            normal+=normals[j]*t
            color+=V(mesh.vertex_colors[j])*t
        # Deep binding regions are hidden in the palm. Spread shallow
        # overlap into the adjacent ring to soften the knuckle seam.
        factor=smooth(10.,.55,d)
        mesh.normal_targets[i]=(normal.normalized(),.9*factor)
        mesh.vertex_colors[i]=tint(mesh.vertex_colors[i],color,factor)
        mesh.uv[i]=(0.,sum(mesh.uv[j][1]*t for j,t in zip(tri,w))*factor)


def webbing(mesh, rings, s, binding):
    """Split the open 40-sided palm into four 16-sided finger roots.

    Every adjacent pair shares four edges through the interdigital web.
    The ordering reverses between the ascending palm and descending digits.
    """
    rim=rings[0]
    roots=[]
    for i in range(4):
        root=[None]*16
        def assign(j,index):root[(8-j*s)%16]=index
        for j in range(2,7):
            assign(j,rim[s*(i*4+j)%40])
            assign(16-j,rim[-s*(i*4+j)%40])
        roots.append(root)
    # The two end caps follow the unbroken outer edges of the hand.
    for j in range(-6,7):
        roots[0][(8-j*s)%16]=rim[s*j%40]
        roots[3][(8-(8+j)*s)%16]=rim[s*(20+j)%40]
    for i in range(3):
        a,b=rim[s*(6+4*i)%40],rim[-s*(6+4*i)%40]
        for k in range(5):
            if k==0:idx=a
            elif k==4:idx=b
            else:
                p=mesh.verts[a].lerp(mesh.verts[b],k/4)
                p.z+=2.8*(k==2)+1.6
                idx=mesh.pt(p,binding(p.z),'ca8a78')
            roots[i][(8-(6+k)*s)%16]=idx
            roots[i+1][(8-(2-k)*s)%16]=idx
    assert all(len(set(r))==16 and None not in r for r in roots)
    return roots


def hands(mesh,table):
    start=len(mesh.verts)
    fingers=[]
    for s in (-1,1):
        e=side(s)
        hand,digits,tips,thumb,forearm=[name+e for name in ('Hand','Digits','Tips','Thumb','Forearm')]
        def palm_w(z):
            return series(z,[(816,hand),(869,forearm)])
        # Rounded seam and knitted edge of the thumb-side cuff.
        cuff=[(831,240,17,18,25,'9d7372'),(832,240,17,23,32,'c18f94'),
              (835,240,17,25,34,'edcbd0'),(838,240,17,25.5,34.5,'eac5cd'),
              (839,240,17,25,34,'d9a7b2'),(842,240,17,25.3,34.6,'ecc9cd'),
              (853,240,17,28.2,39.1,'e6c3cb'),(860,240,17,28.5,39.9,'e2bdc4'),
              (865,240,17,27.8,39,'deb7c0'),(871,240,17,24,35,'d3aab4')]
        mesh.loft([(z,s*x,y,rx,ry) for z,x,y,rx,ry,c in cuff],24,
                  lambda p,a,k:palm_w(p.z),lambda p,a,k:cuff[k][-1],'Detail')
        skin='dfb2a0'
        profile=[(757,242,21,9.5,37),(759,242,21,10.5,38),
                 (762,242,21,11.3,38.6),(764,242.5,21.6,11.8,39),
                 (766,243,22,12.6,39.2),(769,243.5,22,13.1,39.5),
                 (774,244,21,13.8,39.6),(787,243,20,15,38),
                 (801,240,20,16.2,35),(812,239,18,17,32),(824,240,17,17.6,29),
                 (836,240,17,18.3,28),(851,240,17,18.5,28)]
        knuckles=(49,30,11,-7)
        folds=[]
        def palm(p,a,k):
            # The outer knuckles follow the curvature of the rim.
            p.x-=s*smooth(812,750,p.z)*(p.y+3)**2/370
            p.z+=smooth(780,749,p.z)*smooth(15,-17,p.y)*5
            dorsal=max(0.,s*sin(a))
            # Each metacarpal has a low crest and a pair of skin folds.
            # Tendons converge at the wrist, leaving shallow channels.
            knot=sum(gauss(p.y,y,5.35) for y in knuckles)*dorsal**.45
            tendon=sum(gauss(p.y,18+(y-18)*(1-.4*smooth(769,822,p.z)),3.6) for y in knuckles)
            fold=knot*{2:.80,4:.62}.get(k,0.)
            folds.append(fold)
            p.x+=s*((4.46*knot-dorsal*1.64)*gauss(p.z,766,11)
                    +(1.61*tendon-.62)*dorsal*gauss(p.z,790,21)-.52*fold)
            p.z+=gauss(p.z,765,7)*(knot*1.36+1.64*sin(.109*p.y))
            return p
        def flesh(p,a,k):
            joints=sum(gauss(p.y,yy,5.8) for yy in knuckles)
            c=tint(skin,'b56356',gauss(p.z,766,10)*(.15+.34*joints))
            c=tint(c,'997265',.14*(1-joints)*gauss(p.z,788,21))
            return shade(c,1.+.044*s*sin(a)-.23*smooth(819,835,p.z)-.11*smooth(763,750,p.z))
        rows=mesh.loft([(z,s*x,y,rx,ry,.79) for z,x,y,rx,ry in profile],40,
                       lambda p,a,k:palm_w(p.z),flesh,'Detail',deform=palm,caps=(False,True))
        palm_rows=rows
        for idx,depth in zip((i for ring in rows for i in ring),folds):
            mesh.uv[idx]=(0.,depth)

        def finger_w(z):
            return series(z,[(719,tips),(739,digits),(744,digits),(767,hand)])

        # Redistribute the distal arc over individual knuckles and taper
        # toward the natural elliptical section at the base of the palm.
        for k,row in enumerate(rows[:7]):
            for j,idx in enumerate(row):
                p=mesh.verts[idx]
                u=min(j,40-j)
                y=curve([(0,58.),(2,55.),(4,49.),(8,30.),(12,11.),(16,-7.),(18,-13.),(20,-15.2)],u)[0]
                p.y+=(y-p.y)*smooth(6,0,k)
                if k==0:mesh.weights[idx]=finger_w(p.z)
        roots=webbing(mesh,rows,s,finger_w)
        for i,(y,length,radius) in enumerate([(49,69,9.1),(30,73,9.5),(11,67,8.9),(-7,56,8.05)]):
            first=len(mesh.verts)
            # Smooth fingertip pads with distinct proximal and distal creases.
            path=[(.292 if i==3 else .257,.98),(.308,.954),(.331,.932),(.351,.917),(.392,.91),
                  (.415,.97),(.435,.90),(.457,.955),(.50,.91),(.56,.83),
                  (.64,.80),(.66,.86),(.68,.79),(.70,.84),
                  (.74,.79),(.765,.79),(.78,.79),(.812,.78),(.894,.768),
                  (.936,.74),(.956,.705),(.972,.676),(.985,.52),(1.,.22)]
            pts=[]
            for u,r in path:
                z=770-(length+2)*u+(4 if i==3 else 0)
                x=curve([(0,241.5),(.18,242.05),(.41,245.7),(.50,244.7),(.6,242.6),
                         (.72,240.4),(.83,239.6),(1,234.8)],u)[0]
                x-=(y+3)**2/375*(1-smooth(.21,.82,u))
                pts.append(V((s*x,y+(21-y)*.076*u,z)))
            def pigment(p,a,k):
                u=path[k][0]
                c=tint(skin,'c66b63',.37*gauss(u,.91,.2)+.43*gauss(u,.44,.084))
                return shade(c,.944+.091*s*sin(a)-.23*smooth(.21,0,u))
            def binding(p,a,k):
                # The little finger ends above its neighbours. Finish the
                # transition before its cuticle so the plate stays rigid.
                return finger_w(pts[k].z-(11*smooth(.45,.78,path[k][0]) if i==3 else 0.))
            rows=mesh.tube(pts,[(radius*r*.91,radius*r) for u,r in path],
                           binding,pigment,16,'Detail',expo=.91,caps=(False,True))
            mesh.grid([roots[i],rows[0]],mat='Detail')
            for k,depth in ((4,.4),(6,1.),(10,.35),(12,.75)):
                for n in rows[k]:
                    # A broken transverse crease, shallower at each side.
                    d=mesh.verts[n]-pts[k]
                    crease=depth*(.035+.965*abs(d.normalized().x)**1.7)
                    mesh.verts[n].z+=s*d.y*(.084 if k in (4,10) else .132)+.29*sin(d.y*.54)
                    mesh.vertex_colors[n]=shade(mesh.vertex_colors[n],1.-.126*crease)
                    mesh.uv[n]=(0.,crease)
            nail(mesh,rows,pts,V((s,0,0)),radius*.79)
            fingers.append((s,i,range(first,len(mesh.verts)),length))
        first=len(mesh.verts)
        path=[(237,31,815,11),(232,36,809,14.3),(228,43,799,14.76),
              (226,51,790,12.41),(222,57,784,10.8),(221,59,781,10.1),
              (220.6,59.5,779.3,10.52),(220,60,777.7,9.72),
              (219.9,60.3,776.6,10.22),(219.6,60.6,775.5,9.92),
              (219,61,774.45,9.45),(219,61,773.2,9.53),(219,61,772.2,9.4),
              (219,61,770.2,9.3),(219,61,763,8.8),(219,61,761,8.37),
              (219,61,759.7,8.05),(219,61,758.5,7.35),
              (219,61,757.5,5.7),(219,61,756,2.3)]
        pts=[V((x*s,y,z)) for x,y,z,r in path]
        def thumb_w(p,a,k):return wmix(hand,thumb,smooth(812,783,path[k][2]))
        rows=mesh.tube(pts,[r for x,y,z,r in path],thumb_w,
                       lambda p,a,k:shade(tint(skin,'be655d',.11+.31*gauss(p.z,776,7)),
                                          1+.08*sin(a)),16,'Detail')
        for k,depth in ((5,.50),(7,.97)):
            for n in rows[k]:
                crease=depth*abs((mesh.verts[n]-pts[k]).normalized().y)
                mesh.vertex_colors[n]=shade(mesh.vertex_colors[n],1.-.15*crease)
                mesh.uv[n]=(0.,crease)
        nail(mesh,rows,pts,V((-.78*s,1,0)),9.45)
        fingers.append((s,4,range(first,len(mesh.verts)),59))
        thumb_web(mesh,palm_rows,fingers[-1][2])
    contact(mesh,start,table)
    mesh.track('bare hands and fitted cuffs')
    return fingers


def contact(mesh, start, table):
    # Invert the actual blended deformation at each contact. Flatten the
    # finger pad only where it reaches the 35 mm leather rim. At runtime
    # both arms move with the wheel, so no per-frame collision work is due.
    f=performance(table,'Drive',0)
    centre=V((0,515,H+340))
    to_wheel=rot(-70)
    for i in range(start,len(mesh.verts)):
        p,w=mesh.verts[i],mesh.weights[i]
        if p.z>824:continue
        if isinstance(w,str):w={w:1}
        driven=V()
        m=f.q[next(iter(w))].to_matrix()*0.
        for joint,weight in w.items():
            q=f.q[joint]
            driven+=weight*(q@(p-table[joint][0])+f.j[joint])
            m+=q.to_matrix()*weight
        local=to_wheel@(driven-centre)
        radial=V((local.x,local.y,0)).normalized()
        delta=local-radial*176
        # Close the thumb pad around the inside edge. Ease the displacement
        # into the metacarpal, keeping the joint and nail on the same arc.
        thumb=any(name.startswith('Thumb') for name in w)
        if thumb:
            grip=3.08*smooth(810,782,p.z)*smooth(34,21,delta.length)
            shift=delta.normalized()*grip
            p-=m.inverted()@(to_wheel.inverted()@shift)
            delta-=shift
        # Spread the pads over the 12-sided leather section. Leave a
        # small allowance for chord sag across neighbouring skin vertices.
        if delta.length<20.5:
            # Longer triangles cross the inside of the rim between
            # the thumb rings and below the index finger's last joint.
            allowance=.28*gauss(p.z,766,8) if thumb else .38*gauss(p.z,712,9)*smooth(35,42,p.y)
            lift=(17.86+allowance-delta.length)*smooth(20.5,18.65,delta.length)
            p+=m.inverted()@(to_wheel.inverted()@(delta.normalized()*lift))
        # The two central fingertips lie behind the horizontal spoke.
        # Give its outer bevel some clearance before applying torque.
        if p.z<722 and -1<local.y<43:
            relief=smooth(722,706,p.z)*smooth(170,151,abs(local.x))
            p+=m.inverted()@(to_wheel.inverted()@V((0,0,-1.55*relief)))


def pressure(actor, mesh, table, fingers):
    """Bake finger-joint corrections in wheel space, then unskin to rest.

    Two shapes per hand let the thumb take the lead as torque changes.
    The palm stays fixed on the leather. All lengths below are in mm.
    """
    frame=performance(table,'Drive',0)
    centre=V((0,515,H+340))
    to_wheel=rot(-70)
    actor.shape_key_add(name='Basis',from_mix=False)
    for s in (-1,1):
        suffix=side(s)[1:]
        keys=[actor.shape_key_add(name=name+suffix,from_mix=False) for name in ('Curl','Roll')]
        for sign,digit,ids,length in fingers:
            if sign!=s:continue
            thumb=digit==4
            for i in ids:
                p,w=mesh.verts[i],mesh.weights[i]
                if isinstance(w,str):w={w:1}
                transform=to_wheel.to_matrix()*0.
                driven=V()
                for joint,weight in w.items():
                    q=frame.q[joint]
                    driven+=(q@(p-table[joint][0])+frame.j[joint])*weight
                    transform+=(to_wheel@q).to_matrix()*weight
                local=to_wheel@(driven-centre)
                u=clamp(((815 if thumb else 770)-p.z)/length)
                radius=V((local.x,local.y,0)).normalized()
                offset=local-radius*176
                # Proximal, middle and distal folds, staggered by phalanx.
                base=smooth(.05,.39,u)
                mid=smooth(.36,.69,u)
                end=smooth(.65,.94,u)
                curl=(base*2.1+mid*5.6+end*3.2)*(1.12,.96,.83,.65,.60)[digit]
                # At the spoke the middle and ring fingers load at the
                # middle joint while the distal pad stays on the leather.
                if digit in (1,2):
                    curl*=1-(.95 if digit==1 else .76)*smooth(.46,.84,u)
                swivel=(base*.61+mid*.39)
                for k,key in enumerate(keys):
                    if thumb:
                        bend=(-2.1 if not k else 5.6)*swivel
                        slide=(-1.6 if not k else 3.45)*swivel
                    else:
                        bend=curl if not k else -.38*curl
                        slide=(.5-digit*.31 if not k else 1.84-digit*.46)*swivel
                    # Rotate around the local leather cross-section. Allow
                    # a little tangential travel without peeling the pads off.
                    axis=V((-radius.y,radius.x,0))
                    roll=Quaternion(axis,radians(bend))
                    dst=radius*176+(roll@offset)
                    dst=rot(0,0,s*slide*.3255)@dst
                    if k==0:
                        radial=V((dst.x,dst.y,0)).normalized()
                        gap=dst-radial*176
                        minimum=17.92+(.41*end if digit==0 else .26*end if thumb else 0.)
                        press=min(max(0,gap.length-minimum),.96*mid)*smooth(32,19,gap.length)
                        dst-=gap.normalized()*press
                    key.data[i].co=(p+transform.inverted()@(dst-local))*.001
