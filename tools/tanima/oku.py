# inkml -> tek dosyada diziler
import os,re,sys,numpy as np,pickle
from multiprocessing import Pool
R=os.environ.get('MATHWRITING','mathwriting-2024').rstrip('/')+'/'
tr=re.compile(r'<trace [^>]*>([^<]*)</trace>');la=re.compile(r'type="label">([^<]*)<');nl=re.compile(r'type="normalizedLabel">([^<]*)<')
def bir(f):
    t=open(f,encoding='utf-8').read();m=nl.search(t) or la.search(t);S=[]
    for q in tr.findall(t):
        a=np.array(q.replace(',',' ').split(),dtype=np.float32).reshape(-1,3)[:,:2]
        if len(a)>90:a=a[np.unique(np.linspace(0,len(a)-1,90).astype(int))]
        S.append(a)
    return m.group(1).replace('&lt;','<').replace('&gt;','>').replace('&amp;','&'),S
if __name__=='__main__':
    for d in sys.argv[1:]:
        F=sorted(R+d+'/'+x for x in os.listdir(R+d) if x.endswith('.inkml'))
        with Pool(4) as p:O=p.map(bir,F,chunksize=400)
        L=[o[0] for o in O];sn=np.array([len(o[1]) for o in O]);st=[s for o in O for s in o[1]];pn=np.array([len(s) for s in st])
        np.savez(d+'.npz',P=np.concatenate(st),pn=pn,sn=sn);pickle.dump(L,open(d+'.lab','wb'));print(d,len(L),len(st),pn.sum(),flush=True)
