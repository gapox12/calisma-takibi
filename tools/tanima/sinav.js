// node sinav.js <html> <sınav.json> : her ifadenin sağına "=" koyup sayfanın kendi okuyucusunu çalıştırır
const fs=require("fs"),[,,html,js,ayr]=process.argv,src=fs.readFileSync(html,"utf8"),a=src.indexOf("function MXF(){"),b=src.indexOf("const MX=MXF();",a);
const MX=new Function(src.slice(a,b)+";return MXF()")(),E=JSON.parse(fs.readFileSync(js));
const box=P=>P.reduce((q,p)=>[Math.min(q[0],p[0]),Math.min(q[1],p[1]),Math.max(q[2],p[0]),Math.max(q[3],p[1])],[1e9,1e9,-1e9,-1e9]);
const YC=(A,B)=>{const f=A.filter(s=>s.b[3]-s.b[1]<.4*(s.b[2]-s.b[0])&&A.some(q=>q!==s&&q.b[3]<s.b[3]&&q.b[0]<s.b[2]&&q.b[2]>s.b[0])&&A.some(q=>q!==s&&q.b[1]>s.b[1]&&q.b[0]<s.b[2]&&q.b[2]>s.b[0])).sort((a,b)=>(b.b[2]-b.b[0])-(a.b[2]-a.b[0]))[0];if(f)return (f.b[1]+f.b[3])/2;const h=A.filter(s=>s.b[3]-s.b[1]>.5*(s.b[2]-s.b[0])).map(s=>(s.b[1]+s.b[3])/2).sort((a,b)=>a-b);return h[h.length>>1]??(B[1]+B[3])/2};
const EW=A=>{const h=A.map(s=>[s.b[3]-s.b[1],s.b[2]-s.b[0]]).filter(q=>q[0]>.5*q[1]).map(q=>q[0]).sort((a,b)=>a-b);return Math.max(24,Math.min(100,.6*(h[h.length>>1]||60)))}; // eşittir, yazının boyuyla orantılı
let ok=0,wr=0,no=0,T=[],W=[],N=[],as=0;
for(const e of E){const A=e.s.map(P=>({P,b:box(P)})),B=e.b,z=EW(A),y=e.y||YC(A,B),x=B[2]+22,q=(d)=>{const P=[[x,y+d*z/36],[x+z/3,y+d*z/36-.6],[x+2*z/3,y+d*z/36+.8],[x+z,y+d*z/36]];return {P,b:box(P)}};A.push(q(-8),q(8));
  const t0=performance.now(),r=MX.scan(A,[B[0]-5,B[1]-5,B[2]+30+z*1.2,B[3]+5],[]);T.push(performance.now()-t0);const o=r.find(z=>z.e.includes(A.length-1))||{};
  const v=o.t?+o.t.replace("°","").replace(",","."):null;if(v===null){no++;if(o.q)as++;N.push(e.l+(o.q?" ? "+o.q:""))}else if(Math.abs(v-e.v)<=6e-5+1e-4*Math.abs(e.v)*0+Math.abs(e.v)*1e-9)ok++;else{wr++;W.push(e.l+" -> "+o.m)}}
T.sort((a,b)=>a-b);const n=E.length,p=x=>(100*x/n).toFixed(1)+"%";console.log(html.split("/").pop(),js,`n=${n} doğru ${ok} (${p(ok)}) yanlış ${wr} (${p(wr)}) yazmadı ${no} (${p(no)}, ${as} tanesini sordu) süre orta ${T[n>>1].toFixed(0)}ms p95 ${T[n*.95|0].toFixed(0)}ms`);
if(ayr){console.log("YANLIŞ",W.slice(0,+ayr).join(" | "));console.log("YAZMADI",N.slice(0,+ayr).join(" | "))}
