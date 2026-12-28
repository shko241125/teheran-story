"""Read-only numerical QA for the completed GLBs (requires NumPy).
Run python3 check_actors.py path/to/isol.glb ... to inspect the final animation
data directly, including skin matrices and animated floor contact in metres.
"""
import argparse
import numpy as np
from pathlib import Path
from actor_glb import read_glb
import math

FPS=30
def matrix(q,t):
    q=np.asarray(q)
    x,y,z,w=q/(np.linalg.norm(q)+1e-18)
    return np.array([[1-2*(y*y+z*z),2*(x*y-w*z),2*(x*z+w*y),t[0]],
                     [2*(x*y+w*z),1-2*(x*x+z*z),2*(y*z-w*x),t[1]],
                     [2*(x*z-w*y),2*(y*z+w*x),1-2*(x*x+y*y),t[2]],
                     [0.,0.,0.,1.]])

class Actor:
    def __init__(self,path):
        g,blob=read_glb(path)
        self.g=g
        self.nodes=g['nodes']
        self.nidx={n['name']:i for i,n in enumerate(self.nodes)}
        self.parent={i:j for j,n in enumerate(self.nodes) for i in n.get('children',[])}
        self.arrays=[]
        for a in g['accessors']:
            bv=g['bufferViews'][a['bufferView']]
            assert 'byteStride' not in bv
            typ={5126:np.float32,5123:np.uint16,5121:np.uint8,5125:np.uint32}[a['componentType']]
            offset=bv.get('byteOffset',0)+a.get('byteOffset',0)
            b=np.frombuffer(blob,typ,count=bv['byteLength']//np.dtype(typ).itemsize,offset=offset).reshape(a['count'],-1)
            if a.get('normalized'):b=b/np.iinfo(typ).max
            assert np.isfinite(b).all()
            self.arrays.append(b)
        self.clips={}
        self.durations={}
        for ani in g['animations']:
            tracks={}
            for ch in ani['channels']:
                sam=ani['samplers'][ch['sampler']]
                key=ch['target']['node'],ch['target']['path']
                times=self.arrays[sam['input']].ravel()
                assert (np.diff(times)>0).all()
                v=self.arrays[sam['output']]
                tracks[key]=(times,v,sam.get('interpolation')=='STEP')
            self.clips[ani['name']]=tracks
            self.durations[ani['name']]=max(t[-1] for t,v,step in tracks.values())
        skin=g['skins'][0]
        self.joints=skin['joints']
        self.inv=self.arrays[skin['inverseBindMatrices']].reshape(-1,4,4).transpose(0,2,1).copy()
        pos=[];ws=[];jidx=[];tris=0;calls=0;backpack=[]
        for mesh in g['meshes']:
            for p in mesh['primitives']:
                a={k:self.arrays[v] for k,v in p['attributes'].items()}
                indices=self.arrays[p['indices']].ravel().reshape(-1,3)
                assert np.max(indices)<len(a['POSITION'])
                assert np.max(np.abs(1-a['WEIGHTS_0'].sum(1)))<2.e-6
                assert np.max(a['JOINTS_0'])<len(self.joints)
                pos.append(a['POSITION']);ws.append(a['WEIGHTS_0']);jidx.append(a['JOINTS_0'])
                backpack.extend([mesh['name']=='Backpack']*len(a['POSITION']))
                tris+=len(indices);calls+=1
        self.mask_bag=np.array(backpack)
        self.p=np.concatenate(pos,axis=0)
        self.h=np.column_stack((self.p,np.ones(len(self.p))))
        self.w=np.concatenate(ws,axis=0)
        self.j=np.concatenate(jidx,axis=0)
        self.tris=tris;self.calls=calls
        self.hero='Run' in self.clips
        print(path.name,f'{tris} triangles, {calls} calls, {len(self.joints)} joints, {len(self.p)} vertices')
    def world(self,clip,frame):
        tracks=self.clips.get(clip,{})
        time=frame/FPS
        def prop(i,kind,rest):
            key=i,kind
            if key not in tracks:return np.asarray(self.nodes[i].get(kind,rest),float)
            t,v,step=tracks[key]
            idx=np.searchsorted(t,time+1e-7)-1
            if step or idx==len(t)-1:return v[idx].astype(float)
            ft=np.clip((time-t[idx])/(t[idx+1]-t[idx]),0,1)
            a=v[idx];b=v[idx+1]
            if kind=='rotation' and a@b<0:b=-b
            return np.asarray(a+(b-a)*ft,float)
        cache={}
        def world(i):
            if i in cache:return cache[i]
            m=matrix(prop(i,'rotation',(0,0,0,1)),prop(i,'translation',(0,0,0)))
            m[:3,:3]*=prop(i,'scale',(1,1,1))
            if i in self.parent:m=world(self.parent[i])@m
            cache[i]=m
            return m
        return np.stack([world(i) for i in range(len(self.nodes))])
    def pose(self,world,mask):
        m=world[self.joints]@self.inv
        js=self.j[mask]
        w=self.w[mask]
        point=self.h[mask]
        out=np.zeros((len(js),3))
        for slot in range(4):
            ids=w[:,slot]>0
            out[ids]+=np.einsum('nij,nj->ni',m[js[ids,slot],:3,:],point[ids])*w[ids,slot,None]
        return out
    def joint(self,world,name):
        return world[self.nidx[name],:3,3]
    def gait(self,clip,verbose=False):
        mask=(self.p[:,1]<.055)&(self.p[:,0]>0)
        count=round(self.durations[clip]*FPS)
        delta=3.200 if clip=='Run' else 1.440
        heights=[];drift=[]
        for frame in range(count):
            world=self.world(clip,frame)
            pts=self.pose(world,mask)
            feet=pts[:,1].min()
            ankle=self.joint(world,'Foot.R')
            hip=self.joint(world,'Thigh.R')
            knee=self.joint(world,'Calf.R')
            a=hip-knee;b=ankle-knee
            bend=180-math.degrees(math.acos(np.clip(a@b/(np.linalg.norm(a)*np.linalg.norm(b)),-1,1)))
            ground=-pts[pts[:,1].argmin(),2]+delta*(frame/count)
            if verbose:print(f' {frame:2} sole {feet*1000:6.1f} | knee flex {bend:4.1f}°  ankle {np.round(ankle*1e3).astype(int)} | contact {ground*1000:.0f} mm')
            heights.append(feet)
            if frame:
                touching=(last[:,1]<.004)&(pts[:,1]<.004)
                if np.any(touching):
                    slip=np.abs(pts[touching,2]-last[touching,2]-delta/count)
                    drift.append(np.median(slip))
            last=pts
        print(f' {clip} right sole min {min(heights)*1000:.1f} mm, {sum(h<.004 for h in heights)}/{count} planted samples, peak sliding {max(drift,default=0)*1000:.2f} mm/frame')
        return heights
    def contact_test(self,clip):
        rate=60 if self.hero else 30
        count=round(self.durations[clip]*rate)
        mask=self.p[:,1]<.055
        side=self.p[mask,0]>0
        samples=[]
        bends=[]
        for frame in range(count+1):
            w=self.world(clip,frame*FPS/rate)
            samples.append(self.pose(w,mask))
            if 'Han_Isol' in self.nidx:
                angles=[]
                for limb in ('.R','.L'):
                    knee=self.joint(w,'Calf'+limb)
                    a=knee-self.joint(w,'Thigh'+limb)
                    b=self.joint(w,'Foot'+limb)-knee
                    angles.append(math.degrees(math.atan2(np.linalg.norm(np.cross(a,b)),a@b)))
                bends.append(angles)
        points=np.stack(samples)
        if bends:
            # Compare opposite legs half a cycle apart, including the seam.
            angles=np.asarray(bends)
            stance=points[:-1,side,1].min(axis=1)<.004
            other=points[:-1,~side,1].min(axis=1)<.004
            miss=np.count_nonzero(stance!=np.roll(other,count//2))
            skew=max(abs(angles[:-1,0]-np.roll(angles[:-1,1],count//2)))
            peak=np.abs(np.diff(angles,axis=0)).max()
            print(f' {clip} knee range {angles.min():.1f}-{angles.max():.1f} deg, max step {peak:.2f} deg, half-cycle error {skew:.2f} deg, contact mismatch {miss}/{count}')
            assert miss<=2 and skew<6 and peak<26,(clip,miss,skew,peak)
            assert np.ptp(angles,axis=0).min()>28,(clip,'restricted swing')
        ground=points[:,:,1].min(axis=1)
        # Both shoes must stay clear of the floor and walking always has support.
        assert ground.min()>-.0011,(clip,ground.min())
        if clip=='Walk':assert ground.max()<.003,(clip,ground.max())
        excursion=3.2 if clip=='Run' else 1.44
        slide=[]
        for half in (side,~side):
            foot=points[:,half]
            stance=foot[:,:,1].min(axis=1)<.004
            assert .15<stance.mean()<.7, (clip,stance.mean())
            for p,q in zip(foot[:-1],foot[1:]):
                on=(p[:,1]<.004)&(q[:,1]<.004)
                if np.any(on):
                    delta=(q[on,2]-p[on,2])-excursion/count
                    slide.append(np.median(np.abs(delta)))
        value=max(slide,default=0)
        print(f' {clip} both soles at {rate} Hz: depth {max(0,-ground.min())*1000:.2f} mm, peak planted median drift {value*1000:.2f} mm')
        assert value<.006,(clip,value)
    def check(self,verbose=False):
        expected={'Idle':4,'Walk':1,'Ride':4}
        day='CoffeeL' in self.nidx and 'CoffeeR' in self.nidx
        if day:
            expected.update(Run=2/3,Settle=1,Carry=1,Collect=66/FPS,Enjoy=4,Hold=4,Salute=100/FPS,Serve=102/FPS)
        elif self.hero:expected.update(Run=2/3,Drive=2,Repair=2,Enter=1.2,Exit=1.2,Settle=1)
        assert set(expected)==set(self.clips)
        assert (self.tris<(58000 if 'Han_Isol' in self.nidx else 55000) if self.hero else self.tris<=3300 and self.calls<=6)
        for clip,seconds in expected.items():
            dur=self.durations[clip]
            assert abs(dur-seconds)<1.e-5
            if clip not in ('Enter','Exit','Settle','Serve','Collect'):
                diff=np.abs(self.world(clip,0)-self.world(clip,round(seconds*FPS))).max()
                assert diff<2.e-5,(clip,diff)
        mask=np.ones(len(self.p),bool)
        rest=self.pose(self.world('Rest',0),mask)
        assert np.abs(rest-self.p).max()<5.e-6
        idle=self.pose(self.world('Idle',0),mask)
        print(f' Rest head {rest[:,1].max():.3f} m, Idle top {idle[:,1].max():.3f} m, Idle minimum {idle[:,1].min()*1000:.2f} mm')
        for clip in ('Walk','Run'):
            if clip in self.clips:
                if verbose:self.gait(clip,True)
                self.contact_test(clip)
        for key in (0,31,68,88,117):
            ride=self.world('Ride',key)
            seat=self.joint(ride,'Hips')
            body=self.pose(ride,~self.mask_bag)
            heel=body[:,1].min()
            if key==0:print('  Ride heel',round(heel,5),'hand',np.round(self.joint(ride,'Hand.R')-seat,3))
            assert abs(heel-.430)<.026,(key,heel)
            for side in ['.L','.R']:
                dx,dy,dz=self.joint(ride,'Hand'+side)-seat
                assert abs(dx)<.162 and .035<dy<.1 and -.331<dz<-.19
        if self.hero:
            for sample,name,shift in [(0,'Idle',[0,0,0]),(FPS,'Ride',[0,-.43,.373])]:
                target=self.pose(self.world(name,0),~self.mask_bag)+shift
                actual=self.pose(self.world('Settle',sample),~self.mask_bag)
                err=np.linalg.norm(actual-target,axis=1).max()
                print(f' Settle {name} endpoint {err*1000:.3f} mm')
                assert err<.0014,(name,err)
            heels=[]
            for i in range(FPS+1):
                feet=self.pose(self.world('Settle',i),self.p[:,1]<.13)
                heels.append(feet[:,1].min())
            print(' Settle min/max sole height (mm)',np.round([min(heels)*1000,max(heels)*1000],3))
            assert max(map(abs,heels))<.007
        if self.hero and not day:
            w=self.world('Drive',0)
            seat=self.joint(w,'Hips')
            assert np.abs(seat-[0,.932,0]).max()<.0001
            drive=self.pose(w,~self.mask_bag)-seat
            print(f' Drive crown over seat {drive[:,1].max():.3f} m, min heel {drive[:,1].min():.3f} m')
            for side in ['.L','.R']:
                p=self.joint(w,'Tips'+side)-seat
                print('  fingertip',side,np.round(p,3),'distance to steering hub',round(np.linalg.norm(p-[0,.340,-.515]),4))
            assert np.abs(self.world('Idle',0)-self.world('Enter',0)).max()<.0001
            assert np.abs(w-self.world('Enter',36)).max()<.0001
            for frame in [0,9,18,27,36]:
                assert np.abs(self.world('Enter',frame)-self.world('Exit',36-frame)).max()<.0001
        print(' All clip endpoints, bind matrices, durations, sizes and skin weights passed.')

def main():
    p=argparse.ArgumentParser()
    p.add_argument('files',nargs='+',type=Path)
    p.add_argument('--verbose',action='store_true')
    args=p.parse_args()
    for f in args.files:Actor(f).check(args.verbose)
if __name__=='__main__':main()

