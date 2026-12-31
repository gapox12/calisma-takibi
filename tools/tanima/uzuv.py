# yeniden ayırma için sıralama: nadir işaretleri içeren ifadeler önce
import pickle,re,collections,numpy as np,sys
from ort import *
v=Veri('train');c=collections.Counter();S=[]
for l in v.L:
    try:s=sira(l)
    except Kotu:s=None
    S.append(s)
    if s:c.update(set(s))
n=np.array([min((c[t] for t in s),default=0) if s else 10**9 for s in S]);R=np.random.RandomState(7);p=np.where(n<9e8,1/np.power(n+200,.5),0)*R.rand(len(n))**.25
o=np.argsort(-p);print(sum(x is not None for x in S),[ (k,v) for k,v in c.most_common()][-40:]);np.save('sira.npy',o)
