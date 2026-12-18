// Medya çubuğu: ana süreçten gelen "şu an çalan" bilgisini gösterir, düğmeler ve ses çubuğu komut gönderir.
{
  const $ = id => document.getElementById(id);
  const APPS = [[/spotify/i, 'Spotify'], [/chrome/i, 'Chrome'], [/msedge|edge/i, 'Edge'], [/firefox/i, 'Firefox'], [/opera/i, 'Opera'], [/brave/i, 'Brave'], [/zunemusic|music/i, 'Medya Oynatıcı'], [/vlc/i, 'VLC']];
  const appName = id => { for (const [r, n] of APPS) if (r.test(id || '')) return n; return ''; };
  const PLAY = 'M8 5v14l11-7z', PAUSE = 'M6 5h4v14H6zM14 5h4v14h-4z';
  const SPK = 'M3 9h4l5-4v14l-5-4H3zM15.5 8.5a5 5 0 0 1 0 7l-1.4-1.4a3 3 0 0 0 0-4.2zM18.4 5.6a9 9 0 0 1 0 12.8L17 17a7 7 0 0 0 0-9.9z';
  const MUTED = 'M3 9h4l5-4v14l-5-4H3zM15.6 8.2 17.5 10l1.9-1.8 1.4 1.4-1.9 1.9 1.9 1.9-1.4 1.4-1.9-1.8-1.9 1.8-1.4-1.4 1.8-1.9-1.8-1.9z';
  const NOTE = $('art').innerHTML;
  let vol = 50, muted = false, dragging = false, holdUntil = 0, lastImg = '';

  function drawVol(v) {
    v = Math.max(0, Math.min(100, Math.round(v)));
    const shown = muted ? 0 : v;
    document.querySelector('#vr .fi').style.width = shown + '%';
    document.querySelector('#vr .th').style.left = shown + '%';
    $('vp').textContent = String(shown);
    $('vr').setAttribute('aria-valuenow', String(shown));
    $('mi').setAttribute('d', muted || v === 0 ? MUTED : SPK);
    $('mute').setAttribute('aria-label', muted ? 'Sesi aç' : 'Sesi kapat');
  }

  // kapaktan renk paleti: liquid tasarımın renkleri şarkıya göre değişir
  const DEF = ['#ff5a36', '#7a56e0', '#13a8a0'];
  function setPal(p) {
    const r = document.documentElement.style;
    p.forEach((c, i) => r.setProperty('--c' + (i + 1), c));
    r.setProperty('--tint', p === DEF ? 'transparent' : p[0].replace('rgb(', 'rgba(').replace(')', ',.2)'));
    window.media.theme(p === DEF ? null : p);
  }
  function hue(r, g, b) { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (!d) return 0; let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return (h * 60 + 360) % 360; }
  function palette(src) {
    const im = new Image();
    im.onload = () => {
      try {
        const c = document.createElement('canvas'); c.width = c.height = 32;
        const x = c.getContext('2d'); x.drawImage(im, 0, 0, 32, 32);
        const d = x.getImageData(0, 0, 32, 32).data, bins = {};
        for (let i = 0; i < d.length; i += 4) {
          const r = d[i], g = d[i + 1], b = d[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 510, s = mx ? (mx - mn) / mx : 0;
          if (l < .1 || l > .93) continue;
          const k = Math.round(hue(r, g, b) / 30) % 12, w = .15 + s * s, o = bins[k] || (bins[k] = { w: 0, r: 0, g: 0, b: 0 });
          o.w += w; o.r += r * w; o.g += g * w; o.b += b * w;
        }
        const top = Object.values(bins).sort((a, b) => b.w - a.w).slice(0, 3).map(o => {
          let [r, g, b] = [o.r / o.w, o.g / o.w, o.b / o.w];
          const mx = Math.max(r, g, b) || 1, f = Math.min(1.6, 235 / mx);  // canlandır
          return 'rgb(' + [r, g, b].map(v => Math.round(Math.min(255, v * f))).join(',') + ')';
        });
        while (top.length < 3) top.push(top[0] || DEF[top.length]);
        setPal(top);
      } catch (e) { setPal(DEF); }
    };
    im.src = src;
  }

  // LoL: seçilen şampiyonun resmi şarkı kapağının yerine arka plan ve renk kaynağı olur
  let lolImg = '';
  function applyBg() {
    const src = lolImg || lastImg;
    $('bg').style.backgroundImage = src ? 'url("' + src + '")' : '';
    document.body.classList.toggle('art', !!src);
    if (src) palette(src); else setPal(DEF);
  }
  const PH = { ChampSelect: 'Şampiyon seçiminde', GameStart: 'Oyun başlıyor', InProgress: 'Oyunda', Reconnect: 'Oyunda', WaitingForStats: 'Maç bitti', PreEndOfGame: 'Maç bitti', EndOfGame: 'Maç bitti' };
  window.media.onLol(s => {
    const img = s && typeof s.img === 'string' && s.img.startsWith('data:image/') ? s.img : '';
    if (img !== lolImg) { lolImg = img; applyBg(); }
    const p = $('lolp');
    if (s && s.champ && PH[s.phase]) { p.hidden = false; p.innerHTML = ''; const b = document.createElement('b'); b.textContent = s.champ.name; p.append(b, ' · ' + PH[s.phase]); }
    else p.hidden = true;
  });

  window.media.onNow(o => {
    if (!o || o.ok === false) {
      $('t').textContent = o && o.dead ? 'Medya kontrolü başlatılamadı' : 'Medya bilgisi alınamıyor';
      $('a').textContent = 'Düğmeler yine de çalışır';
    } else if (!o.t) {
      $('t').textContent = 'Şu an bir şey çalmıyor';
      $('a').textContent = 'Spotify, YouTube ya da başka bir şey çalınca burada görünür';
    } else {
      $('t').textContent = o.t;
      $('a').textContent = [o.a, appName(o.app)].filter(Boolean).join(' · ');
    }
    const img = o && typeof o.img === 'string' && o.img.startsWith('data:image/') ? o.img : '';
    if (img !== lastImg) {
      lastImg = img;
      const art = $('art');
      if (img) { art.style.backgroundImage = 'url("' + img + '")'; art.innerHTML = ''; }
      else { art.style.backgroundImage = ''; art.innerHTML = NOTE; }
      if (!lolImg) applyBg();
    }
    $('art').title = o && o.t ? (lastImg ? 'Kapak: ' + (o.cw || o.why || 'tamam') : 'Kapak yok · ' + [o.why, o.cw].filter(Boolean).join(' · ')) : '';
    const playing = o && o.st === 'Playing';
    $('ppi').setAttribute('d', playing ? PAUSE : PLAY);
    $('pp').setAttribute('aria-label', playing ? 'Duraklat' : 'Oynat');
    if (o && typeof o.vol === 'number' && !dragging && Date.now() > holdUntil) { vol = o.vol; muted = !!o.mute; drawVol(vol); }
  });

  for (const id of ['prev', 'pp', 'next'])
    $(id).addEventListener('click', () => window.media.cmd(id === 'pp' ? 'play' : id));
  $('mute').addEventListener('click', () => { muted = !muted; holdUntil = Date.now() + 1500; drawVol(vol); window.media.cmd('mute'); });

  // ses çubuğu: sürükle, tıkla, ok tuşları ve tekerlek
  const vr = $('vr');
  let sendT = 0, pendingV = null;
  function send(v) {
    pendingV = v;
    if (sendT) return;
    sendT = setTimeout(() => { sendT = 0; if (pendingV !== null) { window.media.cmd('vol ' + pendingV); pendingV = null; } }, 60);
  }
  function setFrom(v) { vol = Math.max(0, Math.min(100, Math.round(v))); muted = false; holdUntil = Date.now() + 1500; drawVol(vol); send(vol); }
  const at = e => { const r = vr.getBoundingClientRect(); return (e.clientX - r.left) / r.width * 100; };
  vr.addEventListener('pointerdown', e => { dragging = true; vr.classList.add('drag'); vr.setPointerCapture(e.pointerId); setFrom(at(e)); });
  vr.addEventListener('pointermove', e => { if (dragging) setFrom(at(e)); });
  const end = () => { if (!dragging) return; dragging = false; vr.classList.remove('drag'); holdUntil = Date.now() + 1500; };
  vr.addEventListener('pointerup', end); vr.addEventListener('pointercancel', end);
  vr.addEventListener('keydown', e => {
    const d = { ArrowRight: 2, ArrowUp: 2, ArrowLeft: -2, ArrowDown: -2, PageUp: 10, PageDown: -10 }[e.key];
    if (d) { e.preventDefault(); setFrom(vol + d); } else if (e.key === 'Home') setFrom(0); else if (e.key === 'End') setFrom(100);
  });
  $('vol').addEventListener('wheel', e => { e.preventDefault(); setFrom(vol + (e.deltaY < 0 ? 4 : -4)); }, { passive: false });
  drawVol(vol);

  // güncelleme hazır olunca düğme görünür
  window.media.onUpdate(u => { const b = $('upd'); b.hidden = false; b.textContent = 'Güncelle · ' + u.version; if (u.notes) b.title = u.notes + ' (yeniden başlatınca kurulur)'; });
  $('upd').addEventListener('click', () => window.media.restart());
  window.media.onMode(m => { $('cl').hidden = m !== 'claude'; });
  addEventListener('contextmenu', e => { e.preventDefault(); window.media.menu(); });
  let chkT = 0;
  $('chk').addEventListener('click', async () => {
    const b = $('chk'), t = $('chkt'); if (b.classList.contains('busy')) return;
    clearTimeout(chkT); b.classList.add('busy'); t.textContent = 'Denetleniyor…';
    let r; try { r = await window.media.checkUpdate(); } catch (e) { r = { state: 'error' }; }
    b.classList.remove('busy');
    t.textContent = r.state === 'ready' ? 'Yeni sürüm hazır' : r.state === 'latest' ? 'Güncel · ' + r.current : 'Bağlanamadı';
    chkT = setTimeout(() => { t.textContent = ''; }, 4000);
  });
  window.media.onVer(v => { $('cl').title = "Claude'un üst kısmını göster / gizle · sürüm " + v; });

  // Claude'un üst kısmını göster / gizle
  $('cl').addEventListener('click', async () => {
    const on = await window.media.toggleClean();
    $('cl').setAttribute('aria-pressed', String(!!on));
    $('cl').setAttribute('aria-label', on ? "Claude'un üst kısmını göster" : "Claude'un üst kısmını gizle");
  });
}
