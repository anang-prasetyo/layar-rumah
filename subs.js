/* Pengelola subtitle: file eksternal (.srt/.vtt/.ass) dan subtitle tertanam di MKV.
   Teks digambar sendiri di atas video, jadi tidak bergantung pada dukungan browser. */
(() => {
  'use strict';

  const LANG = {
    ind: 'Indonesia', id: 'Indonesia', eng: 'Inggris', en: 'Inggris', may: 'Melayu', msa: 'Melayu', ms: 'Melayu',
    jpn: 'Jepang', ja: 'Jepang', kor: 'Korea', ko: 'Korea', chi: 'Mandarin', zho: 'Mandarin', zh: 'Mandarin',
    ara: 'Arab', ar: 'Arab', tha: 'Thai', th: 'Thai', vie: 'Vietnam', vi: 'Vietnam', spa: 'Spanyol', es: 'Spanyol',
    fre: 'Prancis', fra: 'Prancis', fr: 'Prancis', ger: 'Jerman', deu: 'Jerman', de: 'Jerman', und: ''
  };
  const store = {
    get: k => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* abaikan */ } }
  };

  const decode = buf => {
    const b = new Uint8Array(buf);
    if (b[0] === 0xFF && b[1] === 0xFE) return new TextDecoder('utf-16le').decode(b);
    if (b[0] === 0xFE && b[1] === 0xFF) return new TextDecoder('utf-16be').decode(b);
    try { return new TextDecoder('utf-8', { fatal: true }).decode(b); }
    catch { return new TextDecoder('windows-1252').decode(b); }
  };
  const secs = s => s.trim().replace(',', '.').split(':').reduce((v, x) => v * 60 + parseFloat(x), 0);

  function parseText(text) {
    text = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
    const cues = [];
    if (/^\s*\[Script Info\]/i.test(text) || /^Dialogue:/m.test(text)) {
      for (const line of text.split('\n')) {
        if (!line.startsWith('Dialogue:')) continue;
        const p = line.slice(9).split(',');
        const t = window.Mkv.cleanAss(p.slice(9).join(','));
        if (t) cues.push({ s: secs(p[1]), e: secs(p[2]), text: t });
      }
      return cues;
    }
    for (const block of text.split(/\n\s*\n/)) {
      const lines = block.split('\n');
      const i = lines.findIndex(l => l.includes('-->'));
      if (i < 0) continue;
      const m = /([\d:.,]+)\s*-->\s*([\d:.,]+)/.exec(lines[i]);
      const t = lines.slice(i + 1).join('\n').replace(/<[^>]*>/g, '').replace(/\{\\[^}]*\}/g, '').trim();
      if (m && t) cues.push({ s: secs(m[1]), e: secs(m[2]), text: t });
    }
    return cues;
  }

  function create({ video, layer, menu, button, cache, notify }) {
    let S = null; // sesi untuk satu film
    let shown = '';
    let raf = 0;
    let size = +store.get('lr:subsize') || 1;

    const makeTrack = (key, label, lang) => ({ key, label, lang, cues: [], seen: new Set(), dirty: false });
    function addCue(t, c) {
      const k = Math.round(c.s * 1000) + '|' + c.text;
      if (t.seen.has(k)) return;
      t.seen.add(k);
      t.cues.push(c);
      t.dirty = true;
    }

    function activeText(t, time) {
      if (t.dirty) { t.cues.sort((a, b) => a.s - b.s); t.dirty = false; }
      const c = t.cues;
      let lo = 0, hi = c.length - 1, last = -1;
      while (lo <= hi) { const m = (lo + hi) >> 1; if (c[m].s <= time) { last = m; lo = m + 1; } else hi = m - 1; }
      const out = [];
      for (let i = last; i >= 0 && i > last - 30; i--) {
        const end = c[i].e != null ? c[i].e : Math.min(c[i].s + 5, c[i + 1] && c[i + 1].s > c[i].s ? c[i + 1].s : Infinity);
        if (time < end) out.unshift(c[i].text);
      }
      return [...new Set(out)].join('\n');
    }

    function render() {
      const t = S && S.tracks.find(x => x.key === S.active);
      const text = t ? activeText(t, video.currentTime - S.delay) : '';
      if (text === shown) return;
      shown = text;
      layer.textContent = '';
      if (text) { const span = document.createElement('span'); span.textContent = text; layer.appendChild(span); }
    }
    const loop = () => { render(); raf = requestAnimationFrame(loop); };

    // pilih bawaan: bahasa yang terakhir dipakai, lalu Indonesia, lalu track default
    function autoPick() {
      if (S.userPicked) return;
      const pref = store.get('lr:sublang');
      if (pref === 'off') { S.active = null; return; }
      const isIndo = t => /^(ind|id)(-|$)/i.test(t.lang) || /indo|\bid\b/i.test(t.label);
      const t = (pref && S.tracks.find(x => x.lang && x.lang === pref))
        || S.tracks.find(isIndo) || S.tracks.find(x => x.def) || S.tracks[0];
      S.active = t ? t.key : null;
    }

    function select(key) {
      S.active = key;
      S.userPicked = true;
      const t = S.tracks.find(x => x.key === key);
      store.set('lr:sublang', t ? t.lang || '' : 'off');
      shown = null; render(); paint();
    }

    function paint() {
      button.classList.toggle('on', !!(S && S.active));
      if (menu.hidden || !S) return;
      menu.textContent = '';
      const add = (tag, cls, text, parent = menu) => {
        const e = document.createElement(tag);
        e.className = cls;
        if (text != null) e.textContent = text;
        parent.appendChild(e);
        return e;
      };
      const option = (label, on, fn) => {
        const b = add('button', 'menu-item' + (on ? ' on' : ''), label);
        b.type = 'button';
        b.addEventListener('click', fn);
      };
      add('h3', '', 'Subtitle');
      option('Mati', !S.active, () => select(null));
      S.tracks.forEach(t => option(t.label, S.active === t.key, () => select(t.key)));
      S.unsupported.forEach(label => add('p', 'menu-note', label));
      if (S.status) add('p', 'menu-note accent', S.status);
      else if (!S.tracks.length) add('p', 'menu-note', 'Tidak ada subtitle teks di film ini.');
      option('Muat file subtitle…', false, () => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.srt,.vtt,.ass,.ssa';
        const session = S;
        input.addEventListener('change', async () => {
          const f = input.files[0];
          if (!f || S !== session) return;
          const t = await fromFile(f, 'manual:' + f.name, f.name);
          if (!t) { notify('File subtitle tidak bisa dibaca.'); return; }
          S.tracks = S.tracks.filter(x => x.key !== t.key).concat(t);
          select(t.key);
        });
        input.click();
      });
      const stepper = (label, value, minus, plus) => {
        const row = add('div', 'menu-step');
        add('span', '', label, row);
        const a = add('button', 'chip', '−', row);
        add('b', '', value, row);
        const b = add('button', 'chip', '+', row);
        a.type = b.type = 'button';
        a.setAttribute('aria-label', label + ' kurangi');
        b.setAttribute('aria-label', label + ' tambah');
        a.addEventListener('click', minus);
        b.addEventListener('click', plus);
      };
      const delay = d => { S.delay = Math.round((S.delay + d) * 10) / 10; store.set('lr:subdelay:' + S.id, S.delay); shown = null; render(); paint(); };
      stepper('Jeda waktu', (S.delay > 0 ? '+' : '') + S.delay.toFixed(1) + ' dtk', () => delay(-0.5), () => delay(0.5));
      const resize = d => { size = Math.min(2, Math.max(0.6, Math.round((size + d) * 10) / 10)); store.set('lr:subsize', size); layer.style.setProperty('--sub-scale', size); paint(); };
      stepper('Ukuran', Math.round(size * 100) + '%', () => resize(-0.1), () => resize(0.1));
    }

    async function fromFile(file, key, label) {
      try {
        const cues = parseText(decode(await file.arrayBuffer()));
        if (!cues.length) return null;
        const t = makeTrack(key, label, '');
        cues.forEach(c => addCue(t, c));
        return t;
      } catch { return null; }
    }

    function describe(t, i) {
      const code = t.lang.toLowerCase().split('-')[0];
      const lang = code in LANG ? LANG[code] : t.lang;
      const parts = [lang, t.name && t.name !== lang ? t.name : ''].filter(Boolean);
      return (parts.join(' · ') || `Subtitle ${i + 1}`) + (t.forced ? ' (forced)' : '');
    }

    async function embedded(session, file, startAt) {
      const key = 'subs:' + session.id;
      let saved = null;
      try { saved = await cache.get(key); } catch { /* belum ada */ }
      if (S !== session) return;
      const addInfo = list => list.forEach(x => {
        const t = makeTrack('mkv:' + x.num, x.label, x.lang);
        t.def = x.def && !x.forced;
        (x.cues || []).forEach(c => addCue(t, c));
        session.tracks.push(t);
      });
      if (saved) {
        addInfo(saved.tracks);
        session.unsupported = saved.unsupported;
        autoPick(); paint();
        return;
      }
      session.status = 'Memeriksa subtitle di dalam file…';
      paint();
      const info = await window.Mkv.open(file);
      if (S !== session) return;
      const list = info.subs.map((t, i) => ({ num: t.num, label: describe(t, i), lang: t.lang, def: t.def, forced: t.forced, supported: t.supported, codec: t.codec }));
      session.unsupported = list.filter(t => !t.supported).map(t => `${t.label}: format ${t.codec.replace('S_', '')} (gambar/tidak didukung)`);
      const usable = list.filter(t => t.supported);
      addInfo(usable);
      session.status = usable.length ? 'Membaca subtitle… 0%' : '';
      autoPick(); paint();
      if (!usable.length) {
        if (list.length && !session.tracks.length) notify('Subtitle di film ini berbentuk gambar (PGS/VobSub), belum bisa ditampilkan. Pakai file .srt terpisah.', 8000);
        return;
      }
      session.ctl.seekTo = video.currentTime > 1 ? video.currentTime : startAt;
      let lastPct = -1;
      const complete = await window.Mkv.scan(file, info, session.ctl,
        cues => cues.forEach(c => { const t = session.tracks.find(x => x.key === 'mkv:' + c.track); if (t) addCue(t, c); }),
        f => {
          const p = Math.floor(f * 100);
          if (p === lastPct || S !== session) return;
          lastPct = p;
          session.status = p < 100 ? `Membaca subtitle… ${p}%` : '';
          shown = null; render(); paint();
        });
      if (!complete || S !== session) return;
      session.status = '';
      paint();
      const tracks = usable.map(u => ({ ...u, cues: session.tracks.find(x => x.key === 'mkv:' + u.num).cues }));
      cache.set(key, { tracks, unsupported: session.unsupported }).catch(() => {});
    }

    function clear() {
      if (S) S.ctl.stop = true;
      S = null;
      cancelAnimationFrame(raf);
      shown = '';
      layer.textContent = '';
      menu.hidden = true;
      button.classList.remove('on');
    }

    async function load(item, file, startAt) {
      clear();
      const session = S = { id: item.id, tracks: [], unsupported: [], active: null, status: '', userPicked: false, ctl: { stop: false, seekTo: null }, delay: +store.get('lr:subdelay:' + item.id) || 0 };
      layer.style.setProperty('--sub-scale', size);
      loop();
      for (const [i, s] of item.subs.entries()) {
        let t = null;
        try {
          const rest = s.name.replace(/\.[^.]+$/, '').slice(item.base.length).replace(/^[\s._-]+/, '');
          t = await fromFile(await s.getFile(), 'file:' + s.name, 'File: ' + (rest || s.name));
          if (t) t.lang = (/(?:^|[\s._-])(ind|id|indo|eng|en)$/i.exec(s.name.replace(/\.[^.]+$/, '')) || [])[1] || '';
        } catch { /* lewati */ }
        if (S !== session) return;
        if (t) session.tracks.push(t || makeTrack('x' + i, s.name, ''));
      }
      autoPick(); paint();
      if (item.ext === 'mkv' || item.ext === 'webm') {
        embedded(session, file, startAt).catch(() => {
          if (S !== session) return;
          session.status = '';
          session.unsupported.push('Subtitle di dalam file tidak bisa dibaca.');
          paint();
        });
      }
    }

    video.addEventListener('seeking', () => { if (S) S.ctl.seekTo = video.currentTime; });

    return {
      load, clear, paint,
      toggleMenu() { menu.hidden = !menu.hidden; paint(); },
      cycle() {
        if (!S || !S.tracks.length) return 'Tidak ada subtitle';
        const i = S.tracks.findIndex(t => t.key === S.active);
        const next = S.tracks[i + 1];
        select(next ? next.key : null);
        return next ? next.label : 'Subtitle mati';
      }
    };
  }

  window.Subs = { create, parseText };
})();
