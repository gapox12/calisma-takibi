# üst/alt/satır içi ilişkisini gerçek yazıdan öğrenir -> küçük MLP
from ag import *;import json,sys
KAT={}
for c in '0123456789bdfhkltABDEFGHIJLMNQRTYδθλβΔΣΩΓΦ!':KAT[c]=0
for c in 'acemnorsuvwxziαεηνστωπκ∞':KAT[c]=1
for c in 'gpqyjμρφχψγ':KAT[c]=2
for c in ['(',')','[',']','|','{','}','∫','/']:KAT[c]=3
for c in ['+','-','=','*','.',',',':','°','<','>','≤','≥','≠','≈','±','→']:KAT[c]=4
for c in FN:KAT[c]=0
KAT['√']=5;KAT['∂']=0;KAT['#']=4
def yapi(l):
    """(işaret, taban indeksi, ilişki 0 satır 1 üst 2 alt) yazılış sırasıyla; kesir ve kök içi ayrı satır"""
    T=tok(l);i=0;O=[]
    def seq(end,par,rel,base):
        nonlocal i
        first=True
        while i<len(T) and T[i]!=end:
            for f in FN:
                if T[i:i+len(f)]==list(f):
                    O.append([f,base,rel if rel else (0 if base is not None else -1)]);i+=len(f)
                    if not rel:base=len(O)-1
                    break
            else:
                t=T[i];i+=1
                if t in '^_':
                    r=1 if t=='^' else 2;b=base if not rel else None
                    if T[i]=='{':i+=1;seq('}',None,r if b is not None else -9,b);i+=1
                    else:raise Kotu
                elif t=='\\frac':
                    for k in(0,1):
                        if T[i]!='{':raise Kotu
                        i+=1;seq('}',None,0,None);i+=1
                        if k==0:O.append(['-',None,-1])
                    base=None if not rel else base
                elif t=='\\sqrt':
                    if T[i]!='{':raise Kotu
                    O.append(['√',base,rel if rel else (0 if base is not None else -1)]);i+=1;seq('}',None,0,None);i+=1
                    if not rel:base=None
                else:
                    c=MAP.get(t,t)
                    if c is None or c not in CI:raise Kotu
                    O.append([c,base,rel if rel else (0 if base is not None else -1)])
                    if not rel:base=len(O)-1
    seq(None,None,0,None)
    return O
def geo(b,s,H):
    hb=np.maximum(b[:,3]-b[:,1],.25*H);d=lambda x:np.clip(x,-3,3)
    return np.stack([d(((s[:,1]+s[:,3])-(b[:,1]+b[:,3]))/2/hb),d((s[:,3]-b[:,3])/hb),d((s[:,1]-b[:,1])/hb),d((s[:,3]-s[:,1])/hb),d((s[:,3]-s[:,1])/H),d((b[:,3]-b[:,1])/H),d((s[:,0]-b[:,2])/H)],1).astype(np.float32)
if __name__=='__main__':
    v=Veri('train');B=[];S=[];H=[];K=[];Y=[]
    for f in sys.argv[1:]:
        z=np.load(f+'.npz');ik=z['ik'];ed=np.r_[0,np.where(np.diff(ik))[0]+1,len(ik)]
        for a,b in zip(ed[:-1],ed[1:]):
            try:O=yapi(v.L[ik[a]])
            except Exception:continue
            if len(O)!=b-a or [CI[o[0]] for o in O]!=list(z['y'][a:b]):continue
            bx=[]
            for j in range(a,b):
                q=v.b[z['gs'][j]:z['gs'][j]+z['gn'][j]];bx.append([q[:,0].min(),q[:,1].min(),q[:,2].max(),q[:,3].max()])
            for j,(c,ba,r) in enumerate(O):
                if ba is None or r<0 or z['lp'][a+j]<-3:continue
                B.append(bx[ba]);S.append(bx[j]);H.append(z['H'][a]);K.append((KAT[O[ba][0]],KAT[c]));Y.append(r)
    B=np.array(B,np.float32);S=np.array(S,np.float32);H=np.array(H,np.float32);K=np.array(K);Y=np.array(Y);X=np.concatenate([geo(B,S,H),np.eye(6,dtype=np.float32)[K[:,0]],np.eye(6,dtype=np.float32)[K[:,1]]],1);print(len(Y),np.bincount(Y))
    torch.set_num_threads(1);te=np.random.RandomState(2).rand(len(Y))<.1;m=nn.Sequential(nn.Linear(19,20),nn.ReLU(),nn.Linear(20,3));o=torch.optim.Adam(m.parameters(),4e-3);x=torch.from_numpy(X);y=torch.from_numpy(Y);tr=torch.from_numpy(np.where(~te)[0]);N=2500
    for g in o.param_groups:pass
    for k in range(N):
        for g in o.param_groups:g['lr']=4e-3*(1-k/N)+1e-4
        j=tr[torch.randint(len(tr),(2048,))];l=Fn.cross_entropy(m(x[j]),y[j],label_smoothing=.02);o.zero_grad();l.backward();o.step()
    p=m(x[te]).argmax(1).numpy();yt=Y[te];print('ilişki doğru',(p==yt).mean(),[(p[yt==c]==c).mean().round(4) for c in range(3)])
    json.dump([[round(float(q),3) for q in w.detach().numpy().ravel()] for w in m.parameters()],open('iliski.json','w'))
