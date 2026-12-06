/* Mengenali episode serial dan rangkaian sekuel dari nama file/folder. */
(() => {
  'use strict';

  const SEASON_DIR = /^(?:season|musim|series|s)[ ._-]*(\d{1,2})$/i;
  const SEASON_TAIL = /[ ._-]*\b(?:(?:season|musim)[ ._-]*(\d{1,2})|s(\d{1,2}))\s*$/i;

  const STRONG = [
    { re: /\bS(\d{1,2}) ?[- ]? ?E(?:P(?:S)?)? ?(\d{1,4})(?!\d)/i, s: 1, e: 2 },
    { re: /\b(\d{1,2})x(\d{2,3})\b/i, s: 1, e: 2 },
    { re: /\b(?:episode|episod|eps|ep)[ -]*(\d{1,4})(?!\d)/i, e: 1, word: true },
    { re: /\bE(\d{2,4})\b/i, e: 1 }
  ];
  // pola lemah: hanya dipercaya bila ada minimal dua file senada dalam satu folder
  const WEAK = [
    { re: /^(\d{1,3})(?=$| ?- | (?:480|720|1080|2160)p)/i, e: 1 },
    { re: / - (\d{1,3})(?:v\d)?(?=$| )/i, e: 1 },
    { re: / (0\d{1,2})(?=$| (?:480|720|1080|2160)p| end\b)/i, e: 1 }
  ];

  const prep = base => base
    .replace(/\[(\d{1,4})\]/g, ' - $1 ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/[._]+/g, ' ')
    .replace(/\s+/g, ' ').trim();

  function match(base, rules) {
    const s = prep(base);
    for (const r of rules) {
      const m = r.re.exec(s);
      if (!m) continue;
      return {
        prefix: s.slice(0, m.index).replace(/[\s\-–—:|(]+$/, ''),
        season: r.s ? +m[r.s] : null,
        ep: +m[r.e],
        rest: s.slice(m.index + m[0].length).replace(/^[\s\-–—:|)]+/, ''),
        word: !!r.word
      };
    }
    return null;
  }

  const keyOf = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

  // segs: [folderUtama, ...subfolder]
  function showFrom(found, segs, parseTitle) {
    let season = found.season;
    let prefix = found.prefix;
    const tail = SEASON_TAIL.exec(prefix);
    if (tail) { if (season == null) season = +(tail[1] || tail[2]); prefix = prefix.slice(0, tail.index); }
    let folder = '';
    for (let i = segs.length - 1; i >= 0; i--) {
      const dir = SEASON_DIR.exec(segs[i].trim());
      if (dir) { if (season == null) season = +dir[1]; continue; }
      let name = segs[i].replace(/[._]+/g, ' ');
      const inName = /\b(?:season|musim|s)[ -]*(\d{1,2})\b/i.exec(name);
      if (inName) { if (season == null) season = +inName[1]; name = name.slice(0, inName.index) || name; }
      folder = name;
      break;
    }
    const fromFile = prefix ? parseTitle(prefix) : null;
    const fromDir = folder ? parseTitle(folder) : null;
    const main = fromFile && keyOf(fromFile.title).length > 1 ? fromFile : fromDir;
    if (!main || !keyOf(main.title)) return null;
    const cands = [main];
    if (fromDir && segs.length > 1 && keyOf(fromDir.title) !== keyOf(main.title)) cands.push(fromDir);
    return { title: main.title, year: main.year || (fromDir && fromDir.year) || null, season: season == null ? 1 : season, cands };
  }

  /* files: [{ base, segs, dir }] -> Map(index -> info episode) */
  function detect(files, parseTitle) {
    const out = new Map(), weak = new Map();
    files.forEach((f, i) => {
      const strong = match(f.base, STRONG);
      const found = strong || match(f.base, WEAK);
      if (!found) return;
      const show = showFrom(found, f.segs, parseTitle);
      if (!show) return;
      const info = { key: keyOf(show.title), show: show.title, year: show.year, cands: show.cands, season: show.season, ep: found.ep, rest: found.rest, word: found.word };
      if (strong) out.set(i, info);
      else {
        const k = f.dir + '|' + info.key;
        if (!weak.has(k)) weak.set(k, []);
        weak.get(k).push([i, info]);
      }
    });
    for (const list of weak.values()) {
      if (new Set(list.map(x => x[1].ep)).size >= 2) list.forEach(([i, info]) => out.set(i, info));
    }
    // satu file "Episode 1" yang bertahun dianggap film, bukan serial
    const count = new Map();
    out.forEach(v => count.set(v.key, (count.get(v.key) || 0) + 1));
    out.forEach((v, i) => { if (v.word && count.get(v.key) === 1 && /\b(19|20)\d\d\b/.test(files[i].base)) out.delete(i); });
    return out;
  }

  const NUMBERED = /^(.*?\S)[\s:–—-]+(?:(?:part|chapter|bagian|jilid|vol|volume)\s*)?(\d{1,2}|ii|iii|iv|v|vi|vii|viii|ix|x)(?:\s*[:–—]\s*.*|\s+-\s+.*)?$/i;
  const ROMAN = { i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8, ix: 9, x: 10 };

  /* Kelompokkan film sekuel: pakai koleksi TMDB bila ada, selain itu pola nomor pada judul */
  function sequels(movies) {
    const parsed = movies.map(it => {
      const m = NUMBERED.exec(it.title);
      return { it, base: keyOf(m ? m[1] : it.title.split(/\s*[:–—]\s+/)[0]), num: m ? (ROMAN[m[2].toLowerCase()] || +m[2]) : null };
    });
    const groups = new Map();
    const put = (k, x) => { if (!groups.has(k)) groups.set(k, []); groups.get(k).push(x); };
    const baseToCollection = new Map();
    parsed.forEach(x => { const c = x.it.meta && x.it.meta.collection; if (c) baseToCollection.set(x.base, c); });
    parsed.forEach(x => {
      const c = x.it.meta ? x.it.meta.collection : null;
      if (c) put('c:' + c, x);
      else if (!x.it.meta && baseToCollection.has(x.base) && x.num) put('c:' + baseToCollection.get(x.base), x);
      else put('t:' + x.base, x);
    });
    const out = new Map();
    for (const [k, list] of groups) {
      if (list.length < 2) continue;
      if (k.startsWith('t:') && !list.some(x => x.num > 1)) continue;
      list.sort((a, b) => (a.it.year && b.it.year && a.it.year !== b.it.year) ? a.it.year.localeCompare(b.it.year) : (a.num || 1) - (b.num || 1));
      const name = k.startsWith('c:') ? k.slice(2) : 'Rangkaian ' + ((NUMBERED.exec(list[0].it.title) || [])[1] || list[0].it.title);
      const seq = { name, list: list.map(x => x.it) };
      seq.list.forEach(it => out.set(it, seq));
    }
    return out;
  }

  window.Series = { detect, sequels, keyOf };
})();
