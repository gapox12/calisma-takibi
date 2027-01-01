# Denklem sınavı: harfli bir eşitliğin yalnız sol yanı ve "=" yazılmış hâli. Program buraya kendiliğinden hiçbir şey yazmamalı.
import pickle,re,json,random,numpy as np
random.seed(5);O={'ayar':[],'sinav':[]}
LY=r"(?:[A-Za-z]|\\(?:alpha|beta|theta|lambda|omega|phi))"
for ad,hd in (('valid','ayar'),('test','sinav'),('train','tr')):
    L=pickle.load(open(ad+'.lab','rb'));z=np.load(ad+'.npz');so=np.r_[0,np.cumsum(z['sn'])];po=np.r_[0,np.cumsum(z['pn'])];P=z['P']
    for i,l in enumerate(L):
        if l.count('=')!=1 or '\n' in l or re.search(r'\\(?:begin|le|ge|ne|neq|leq|geq|equiv|approx|int|sum|lim|prod)',l):continue
        a,b=[x.strip() for x in l.split('=')]
        if not a or len(a)>34:continue
        g=re.sub(r'\\(?:sin|cos|tan|cot|log|ln|frac|sqrt|cdot|times|prime|left|right|pi)|sin|cos|tan|log|ln','',a)
        if not re.search(LY,g):continue
        prm=bool(re.search(r"prime|'",a));y=a.startswith('y')
        if ad=='train' and not(prm or y):continue
        S=[P[po[j]:po[j+1]] for j in range(so[i],so[i+1])];A=np.concatenate(S);k=900/max(1,A[:,0].max()-A[:,0].min()) 
        # "=" işaretini bul: üst üste iki yatay çizgi
        B=[(s[:,0].min(),s[:,1].min(),s[:,0].max(),s[:,1].max()) for s in S];eq=[]
        for p in range(len(B)):
            for q in range(p+1,min(len(B),p+2)):
                u,v=B[p],B[q];wu,wv=u[2]-u[0],v[2]-v[0]
                if min(wu,wv)>0 and max(u[3]-u[1],v[3]-v[1])<.45*min(wu,wv) and min(u[2],v[2])-max(u[0],v[0])>.6*max(wu,wv) and abs((u[1]+u[3])/2-(v[1]+v[3])/2)<1.1*max(wu,wv) and abs((u[1]+u[3])/2-(v[1]+v[3])/2)>.08*max(wu,wv):eq.append((p,q))
        if len(eq)!=1:continue
        p,q=eq[0];xr=max(B[p][2],B[q][2]);K=[j for j in range(len(S)) if (B[j][0]+B[j][2])/2<min(B[p][0],B[q][0]) or j in(p,q)]
        if len(K)<3:continue
        x0=A[:,0].min();y0=A[:,1].min();H=np.median(sorted([b[3]-b[1] for b in B if b[3]-b[1]>.5*(b[2]-b[0])] or [1],reverse=True)[:max(1,len(B)//2)]);k=50/max(1e-3,H)
        e={'l':a+'=','s':[[[round(float((c-x0)*k+100),1),round(float((d-y0)*k+300),1)] for c,d in S[j]] for j in K],'y':int(y),'p':int(prm)}
        O['ayar' if ad=='train' and i%2 else 'sinav' if ad=='train' else hd].append(e)
for k in O:
    random.shuffle(O[k]);Y=[e for e in O[k] if e['y'] or e['p']][:420];D=[e for e in O[k] if not(e['y'] or e['p'])][:300];O[k]=Y+D;print(k,len(Y),len(D),[e['l'] for e in Y[:14]]);json.dump(O[k],open('denk_%s.json'%('d' if k=='ayar' else 't'),'w'))
