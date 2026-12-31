# sin/cos/tan sınavı: eğitimde olmayan (test+valid) yazıların gerçek kelime ve rakamlarından kurulan satırlar + yalın harf harf yazılmışlar
from ort import *;import json,math,random,sys
random.seed(4);R=[]
bank={}
for ad in('test','valid'):
    z=dict(np.load('h_'+ad+'.npz'));v=Veri(ad)
    for g,n,y,lp,ik in zip(z['gs'],z['gn'],z['y'],z['lp'],z['ik']):
        if lp<-1.2:continue
        S=[v.P[v.so[j]:v.so[j+1]] for j in range(g,g+n)];bank.setdefault(CL[y],[]).append((S,float(v.H[ik]),int(ik)))
print({k:len(bank.get(k,[])) for k in FN+['°','=','+','-','.','/','(',')','x']+list('0123456789')})
def ciz(parts):
    """parts: (işaret, ilişki) ; satıra dizer"""
    x=100;S=[];B=None
    for c,r in parts:
        s,H,_=random.choice(bank[c]);A=np.concatenate(s);x0,y0=A.min(0);x1,y1=A.max(0);bh=60 if c in '0123456789()/' else {'cos':36,'sin':52,'tan':58}.get(c,0);k=(bh/max(1e-3,y1-y0) if bh else 60/H)*random.uniform(.86,1.14);w=(x1-x0)*k;h=(y1-y0)*k
        if r==1:k*=.62;w*=.62;h*=.62
        tall=c in '0123456789()/' or c in FN
        if r==1:top=300-14-random.uniform(0,8)
        elif c=='-' or c=='+' or c=='x' or c=='=':top=332-h/2
        elif c=='.':top=334-h/2
        elif c in FN:top=362-h
        else:top=360-h+random.uniform(-4,4)
        S+=[[[round(float((a-x0)*k+x),1),round(float((b-y0)*k+top),1)] for a,b in q] for q in s];x+=w+random.uniform(5,16)
        if c in FN:x+=random.uniform(0,14)
    return S
O=[]
FNS={'sin':lambda d:math.sin(math.radians(d)),'cos':lambda d:math.cos(math.radians(d)),'tan':lambda d:math.tan(math.radians(d)),'cot':lambda d:1/math.tan(math.radians(d))}
while len(O)<240:
    f=random.choice(['sin','cos','tan','sin','cos']);a=random.choice([30,45,60,15,20,25,35,40,50,75,10,120,37,53]);dg=random.random()<.4;k=random.random();p=[];v=FNS[f](a);l=f+str(a)+('°' if dg else '')
    ang=[(c,0) for c in str(a)]+([('°',1)] if dg else [])
    if k<.45:p=[(f,0)]+ang
    elif k<.75:n=random.choice([2,5,10,8,12,50,100,250]);op=random.choice(['','x','.']);p=[(c,0) for c in str(n)]+([(op,0)] if op else [])+[(f,0)]+ang;v*=n;l=str(n)+op+l
    else:
        g=random.choice(['sin','cos']);b=random.choice([30,45,60,90]);op=random.choice('+-');p=[(f,0)]+ang+[(op,0),(g,0)]+[(c,0) for c in str(b)];w=FNS[g](b);v=v+w if op=='+' else v-w;l+=op+g+str(b)
    if abs(v)<2e-4:continue
    S=ciz(p);A=np.array([q for s in S for q in s]);O.append({'l':l,'v':round(v,14),'s':S,'b':[float(A[:,0].min()),float(A[:,1].min()),float(A[:,0].max()),float(A[:,1].max())],'y':333})
json.dump(O,open('trig.json','w'));print(len(O),[o['l'] for o in O[:12]])
