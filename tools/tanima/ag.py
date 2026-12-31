import torch,torch.nn as nn,torch.nn.functional as Fn,numpy as np,time
from ort import *
torch.set_num_threads(4)
class Ag(nn.Module):
    def __init__(s,c=(24,40,72),f=144,n=len(CL)):
        super().__init__();a,b,d=c;s.c1=nn.Conv2d(3,a,3,padding=1);s.c2=nn.Conv2d(a,b,3,padding=1);s.c3=nn.Conv2d(b,d,3,padding=1);s.b1=nn.BatchNorm2d(a);s.b2=nn.BatchNorm2d(b);s.b3=nn.BatchNorm2d(d);s.f1=nn.Linear(d*9+3,f);s.b4=nn.BatchNorm1d(f);s.f2=nn.Linear(f,n);s.dr=nn.Dropout(.25)
    def forward(s,x,f,emb=False):
        x=Fn.relu(Fn.max_pool2d(s.b1(s.c1(x)),2));x=Fn.relu(Fn.max_pool2d(s.b2(s.c2(x)),2));x=Fn.relu(Fn.max_pool2d(s.b3(s.c3(x)),2));x=Fn.relu(s.b4(s.f1(torch.cat([x.flatten(1),f],1))));return x if emb else s.f2(s.dr(x))
def mat(n,g=1,rng=np.random):
    a=rng.normal(0,.09*g,n);sh=rng.normal(0,.13*g,n);sx=np.exp(rng.normal(0,.1*g,n));sy=np.exp(rng.normal(0,.1*g,n));c,s=np.cos(a),np.sin(a)
    return np.stack([c*sx,(-s+c*sh)*sy,s*sx,(c+s*sh)*sy],1).astype(np.float32)
def egit(m,Q,adim,bs=512,lr=3e-3,agr=None,ls=.04,yaz=200,sure=None):
    """Q: (P,so,gi,go,H,y,w) ; w örnekleme ağırlığı"""
    P,so,gi,go,H,y,w=Q;cw=np.cumsum(w/w.sum());o=torch.optim.AdamW(m.parameters(),lr=lr,weight_decay=2e-2);sc=torch.optim.lr_scheduler.OneCycleLR(o,lr,total_steps=adim,pct_start=.15);m.train();t=time.time();L=0;K=0
    ln=np.diff(go)
    for k in range(adim):
        if sure and k==60:print('adım süresi',(time.time()-t)/60,flush=True)
        j=np.searchsorted(cw,np.random.rand(bs)).clip(0,len(y)-1);n=ln[j];g2=np.r_[0,np.cumsum(n)];g1=np.concatenate([gi[go[a]:go[a+1]] for a in j])
        I,F=ras(P,so,g1,g2,mat(bs),H[j]*np.exp(np.random.normal(0,.08,bs)));x=torch.from_numpy(I).float()/127;f=torch.from_numpy(F);yy=torch.from_numpy(y[j].astype(np.int64))
        z=m(x.to(memory_format=torch.channels_last),f);l=Fn.cross_entropy(z,yy,label_smoothing=ls,weight=agr);o.zero_grad();l.backward();o.step();sc.step();L+=l.item();K+=(z.argmax(1)==yy).float().mean().item()
        if (k+1)%yaz==0:print(f'  {k+1}/{adim} kayıp {L/yaz:.3f} doğru {K/yaz:.3f} {time.time()-t:.0f}s',flush=True);L=K=0
def tahmin(m,P,so,gi,go,H,bs=8192,log=True):
    m.eval();O=[];G=len(go)-1
    with torch.inference_mode():
        for a in range(0,G,bs):
            b=min(G,a+bs);I,F=ras(P,so,gi[go[a]:go[b]],go[a:b+1]-go[a],np.tile(np.float32([1,0,0,1]),(b-a,1)),H[a:b]);z=m(torch.from_numpy(I).float().div_(127).to(memory_format=torch.channels_last),torch.from_numpy(F));O.append((Fn.log_softmax(z,1) if log else z).numpy())
    return np.concatenate(O)
