// "Claude olmadan" sürümünü üretir: page/index.html (Claude'daki sayfanın kopyası) -> app/core/local.html
// Veriler bilgisayarda saklanır; 3B sahneler ve arkadaş görünümü kapalıdır.
// Kullanım: Claude'daki sayfa değişince page/index.html'i güncelle, sonra: node tools/make-local.js
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
let s = fs.readFileSync(path.join(root, 'page', 'index.html'), 'utf8');

function rep(a, b) {
  const n = s.split(a).length - 1;
  if (n !== 1) throw new Error('beklenen metin ' + n + ' kez bulundu: ' + a.slice(0, 60));
  s = s.replace(a, b);
}

// Claude'un kayıt sistemi yerine bilgisayardaki dosya (program üzerinden)
const SHIM = `<script>
(function(){
  const L = window.ctLocal; let st = {};
  try { st = JSON.parse((L && L.load()) || "{}") || {}; } catch (e) { st = {}; }
  let tmo = 0;
  const flush = () => { clearTimeout(tmo); tmo = 0; try { L && L.save(JSON.stringify(st)); } catch (e) {} };
  const persist = () => { clearTimeout(tmo); tmo = setTimeout(flush, 300); };
  addEventListener("beforeunload", () => { if (tmo) flush(); });
  const subs = new Set();
  const cp = v => v === undefined ? undefined : JSON.parse(JSON.stringify(v));
  const snapDoc = p => ({ id: p.split("/").pop(), exists: p in st, data: () => cp(st[p]), metadata: { fromCache: false, hasPendingWrites: false } });
  const inCol = (c, p) => p.startsWith(c + "/") && p.split("/").length === c.split("/").length + 1;
  const snapCol = c => { const docs = Object.keys(st).filter(p => inCol(c, p)).sort().map(snapDoc); return { docs, size: docs.length, empty: !docs.length, metadata: { fromCache: false } }; };
  let q = 0;
  const fire = () => { persist(); if (q) return; q = 1; setTimeout(() => { q = 0; subs.forEach(f => { try { f(); } catch (e) {} }); }, 0); };
  const rid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  function sub(f) { subs.add(f); setTimeout(f, 0); return () => subs.delete(f); }
  function doc(p) { return { id: p.split("/").pop(), path: p,
    get: async () => snapDoc(p),
    set: async (d, o) => { st[p] = o && o.merge && st[p] ? Object.assign(st[p], cp(d)) : cp(d); fire(); },
    update: async d => { if (!(p in st)) throw { code: "not_found" }; Object.assign(st[p], cp(d)); fire(); },
    delete: async () => { delete st[p]; fire(); },
    onSnapshot: n => sub(() => n(snapDoc(p))),
    collection: c => col(p + "/" + c) }; }
  function col(c) { return { path: c,
    doc: id => doc(c + "/" + (id || rid())),
    add: async d => { const r = doc(c + "/" + rid()); await r.set(d); return r; },
    get: async () => snapCol(c),
    onSnapshot: n => sub(() => n(snapCol(c))) }; }
  const db = { doc, collection: col };
  const user = { id: async () => "u_local", isOwner: async () => true, profiles: async () => ({}) };
  window.claude = { use: async n => n === "db" ? db : n === "user" ? user : null };
})();
</script>
<style>#st3,#sct,#anim,#inst,#mt,.lochide{display:none!important}</style>`;
rep('<head>', '<head>\n' + SHIM);

// 3B sahneler kapalı
rep('const X3=window.CT3D||null;', 'const X3=null;');
// Doğa sesleri programın içinden
for (const k of ['rain', 'fire', 'cafe', 'stream', 'night']) rep('"sounds/' + k + '.mp3"', '"snd-' + k + '.mp3"');
// Arkadaş görünümü kapalı
rep('<section class="card" data-pg="ozet" style="grid-column:1/-1">\n  <div class="ch"><h2>Birlikte çalışanlar</h2>',
    '<section class="card lochide" data-pg="ozet" style="grid-column:1/-1">\n  <div class="ch"><h2>Birlikte çalışanlar</h2>');
// Claude'a özgü mesajlar
rep('"Kayıt sistemi bu görünümde açılamadı; sayfayı claude.ai\'de oturum açıkken aç."', '"Kayıtlar açılamadı. Programı kapatıp yeniden aç."');

// Yeni kullanıcı kendi sınavlarını ekler (varsayılan sınav tarihleri boş)
rep('courses:DEF_C,exams:DEF_EX,nick:""', 'courses:DEF_C,exams:[],nick:""');

fs.writeFileSync(path.join(root, 'app', 'core', 'local.html'), s);
console.log('local.html', s.length);
