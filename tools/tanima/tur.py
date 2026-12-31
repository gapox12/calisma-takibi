# tur.py <girdi ağ|-> <çıktı ağ> <adım> <lr> <dosya...>
from ag import *;from veri import *;import sys
a,b,ad,lr=sys.argv[1:5];v,Q=kur('train',sys.argv[5:]);y=Q[5];te=np.random.RandomState(1).rand(len(y))<.02;Q=Q[:6]+(np.where(te,0,Q[6]),);print(len(y),'örnek')
m=Ag()
if a!='-':m.load_state_dict(torch.load(a))
m=m.to(memory_format=torch.channels_last);egit(m,Q,int(ad),bs=512,lr=float(lr),yaz=400)
t=np.where(te)[0];go=np.r_[0,np.cumsum(np.diff(Q[3])[t])];gi=np.concatenate([Q[2][Q[3][i]:Q[3][i+1]] for i in t]);z=tahmin(m,Q[0],Q[1],gi,go,Q[4][t]);p=z.argmax(1);r=y[t]!=CI['#'];print('ayrılan: işaret',(p==y[t])[r].mean(),'anlamsız',(p==y[t])[~r].mean());torch.save(m.state_dict(),b)
