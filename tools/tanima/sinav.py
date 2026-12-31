# Sınav kümesi: gerçek elle yazılmış, eğitimde kullanılmayan (test+valid) sayısal ifadeler -> doğru sonucu LaTeX'ten hesapla
from ort import *;import json,math,sys
FNS={'sin':lambda d:math.sin(math.radians(d)),'cos':lambda d:math.cos(math.radians(d)),'tan':lambda d:math.tan(math.radians(d)),'cot':lambda d:1/math.tan(math.radians(d)),'log':math.log10,'ln':math.log}
def deger(l):
    T=[];q=tok(l);i=0
    while i<len(q):
        for f in FN:
            if q[i:i+len(f)]==list(f):T.append(f);i+=len(f);break
        else:T.append(q[i]);i+=1
    p=0;ops=0
    def pk():return T[p] if p<len(T) else None
    def E():
        nonlocal p,ops
        v=Te()
        while pk() in('+','-'):
            o=T[p];p+=1;ops+=1;r=Te();v=v+r if o=='+' else v-r
        return v
    def Te():
        nonlocal p,ops
        v=U()
        while pk() is not None:
            c=pk()
            if c in('\\times','\\cdot','*','\\div','/'):p+=1;ops+=1;r=U();v=v/r if c in('/','\\div') else v*r
            elif c in('(','\\frac','\\sqrt','\\pi') or c in FN:ops+=1;v*=P()
            else:break
        return v
    def U():
        nonlocal p
        if pk()=='-':p+=1;return -U()
        return P()
    def G():
        nonlocal p
        if pk()!='{':raise Kotu
        p+=1;v=E()
        if pk()!='}':raise Kotu
        p+=1;return v
    def P():
        nonlocal p,ops
        c=pk()
        if c is None:raise Kotu
        if c in FN:p+=1;ops+=1;v=FNS[c](P())
        elif c=='(':
            p+=1;v=E()
            if pk()!=')':raise Kotu
            p+=1
        elif c=='\\frac':p+=1;ops+=1;a=G();b=G();v=a/b
        elif c=='\\sqrt':p+=1;ops+=1;v=math.sqrt(G())
        elif c=='\\pi':p+=1;v=math.pi
        elif c.isdigit():
            s=''
            while pk() is not None and (pk().isdigit() or pk()=='.'):s+=T[p];p+=1
            v=float(s)
        else:raise Kotu
        if pk()=='^':
            p+=1
            if T[p:p+3]==['{','\\circ','}']:p+=3
            else:ops+=1;v=v**G()
        return v
    v=E()
    if p!=len(T):raise Kotu
    if isinstance(v,complex) or not math.isfinite(v):raise Kotu
    return v,ops
if __name__=='__main__':
    O=[]
    for ad in('test','valid'):
        v=Veri(ad)
        for i,l in enumerate(v.L):
            try:x,ops=deger(l)
            except Exception:continue
            if not ops or abs(x)>1e11 or (x and abs(x)<2e-4) or v.sn[i]>40:continue
            S=[v.P[v.so[j]:v.so[j+1]] for j in range(v.io[i],v.io[i+1])];H=float(v.H[i]);k=60/H
            A=np.concatenate(S);x0,y0=A.min(0);x1,y1=A.max(0)
            O.append({'l':l,'v':x,'s':[[[round(float((a-x0)*k),1)+100,round(float((b-y0)*k),1)+300] for a,b in s] for s in S],'b':[100,300,100+float((x1-x0)*k),300+float((y1-y0)*k)]})
    print(len(O),[o['l'] for o in O[:60]]);json.dump(O,open('sinav.json','w'))
