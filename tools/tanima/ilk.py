from ag import *;import json
v=Veri('train');R=VERI;ad={x[:-6]:i for i,x in enumerate(sorted(x for x in os.listdir(R+'train') if x.endswith('.inkml')))}
gi=[];go=[0];y=[];H=[];yok={}
for l in open(R+'symbols.jsonl'):
    d=json.loads(l);c=MAP.get(d['label'],d['label']);k=ad.get(d['sourceSampleId'])
    if c not in CI or k is None:yok[d['label']]=yok.get(d['label'],0)+1;continue
    s=[v.io[k]+j for j in d['strokeIndices']];gi+=s;go.append(len(gi));y.append(CI[c]);H.append(v.H[k])
y=np.array(y);print(len(y),'yok',len(yok),'eksik sınıf',[c for i,c in enumerate(CL) if not (y==i).any()])
n=np.bincount(y,minlength=len(CL));w=1/np.sqrt(n[y]);te=np.random.RandomState(1).rand(len(y))<.1
Q=(v.P,v.so,np.array(gi),np.array(go),np.array(H,np.float32),y,np.where(te,0,w));m=Ag().to(memory_format=torch.channels_last);egit(m,Q,1500,bs=384,yaz=500)
z=tahmin(m,v.P,v.so,Q[2],Q[3],Q[4]);print('ayrılan',(z.argmax(1)==y)[te].mean());torch.save(m.state_dict(),'m0.pt')
