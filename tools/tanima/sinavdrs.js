const fs=require("fs"),[,,html,ayr]=process.argv,src=fs.readFileSync(html,"utf8"),a=src.indexOf("function MXF(){"),b=src.indexOf("const MX=MXF();",a);
const {MX,AJP}=new Function(src.slice(a,b)+";const MX=MXF();"+fs.readFileSync("../mx/ders.js","utf8")+";return {MX,AJP}")(),E=JSON.parse(fs.readFileSync(process.argv[4]||"drs.json"));
const box=P=>P.reduce((q,p)=>[Math.min(q[0],p[0]),Math.min(q[1],p[1]),Math.max(q[2],p[0]),Math.max(q[3],p[1])],[1e9,1e9,-1e9,-1e9]);
const C={def:[0,0,0,0],rel:[0,0,0,0],son:[0,0,0,0]},W=[],N=[];let T=[];
for(const e of E){const A=e.s.map(P=>({P,b:box(P)})),B=A.reduce((q,s)=>[Math.min(q[0],s.b[0]),Math.min(q[1],s.b[1]),Math.max(q[2],s.b[2]),Math.max(q[3],s.b[3])],[1e9,1e9,-1e9,-1e9]),p=AJP.pak(e.p),v={};
  for(const k in e.e||{}){const [x,u]=e.e[k],q=u==="1"?{v:1,d:[0,0,0,0,0,0,0]}:u==="°"?{v:Math.PI/180,d:[0,0,0,0,0,0,1]}:MX.uq(u);v[k]={v:x*q.v,d:q.d,us:u.replace(/[²³]/g,"").split(/[·\/]/)}}
  const t0=performance.now(),r=MX.scan(A,B,[],{v,s:p.s,f:p.f});T.push(performance.now()-t0);let k,ok=null,g="";
  if(e.t){k="son";const o=r.find(x=>x.t)||r.filter(x=>x.fo).map(x=>({t:x.fo.t,m:"öneri "+x.fo.t}))[0];if(o){ok=o.t===e.t;g=o.m}else g=(r.find(x=>x.q)||{}).q||""}
  else if(e.k.startsWith("R:")){k="rel";const o=r.find(x=>x.rel||x.def);if(o){ok=!!o.rel&&o.rel.k===e.k.slice(2)&&o.rel.f.replace(/[ *]/g,"")===e.l.replace(/[·]/g,"");g=o.rel?o.rel.f:o.def.k+"="+o.def.x}}
  else{k="def";const o=r.find(x=>x.def);if(o){ok=o.def.k===e.k&&Math.abs(o.def.v-e.v)<1e-6*Math.abs(e.v);g=o.def.k+" = "+o.def.x}}
  const c=C[k];c[0]++;if(ok===null){c[3]++;N.push(e.l+(g?" ? "+g:""))}else if(ok)c[1]++;else{c[2]++;W.push(e.l+" -> "+g)}}
T.sort((a,b)=>a-b);const f=(n,c)=>`${n}: n=${c[0]} doğru ${(100*c[1]/c[0]).toFixed(1)}% yanlış ${(100*c[2]/c[0]).toFixed(1)}% sessiz ${(100*c[3]/c[0]).toFixed(1)}%`;console.log(html.split("/").pop(),"|",f("tanım F=500N",C.def),"|",f("formül σ=F/A",C.rel),"|",f("sonuç σ=F/A=",C.son),`| orta ${T[T.length>>1].toFixed(0)}ms`);
if(ayr){console.log("YANLIŞ",W.slice(0,+ayr).join(" | "));console.log("SESSİZ",N.slice(0,+ayr).join(" | "))}
