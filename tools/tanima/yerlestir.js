// node yerlestir.js <ağ.json> [ilişki.json] : yeni eğitilen ağı page/index.html içine koyar
const fs=require("fs"),P=__dirname+"/../../page/index.html",[,,ag,il]=process.argv;let s=fs.readFileSync(P,"utf8");
const m=/^const MD=(\{.*\}),RL=(\[.*\]);$/m.exec(s);if(!m)throw new Error("sayfada ağ satırı bulunamadı");
const y="const MD="+(ag&&ag!=="-"?fs.readFileSync(ag,"utf8").trim():m[1])+",RL="+(il?fs.readFileSync(il,"utf8").trim():m[2])+";";
fs.writeFileSync(P,s.slice(0,m.index)+y+s.slice(m.index+m[0].length));console.log("ağ yerleştirildi",y.length);
