import numpy as np,ctypes,re,pickle,os
D=os.environ.get('TANIMA_CALISMA','.').rstrip('/')+'/' # ağ dosyaları ve ara veriler
VERI=os.environ.get('MATHWRITING','mathwriting-2024').rstrip('/')+'/'
_l=ctypes.CDLL(D+'ras.so')
def ras(P,so,gi,go,M,H):
    G=len(go)-1;O=np.empty((G,3,28,28),np.int8);F=np.empty((G,3),np.float32);p=lambda a:a.ctypes.data_as(ctypes.c_void_p)
    P=np.ascontiguousarray(P,np.float32);so=np.ascontiguousarray(so,np.int64);gi=np.ascontiguousarray(gi,np.int64);go=np.ascontiguousarray(go,np.int64);M=np.ascontiguousarray(M,np.float32);H=np.ascontiguousarray(H,np.float32)
    _l.ras(p(P),p(so),p(gi),p(go),ctypes.c_int64(G),p(M),p(H),p(O),p(F));return O,F
CL=[*'0123456789','+','-','*','/','(',')','.',',','=','√','#','°','sin','cos','tan','cot','log','ln',
 *'abcdefghijklmnopqrstuvwxyz',*'ABDEFGHIJLMNQRTY',
 'α','β','γ','δ','ε','η','θ','λ','μ','ν','ρ','σ','τ','φ','χ','ψ','ω','π','Δ','Σ','Ω','Γ','Φ','∂','∞','∫','<','>','≤','≥','≠','≈','±','→','|','[',']','{','}','!',':']
CI={c:i for i,c in enumerate(CL)}
MAP={'\\times':'x','\\cdot':'.','\\circ':'°','\\alpha':'α','\\beta':'β','\\gamma':'γ','\\delta':'δ','\\epsilon':'ε','\\varepsilon':'ε','\\eta':'η','\\theta':'θ','\\vartheta':'θ','\\lambda':'λ','\\mu':'μ','\\nu':'ν','\\rho':'ρ','\\sigma':'σ','\\tau':'τ','\\phi':'φ','\\varphi':'φ','\\chi':'χ','\\psi':'ψ','\\omega':'ω','\\pi':'π','\\Delta':'Δ','\\Sigma':'Σ','\\sum':'Σ','\\Omega':'Ω','\\Gamma':'Γ','\\Phi':'Φ','\\partial':'∂','\\infty':'∞','\\int':'∫','\\le':'≤','\\ge':'≥','\\ne':'≠','\\approx':'≈','\\pm':'±','\\rightarrow':'→','\\{':'{','\\}':'}','\\backslash':None,'\\prime':',',"'":',',
 'C':'c','K':'k','O':'o','P':'p','S':'s','U':'u','V':'v','W':'w','X':'x','Z':'z','\\div':':'}
def tok(l): return re.findall(r'\\[A-Za-z]+|\\.|[^\s]',l)
FN=['sin','cos','tan','cot','log','ln']
class Kotu(Exception):pass
def sira(l,bar0=False):
    """etiketi yazılış sırasında işaret listesine çevirir"""
    T=tok(l);i=0;o=[]
    def grp():
        nonlocal i
        if i<len(T) and T[i]=='{':
            i+=1;r=seq('}');i+=1;return r
        if i>=len(T):raise Kotu
        return one()
    def one():
        nonlocal i
        t=T[i];i+=1
        if t=='\\frac':
            a=grp();b=grp();return ['-']+a+b if bar0 else a+['-']+b
        if t=='\\sqrt':
            if i<len(T) and T[i]=='[':raise Kotu
            return ['√']+grp()
        if t in '^_':return grp()
        c=MAP.get(t,t)
        if c is None or c not in CI:raise Kotu
        return [c]
    def seq(end):
        nonlocal i
        r=[]
        while i<len(T) and T[i]!=end:
            for f in FN:
                if T[i:i+len(f)]==list(f):r.append(f);i+=len(f);break
            else:r+=one()
        return r
    r=seq(None)
    if i!=len(T):raise Kotu
    return r
class Veri:
    def __init__(s,ad):
        z=np.load(D+ad+'.npz');s.P=z['P'];s.pn=z['pn'];s.sn=z['sn'];s.so=np.r_[0,np.cumsum(s.pn)];s.io=np.r_[0,np.cumsum(s.sn)];s.L=pickle.load(open(D+ad+'.lab','rb'))
        a=s.so[:-1];mn=np.minimum.reduceat(s.P,a);mx=np.maximum.reduceat(s.P,a);s.b=np.c_[mn,mx] # x0 y0 x1 y1
        w=s.b[:,2]-s.b[:,0];h=s.b[:,3]-s.b[:,1];s.H=np.empty(len(s.sn),np.float32)
        for k in range(len(s.sn)):
            A,B=s.io[k],s.io[k+1];hh=h[A:B];q=hh[hh>.45*w[A:B]]
            if len(q)==0:q=np.maximum(hh,w[A:B]*.6)
            q=np.sort(q)[::-1];q=q[:max(1,int(np.ceil(len(q)*.7)))];s.H[k]=max(np.sort(q)[len(q)//2],1e-3)
