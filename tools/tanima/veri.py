# ayrılmış işaretlerden eğitim kümesi: gerçek işaretler + anlamsız öbekler
from ort import *
PARCA=set('0236789abcdeghlmnopqrsuvwyzABDEGHLMNQRTYIαβγδεηθλμνρστφψωπΔΣΩΓΦ∂∞∫')-set('')
def kur(vad,dosyalar,sym=None,seed=3,junk=.5,esik=-4.5,der=0,onem=0):
    v=Veri(vad);R=np.random.RandomState(seed);gs=[];gn=[];y=[];H=[];w=[];ekw=[]
    for f in dosyalar:
        z=dict(np.load(D+f+'.npz'));ok=z['lp']>esik;gs.append(z['gs'][ok]);gn.append(z['gn'][ok]);y.append(z['y'][ok]);H.append(z['H'][ok])
        a=z['gs'];n=z['gn'];ik=z['ik'];c=np.array(CL)[z['y']];N=len(a)
        # iki komşu işaret birlikte: anlamsız
        q=np.where((ik[1:]==ik[:-1])&(n[1:]+n[:-1]<=5)&(R.rand(N-1)<junk))[0];kel=np.isin(c,FN);q=q[~(kel[q]|kel[q+1])]
        gs.append(a[q]);gn.append(n[q]+n[q+1]);y.append(np.full(len(q),CI['#']));H.append(z['H'][q])
        # 3-5 komşu işaret birlikte (kelimeye benzeyen diziler): anlamsız
        for t in(3,4,5):
            e=np.arange(N-t+1);tn=n.astype(np.int64).cumsum();tn=np.r_[0,tn];tp=tn[t:]-tn[:-t];q=e[(ik[t-1:]==ik[:N-t+1])&(tp<=8)&(R.rand(N-t+1)<.22)]
            gs.append(a[q]);gn.append(tp[q]);y.append(np.full(len(q),CI['#']));H.append(z['H'][q])
        # kelime + komşusu, kelimenin yarısı: anlamsız
        kq=np.where(kel)[0];W=lambda g,m:v.b[g:g+m,2].max()-v.b[g:g+m,0].min()
        J=[]
        for q in kq:
            G,m,h=a[q],n[q],z['H'][q]
            for r in(q+1,q-1):
                if 0<=r<N and ik[r]==ik[q]:
                    for t in {1,int(n[r])}: # komşunun ilk çizgisi ya da tamamı
                        if r>q:g0,m0=G,m+t
                        else:g0,m0=G-t,m+t
                        if m0<=8 and W(g0,m0)>W(G,m)+.07*h:J.append((g0,m0,h))
            for t in range(1,m):
                if W(G,m-t)<W(G,m)-.28*h:J.append((G,m-t,h))
                if W(G+t,m-t)<W(G,m)-.28*h:J.append((G+t,m-t,h))
        if J:
            J=np.array(J);gs.append(J[:,0].astype(np.int64));gn.append(J[:,1].astype(np.int64));y.append(np.full(len(J),CI['#']));H.append(J[:,2]);ek=len(J);ekw.append(ek)
        # çok çizgili işaretin yarısı: anlamsız
        q=np.where((n>=2)&np.isin(c,list(PARCA))&(R.rand(N)<.5))[0];bas=R.rand(len(q))<.5
        gs.append(a[q]+bas);gn.append(n[q]-1);y.append(np.full(len(q),CI['#']));H.append(z['H'][q])
    gs=np.concatenate(gs);gn=np.concatenate(gn);y=np.concatenate(y);H=np.concatenate(H).astype(np.float32);go=np.r_[0,np.cumsum(gn)];gi=np.repeat(gs,gn)+np.arange(go[-1])-np.repeat(go[:-1],gn)
    # derece işareti: küçük yuvarlak
    if der:
        go0=np.r_[0,np.cumsum(gn)];q=np.where(((y==CI['0'])|(y==CI['o']))&(gn==1))[0];q=q[R.permutation(len(q))[:5000]]
        hh=np.array([np.ptp(v.b[g][[1,3]]) for g in gs[q]]);gs=np.r_[gs,gs[q]];gn=np.r_[gn,gn[q]];y=np.r_[y,np.full(len(q),CI['°'])];H=np.r_[H,(hh/R.uniform(.2,.42,len(q))).astype(np.float32)];go=np.r_[0,np.cumsum(gn)];gi=np.repeat(gs,gn)+np.arange(go[-1])-np.repeat(go[:-1],gn)
    print('kelime olumsuz',ekw);n=np.bincount(y,minlength=len(CL)).astype(float);w=np.power(np.maximum(n,30),-.62)[y];
    if onem:
        k=np.ones(len(CL));k[[CI[c] for c in '0123456789+-/().,=√°']+[CI[c] for c in ('sin','cos','tan')]]=2.2;k[[CI[c] for c in 'ψχ∂∞{}≠ΓΦ∫!±→≈[]|*']]=.45;w=w*k[y]
    jj=y==CI['#'];gen=np.minimum(8,gn);wj=np.where(gn>=3,3.,1.)[jj];w[jj]=(.26 if onem else .2)*w[~jj].sum()*wj/wj.sum()
    return v,(v.P,v.so,gi,go,H,y,w)
