# birimli tanım ve formül satırları: eğitimde olmayan gerçek yazılardan kurulur
import json,random,numpy as np,sys
from ort import *
from iliski import KAT
random.seed(11);bank={}
for ad in('test','valid'):
    z=dict(np.load('h_'+ad+'.npz'));v=Veri(ad)
    for g,n,y,lp,ik in zip(z['gs'],z['gn'],z['y'],z['lp'],z['ik']):
        if lp<-1.0:continue
        S=[v.P[v.so[j]:v.so[j+1]] for j in range(g,g+n)];A=np.concatenate(S);H=float(v.H[ik]);h=(A[:,1].max()-A[:,1].min())/H;c=CL[y];q=(S,H)
        if c in 'ckopsuvwxz':
            if h>.8:bank.setdefault(c.upper(),[]).append(q)
            if h<.72 or c in 'kp':bank.setdefault(c,[]).append(q)
        else:bank.setdefault(c,[]).append(q)
def ciz(l):
    x=100;S=[];i=0;top=lambda:0
    while i<len(l):
        c=l[i];i+=1;up=0;sub=0
        if c=='²':c='2';up=1
        elif c=='³':c='3';up=1
        elif c=='°':up=1
        elif c=='_':c=l[i];i+=1;sub=1
        elif c==' ':x+=16;continue
        elif c=='·':c='.'
        if c not in bank:return None
        s,H=random.choice(bank[c]);A=np.concatenate(s);x0,y0=A.min(0);x1,y1=A.max(0);bh=60 if c in '0123456789()/bdfhkltABCDEFGHIJKLMNOPQRTSUVWXYZθδβ' else 38 if c in 'acemnorsuvwxzσετω' else 0;k=(bh/max(1e-3,y1-y0) if bh else 60/H)*random.uniform(.88,1.12)*(.58 if up and c!='°' else .6 if sub else 1);w=(x1-x0)*k;h=(y1-y0)*k;t=KAT.get(c.lower() if c.lower() in 'ckopsuvwxz' else c,0)
        if up:tp=294-random.uniform(0,8)
        elif sub:tp=366-h/2
        elif c in '-+=':tp=332-h/2
        elif c=='.':tp=334-h/2
        elif c==',':tp=352
        elif c in 'pgqyjμρφχψγ':tp=326 if c!='φ' else 310
        else:tp=360-h
        tp+=random.uniform(-3,3)
        S+=[[[round(float((a-x0)*k+x),1),round(float((b-y0)*k+tp),1)] for a,b in q] for q in s];x+=w+random.uniform(5,15)
    return S
D=[('F=500N','muk','F',500),('F=12kN','muk','F',12e3),('A=20mm²','muk','A',20e-6),('L=2m','muk','L',2),('d=30mm','muk','d',.03),('E=200GPa','muk','E',200e9),('σ=25MPa','muk','σ',25e6),('m=5kg','din','m',5),('v=12m/s','din','v',12),('a=3m/s²','din','a',3),('T=300K','ter','T',300),('p=100kPa','ter','p',1e5),('ρ=1000kg/m³','aks','ρ',1000),('θ=30°','stat','θ',np.pi/6),('t=4s','din','t',4),('h=3m','aks','h',3),('I=5A','elk','I',5),('R=10Ω','elk','R',10),('M=40N·m','stat','M',40),('V=0,5m³','ter','V',.5),('Q=250kJ','ter','Q',250e3),('P=15kW','mak','P',15e3),('v_0=6m/s','din','v_0',6),('σ=F/A','muk','R:σ',0),('F=m·a','din','R:F',0),('τ=V/A','muk','R:τ',0)]
E=[('σ=F/A=','muk',{'F':[500,'N'],'A':[20,'mm²']},'25 MPa'),('F/A=','muk',{'F':[500,'N'],'A':[20,'mm²']},'25 MPa'),('F=m·a=','din',{'m':[5,'kg'],'a':[3,'m/s²']},'15 N'),('m·a=','din',{'m':[5,'kg'],'a':[3,'m/s²']},'15 N'),('σ=','muk',{'σ':[25,'MPa']},'25 MPa'),('E·ε=','muk',{'E':[200,'GPa'],'ε':[.001,'1']},'200 MPa'),('ρ·g·h=','aks',{'ρ':[1000,'kg/m³'],'h':[3,'m']},'29,43 kPa'),('v=v_0+a·t=','din',{'v_0':[6,'m/s'],'a':[3,'m/s²'],'t':[4,'s']},'18 m/s'),('F·sinθ=','stat',{'F':[100,'N'],'θ':[30,'°']},'50 N'),('2F=','stat',{'F':[100,'N']},'200 N'),('500N/20mm²=','muk',{},'25 MPa'),('12kN+3kN=','stat',{},'15 kN'),('V/R=','elk',{'V':[12,'V'],'R':[4,'Ω']},'3 A')]
O=[]
for r in range(9):
    for l,p,k,v in D:
        s=ciz(l)
        if s:O.append({'l':l,'p':p,'k':k,'v':v,'s':s})
    for l,p,e,t in E:
        s=ciz(l)
        if s:O.append({'l':l,'p':p,'e':e,'t':t,'s':s})
json.dump(O,open('drs.json','w'),ensure_ascii=False);print(len(O),'yok:',sorted({c for l,*_ in D+E for c in l if c not in bank and c not in '²³_ ·°'}))
