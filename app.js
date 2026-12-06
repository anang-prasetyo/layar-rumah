(() => {
  'use strict';

  /* ================= Util ================= */
  const $ = (s, r = document) => r.querySelector(s);
  const el = (tag, cls, html) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const extOf = n => { const i = n.lastIndexOf('.'); return i < 0 ? '' : n.slice(i + 1).toLowerCase(); };
  const baseOf = n => { const i = n.lastIndexOf('.'); return i < 0 ? n : n.slice(0, i); };
  const hash = s => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); };
  const fmtSize = b => (b >= 1e9 ? (b / 1e9).toFixed(1) + ' GB' : Math.max(1, Math.round(b / 1e6)) + ' MB');
  const fmt = s => {
    if (!isFinite(s)) return '0:00';
    s = Math.floor(s);
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0');
  };

  const ICONS = {
    prev: '<path d="M6 5h2.5v14H6zM19 5v14l-9.5-7z"/>',
    next: '<path d="M15.5 5H18v14h-2.5zM5 5l9.5 7L5 19z"/>',
    list: '<path d="M4 6h11M4 12h11M4 18h7" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M16 14v7l6-3.5z"/>',
    gear: '<circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    search: '<circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 16l5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    back: '<path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>',
    left: '<path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>',
    right: '<path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>',
    play: '<path d="M8 5v14l11-7z"/>',
    pause: '<path d="M6 5h4v14H6zM14 5h4v14h-4z"/>',
    back10: '<path d="M12 5V2L7 6l5 4V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z"/><text x="12" y="16.5" font-size="7" font-weight="700" text-anchor="middle" fill="currentColor">10</text>',
    fwd10: '<path d="M12 5V2l5 4-5 4V7a6 6 0 1 0 6 6h2a8 8 0 1 1-8-8z"/><text x="12" y="16.5" font-size="7" font-weight="700" text-anchor="middle" fill="currentColor">10</text>',
    volume: '<path d="M3 9v6h4l5 5V4L7 9z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    mute: '<path d="M3 9v6h4l5 5V4L7 9z"/><path d="M15 9l6 6M21 9l-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    cc: '<rect x="3" y="5" width="18" height="14" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><text x="12" y="15.3" font-size="7.5" font-weight="700" text-anchor="middle" fill="currentColor">CC</text>',
    full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    exitfull: '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'
  };
  const svg = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;
  const setIcon = (node, n) => { node.innerHTML = svg(n); };

  /* ================= Konfigurasi ================= */
  const VIDEO_EXT = new Set(['mp4', 'm4v', 'mkv', 'webm', 'mov', 'ogv']);
  const SUB_EXT = new Set(['srt', 'vtt', 'ass', 'ssa']);
  const IMG_EXT = new Set(['jpg', 'jpeg', 'png', 'webp']);
  const POSTER_NAMES = new Set(['poster', 'cover', 'folder', 'thumb']);
  const SKIP_DIRS = new Set(['System Volume Information', '@eaDir', 'lost+found']);
  const QUALITY = /\b(480p|576p|720p|1080p|2160p|4k|uhd|blu[- ]?ray|brrip|bdrip|web[- ]?dl|webrip|hdrip|dvdrip|hdtv|hd ?cam|hdts|x ?26[45]|h ?26[45]|hevc|hdr10?|10 ?bit|remux|yts|yify|rarbg|nf|amzn|dsnp|hmax|atmos|aac|ac3|dts)\b/i;
  const JUNK = /\b(sub(?:title)?s? ?indo(?:nesia)?|indo ?sub|sub ?eng(?:lish)?|dubbing|dubbed|dual ?audio|lk21|layarkaca21|indoxxi|ganool|pahe|extended|unrated|remastered|repack|proper|internal|director'?s cut)\b/i;

  const state = { items: [], entries: [], sequels: new Map(), sort: 'folder', kind: 'all', rootName: '', featured: null, saved: null, query: '', handle: null, canWrite: false };
  const els = {
    nav: $('#nav'), empty: $('#empty'), library: $('#library'), rows: $('#rows'), hero: $('#hero'),
    results: $('#results'), grid: $('#grid'), resultsTitle: $('#resultsTitle'),
    status: $('#status'), pick: $('#pickFolder'), reopen: $('#reopenFolder'), lastName: $('#lastName'),
    folderInput: $('#folderInput'), change: $('#changeFolder'), searchBox: $('#searchBox'), search: $('#search'),
    sheet: $('#sheet'), sheetPanel: $('#sheetPanel'), toast: $('#toast')
  };

  /* ================= IndexedDB (ingat folder) ================= */
  const idb = () => new Promise((res, rej) => {
    const r = indexedDB.open('layar-rumah', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  const idbGet = async k => {
    const db = await idb();
    return new Promise((res, rej) => { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
  };
  const idbSet = async (k, v) => {
    const db = await idb();
    return new Promise((res, rej) => { const q = db.transaction('kv', 'readwrite').objectStore('kv').put(v, k); q.onsuccess = () => res(); q.onerror = () => rej(q.error); });
  };

  /* ================= Metadata online (TMDB) ================= */
  const TMDB = 'https://api.themoviedb.org/3';
  const TMDB_IMG = 'https://image.tmdb.org/t/p/';
  const META_DIR = '_layar';
  const META_FILE = 'metadata.json';
  const meta = { rec: {}, files: new Map(), blobs: {}, busy: false };

  const tmdbKey = () => { try { return (localStorage.getItem('lr:tmdb') || '').trim(); } catch { return ''; } };
  const canWriteDisk = () => !!(state.handle && state.canWrite);
  const hasPoster = it => !!(it.poster || (it.meta && (it.meta.poster || it.meta.posterRemote)));
  const haystack = it => {
    const m = it.meta;
    return [it.title, it.name, it.episodes && it.episodes.map(e => e.name).join(' '), m && m.original, m && m.directors && m.directors.join(' '), m && m.cast && m.cast.map(c => c.name).join(' ')]
      .filter(Boolean).join(' ').toLowerCase();
  };

  function errMsg(e) {
    if (e.message === 'NOKEY') return 'API key TMDB belum diisi.';
    if (e.message === 'BADKEY') return 'API key ditolak TMDB. Periksa lagi key di Pengaturan.';
    if (e.message === 'NET') return 'Tidak bisa terhubung ke TMDB. Periksa internet; sebagian ISP kadang memblokirnya, coba ganti DNS atau pakai VPN.';
    return 'Gagal mengambil data (' + e.message + ').';
  }

  async function tmdb(path, params = {}) {
    const key = tmdbKey();
    if (!key) throw new Error('NOKEY');
    const u = new URL(TMDB + path);
    const opt = {};
    if (key.startsWith('eyJ')) opt.headers = { Authorization: 'Bearer ' + key };
    else u.searchParams.set('api_key', key);
    for (const [k, val] of Object.entries(params)) if (val != null && val !== '') u.searchParams.set(k, val);
    let r, tries = 0;
    for (;;) {
      try { r = await fetch(u, opt); } catch { throw new Error('NET'); }
      if ((r.status === 429 || r.status >= 500) && tries < 3) {
        tries++;
        await new Promise(res => setTimeout(res, (+r.headers.get('Retry-After') || tries) * 1000));
        continue;
      }
      break;
    }
    if (r.status === 401) throw new Error('BADKEY');
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }

  // hasil serial TV disamakan bentuknya dengan hasil film
  async function searchTmdb(type, query, year) {
    const params = { query, language: 'id-ID', include_adult: 'false' };
    params[type === 'tv' ? 'first_air_date_year' : 'year'] = year;
    const res = (await tmdb('/search/' + type, params)).results || [];
    return type === 'tv' ? res.map(r => ({ ...r, title: r.name, original_title: r.original_name, release_date: r.first_air_date })) : res;
  }
  async function searchManual(type, title, year) {
    const res = await searchTmdb(type, title, year);
    return res.length || !year ? res : searchTmdb(type, title, '');
  }

  async function fetchTvDetails(id) {
    const d = await tmdb('/tv/' + id, { language: 'id-ID', append_to_response: 'credits' });
    let overview = d.overview, tagline = d.tagline;
    if (!overview) {
      try { const en = await tmdb('/tv/' + id, { language: 'en-US' }); overview = en.overview; tagline = tagline || en.tagline; } catch { /* abaikan */ }
    }
    return {
      type: 'tv', tmdbId: d.id, title: d.name, original: d.original_name,
      year: (d.first_air_date || '').slice(0, 4), date: d.first_air_date || '',
      overview: overview || '', tagline: tagline || '', runtime: 0,
      rating: d.vote_average ? Math.round(d.vote_average * 10) / 10 : null,
      genres: (d.genres || []).map(g => g.name),
      directors: (d.created_by || []).map(c => c.name),
      cast: ((d.credits && d.credits.cast) || []).slice(0, 10).map(c => ({ name: c.name, role: c.character })),
      collection: null, seasons: {},
      posterPath: d.poster_path, backdropPath: d.backdrop_path,
      fetched: new Date().toISOString()
    };
  }

  const missingSeasons = show => {
    const m = show.meta;
    if (!show.isSeries || !m || m.type !== 'tv') return [];
    return [...new Set(show.episodes.map(e => e.ep.season))].filter(n => !(m.seasons && m.seasons[n]));
  };
  async function fetchSeasons(show, rec) {
    rec.seasons = rec.seasons || {};
    for (const n of new Set(show.episodes.map(e => e.ep.season))) {
      if (rec.seasons[n]) continue;
      const path = `/tv/${rec.tmdbId}/season/${n}`;
      try {
        const d = await tmdb(path, { language: 'id-ID' });
        let en = null;
        if ((d.episodes || []).some(e => !e.overview)) { try { en = await tmdb(path, { language: 'en-US' }); } catch { /* abaikan */ } }
        const eps = {};
        (d.episodes || []).forEach(e => {
          const alt = en && en.episodes.find(x => x.episode_number === e.episode_number);
          const generic = /^(episode|episod) \d+$/i.test(e.name || '');
          eps[e.episode_number] = {
            name: (generic && alt && alt.name) || e.name || '',
            overview: e.overview || (alt && alt.overview) || '',
            runtime: e.runtime || 0
          };
        });
        rec.seasons[n] = eps;
      } catch (e) {
        if (e.message === 'HTTP 404') rec.seasons[n] = {};
        else throw e;
      }
    }
  }

  async function fetchDetails(id) {
    const d = await tmdb('/movie/' + id, { language: 'id-ID', append_to_response: 'credits' });
    let overview = d.overview, tagline = d.tagline;
    if (!overview) {
      try { const en = await tmdb('/movie/' + id, { language: 'en-US' }); overview = en.overview; tagline = tagline || en.tagline; } catch { /* abaikan */ }
    }
    const crew = (d.credits && d.credits.crew) || [], cast = (d.credits && d.credits.cast) || [];
    return {
      tmdbId: d.id, title: d.title, original: d.original_title,
      year: (d.release_date || '').slice(0, 4), date: d.release_date || '',
      overview: overview || '', tagline: tagline || '', runtime: d.runtime || 0,
      rating: d.vote_average ? Math.round(d.vote_average * 10) / 10 : null,
      genres: (d.genres || []).map(g => g.name),
      directors: crew.filter(c => c.job === 'Director').map(c => c.name),
      cast: cast.slice(0, 10).map(c => ({ name: c.name, role: c.character })),
      collection: d.belongs_to_collection ? d.belongs_to_collection.name : null,
      posterPath: d.poster_path, backdropPath: d.backdrop_path,
      fetched: new Date().toISOString()
    };
  }

  async function storeImage(ref, blob) {
    meta.files.set(ref, async () => blob);
    if (canWriteDisk()) {
      try {
        const [folder, name] = ref.split('/');
        let d = await state.handle.getDirectoryHandle(META_DIR, { create: true });
        d = await d.getDirectoryHandle(folder, { create: true });
        const fh = await d.getFileHandle(name, { create: true });
        const w = await fh.createWritable();
        await w.write(blob);
        await w.close();
        return;
      } catch { /* jatuh ke penyimpanan browser */ }
    }
    meta.blobs[ref] = blob;
  }

  async function attachMatch(it, id, manual = false, score = null, type = 'movie') {
    const d = type === 'tv' ? await fetchTvDetails(id) : await fetchDetails(id);
    if (type === 'tv' && it.isSeries) await fetchSeasons(it, d);
    const grab = async (path, size, folder, key) => {
      if (!path) return;
      try {
        const r = await fetch(TMDB_IMG + size + path);
        if (!r.ok) throw new Error('img');
        const ref = `${folder}/${type === 'tv' ? 'tv-' : ''}${d.tmdbId}.jpg`;
        await storeImage(ref, await r.blob());
        d[key] = ref;
      } catch { d[key + 'Remote'] = TMDB_IMG + size + path; }
    };
    await grab(d.posterPath, 'w500', 'posters', 'poster');
    await grab(d.backdropPath, 'w1280', 'backdrops', 'backdrop');
    d.manual = !!manual;
    if (score != null) d.score = Math.round(score * 100) / 100;
    meta.rec[it.mkey] = d;
    applyMeta(it);
  }

  function applyMeta(it) {
    it.meta = meta.rec[it.mkey] || null;
    it.posterP = null;
    it.backdropP = null;
    it.title = (it.meta && it.meta.title) || it.guessTitle;
    it.year = (it.meta && it.meta.year) || it.guessYear;
    if (it.meta) it.fail = null;
    if (it.isSeries) it.episodes.forEach(e => { e.title = it.title; });
  }

  async function loadMeta(entries, root) {
    meta.rec = {}; meta.files = new Map(); meta.blobs = {};
    const inMeta = entries.filter(e => e.path[1] === META_DIR);
    const jf = inMeta.find(e => e.path.length === 3 && e.path[2] === META_FILE);
    inMeta.filter(e => e.path.length === 4).forEach(e => meta.files.set(e.path[2] + '/' + e.path[3], () => e.getFile()));
    if (jf) {
      try { meta.rec = JSON.parse(await (await jf.getFile()).text()).items || {}; } catch { /* file rusak */ }
      return;
    }
    try {
      const saved = await idbGet('meta:' + root);
      if (saved) {
        meta.rec = saved.items || {};
        meta.blobs = saved.blobs || {};
        Object.entries(meta.blobs).forEach(([ref, blob]) => meta.files.set(ref, async () => blob));
      }
    } catch { /* belum ada */ }
  }

  let saveChain = Promise.resolve();
  const saveMeta = () => (saveChain = saveChain.then(doSaveMeta, doSaveMeta));
  async function doSaveMeta() {
    if (window.DEMO) return true;
    const json = JSON.stringify({ version: 1, updated: new Date().toISOString(), items: meta.rec }, null, 1);
    if (canWriteDisk()) {
      try {
        const d = await state.handle.getDirectoryHandle(META_DIR, { create: true });
        const fh = await d.getFileHandle(META_FILE, { create: true });
        const w = await fh.createWritable();
        await w.write(json);
        await w.close();
        return true;
      } catch { toast('Gagal menulis ke HDD. Metadata disimpan di browser saja.', 6000); }
    }
    try { await idbSet('meta:' + state.rootName, { items: meta.rec, blobs: meta.blobs }); return true; } catch { return false; }
  }

  function refreshMetaButton() {
    const b = $('#btnMeta');
    if (meta.busy) return;
    const n = state.entries.filter(it => !it.meta).length;
    b.textContent = n ? `Update metadata (${n})` : 'Update metadata';
    b.title = n ? `${n} judul belum punya metadata` : 'Semua judul sudah punya metadata';
  }

  /* --- pencocokan otomatis --- */
  const ROMAN = { ii: '2', iii: '3', iv: '4', vi: '6', vii: '7', viii: '8', ix: '9' };
  const norm = str => {
    let t = String(str || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/&/g, ' and ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    t = t.replace(/^(the|a|an) /, '');
    return t.replace(/ (ii|iii|iv|vi|vii|viii|ix)$/, (m, r) => ' ' + ROMAN[r]);
  };
  const trailNum = t => { const m = /(?:^| )(\d{1,4})$/.exec(t); return m ? m[1] : ''; };
  function sim(a, b) {
    a = norm(a); b = norm(b);
    if (!a || !b) return 0;
    if (a === b) return 1;
    const ta = a.split(' '), tb = b.split(' '), sb = new Set(tb);
    const tok = (2 * ta.filter(t => sb.has(t)).length) / (ta.length + tb.length);
    const bg = t => { const z = t.replace(/ /g, ''), o = new Set(); for (let i = 0; i < z.length - 1; i++) o.add(z.slice(i, i + 2)); return o; };
    const A = bg(a), B = bg(b);
    let inter = 0; A.forEach(x => { if (B.has(x)) inter++; });
    const chr = A.size + B.size ? (2 * inter) / (A.size + B.size) : 0;
    let v = Math.max(tok, chr * 0.95);
    if (trailNum(a) !== trailNum(b)) v *= 0.7; // beda nomor sekuel
    return v;
  }
  function scoreResult(r, q, y) {
    const s = Math.max(sim(q, r.title), sim(q, r.original_title || ''));
    const ry = (r.release_date || '').slice(0, 4);
    let bonus = 0;
    if (y && ry) { const d = Math.abs(+y - +ry); bonus = d === 0 ? 0.25 : d === 1 ? 0.12 : -0.1; }
    return { s, score: s + bonus + Math.min(0.03, Math.log10((r.popularity || 0) + 1) * 0.01) };
  }
  async function matchType(it, type) {
    const cands = it.candidates && it.candidates.length ? it.candidates : [{ title: it.guessTitle, year: it.guessYear }];
    const plan = [];
    const add = (q, y, pri) => { if (q && !plan.some(x => x.q === q && x.y === (y || ''))) plan.push({ q, y: y || '', pri }); };
    cands.forEach((c, i) => { add(c.title, c.year, i); if (c.year) add(c.title, '', i); });
    cands.forEach((c, i) => {
      const short = c.title.split(/\s*[:–—-]\s+/)[0];
      if (short.length >= 3 && short !== c.title) add(short, c.year, i);
    });
    let best = null;
    for (const st of plan) {
      const res = await searchTmdb(type, st.q, st.y);
      for (const r of res.slice(0, 8)) {
        const sc = scoreResult(r, st.q, st.y);
        sc.score -= 0.08 * st.pri;
        if (!best || sc.score > best.score) best = { ...sc, r, y: st.y };
      }
      if (best && best.s === 1) {
        const ry = (best.r.release_date || '').slice(0, 4);
        if (!best.y || !ry || Math.abs(+best.y - +ry) <= 1) break;
      }
    }
    if (best && best.score >= 0.7) return { ok: true, id: best.r.id, score: best.score, type };
    return { ok: false, score: best ? best.score : -1, fail: best
      ? { reason: 'lowscore', best: { title: best.r.title, year: (best.r.release_date || '').slice(0, 4) } }
      : { reason: 'nohit' } };
  }
  // serial dicari di katalog TV; bila gagal, dicoba sebagai film
  async function autoMatch(it) {
    if (!it.isSeries) return matchType(it, 'movie');
    const tv = await matchType(it, 'tv');
    if (tv.ok) return tv;
    const mv = await matchType(it, 'movie');
    return mv.ok && mv.score >= 0.95 ? mv : tv;
  }

  async function updateMetadata(opts = {}) {
    if (meta.busy) return;
    if (!tmdbKey()) { openSettings(); toast('Isi dulu API key TMDB.'); return; }
    const all = !!opts.all;
    const todo = state.entries.filter(it => !it.meta || missingSeasons(it).length || (all && !it.meta.manual));
    if (!todo.length) { toast('Semua judul sudah punya metadata.'); return; }
    meta.busy = true;
    const b = $('#btnMeta');
    b.disabled = true;
    let ok = 0, miss = 0, next = 0, done = 0, stop = '';
    const worker = async () => {
      while (!stop && next < todo.length) {
        const it = todo[next++];
        try {
          if (!all && it.meta) {
            // metadata sudah ada, hanya lengkapi musim baru
            await fetchSeasons(it, it.meta); ok++;
          } else {
            const m = await autoMatch(it);
            if (m.ok) {
              const same = it.meta && it.meta.tmdbId === m.id && (it.meta.type || 'movie') === m.type;
              if (!same) { await attachMatch(it, m.id, false, m.score, m.type); ok++; }
            } else if (!it.meta) { it.fail = m.fail; miss++; }
          }
        } catch (e) {
          if (e.message === 'BADKEY' || e.message === 'NET') stop = errMsg(e);
          else if (!it.meta) { it.fail = { reason: 'error', note: e.message }; miss++; }
        }
        b.textContent = `Mengambil ${++done}/${todo.length}…`;
        if (ok && ok % 10 === 0) saveMeta();
      }
    };
    await Promise.all(Array.from({ length: 4 }, worker));
    await saveMeta();
    meta.busy = false;
    b.disabled = false;
    refreshAll();
    if (stop) toast(stop, 8000);
    else if (miss) openMissing();
    else toast(`Selesai: ${ok} judul dicocokkan atau diperbarui.`, 4500);
  }

  const reasonText = it => {
    const f = it.fail;
    if (!f) return 'Belum dicoba';
    if (f.reason === 'nohit') return 'TMDB tidak menemukan judul ini';
    if (f.reason === 'lowscore') return `Hasil terdekat kurang cocok: ${f.best.title}${f.best.year ? ' (' + f.best.year + ')' : ''}`;
    return 'Gagal mengambil data' + (f.note ? ` (${f.note})` : '');
  };

  function openMissing() {
    const list = state.entries.filter(it => !it.meta).sort(byTitle);
    const panel = els.sheetPanel;
    panel.className = 'sheet-panel settings wide';
    panel.innerHTML =
      `<button class="sheet-close" type="button" aria-label="Tutup">×</button>` +
      `<div>` +
        `<h2 id="sheetTitle">Judul tanpa metadata (${list.length})</h2>` +
        `<p class="sheet-meta">${list.length ? 'Pencarian otomatis memakai nama folder, lalu nama file. Klik sebuah film untuk mencocokkannya manual.' : 'Semua judul sudah punya metadata.'}</p>` +
        `<div class="missing-list">${list.map((it, i) =>
          `<button class="missing-item" type="button" data-i="${i}"><b>${esc(it.title)}${it.year ? ' (' + esc(it.year) + ')' : ''}</b>` +
          `<span>${esc(it.isSeries ? `Serial, ${it.episodes.length} episode, ${it.folder}` : it.folder + ' / ' + it.name)}</span><small>${esc(reasonText(it))}</small></button>`).join('')}</div>` +
      `</div>`;
    $('.sheet-close', panel).addEventListener('click', closeSheet);
    panel.querySelectorAll('.missing-item').forEach(btn => btn.addEventListener('click', () => openSheet(list[+btn.dataset.i], true)));
    els.sheet.hidden = false;
  }

  /* ================= Progres tontonan ================= */
  const pKey = it => 'lr:' + it.id;
  const getProg = it => { try { return JSON.parse(localStorage.getItem(pKey(it))) || null; } catch { return null; } };
  const setProg = (it, t, d, done) => { try { localStorage.setItem(pKey(it), JSON.stringify({ t, d, u: Date.now(), done: !!done })); } catch { /* abaikan */ } };
  const pct = it => { const p = getProg(it); return p && p.d && !p.done ? Math.min(100, (p.t / p.d) * 100) : 0; };
  const resumable = it => { const p = getProg(it); return !!p && !p.done && p.t > 30 && p.t < p.d * 0.95; };

  /* ================= Toast ================= */
  let toastT;
  function toast(msg, ms = 3200) {
    els.toast.textContent = msg;
    els.toast.classList.toggle('high', !playerEl.hidden);
    els.toast.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => els.toast.classList.remove('show'), ms);
  }

  /* ================= Pemindaian folder ================= */
  async function walk(dir, prefix, out) {
    for await (const [name, h] of dir.entries()) {
      if (name.startsWith('.') || name.startsWith('$') || SKIP_DIRS.has(name)) continue;
      if (h.kind === 'directory') {
        await walk(h, [...prefix, name], out);
      } else {
        out.push({ path: [...prefix, name], getFile: () => h.getFile() });
        if (out.length % 100 === 0) showStatus(`Memindai folder… ${out.length} file`);
      }
    }
  }

  function parseTitle(raw) {
    let s = raw.replace(/\[[^\]]*\]/g, ' ');
    let year = null;
    const py = s.match(/\((19\d{2}|20\d{2})\)/);
    if (py) { year = py[1]; s = s.replace(py[0], ' '); }
    s = s.replace(/\([^)]*\)/g, ' ')
      .replace(/[._]+/g, ' ')
      .replace(/^\s*(?:nonton|download|streaming)\s+(?:film\s+)?/i, '')
      .replace(/^\d{1,3}\s*[-.)]\s+/, '')
      .replace(/\s+/g, ' ').trim();
    let cut = s.length;
    const q = s.search(QUALITY); if (q > 0) cut = q;
    const j = s.search(JUNK); if (j > 0 && j < cut) cut = j;
    const maxY = new Date().getFullYear() + 1;
    const years = [...s.matchAll(/\b(19\d{2}|20\d{2})\b/g)].filter(m => m.index > 0 && m.index < cut && +m[1] <= maxY);
    if (years.length) {
      const y = years[years.length - 1];
      if (!year) year = y[1];
      cut = Math.min(cut, y.index);
    }
    const title = s.slice(0, cut).replace(/[\s\-–—:,;|]+$/, '').trim();
    return { title: title || s, year };
  }

  async function buildLibrary(entries, root) {
    const byDir = new Map();
    for (const e of entries) {
      const dir = e.path.slice(0, -1).join('/');
      if (!byDir.has(dir)) byDir.set(dir, []);
      byDir.get(dir).push(e);
    }
    const items = [];
    for (const [dir, list] of byDir) {
      const nm = e => e.path[e.path.length - 1];
      const vids = list.filter(e => VIDEO_EXT.has(extOf(nm(e))));
      if (!vids.length) continue;
      const subs = list.filter(e => SUB_EXT.has(extOf(nm(e))));
      const imgs = list.filter(e => IMG_EXT.has(extOf(nm(e))));
      const segs = dir.split('/');
      const single = vids.length === 1;
      const groupSegs = (!single || segs.length <= 1) ? segs : segs.slice(0, -1);

      for (const v of vids) {
        const name = nm(v), base = baseOf(name), low = base.toLowerCase();
        let file;
        try { file = await v.getFile(); } catch { continue; }

        const poster = imgs.find(i => baseOf(nm(i)).toLowerCase() === low)
          || (single ? imgs.find(i => POSTER_NAMES.has(baseOf(nm(i)).toLowerCase())) : null) || null;
        // "Eps 1" tidak boleh ikut mengambil subtitle milik "Eps 10"
        let mySubs = subs.filter(s => { const b = baseOf(nm(s)).toLowerCase(); return b.startsWith(low) && !/[\p{L}\p{N}]/u.test(b.charAt(low.length)); });
        if (!mySubs.length && single) mySubs = subs;

        // Jika film sendirian di foldernya, nama folder dianggap paling benar; nama file jadi cadangan
        const useFolder = single && segs.length > 1;
        const cands = [];
        const addCand = c => {
          if (c && c.title && !cands.some(x => x.title.toLowerCase() === c.title.toLowerCase() && (x.year || '') === (c.year || ''))) cands.push(c);
        };
        if (useFolder) addCand(parseTitle(segs[segs.length - 1]));
        addCand(parseTitle(base));
        const { title, year } = cands[0];
        items.push({
          id: dir + '/' + name + '|' + file.size,
          mkey: v.path.slice(1).join('/'),
          title, year, name, base,
          guessTitle: title, guessYear: year, candidates: cands,
          ext: extOf(name),
          size: file.size,
          modified: file.lastModified || 0,
          hue: hash(title) % 360,
          folder: segs.slice(1).join(' / ') || root,
          group: groupSegs[groupSegs.length - 1] || root,
          getFile: v.getFile,
          poster,
          dir, segs,
          dirPoster: [dir, dir.split('/').slice(0, -1).join('/')].map(d => (byDir.get(d) || []).find(i => IMG_EXT.has(extOf(nm(i))) && POSTER_NAMES.has(baseOf(nm(i)).toLowerCase()))).find(Boolean) || null,
          subs: mySubs.map(s => ({ name: nm(s), getFile: s.getFile }))
        });
      }
    }
    return items;
  }

  /* Gabungkan episode menjadi satu serial; film tetap berdiri sendiri */
  function buildEntries(items) {
    const found = Series.detect(items.map(it => ({ base: it.base, segs: it.segs, dir: it.dir })), parseTitle);
    const shows = new Map(), movies = [];
    items.forEach((it, i) => {
      const ep = found.get(i);
      if (!ep) { movies.push(it); return; }
      let s = shows.get(ep.key);
      if (!s) {
        s = {
          isSeries: true, id: 'series:' + ep.key, mkey: 'tv:' + ep.key, episodes: [],
          title: ep.show, guessTitle: ep.show, year: ep.year, guessYear: ep.year, candidates: ep.cands,
          hue: hash(ep.show) % 360, size: 0, modified: 0, poster: null, subs: [],
          group: 'Serial', folder: it.folder, ext: it.ext, name: ''
        };
        shows.set(ep.key, s);
      }
      it.ep = ep;
      it.show = s;
      s.episodes.push(it);
      s.size += it.size;
      s.modified = Math.max(s.modified, it.modified);
      s.poster = s.poster || it.dirPoster;
      if (!s.guessYear && ep.year) s.year = s.guessYear = ep.year;
    });
    shows.forEach(s => s.episodes.sort((a, b) => a.ep.season - b.ep.season || a.ep.ep - b.ep.ep || a.name.localeCompare(b.name, 'id', { numeric: true })));
    return [...movies, ...shows.values()];
  }

  const epCode = it => `S${it.ep.season} E${it.ep.ep}`;
  const epMeta = it => { const m = it.show && it.show.meta; return (m && m.seasons && m.seasons[it.ep.season] && m.seasons[it.ep.season][it.ep.ep]) || null; };
  const epName = it => { const m = epMeta(it); return (m && m.name) || `Episode ${it.ep.ep}`; };
  const fullTitle = it => it.ep ? `${it.show.title}  ·  ${epCode(it)}  ·  ${epName(it)}` : it.title;
  // daftar putar: episode serial, atau rangkaian sekuel
  const playlistOf = it => {
    if (it.show) return { name: it.show.title, list: it.show.episodes };
    return state.sequels.get(it) || null;
  };
  const neighbor = (it, step) => { const pl = playlistOf(it); return pl ? pl.list[pl.list.indexOf(it) + step] || null : null; };

  // episode yang sebaiknya diputar berikutnya untuk sebuah serial
  function upNext(show) {
    let last = null, lp = null;
    for (const e of show.episodes) { const p = getProg(e); if (p && (!lp || p.u > lp.u)) { last = e; lp = p; } }
    if (!last) return { item: show.episodes[0], started: false, u: 0 };
    if (lp.done) { const n = neighbor(last, 1); return { item: n || show.episodes[0], started: !!n, u: lp.u }; }
    return { item: last, started: true, u: lp.u };
  }
  const targetOf = e => (e.isSeries ? upNext(e).item : e);
  const isContinuing = e => (e.isSeries ? upNext(e).started : resumable(e));
  const lastWatched = e => (e.isSeries ? upNext(e).u : getProg(e).u);

  function refreshAll() {
    state.sequels = Series.sequels(state.entries.filter(e => !e.isSeries));
    renderLibrary();
    if (state.query) runSearch();
  }

  function showStatus(msg) { els.status.textContent = msg; }

  async function finishLoad(entries, root) {
    showStatus('Membaca daftar film…');
    state.rootName = root;
    if (window.DEMO) { meta.rec = DEMO.meta; meta.files = new Map(); meta.blobs = {}; } else await loadMeta(entries, root);
    state.items = await buildLibrary(entries, root);
    state.entries = buildEntries(state.items);
    state.items.forEach(it => { it.title = it.guessTitle; it.year = it.guessYear; });
    state.entries.forEach(applyMeta);
    state.items.filter(it => it.show).forEach(it => { it.title = it.show.title; it.hue = it.show.hue; });
    state.sequels = Series.sequels(state.entries.filter(e => !e.isSeries));
    if (!state.items.length) {
      showStatus('Tidak ada file video (mp4, mkv, webm, mov) di folder ini. Coba pilih folder lain.');
      return;
    }
    showStatus('');
    els.empty.hidden = true;
    els.library.hidden = false;
    els.searchBox.hidden = false;
    els.change.hidden = !!window.DEMO;
    $('#btnMeta').hidden = !!window.DEMO;
    $('#btnSettings').hidden = !!window.DEMO;
    state.featured = null;
    renderLibrary();
    window.scrollTo(0, 0);
  }

  async function loadFromHandle(handle, canWrite) {
    state.handle = handle;
    state.canWrite = !!canWrite;
    showStatus('Memindai folder…');
    const entries = [];
    try {
      await walk(handle, [handle.name], entries);
    } catch (e) {
      showStatus('Gagal membaca folder. Pastikan HDD terhubung, lalu coba lagi.');
      return;
    }
    await finishLoad(entries, handle.name);
  }

  async function loadFromInput(files) {
    state.handle = null;
    state.canWrite = false;
    const entries = [...files]
      .filter(f => !f.webkitRelativePath.split('/').some(p => p.startsWith('.') || p.startsWith('$') || SKIP_DIRS.has(p)))
      .map(f => ({ path: (f.webkitRelativePath || f.name).split('/'), getFile: async () => f }));
    const root = entries[0] ? entries[0].path[0] : 'Folder';
    await finishLoad(entries, root);
  }

  async function pickFolder() {
    if ('showDirectoryPicker' in window) {
      try {
        const h = await window.showDirectoryPicker({ id: 'layar-rumah', mode: 'readwrite' });
        state.saved = h;
        idbSet('dir', h).catch(() => {});
        await loadFromHandle(h, true);
      } catch (e) {
        if (e.name === 'AbortError') return;
        toast('Pemilih folder tidak tersedia, memakai mode dasar.');
        els.folderInput.click();
      }
    } else {
      els.folderInput.click();
    }
  }

  /* ================= Poster ================= */
  async function imageUrl(it, kind) {
    const k = kind + 'P';
    if (it[k]) return it[k];
    it[k] = (async () => {
      try {
        if (kind === 'poster' && it.poster) return URL.createObjectURL(await it.poster.getFile());
        const m = it.meta;
        if (m && m[kind]) { const get = meta.files.get(m[kind]); if (get) return URL.createObjectURL(await get()); }
        if (m && m[kind + 'Remote']) return m[kind + 'Remote'];
      } catch { /* abaikan */ }
      return null;
    })();
    return it[k];
  }
  async function applyPoster(it, nodes) {
    const u = await imageUrl(it, 'poster');
    if (!u) return;
    nodes.forEach(n => { n.style.backgroundImage = `url("${u}")`; n.classList.add('has-img'); });
  }
  async function applyBackdrop(it, node) {
    const u = await imageUrl(it, 'backdrop');
    if (!u) return false;
    node.style.backgroundImage = `url("${u}")`;
    node.classList.add('has-img', 'sharp');
    return true;
  }
  const io = new IntersectionObserver(list => {
    for (const en of list) {
      if (en.isIntersecting) { io.unobserve(en.target); applyPoster(en.target._item, [en.target]); }
    }
  }, { rootMargin: '300px' });

  /* ================= Tampilan perpustakaan ================= */
  const subLine = it => it.isSeries ? [it.year, `${it.episodes.length} episode`].filter(Boolean).join(' · ') : it.year || it.ext.toUpperCase();

  function makeCard(it, note) {
    const b = el('button', 'card');
    b.type = 'button';
    const p = pct(targetOf(it));
    b.innerHTML =
      `<span class="poster" style="--h:${it.hue}">` +
        `<span class="poster-title">${esc(it.title)}</span>` +
        (it.year ? `<span class="poster-year">${it.year}</span>` : '') +
        (it.isSeries ? `<span class="badge">Serial</span>` : '') +
        (p ? `<span class="bar"><i style="width:${p}%"></i></span>` : '') +
      `</span>` +
      `<span class="card-title">${esc(it.title)}</span>` +
      `<span class="card-sub">${esc(note || subLine(it))}</span>`;
    const poster = $('.poster', b);
    poster._item = it;
    if (hasPoster(it)) io.observe(poster);
    b.addEventListener('click', () => openSheet(it));
    return b;
  }

  function addRow(title, list, noteFn) {
    if (!list.length) return;
    const sec = el('section', 'row');
    sec.innerHTML =
      `<h2>${esc(title)}</h2>` +
      `<div class="row-wrap">` +
        `<button class="row-btn prev" type="button" aria-label="Geser ke kiri">${svg('left')}</button>` +
        `<div class="track"></div>` +
        `<button class="row-btn next" type="button" aria-label="Geser ke kanan">${svg('right')}</button>` +
      `</div>`;
    const track = $('.track', sec);
    list.forEach(it => track.appendChild(makeCard(it, noteFn && noteFn(it))));
    $('.prev', sec).addEventListener('click', () => track.scrollBy({ left: -track.clientWidth * 0.85, behavior: 'smooth' }));
    $('.next', sec).addEventListener('click', () => track.scrollBy({ left: track.clientWidth * 0.85, behavior: 'smooth' }));
    els.rows.appendChild(sec);
  }

  /* ---------- Urutan & filter ---------- */
  const byTitle = (a, b) => a.title.localeCompare(b.title, 'id', { numeric: true });
  // dalam satu folder: urut tahun rilis (sekuel berurutan), lalu judul
  const byOrder = (a, b) => (a.year || '9999').localeCompare(b.year || '9999') || byTitle(a, b);
  // nilai kosong selalu ditaruh paling belakang
  const byNum = (get, dir) => (a, b) => {
    const x = get(a), y = get(b);
    if (!x || !y) return (x ? -1 : y ? 1 : 0) || byTitle(a, b);
    return (x - y) * dir || byTitle(a, b);
  };
  const yearOf = e => +e.year || 0;
  const ratingOf = e => (e.meta && e.meta.rating) || 0;
  const SORTS = {
    folder: ['Per folder', null],
    az: ['Judul A–Z', byTitle],
    za: ['Judul Z–A', (a, b) => byTitle(b, a)],
    yearNew: ['Tahun terbaru', byNum(yearOf, -1)],
    yearOld: ['Tahun terlama', byNum(yearOf, 1)],
    rating: ['Rating tertinggi', byNum(ratingOf, -1)],
    added: ['Baru ditambahkan', byNum(e => e.modified, -1)],
    long: ['Durasi terpanjang', byNum(e => (!e.isSeries && e.meta && e.meta.runtime) || 0, -1)],
    size: ['Ukuran terbesar', byNum(e => e.size, -1)]
  };
  const KINDS = { all: () => true, movie: e => !e.isSeries, series: e => e.isSeries };
  const visible = () => state.entries.filter(KINDS[state.kind]);

  function renderLibrary() {
    els.rows.innerHTML = '';
    const items = visible();
    const cont = items.filter(isContinuing).sort((a, b) => lastWatched(b) - lastWatched(a));
    const contNote = e => (e.isSeries ? `Lanjut ${epCode(targetOf(e))}` : '');
    if (state.sort === 'folder') {
      addRow('Lanjutkan menonton', cont, contNote);
      if (items.length > 10) addRow('Baru ditambahkan', [...items].sort((a, b) => b.modified - a.modified).slice(0, 20));
      const groups = new Map();
      items.forEach(it => { if (!groups.has(it.group)) groups.set(it.group, []); groups.get(it.group).push(it); });
      [...groups.keys()].sort((a, b) => a.localeCompare(b, 'id', { numeric: true }))
        .forEach(g => addRow(g, groups.get(g).sort(g === 'Serial' ? byTitle : byOrder)));
    } else {
      const grid = el('div', 'grid');
      [...items].sort(SORTS[state.sort][1]).forEach(it => grid.appendChild(makeCard(it)));
      els.rows.appendChild(grid);
    }
    if (!items.length) els.rows.appendChild(el('p', 'none', 'Belum ada judul untuk filter ini.'));
    renderHero(cont);
    refreshMetaButton();
  }

  function metaLine(it) {
    const m = it.meta;
    const bits = [it.year];
    if (it.isSeries) {
      const seasons = new Set(it.episodes.map(e => e.ep.season)).size;
      if (seasons > 1) bits.push(`${seasons} musim`);
      bits.push(`${it.episodes.length} episode`);
    }
    if (m) {
      if (m.runtime) bits.push(`${Math.floor(m.runtime / 60)}j ${m.runtime % 60}m`);
      if (m.rating) bits.push(`★ ${m.rating}`);
      if (m.genres && m.genres.length) bits.push(m.genres.slice(0, 3).join(', '));
    } else if (!it.isSeries) {
      bits.push(it.ext.toUpperCase(), fmtSize(it.size));
    }
    return bits.filter(Boolean).join('   ');
  }

  const playLabel = e => {
    const t = targetOf(e);
    const verb = resumable(t) ? 'Lanjutkan' : 'Putar';
    return e.isSeries ? `${verb} ${epCode(t)}` : verb;
  };

  function renderHero(cont) {
    const pool = visible();
    let it = cont[0] || state.featured;
    if (!it || !pool.includes(it)) it = pool[Math.floor(Math.random() * pool.length)];
    els.hero.hidden = !it;
    if (!it) return;
    state.featured = it;
    const target = targetOf(it);
    const p = getProg(target);
    const ov = it.meta && it.meta.overview;

    els.hero.style.setProperty('--h', it.hue);
    els.hero.innerHTML =
      `<div class="hero-bg"></div>` +
      `<div class="hero-copy">` +
        (resumable(target) ? `<p class="hero-kicker">Lanjutkan dari ${fmt(p.t)}</p>` : '') +
        `<h1>${esc(it.title)}</h1>` +
        `<p class="hero-meta">${esc(metaLine(it))}</p>` +
        (ov ? `<p class="hero-overview">${esc(ov)}</p>` : '') +
        `<div class="hero-actions">` +
          `<button class="btn-primary" type="button" data-act="play">${svg('play')} ${playLabel(it)}</button>` +
          `<button class="btn-ghost" type="button" data-act="info">${it.isSeries ? 'Daftar episode' : 'Info'}</button>` +
        `</div>` +
      `</div>` +
      `<div class="hero-poster poster" style="--h:${it.hue}">` +
        `<span class="poster-title">${esc(it.title)}</span>` +
        (it.year ? `<span class="poster-year">${it.year}</span>` : '') +
      `</div>`;
    $('[data-act=play]', els.hero).addEventListener('click', () => play(targetOf(it)));
    $('[data-act=info]', els.hero).addEventListener('click', () => openSheet(it));
    const bg = $('.hero-bg', els.hero);
    applyBackdrop(it, bg).then(ok => { if (!ok) applyPoster(it, [bg]); });
    applyPoster(it, [$('.hero-poster', els.hero)]);
  }

  /* ================= Pencarian ================= */
  function runSearch() {
    const q = els.search.value.trim().toLowerCase();
    state.query = q;
    if (!q) {
      els.results.hidden = true;
      els.library.hidden = false;
      return;
    }
    const found = state.entries.filter(it => haystack(it).includes(q)).sort(SORTS[state.sort][1] || byTitle);
    els.library.hidden = true;
    els.results.hidden = false;
    els.grid.innerHTML = '';
    els.resultsTitle.textContent = found.length ? `${found.length} hasil untuk “${els.search.value.trim()}”` : `Tidak ada film yang cocok dengan “${els.search.value.trim()}”`;
    found.forEach(it => els.grid.appendChild(makeCard(it)));
  }

  /* ================= Lembar detail ================= */
  function episodeRow(e, label, title, desc, current) {
    const b = el('button', 'ep' + (current ? ' current' : ''));
    b.type = 'button';
    const p = getProg(e);
    const status = p && p.done ? 'Selesai ditonton' : resumable(e) ? `Sampai ${fmt(p.t)}` : '';
    b.innerHTML =
      `<span class="ep-num">${esc(label)}</span>` +
      `<span class="ep-body"><b>${esc(title)}</b>` +
        (desc ? `<span class="ep-desc">${esc(desc)}</span>` : '') +
        (status ? `<small>${status}</small>` : '') +
        (pct(e) ? `<span class="bar"><i style="width:${pct(e)}%"></i></span>` : '') +
      `</span>`;
    return b;
  }
  function playlistRows(box, list, current, onPick) {
    list.forEach((e, i) => {
      const m = e.ep ? epMeta(e) : null;
      const row = e.ep
        ? episodeRow(e, String(e.ep.ep), epName(e), (m && m.overview) || e.name, e === current)
        : episodeRow(e, String(i + 1), e.title, e.year || '', e === current);
      row.addEventListener('click', () => onPick(e));
      box.appendChild(row);
    });
  }

  function openSheet(it, autoRematch = false) {
    if (it.show) it = it.show;
    const target = targetOf(it);
    const p = getProg(target);
    const canResume = resumable(target);
    const watched = it.isSeries ? it.episodes.some(getProg) : !!p;
    const m = it.meta;
    const seq = it.isSeries ? null : state.sequels.get(it);
    const facts = [];
    if (m && m.directors && m.directors.length) facts.push([m.type === 'tv' ? 'Kreator' : 'Sutradara', m.directors.join(', ')]);
    if (m && m.cast && m.cast.length) facts.push(['Pemeran', m.cast.slice(0, 8).map(c => c.name).join(', ')]);
    if (m && m.collection) facts.push(['Koleksi', m.collection]);
    if (!it.isSeries) facts.push(['File', `${it.name} (${fmtSize(it.size)}${it.subs.length ? ', ' + it.subs.length + ' file subtitle' : ''})`]);
    facts.push(['Folder', it.folder]);

    const panel = els.sheetPanel;
    panel.className = 'sheet-panel';
    panel.innerHTML =
      `<button class="sheet-close" type="button" aria-label="Tutup">×</button>` +
      `<div class="poster" style="--h:${it.hue}"><span class="poster-title">${esc(it.title)}</span>${it.year ? `<span class="poster-year">${it.year}</span>` : ''}</div>` +
      `<div>` +
        `<h2 id="sheetTitle">${esc(it.title)}</h2>` +
        (m && m.tagline ? `<p class="sheet-tagline">${esc(m.tagline)}</p>` : '') +
        `<p class="sheet-meta">${esc(metaLine(it))}</p>` +
        (m && m.overview ? `<p class="sheet-overview">${esc(m.overview)}</p>` : '') +
        `<dl class="facts">${facts.map(([k, val]) => `<dt>${k}</dt><dd>${esc(val)}</dd>`).join('')}</dl>` +
        (canResume ? `<div class="sheet-progress"><div class="bar"><i style="width:${pct(target)}%"></i></div><small>Terakhir ditonton sampai ${fmt(p.t)} dari ${fmt(p.d)}</small></div>` : '') +
        `<div class="sheet-actions">` +
          `<button class="btn-primary" type="button" data-act="play">${svg('play')} ${playLabel(it)}</button>` +
          (canResume ? `<button class="btn-ghost" type="button" data-act="restart">Dari awal</button>` : '') +
          (watched ? `<button class="btn-ghost" type="button" data-act="reset">Hapus riwayat</button>` : '') +
          `<button class="btn-ghost" type="button" data-act="rematch">${m ? 'Cocokkan ulang' : 'Cari metadata'}</button>` +
        `</div>` +
        `<div class="rematch" hidden>` +
          `<div class="rematch-form">` +
            `<select aria-label="Jenis"><option value="movie">Film</option><option value="tv">Serial TV</option></select>` +
            `<input class="q" type="text" value="${esc(it.guessTitle)}" aria-label="Judul">` +
            `<input class="yr" type="text" inputmode="numeric" maxlength="4" placeholder="Tahun" value="${esc(it.guessYear || '')}" aria-label="Tahun rilis">` +
            `<button class="btn-ghost" type="button" data-act="search">Cari</button>` +
          `</div>` +
          `<div class="rematch-list"></div>` +
        `</div>` +
      `</div>` +
      (it.isSeries || seq ? `<div class="episodes"></div>` : '');

    applyPoster(it, [$('.poster', panel)]);
    $('.sheet-close', panel).addEventListener('click', closeSheet);
    $('[data-act=play]', panel).addEventListener('click', () => play(target));
    const rs = $('[data-act=restart]', panel);
    if (rs) rs.addEventListener('click', () => play(target, true));
    const rm = $('[data-act=reset]', panel);
    if (rm) rm.addEventListener('click', () => { (it.isSeries ? it.episodes : [it]).forEach(e => localStorage.removeItem(pKey(e))); closeSheet(); refreshAll(); });

    const epBox = $('.episodes', panel);
    if (it.isSeries) {
      const seasons = [...new Set(it.episodes.map(e => e.ep.season))];
      const show = n => {
        epBox.innerHTML = '';
        if (seasons.length > 1) {
          const tabs = el('div', 'tabs');
          seasons.forEach(s => {
            const t = el('button', 'chip' + (s === n ? ' on' : ''), s === 0 ? 'Spesial' : `Musim ${s}`);
            t.type = 'button';
            t.addEventListener('click', () => show(s));
            tabs.appendChild(t);
          });
          epBox.appendChild(tabs);
        } else epBox.appendChild(el('h3', '', 'Episode'));
        playlistRows(epBox, it.episodes.filter(e => e.ep.season === n), target, e => play(e));
      };
      show(target.ep.season);
    } else if (seq) {
      epBox.appendChild(el('h3', '', esc(seq.name)));
      playlistRows(epBox, seq.list, it, e => openSheet(e));
    }

    const box = $('.rematch', panel), list = $('.rematch-list', panel), kind = $('select', box);
    kind.value = (m ? m.type === 'tv' : it.isSeries) ? 'tv' : 'movie';
    // film tunggal tidak punya daftar episode, jadi hanya serial yang bisa memilih "Serial TV"
    kind.hidden = !it.isSeries;
    $('[data-act=rematch]', panel).addEventListener('click', () => {
      if (!tmdbKey()) { openSettings(); toast('Isi dulu API key TMDB.'); return; }
      box.hidden = !box.hidden;
      if (!box.hidden) $('.q', box).focus();
    });
    const doSearch = async () => {
      const q = $('.q', box).value.trim(), yr = $('.yr', box).value.trim(), type = kind.value;
      if (!q) return;
      list.textContent = 'Mencari…';
      try {
        const res = (await searchManual(type, q, yr)).slice(0, 6);
        list.innerHTML = '';
        if (!res.length) { list.textContent = 'Tidak ada hasil. Coba ubah judul atau kosongkan tahun.'; return; }
        res.forEach(r => {
          const orig = r.original_title && r.original_title !== r.title ? ' / ' + r.original_title : '';
          const b = el('button', 'match-item', `<b>${esc(r.title)}</b><span>${esc((r.release_date || '').slice(0, 4) + orig)}</span>`);
          b.type = 'button';
          b.addEventListener('click', async () => {
            list.textContent = 'Mengambil data…';
            try {
              await attachMatch(it, r.id, true, null, type);
              await saveMeta();
              refreshAll();
              openSheet(it);
            } catch (e) { list.textContent = errMsg(e); }
          });
          list.appendChild(b);
        });
      } catch (e) { list.textContent = errMsg(e); }
    };
    $('[data-act=search]', box).addEventListener('click', doSearch);
    kind.addEventListener('change', doSearch);
    box.addEventListener('keydown', e => { if (e.key === 'Enter') doSearch(); });

    els.sheet.hidden = false;
    panel.scrollTop = 0;
    $('.btn-primary', panel).focus();
    if (autoRematch && tmdbKey()) { box.hidden = false; doSearch(); }
  }
  function closeSheet() { els.sheet.hidden = true; }
  els.sheet.addEventListener('mousedown', e => { if (e.target === els.sheet) closeSheet(); });

  function openSettings() {
    const panel = els.sheetPanel;
    panel.className = 'sheet-panel settings';
    const where = canWriteDisk()
      ? `Metadata dan gambar disimpan di folder film Anda: <code>${esc(state.rootName)}/${META_DIR}/</code>. Ikut terbawa bersama HDD.`
      : 'Folder ini tidak bisa ditulis, jadi metadata disimpan di penyimpanan browser ini. Pakai Chrome atau Edge dan izinkan edit folder agar tersimpan di HDD.';
    panel.innerHTML =
      `<button class="sheet-close" type="button" aria-label="Tutup">×</button>` +
      `<div>` +
        `<h2 id="sheetTitle">Pengaturan metadata</h2>` +
        `<p class="sheet-meta">Sumber data: TMDB. Daftar gratis di <a href="https://www.themoviedb.org/settings/api" target="_blank" rel="noopener">themoviedb.org/settings/api</a>, lalu salin API Key (v3) atau API Read Access Token ke kolom di bawah.</p>` +
        `<label class="field">API key TMDB<input id="keyInput" type="password" autocomplete="off" spellcheck="false" value="${esc(tmdbKey())}"></label>` +
        `<div class="sheet-actions">` +
          `<button class="btn-primary" type="button" data-act="save">Simpan dan update</button>` +
          `<button class="btn-ghost" type="button" data-act="test">Tes koneksi</button>` +
        `</div>` +
        `<div class="sheet-actions">` +
          `<button class="btn-ghost" type="button" data-act="missing">Judul tanpa metadata (${state.entries.filter(i => !i.meta).length})</button>` +
          `<button class="btn-ghost" type="button" data-act="all">Cocokkan ulang semua otomatis</button>` +
        `</div>` +
        `<p class="field-note" id="keyNote"></p>` +
        `<p class="sheet-path">${where}</p>` +
        `<p class="sheet-path">Metadata dan gambar berasal dari TMDB. Aplikasi ini memakai API TMDB tetapi tidak didukung atau disertifikasi oleh TMDB.</p>` +
      `</div>`;
    const input = $('#keyInput', panel), note = $('#keyNote', panel);
    const save = () => { try { localStorage.setItem('lr:tmdb', input.value.trim()); } catch { /* abaikan */ } };
    $('.sheet-close', panel).addEventListener('click', closeSheet);
    $('[data-act=test]', panel).addEventListener('click', async () => {
      save();
      note.textContent = 'Menguji…';
      try { await tmdb('/configuration'); note.textContent = 'Koneksi dan API key valid.'; }
      catch (e) { note.textContent = errMsg(e); }
    });
    $('[data-act=save]', panel).addEventListener('click', () => {
      save();
      if (!tmdbKey()) { note.textContent = 'API key belum diisi.'; return; }
      closeSheet();
      updateMetadata();
    });
    $('[data-act=missing]', panel).addEventListener('click', openMissing);
    $('[data-act=all]', panel).addEventListener('click', () => {
      save();
      if (!tmdbKey()) { note.textContent = 'API key belum diisi.'; return; }
      closeSheet();
      updateMetadata({ all: true });
    });
    els.sheet.hidden = false;
    input.focus();
  }

  /* ================= Pemutar ================= */
  const playerEl = $('#player');
  const v = $('#video');
  const seek = $('#seek'), vol = $('#vol');
  const btnPlay = $('#btnPlay'), btnMute = $('#btnMute'), btnCC = $('#btnCC'), btnFull = $('#btnFull'), btnSpeed = $('#btnSpeed');
  const P = { item: null, url: null, lastSave: 0, nextT: null, req: 0, idleT: null, speeds: [0.75, 1, 1.25, 1.5, 2], si: 1, seeking: false };

  const btnPrev = $('#btnPrev'), btnNext = $('#btnNext'), btnList = $('#btnList');
  const ccMenu = $('#ccMenu'), plPanel = $('#playlist'), upBox = $('#upNext');
  const subs = Subs.create({ video: v, layer: $('#subs'), menu: ccMenu, button: btnCC, cache: { get: idbGet, set: idbSet }, notify: (m, ms) => toast(m, ms) });

  const closeMenus = () => { const open = !ccMenu.hidden || !plPanel.hidden; ccMenu.hidden = true; plPanel.hidden = true; return open; };
  function cancelUpNext() { clearInterval(P.nextT); upBox.hidden = true; }

  function paintPlaylist() {
    const pl = P.item && playlistOf(P.item);
    btnPrev.hidden = btnNext.hidden = btnList.hidden = !pl;
    if (!pl) { plPanel.hidden = true; return; }
    btnPrev.disabled = !neighbor(P.item, -1);
    btnNext.disabled = !neighbor(P.item, 1);
    plPanel.innerHTML = `<h3>${esc(pl.name)}</h3>`;
    let season = null;
    const multi = new Set(pl.list.map(e => e.ep && e.ep.season)).size > 1;
    const chunks = [];
    pl.list.forEach(e => {
      const s = e.ep ? e.ep.season : null;
      if (!chunks.length || s !== season) { chunks.push([s, []]); season = s; }
      chunks[chunks.length - 1][1].push(e);
    });
    chunks.forEach(([s, list]) => {
      if (multi) plPanel.appendChild(el('h4', '', `Musim ${s}`));
      playlistRows(plPanel, list, P.item, e => { if (e !== P.item) play(e); plPanel.hidden = true; });
    });
  }

  function step(dir) { const n = P.item && neighbor(P.item, dir); if (n) play(n); }

  function onEnded() {
    saveProgress(true);
    const n = P.item && neighbor(P.item, 1);
    if (!n) { closePlayer(); return; }
    let left = 8;
    const label = () => { $('#upNextText').textContent = `Berikutnya dalam ${left} detik: ${n.ep ? epCode(n) + ' · ' + epName(n) : n.title}`; };
    label();
    upBox.hidden = false;
    $('#upNextPlay').onclick = () => play(n);
    clearInterval(P.nextT);
    P.nextT = setInterval(() => { if (--left <= 0) play(n); else label(); }, 1000);
  }

  async function play(it, fromStart = false) {
    closeSheet();
    cancelUpNext();
    const req = ++P.req;
    let file;
    try { file = await it.getFile(); }
    catch { toast('File tidak bisa dibuka. Pastikan HDD masih terhubung.', 5000); return; }
    if (req !== P.req) return;

    if (P.item) { saveProgress(true); URL.revokeObjectURL(P.url); }
    P.item = it;
    P.lastSave = Date.now();
    P.url = URL.createObjectURL(file);
    $('#playerTitle').textContent = fullTitle(it);
    $('#playerError').hidden = true;
    playerEl.hidden = false;
    document.body.classList.add('noscroll');

    const p = getProg(it);
    const start = (!fromStart && p && !p.done && p.t > 30) ? Math.max(0, p.t - 3) : 0;
    v.onloadedmetadata = () => { if (start) v.currentTime = start; };
    v.src = P.url;
    v.playbackRate = P.speeds[P.si = 1];
    btnSpeed.textContent = '1×';
    updateSeek();
    paintPlaylist();
    subs.load(it, file, start);
    v.play().catch(() => {});
    wake();
    setTimeout(() => checkDecoders(it), 4500);
  }

  function checkDecoders(it) {
    if (P.item !== it || v.paused || v.currentTime < 1) return;
    if ('webkitDecodedFrameCount' in v && v.webkitDecodedFrameCount === 0) {
      toast('Gambar tidak tampil: codec video (mis. HEVC/H.265) mungkin tidak didukung browser ini. Coba Microsoft Edge atau ubah ke MP4 H.264.', 9000);
    } else if ('webkitAudioDecodedByteCount' in v && v.webkitAudioDecodedByteCount === 0 && !v.muted && v.volume > 0) {
      toast('Tidak ada suara: codec audio (mis. DTS/AC3) mungkin tidak didukung browser ini. Coba Microsoft Edge atau ubah audio ke AAC.', 9000);
    }
  }

  function saveProgress(force) {
    if (!P.item || !isFinite(v.duration) || !v.duration) return;
    const now = Date.now();
    if (!force && now - P.lastSave < 5000) return;
    P.lastSave = now;
    setProg(P.item, v.currentTime, v.duration, v.currentTime > v.duration * 0.95);
  }

  function closePlayer() {
    if (!P.item) return;
    saveProgress(true);
    v.pause();
    v.removeAttribute('src');
    v.load();
    URL.revokeObjectURL(P.url);
    P.item = null;
    P.req++;
    subs.clear();
    cancelUpNext();
    closeMenus();
    playerEl.hidden = true;
    document.body.classList.remove('noscroll');
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    refreshAll();
  }

  const toggle = () => { v.paused ? v.play().catch(() => {}) : v.pause(); };
  const skip = s => { v.currentTime = Math.min(Math.max(0, v.currentTime + s), v.duration || Infinity); flash(s > 0 ? `+${s} dtk` : `${s} dtk`); };
  const toggleFull = () => { document.fullscreenElement ? document.exitFullscreen() : playerEl.requestFullscreen().catch(() => {}); };

  let flashT;
  function flash(text) {
    const f = $('#flash');
    f.textContent = text;
    f.classList.remove('show');
    void f.offsetWidth;
    f.classList.add('show');
    clearTimeout(flashT);
  }

  function wake() {
    playerEl.classList.remove('idle');
    clearTimeout(P.idleT);
    if (!v.paused) P.idleT = setTimeout(() => { if (ccMenu.hidden && plPanel.hidden) playerEl.classList.add('idle'); else wake(); }, 2800);
  }

  function updateSeek() {
    const d = v.duration || 0;
    const r = d ? v.currentTime / d : 0;
    seek.value = r * 1000;
    seek.style.setProperty('--p', r * 100 + '%');
    $('#time').textContent = `${fmt(v.currentTime)} / ${fmt(d)}`;
  }

  function updateVol() {
    vol.value = v.muted ? 0 : v.volume;
    vol.style.setProperty('--p', (v.muted ? 0 : v.volume) * 100 + '%');
    setIcon(btnMute, v.muted || v.volume === 0 ? 'mute' : 'volume');
  }

  /* --- event video --- */
  v.addEventListener('timeupdate', () => { if (!P.seeking) updateSeek(); saveProgress(false); });
  v.addEventListener('loadedmetadata', updateSeek);
  v.addEventListener('play', () => { setIcon(btnPlay, 'pause'); wake(); });
  v.addEventListener('pause', () => { setIcon(btnPlay, 'play'); saveProgress(true); wake(); });
  v.addEventListener('volumechange', updateVol);
  v.addEventListener('ended', onEnded);
  v.addEventListener('playing', cancelUpNext);
  v.addEventListener('error', () => {
    if (!P.item) return;
    $('#playerErrorText').textContent = 'Browser tidak bisa memutar file ini. Biasanya karena codec (HEVC/H.265, audio DTS/AC3) atau format yang tidak didukung. Coba buka lewat Microsoft Edge atau Chrome, atau ubah filmnya ke MP4 (H.264 + AAC).';
    $('#playerError').hidden = false;
    playerEl.classList.remove('idle');
  });
  v.addEventListener('click', () => { if (!closeMenus()) toggle(); });
  v.addEventListener('dblclick', toggleFull);

  /* --- kontrol --- */
  btnPlay.addEventListener('click', toggle);
  $('#btnBack10').addEventListener('click', () => skip(-10));
  $('#btnFwd10').addEventListener('click', () => skip(10));
  btnMute.addEventListener('click', () => { v.muted = !v.muted; });
  vol.addEventListener('input', () => { v.muted = false; v.volume = +vol.value; try { localStorage.setItem('lr:vol', vol.value); } catch { /* abaikan */ } });
  btnCC.addEventListener('click', () => { plPanel.hidden = true; subs.toggleMenu(); wake(); });
  btnList.addEventListener('click', () => {
    ccMenu.hidden = true;
    plPanel.hidden = !plPanel.hidden;
    if (!plPanel.hidden) { paintPlaylist(); const c = $('.current', plPanel); if (c) c.scrollIntoView({ block: 'center' }); }
    wake();
  });
  btnPrev.addEventListener('click', () => step(-1));
  btnNext.addEventListener('click', () => step(1));
  $('#upNextCancel').addEventListener('click', cancelUpNext);
  btnFull.addEventListener('click', toggleFull);
  btnSpeed.addEventListener('click', () => {
    P.si = (P.si + 1) % P.speeds.length;
    v.playbackRate = P.speeds[P.si];
    btnSpeed.textContent = P.speeds[P.si] + '×';
    flash(P.speeds[P.si] + '×');
  });
  $('#btnClose').addEventListener('click', closePlayer);
  $('#errClose').addEventListener('click', closePlayer);
  seek.addEventListener('input', () => {
    P.seeking = true;
    v.currentTime = (seek.value / 1000) * (v.duration || 0);
    seek.style.setProperty('--p', seek.value / 10 + '%');
    $('#time').textContent = `${fmt(v.currentTime)} / ${fmt(v.duration)}`;
  });
  seek.addEventListener('change', () => { P.seeking = false; });
  playerEl.addEventListener('mousemove', wake);
  playerEl.addEventListener('touchstart', wake, { passive: true });
  // lepas fokus setelah klik kontrol agar tombol spasi tidak ikut menekan tombol
  playerEl.addEventListener('pointerup', () => setTimeout(() => { if (playerEl.contains(document.activeElement)) document.activeElement.blur(); }, 0));
  document.addEventListener('fullscreenchange', () => setIcon(btnFull, document.fullscreenElement ? 'exitfull' : 'full'));

  /* --- keyboard --- */
  document.addEventListener('keydown', e => {
    if (P.item) {
      if (e.target.matches && e.target.matches('input[type=search]')) return;
      const k = e.key;
      const handled = () => { e.preventDefault(); wake(); };
      if (k === ' ' || k === 'k') { handled(); toggle(); }
      else if (k === 'ArrowRight' || k === 'l') { handled(); skip(10); }
      else if (k === 'ArrowLeft' || k === 'j') { handled(); skip(-10); }
      else if (k === 'ArrowUp') { handled(); v.muted = false; v.volume = Math.min(1, v.volume + 0.05); flash(Math.round(v.volume * 100) + '%'); }
      else if (k === 'ArrowDown') { handled(); v.volume = Math.max(0, v.volume - 0.05); flash(Math.round(v.volume * 100) + '%'); }
      else if (k === 'f') { handled(); toggleFull(); }
      else if (k === 'm') { handled(); v.muted = !v.muted; }
      else if (k === 'c') { handled(); flash(subs.cycle()); }
      else if (k === 'n' || k === 'N') { handled(); step(1); }
      else if (k === 'p' || k === 'P') { handled(); step(-1); }
      else if (k === 'Escape' && !document.fullscreenElement) { handled(); if (!closeMenus()) closePlayer(); }
    } else if (e.key === 'Escape' && !els.sheet.hidden) {
      closeSheet();
    }
  });
  document.addEventListener('keyup', e => { if (P.item && e.key === ' ') e.preventDefault(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveProgress(true); });
  window.addEventListener('beforeunload', () => saveProgress(true));

  /* ================= Event umum ================= */
  els.pick.addEventListener('click', pickFolder);
  els.change.addEventListener('click', pickFolder);
  $('#btnMeta').addEventListener('click', () => updateMetadata());
  $('#btnSettings').addEventListener('click', openSettings);
  els.folderInput.addEventListener('change', async e => {
    const files = e.target.files;
    if (files && files.length) await loadFromInput(files);
    e.target.value = '';
  });
  els.reopen.addEventListener('click', async () => {
    const h = state.saved;
    if (!h) return;
    try {
      let perm = await h.requestPermission({ mode: 'readwrite' });
      const rw = perm === 'granted';
      if (!rw) perm = await h.requestPermission({ mode: 'read' });
      if (perm === 'granted') await loadFromHandle(h, rw);
      else showStatus('Izin akses folder ditolak.');
    } catch { showStatus('Folder tidak bisa dibuka lagi. Silakan pilih ulang.'); }
  });
  els.search.addEventListener('input', runSearch);
  const sortSel = $('#sort');
  sortSel.innerHTML = Object.entries(SORTS).map(([k, [label]]) => `<option value="${k}">${label}</option>`).join('');
  try {
    const s = localStorage.getItem('lr:sort'), k = localStorage.getItem('lr:kind');
    if (SORTS[s]) state.sort = s;
    if (KINDS[k]) state.kind = k;
  } catch { /* abaikan */ }
  const paintKinds = () => document.querySelectorAll('[data-kind]').forEach(b => b.classList.toggle('on', b.dataset.kind === state.kind));
  sortSel.value = state.sort;
  paintKinds();
  sortSel.addEventListener('change', () => { state.sort = sortSel.value; try { localStorage.setItem('lr:sort', state.sort); } catch { /* abaikan */ } refreshAll(); });
  document.querySelectorAll('[data-kind]').forEach(b => b.addEventListener('click', () => {
    state.kind = b.dataset.kind;
    try { localStorage.setItem('lr:kind', state.kind); } catch { /* abaikan */ }
    paintKinds();
    refreshAll();
  }));
  $('#brand').addEventListener('click', e => { e.preventDefault(); els.search.value = ''; runSearch(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
  window.addEventListener('scroll', () => els.nav.classList.toggle('scrolled', window.scrollY > 24), { passive: true });

  /* ================= Mulai ================= */
  async function init() {
    document.querySelectorAll('[data-icon]').forEach(n => setIcon(n, n.dataset.icon));
    if (window.DEMO) { document.body.classList.add('demo'); await finishLoad(DEMO.entries, DEMO.root); return; }
    try { const sv = localStorage.getItem('lr:vol'); if (sv !== null) v.volume = +sv; } catch { /* abaikan */ }
    updateVol();

    if ('showDirectoryPicker' in window) {
      try {
        const h = await idbGet('dir');
        if (h) {
          state.saved = h;
          const rw = (await h.queryPermission({ mode: 'readwrite' })) === 'granted';
          if (rw || (await h.queryPermission({ mode: 'read' })) === 'granted') { await loadFromHandle(h, rw); return; }
          els.lastName.textContent = h.name;
          els.reopen.hidden = false;
        }
      } catch { /* belum ada folder tersimpan */ }
    } else {
      showStatus('Browser ini memakai mode dasar: folder harus dipilih setiap kali dibuka. Gunakan Chrome atau Edge agar folder diingat.');
    }
  }
  init();
})();
