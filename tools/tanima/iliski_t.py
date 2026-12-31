from ag import *;import json,time
z=np.load('iliski_v.npz');X=z['X'];Y=z['Y'];torch.set_num_threads(1);t=time.time()
te=np.random.RandomState(2).rand(len(Y))<.1;m=nn.Sequential(nn.Linear(19,20),nn.ReLU(),nn.Linear(20,3));o=torch.optim.Adam(m.parameters(),4e-3);x=torch.from_numpy(X);y=torch.from_numpy(Y);tr=torch.from_numpy(np.where(~te)[0]);N=6000
for k in range(N):
    if time.time()-t>45:break
    for g in o.param_groups:g['lr']=6e-3*max(.02,1-(time.time()-t)/45)
    j=tr[torch.randint(len(tr),(1024,))];l=Fn.cross_entropy(m(x[j]),y[j],label_smoothing=.02);o.zero_grad();l.backward();o.step()
p=m(x[te]).argmax(1).numpy();yt=Y[te];print(k,'ilişki doğru',(p==yt).mean(),[(p[yt==c]==c).mean().round(4) for c in range(3)])
json.dump([[round(float(q),3) for q in w.detach().numpy().ravel()] for w in m.parameters()],open('iliski.json','w'))
