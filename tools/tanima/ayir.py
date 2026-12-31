# kullanım: ayir.py <veri> <ağ> <çıktı> <başla> <adet> <tur>
from ag import *;import sys
ad,agf,cik,A0,N0,tur=sys.argv[1:4]+[int(x) for x in sys.argv[4:7]]
v=Veri(ad);m=Ag();m.load_state_dict(torch.load(agf));m=m.to(memory_format=torch.channels_last);lib=ctypes.CDLL(D+'hiz.so');pp=lambda a:a.ctypes.data_as(ctypes.c_void_p)
KEL=[CI[f] for f in FN];km=np.full(len(CL),4,np.int32);km[KEL]=8;km[[CI[c] for c in '-/().,√|<']]=2;km[CI['E']]=5;C=len(CL)
idx=np.load('sira.npy') if tur>1 and ad=='train' else np.random.RandomState(5).permutation(len(v.L));idx=idx[A0:A0+N0];T0=time.time()
Gi=[];Gn=[];Y=[];HH=[];SK=[];IK=[];tot=0;al=0
for kel in (0,1):
    J=[]
    for i in idx:
        l=v.L[i]
        if v.sn[i]>34 or v.sn[i]<1:continue
        try:s=sira(l)
        except Kotu:continue
        w=any(t in FN for t in s)
        if w!=bool(kel) or len(s)>v.sn[i]:continue
        J.append((i,s,sira(l,True) if '\\frac' in l else None))
    K=8 if kel else 4
    for a in range(0,len(J),6000):
        B=J[a:a+6000];ns=np.array([v.sn[i] for i,_,_ in B]);goff=np.r_[0,np.cumsum(ns*K)]
        # öbekler: her başlangıç, 1..K çizgi (taşanlar tek çizgiyle doldurulur, kullanılmaz)
        st=np.concatenate([np.repeat(np.arange(n),K) for n in ns]);kk=np.tile(np.arange(1,K+1),ns.sum());bas=np.repeat(v.io[[i for i,_,_ in B]],ns*K);nn=np.repeat(ns,ns*K);kk2=np.where(st+kk<=nn,kk,1)
        go=np.r_[0,np.cumsum(kk2)];gi=np.repeat(bas+st,kk2)+np.arange(go[-1])-np.repeat(go[:-1],kk2);H=np.repeat(v.H[[i for i,_,_ in B]],ns*K)
        lp=tahmin(m,v.P,v.so,gi,go,H,bs=16384).astype(np.float32);np.maximum(lp,-9,out=lp)
        if tur==1: # henüz tanımadığı sınıflar: kök ve kelimeler
            lp[:,CI['√']]=np.where(kk==1,-2.2,-9);W=v.b[:,2]-v.b[:,0];x0=np.minimum.reduceat(v.b[gi,0],go[:-1]);x1=np.maximum.reduceat(v.b[gi,2],go[:-1])
            q=(x1-x0)/H;lp[:,KEL]=np.where((q>.8)&(q<5),-1.6,-7)[:,None]
        res=[]
        for var in (0,1):
            S=[b[1] if var==0 else (b[2] or b[1]) for b in B];ms=np.array([len(s) for s in S]);to=np.r_[0,np.cumsum(ms)];tk=np.array([CI[c] for s in S for c in s],np.int32);sc=np.empty(len(B),np.float32);cut=np.zeros(len(tk),np.int32)
            lib.hiz(ctypes.c_int64(len(B)),pp(ns.astype(np.int64)),pp(ms.astype(np.int64)),pp(to.astype(np.int64)),pp(tk),pp(goff.astype(np.int64)),K,C,pp(lp),pp(km),pp(sc),pp(cut));res.append((sc,cut,tk,to,ms))
        for b,(i,_,_) in enumerate(B):
            r=res[1] if res[1][0][b]>res[0][0][b] else res[0];tot+=1
            if r[0][b]<-1e8:continue
            t0,t1=r[3][b],r[3][b+1];c=r[1][t0:t1];t=r[2][t0:t1];s=np.r_[0,np.cumsum(c)][:-1];l=lp[(goff[b]+s*K+c-1),t];o=l.mean()
            if o<(-.75 if tur==1 else -.62):continue
            al+=1;Gi.append(v.io[i]+s);Gn.append(c);Y.append(t);SK.append(l);HH.append(np.full(len(t),v.H[i]));IK.append(np.full(len(t),i))
        print(kel,a,len(J),'alınan',al,'/',tot,f'{time.time()-T0:.0f}s',flush=True)
np.savez(cik,gs=np.concatenate(Gi),gn=np.concatenate(Gn),y=np.concatenate(Y),lp=np.concatenate(SK),H=np.concatenate(HH),ik=np.concatenate(IK));y=np.concatenate(Y);n=np.bincount(y,minlength=C);print(len(y),sorted([(int(n[i]),c) for i,c in enumerate(CL)])[:45])
