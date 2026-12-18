// League of Legends istemcisini izler (istemcinin yalnızca bu bilgisayara açık yerel arayüzü üzerinden):
// oyun aşaması, maç bulundu (sıra onayı), seçilen şampiyon ve kostüm. Kabul/ret yalnızca kullanıcı düğmeye basınca gönderilir.
const https = require('https');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const DD = process.env.CT_DDRAGON || 'https://ddragon.leagueoflegends.com/';

module.exports = function createLol({ net, log, onChange, dataDir }) {
  let cred = null, timer = 0, lastPs = 0, psBusy = false, stopped = false;
  const st = { phase: '', rc: null, champ: null, img: null };
  let champKey = '', champs = null, champsAt = 0;

  function readLockfile() {
    const list = [];
    if (process.env.CT_LOL_LOCKFILE) list.push(process.env.CT_LOL_LOCKFILE);
    if (process.platform === 'win32') for (const d of ['C', 'D', 'E', 'F']) list.push(d + ':\\Riot Games\\League of Legends\\lockfile');
    for (const f of list) {
      try {
        const p = fs.readFileSync(f, 'utf8').trim().split(':');  // LeagueClient:pid:port:password:https
        if (p.length >= 5 && /^\d+$/.test(p[2]) && p[3]) return { port: +p[2], pw: p[3] };
      } catch (e) {}
    }
    return null;
  }
  // Oyun başka bir klasöre kuruluysa çalışan istemcinin komut satırından bulunur (dakikada en çok bir kez)
  function fromProcess() {
    if (process.platform !== 'win32' || psBusy || Date.now() - lastPs < 60000) return;
    psBusy = true; lastPs = Date.now();
    let out = '';
    const ps = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
      "(Get-CimInstance Win32_Process -Filter \"name='LeagueClientUx.exe'\" | Select-Object -First 1).CommandLine"], { windowsHide: true });
    ps.stdout.on('data', d => { out += d; });
    ps.on('close', () => {
      psBusy = false;
      const port = /--app-port=(\d+)/.exec(out), pw = /--remoting-auth-token=([\w-]+)/.exec(out);
      if (port && pw && !cred) { cred = { port: +port[1], pw: pw[1] }; log('lol: istemci bulundu'); }
    });
    ps.on('error', () => { psBusy = false; });
  }

  function req(method, p) {
    return new Promise((ok, no) => {
      if (!cred) return no(new Error('bağlı değil'));
      const r = https.request({ host: '127.0.0.1', port: cred.port, path: p, method, rejectUnauthorized: false, timeout: 3000,
        headers: { Authorization: 'Basic ' + Buffer.from('riot:' + cred.pw).toString('base64'), Accept: 'application/json' } }, res => {
        let b = ''; res.setEncoding('utf8');
        res.on('data', d => { b += d; if (b.length > 2e6) r.destroy(); });
        res.on('end', () => { if (res.statusCode >= 400) return no(Object.assign(new Error('durum ' + res.statusCode), { status: res.statusCode })); try { ok(b ? JSON.parse(b) : null); } catch (e) { ok(null); } });
      });
      r.on('timeout', () => r.destroy(new Error('zaman aşımı')));
      r.on('error', no);
      r.end();
    });
  }

  function reqBin(p) {
    return new Promise((ok, no) => {
      if (!cred) return no(new Error('bağlı değil'));
      const r = https.request({ host: '127.0.0.1', port: cred.port, path: p, method: 'GET', rejectUnauthorized: false, timeout: 5000,
        headers: { Authorization: 'Basic ' + Buffer.from('riot:' + cred.pw).toString('base64') } }, res => {
        const parts = []; let n = 0;
        res.on('data', d => { n += d.length; if (n > 4e6) r.destroy(new Error('çok büyük')); else parts.push(d); });
        res.on('end', () => res.statusCode >= 400 ? no(new Error('durum ' + res.statusCode)) : ok({ buf: Buffer.concat(parts), type: String(res.headers['content-type'] || 'image/jpeg').split(';')[0] }));
      });
      r.on('timeout', () => r.destroy(new Error('zaman aşımı')));
      r.on('error', no);
      r.end();
    });
  }
  // Kostüm resmi doğrudan LoL istemcisinden: her kostüm, renk seçeneği (chroma) ve aşamalı kostüm dahil; internet gerekmez
  async function clientSkin(cid, skinId) {
    const j = await req('GET', '/lol-game-data/assets/v1/champions/' + cid + '.json');
    const skins = j && Array.isArray(j.skins) ? j.skins : [];
    let s = skins.find(x => x && x.id === skinId);
    if (!s && skinId) for (const x of skins) {
      if (Array.isArray(x.chromas) && x.chromas.some(c => c && c.id === skinId)) { s = x; break; }  // renk seçeneği: ana kostümün resmi
      const t = x.questSkinInfo && Array.isArray(x.questSkinInfo.tiers) ? x.questSkinInfo.tiers.find(t => t && t.id === skinId) : null;
      if (t) { s = { ...x, ...t, name: t.name || x.name }; break; }  // aşamalı kostüm: seçilen aşama
    }
    if (!s) s = skins.find(x => x && x.isBase) || skins[0];
    const p = s && (s.uncenteredSplashPath || s.splashPath);
    if (!p || !/^\/lol-game-data\/assets\/[\w\/.-]+$/.test(p)) return null;
    const { buf, type } = await reqBin(p);
    if (buf.length < 1000 || !/^image\/(jpeg|png|webp)$/.test(type)) return null;
    return { img: 'data:' + type + ';base64,' + buf.toString('base64'), name: String(j.name || ''), skin: s.isBase ? '' : String(s.name || '') };
  }

  async function champList() {
    if (champs && Date.now() - champsAt < 864e5) return champs;
    const cache = path.join(dataDir, 'lol-sampiyonlar.json');
    try {
      const v = await (await net.fetch(DD + 'api/versions.json')).json();
      const j = await (await net.fetch(DD + 'cdn/' + v[0] + '/data/tr_TR/champion.json')).json();
      const m = {};
      for (const c of Object.values(j.data || {})) if (/^\w+$/.test(c.id)) m[c.key] = { id: c.id, name: String(c.name || c.id) };
      champs = m; champsAt = Date.now();
      try { fs.writeFileSync(cache, JSON.stringify(m)); } catch (e) {}
    } catch (e) {
      if (!champs) { try { champs = JSON.parse(fs.readFileSync(cache, 'utf8')); champsAt = Date.now() - 864e5 + 6e5; } catch (x) { champs = null; } }
      log('lol: şampiyon listesi: ' + e.message);
    }
    return champs;
  }
  const imgCache = new Map();
  async function splash(id, skin) {
    for (const n of skin ? [skin, 0] : [0]) {
      const k = id + '_' + n;
      if (imgCache.has(k)) return imgCache.get(k);
      try {
        const r = await net.fetch(DD + 'cdn/img/champion/splash/' + k + '.jpg');
        if (!r.ok) continue;
        const buf = Buffer.from(await r.arrayBuffer());
        if (buf.length < 1000 || buf.length > 2e6) continue;
        const img = 'data:image/jpeg;base64,' + buf.toString('base64');
        if (imgCache.size > 6) imgCache.delete(imgCache.keys().next().value);
        imgCache.set(k, img); return img;
      } catch (e) { log('lol: resim ' + k + ': ' + e.message); }
    }
    return null;
  }
  async function setChamp(cid, skinId) {
    const key = cid ? cid + ':' + (skinId || 0) : '';
    if (key === champKey) return;
    champKey = key;
    if (!cid) { if (st.champ) { st.champ = null; st.img = null; emit(); } return; }
    let fromClient = null;
    try { fromClient = await clientSkin(cid, skinId); } catch (e) { log('lol: istemciden kostüm resmi alınamadı (' + e.message + '), internetten denenecek'); }
    if (champKey !== key) return;
    if (fromClient) { st.champ = { id: key, name: fromClient.skin || fromClient.name }; st.img = fromClient.img; emit(); return; }
    const list = await champList(), c = list && list[String(cid)];
    if (!c || champKey !== key) return;
    const skin = skinId && Math.floor(skinId / 1000) === cid ? skinId % 1000 : 0;
    const img = await splash(c.id, skin);
    if (champKey !== key) return;
    st.champ = { id: key, name: c.name }; st.img = img; emit();
  }

  let lastEmit = '';
  function emit() {
    const k = JSON.stringify([st.phase, st.rc, st.champ && st.champ.id, st.img ? st.img.length : 0]);
    if (k === lastEmit) return;
    lastEmit = k;
    try { onChange({ ...st }); } catch (e) { log('lol: ekran güncellenemedi: ' + e.message); }
  }

  const GAME = /^(ChampSelect|GameStart|InProgress|Reconnect|WaitingForStats|PreEndOfGame|EndOfGame)$/;
  async function tick() {
    if (stopped) return;
    let next = 10000;
    try {
      if (!cred) { cred = readLockfile(); if (!cred) fromProcess(); }
      if (cred) {
        const phase = String(await req('GET', '/lol-gameflow/v1/gameflow-phase') || 'None');
        st.phase = phase; next = 2000;
        if (phase === 'ReadyCheck') {
          next = 700;
          const r = await req('GET', '/lol-matchmaking/v1/ready-check').catch(() => null);
          st.rc = r ? { resp: String(r.playerResponse || 'None'), left: Math.max(0, Math.round(12 - (+r.timer || 0))) } : { resp: 'None', left: 12 };
        } else st.rc = null;
        if (phase === 'ChampSelect') {
          const s = await req('GET', '/lol-champ-select/v1/session').catch(() => null);
          const me = s && Array.isArray(s.myTeam) ? s.myTeam.find(x => x && x.cellId === s.localPlayerCellId) : null;
          if (me) await setChamp(+me.championId || +me.championPickIntent || 0, +me.selectedSkinId || 0);
        } else if (GAME.test(phase)) {
          if (!champKey) {  // program oyun ortasında açıldıysa şampiyonu oyun bilgisinden bul
            const [g, me] = await Promise.all([req('GET', '/lol-gameflow/v1/session').catch(() => null), req('GET', '/lol-summoner/v1/current-summoner').catch(() => null)]);
            const sel = g && g.gameData && Array.isArray(g.gameData.playerChampionSelections) ? g.gameData.playerChampionSelections : [];
            const mine = me && sel.find(x => (x.puuid && x.puuid === me.puuid) || (x.summonerInternalName && x.summonerInternalName === me.internalName));
            if (mine) await setChamp(+mine.championId || 0, +mine.selectedSkinIndex ? mine.championId * 1000 + +mine.selectedSkinIndex : 0);
          }
        } else await setChamp(0);
        emit();
      }
    } catch (e) {
      // istemci kapandı ya da yeniden başladı: bilgiler sıfırlanır, yeniden aranır
      if (cred) log('lol: bağlantı koptu (' + e.message + ')');
      cred = null; st.phase = ''; st.rc = null; await setChamp(0); emit();
      next = 5000;
    }
    timer = setTimeout(tick, next);
  }
  timer = setTimeout(tick, 1500);

  return {
    state: () => ({ ...st }),
    answer: async ok => { try { await req('POST', '/lol-matchmaking/v1/ready-check/' + (ok ? 'accept' : 'decline')); clearTimeout(timer); timer = setTimeout(tick, 150); return true; } catch (e) { log('lol: yanıt gönderilemedi: ' + e.message); return false; } },
    stop: () => { stopped = true; clearTimeout(timer); },
  };
};
