/* Pembaca subtitle tertanam di file Matroska (.mkv / .webm), langsung di browser. */
(() => {
  'use strict';

  const ID = {
    EBML: 0x1A45DFA3, SEGMENT: 0x18538067, SEEKHEAD: 0x114D9B74, SEEK: 0x4DBB, SEEKID: 0x53AB, SEEKPOS: 0x53AC,
    INFO: 0x1549A966, SCALE: 0x2AD7B1, TRACKS: 0x1654AE6B, ENTRY: 0xAE, NUM: 0xD7, TYPE: 0x83, CODEC: 0x86,
    NAME: 0x536E, LANG: 0x22B59C, LANGIETF: 0x22B59D, DEFAULT: 0x88, FORCED: 0x55AA,
    ENCODINGS: 0x6D80, ENCODING: 0x6240, SCOPE: 0x5032, COMPRESSION: 0x5034, ALGO: 0x4254, SETTINGS: 0x4255, ENCRYPTION: 0x5035,
    CUES: 0x1C53BB6B, CUEPOINT: 0xBB, CUETIME: 0xB3, CUEPOS: 0xB7, CUECLUSTER: 0xF1,
    CLUSTER: 0x1F43B675, TIME: 0xE7, SIMPLE: 0xA3, GROUP: 0xA0, BLOCK: 0xA1, DURATION: 0x9B
  };
  const CHUNK = 4 * 1024 * 1024;
  const TEXT_CODECS = { 'S_TEXT/UTF8': 'srt', 'S_TEXT/ASCII': 'srt', 'S_TEXT/ASS': 'ass', 'S_TEXT/SSA': 'ass', 'S_ASS': 'ass', 'S_SSA': 'ass', 'S_TEXT/WEBVTT': 'vtt' };

  const read = async (file, a, b) => new Uint8Array(await file.slice(a, Math.min(b, file.size)).arrayBuffer());

  // variable length integer. keepMarker=true untuk ID elemen
  function vint(buf, p, keepMarker) {
    const first = buf[p];
    if (!first) return null;
    let len = 1, mask = 0x80;
    while (!(first & mask)) { mask >>= 1; len++; }
    if (p + len > buf.length) return null;
    let v = keepMarker ? first : first & (mask - 1);
    let unknown = !keepMarker && v === mask - 1;
    for (let i = 1; i < len; i++) { v = v * 256 + buf[p + i]; if (buf[p + i] !== 255) unknown = false; }
    return { v, len, unknown };
  }
  function header(buf, p) {
    const id = vint(buf, p, true);
    if (!id || id.len > 4) return null;
    const size = vint(buf, p + id.len, false);
    if (!size) return null;
    return { id: id.v, size: size.unknown ? -1 : size.v, head: id.len + size.len };
  }
  function* children(buf) {
    let p = 0;
    while (p < buf.length) {
      const h = header(buf, p);
      if (!h || h.size < 0) return;
      yield { id: h.id, data: buf.subarray(p + h.head, p + h.head + h.size) };
      p += h.head + h.size;
    }
  }
  const uint = d => d.reduce((v, x) => v * 256 + x, 0);
  const str = d => new TextDecoder().decode(d).replace(/\0+$/, '');
  const find = (buf, id) => { for (const c of children(buf)) if (c.id === id) return c.data; return null; };

  function parseTrack(data) {
    const t = { num: 0, type: 0, codec: '', name: '', lang: 'eng', def: true, forced: false, algo: null, strip: null, encrypted: false };
    let ietf = '';
    for (const c of children(data)) {
      if (c.id === ID.NUM) t.num = uint(c.data);
      else if (c.id === ID.TYPE) t.type = uint(c.data);
      else if (c.id === ID.CODEC) t.codec = str(c.data);
      else if (c.id === ID.NAME) t.name = str(c.data);
      else if (c.id === ID.LANG) t.lang = str(c.data);
      else if (c.id === ID.LANGIETF) ietf = str(c.data);
      else if (c.id === ID.DEFAULT) t.def = !!uint(c.data);
      else if (c.id === ID.FORCED) t.forced = !!uint(c.data);
      else if (c.id === ID.ENCODINGS) {
        for (const e of children(c.data)) {
          if (e.id !== ID.ENCODING) continue;
          const scope = find(e.data, ID.SCOPE);
          if (scope && !(uint(scope) & 1)) continue;
          if (find(e.data, ID.ENCRYPTION)) t.encrypted = true;
          const comp = find(e.data, ID.COMPRESSION);
          if (comp) {
            const algo = find(comp, ID.ALGO);
            t.algo = algo ? uint(algo) : 0;
            const s = find(comp, ID.SETTINGS);
            if (s) t.strip = s.slice();
          }
        }
      }
    }
    if (ietf) t.lang = ietf;
    t.kind = TEXT_CODECS[t.codec] || null;
    t.supported = !!t.kind && !t.encrypted && (t.algo === null || t.algo === 3 || (t.algo === 0 && 'DecompressionStream' in window));
    return t;
  }

  /* Baca header: daftar track subtitle, skala waktu, dan indeks posisi (Cues) */
  async function open(file) {
    const start = await read(file, 0, 64);
    const ebml = header(start, 0);
    if (!ebml || ebml.id !== ID.EBML) throw new Error('Bukan file Matroska');
    let pos = ebml.head + ebml.size;
    const seg = header(await read(file, pos, pos + 16), 0);
    if (!seg || seg.id !== ID.SEGMENT) throw new Error('Segment tidak ditemukan');
    const base = pos + seg.head;
    const end = seg.size < 0 ? file.size : Math.min(file.size, base + seg.size);
    const info = { scale: 1000000, subs: [], points: [], base, end, first: 0 };
    const seek = {};
    let tracksData = null, cuesData = null;

    const element = async at => {
      const h = header(await read(file, at, at + 16), 0);
      if (!h) return null;
      return { ...h, body: () => read(file, at + h.head, at + h.head + h.size) };
    };

    pos = base;
    while (pos < end) {
      const e = await element(pos);
      if (!e) break;
      if (e.id === ID.CLUSTER) { info.first = pos; break; }
      if (e.size < 0) break;
      if (e.id === ID.SEEKHEAD) {
        for (const s of children(await e.body())) {
          if (s.id !== ID.SEEK) continue;
          const i = find(s.data, ID.SEEKID), p = find(s.data, ID.SEEKPOS);
          if (i && p) seek[uint(i)] = base + uint(p);
        }
      } else if (e.id === ID.INFO) {
        const s = find(await e.body(), ID.SCALE);
        if (s) info.scale = uint(s);
      } else if (e.id === ID.TRACKS) tracksData = await e.body();
      else if (e.id === ID.CUES) cuesData = await e.body();
      pos += e.head + e.size;
    }
    const later = async id => {
      if (!seek[id]) return null;
      const e = await element(seek[id]);
      return e && e.id === id && e.size > 0 && e.size < 64e6 ? e.body() : null;
    };
    tracksData = tracksData || await later(ID.TRACKS);
    cuesData = cuesData || await later(ID.CUES);
    if (!tracksData) throw new Error('Daftar track tidak ditemukan');
    for (const c of children(tracksData)) {
      if (c.id !== ID.ENTRY) continue;
      const t = parseTrack(c.data);
      if (t.type === 17) info.subs.push(t);
    }
    if (cuesData) {
      for (const c of children(cuesData)) {
        if (c.id !== ID.CUEPOINT) continue;
        const time = find(c.data, ID.CUETIME), tp = find(c.data, ID.CUEPOS);
        const cl = tp && find(tp, ID.CUECLUSTER);
        if (time && cl) info.points.push([uint(time) * info.scale / 1e9, base + uint(cl)]);
      }
      info.points.sort((a, b) => a[0] - b[0]);
    }
    return info;
  }

  function clean(kind, text) {
    if (kind === 'ass') {
      const parts = text.split(',');
      if (parts.length < 9) return '';
      return cleanAss(parts.slice(8).join(','));
    }
    return text.replace(/<[^>]*>/g, '').replace(/\{\\[^}]*\}/g, '').replace(/\r/g, '').trim();
  }
  function cleanAss(s) {
    if (/\{[^}]*\\p[1-9]/.test(s)) return ''; // perintah gambar, bukan teks
    return s.replace(/\{[^}]*\}/g, '').replace(/\\[Nn]/g, '\n').replace(/\\h/g, ' ').trim();
  }

  async function payload(track, data) {
    if (track.algo === 3 && track.strip) {
      const out = new Uint8Array(track.strip.length + data.length);
      out.set(track.strip); out.set(data, track.strip.length);
      return out;
    }
    if (track.algo === 0) {
      const s = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate'));
      return new Uint8Array(await new Response(s).arrayBuffer());
    }
    return data;
  }

  /* Telusuri cluster, mulai dari posisi tonton sekarang, lalu lengkapi sisanya.
     ctl: { stop: boolean, seekTo: number|null } */
  async function scan(file, info, ctl, onCues, onProgress) {
    const wanted = new Map(info.subs.filter(t => t.supported).map(t => [t.num, t]));
    if (!wanted.size || !info.first) return false;
    const { end, first, points } = info;
    const offsetFor = t => {
      let lo = 0, hi = points.length - 1, at = first;
      while (lo <= hi) { const m = (lo + hi) >> 1; if (points[m][0] <= t - 8) { at = points[m][1]; lo = m + 1; } else hi = m - 1; }
      return at;
    };

    let buf = new Uint8Array(0), bufAt = 0, pending = [];
    const has = (p, n) => p >= bufAt && Math.min(p + n, file.size) <= bufAt + buf.length;
    const flush = async () => {
      const list = await Promise.all(pending);
      pending = [];
      const found = list.filter(Boolean);
      if (found.length && !ctl.stop) onCues(found);
    };
    const load = async (p, n) => {
      await flush();
      await new Promise(r => setTimeout(r, 4)); // beri napas untuk video
      buf = await read(file, p, p + Math.max(n, CHUNK));
      bufAt = p;
    };

    const ranges = [];
    let cur = offsetFor(ctl.seekTo || 0), range = { a: cur, b: cur };
    ctl.seekTo = null;
    ranges.push(range);
    let clusterTime = 0;

    const jump = p => {
      cur = p;
      range = ranges.find(r => r.b === p);
      if (!range) { range = { a: p, b: p }; ranges.push(range); }
    };
    const report = () => onProgress(Math.min(1, ranges.reduce((s, r) => s + r.b - r.a, 0) / (end - first)));

    const addBlock = (data, duration) => {
      const n = vint(data, 0, false);
      if (!n) return;
      const track = wanted.get(n.v);
      if (!track || data.length < n.len + 3 || (data[n.len + 2] & 0x06)) return;
      const rel = ((data[n.len] << 8 | data[n.len + 1]) << 16) >> 16;
      const s = (clusterTime + rel) * info.scale / 1e9;
      const e = duration == null ? null : s + duration * info.scale / 1e9;
      const body = data.slice(n.len + 3);
      pending.push(payload(track, body).then(bytes => {
        const text = clean(track.kind, new TextDecoder().decode(bytes));
        return text ? { track: track.num, s, e, text } : null;
      }).catch(() => null));
    };

    while (!ctl.stop) {
      if (ctl.seekTo != null) {
        const target = offsetFor(ctl.seekTo);
        ctl.seekTo = null;
        if (!ranges.some(r => target >= r.a && target < r.b)) jump(target);
      }
      if (cur >= end) {
        range.b = end;
        let gap = first;
        for (const r of [...ranges].sort((x, y) => x.a - y.a)) { if (r.a > gap) break; gap = Math.max(gap, r.b); }
        if (gap >= end) break;
        jump(gap);
      }
      if (!has(cur, 16)) { await load(cur, 16); report(); continue; }
      let p = cur - bufAt;
      const h = header(buf, p);
      if (!h || (h.size < 0 && h.id !== ID.CLUSTER && h.id !== ID.SEGMENT)) {
        // data rusak: cari awal cluster berikutnya
        let i = p + 1;
        while (i + 4 <= buf.length && !(buf[i] === 0x1F && buf[i + 1] === 0x43 && buf[i + 2] === 0xB6 && buf[i + 3] === 0x75)) i++;
        if (i + 4 <= buf.length) cur = bufAt + i;
        else if (bufAt + buf.length >= end) cur = end;
        else { cur = bufAt + buf.length - 3; await load(cur, 16); }
        continue;
      }
      if (h.id === ID.CLUSTER) {
        const other = ranges.find(r => r !== range && cur >= r.a && cur < r.b);
        if (other) {
          other.a = Math.min(other.a, range.a);
          ranges.splice(ranges.indexOf(range), 1);
          range = other;
          cur = other.b;
          continue;
        }
        range.b = Math.max(range.b, cur);
        cur += h.head; // masuk ke isi cluster
        continue;
      }
      const next = cur + h.head + h.size;
      if (next > file.size) { cur = end; continue; }
      if (h.id === ID.TIME || h.id === ID.GROUP || h.id === ID.SIMPLE) {
        // untuk blok, intip nomor track dulu agar video/audio tidak perlu dibaca
        let need = h.id === ID.TIME || h.id === ID.GROUP;
        if (!need) {
          if (!has(cur, h.head + 8)) { await load(cur, h.head + 8); continue; }
          const n = vint(buf, p + h.head, false);
          need = !!n && wanted.has(n.v);
        }
        if (need) {
          // BlockGroup video bisa besar; cek track sebelum memuat seluruhnya
          if (h.id === ID.GROUP && h.size > 65536) { cur = next; range.b = Math.max(range.b, cur); continue; }
          if (!has(cur, h.head + h.size)) { await load(cur, h.head + h.size); report(); continue; }
          p = cur - bufAt;
          const data = buf.subarray(p + h.head, p + h.head + h.size);
          if (h.id === ID.TIME) clusterTime = uint(data);
          else if (h.id === ID.SIMPLE) addBlock(data, null);
          else {
            const block = find(data, ID.BLOCK), dur = find(data, ID.DURATION);
            if (block) addBlock(block, dur ? uint(dur) : null);
          }
        }
      }
      cur = next;
      range.b = Math.max(range.b, cur);
    }
    await flush();
    if (!ctl.stop) onProgress(1);
    return !ctl.stop;
  }

  window.Mkv = { open, scan, cleanAss };
})();
