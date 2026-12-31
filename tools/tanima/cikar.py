# ağı ve ilişki ağını sayfadaki biçime çevirir: cikar.py <ağ.pt> <çıktı.js>
from ag import *;import sys,base64,json
S=torch.load(sys.argv[1]);m=Ag(tuple(S[k+'.weight'].shape[0] for k in('c1','c2','c3')),S['f1.weight'].shape[0]);m.load_state_dict(S);m.eval()
def bn(w,b,k):
    g=(k.weight/torch.sqrt(k.running_var+k.eps)).detach();return (w*g.view(-1,*[1]*(w.dim()-1))).detach(),(g*(b-k.running_mean)+k.bias).detach()
W=[]
for c,k in((m.c1,m.b1),(m.c2,m.b2),(m.c3,m.b3),(m.f1,m.b4)):W+=bn(c.weight,c.bias,k)
W+=[m.f2.weight.detach(),m.f2.bias.detach()]
# kanal başına ölçek yok; aşırı uçları kırpmak yerine katman ölçeği
q=[];s=[];n=[]
for w in W:
    a=w.numpy().ravel();k=max(np.abs(a).max()/127,1e-9);q.append(np.round(a/k).astype(np.int8));s.append(float(f'{k:.6g}'));n.append(len(a))
d=dict(c=CL,d=[m.c1.out_channels,m.c2.out_channels,m.c3.out_channels,m.f1.out_features],s=s,n=n,w=base64.b64encode(np.concatenate(q).tobytes()).decode())
open(sys.argv[2],'w').write(json.dumps(d,ensure_ascii=False,separators=(',',':')));print(sum(n),'ağırlık',len(d['w']))
