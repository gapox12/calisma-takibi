from ag import *;from veri import *;import sys
torch.set_num_threads(3);np.random.seed(5);torch.manual_seed(5)
v,Q=kur('train',['a2','a1'],der=1,onem=1);y=Q[5];te=np.random.RandomState(1).rand(len(y))<.02;Q=Q[:6]+(np.where(te,0,Q[6]),);print(len(y),'örnek',flush=True)
m=Ag((24,44,88),160).to(memory_format=torch.channels_last);A=int(sys.argv[2]);egit(m,Q,A,bs=512,lr=5e-3,yaz=500,sure=1,ls=.03)
t=np.where(te)[0];go=np.r_[0,np.cumsum(np.diff(Q[3])[t])];gi=np.concatenate([Q[2][Q[3][i]:Q[3][i+1]] for i in t]);z=tahmin(m,Q[0],Q[1],gi,go,Q[4][t]);p=z.argmax(1);r=y[t]!=CI['#'];print('ayrılan: işaret',(p==y[t])[r].mean(),'anlamsız',(p==y[t])[~r].mean());torch.save(m.state_dict(),sys.argv[1])
