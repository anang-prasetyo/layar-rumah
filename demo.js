/* Data contoh untuk versi preview. Semua judul fiktif; tidak ada file film atau gambar yang dimuat. */
(() => {
  'use strict';
  const FAKE_MB = 1e6;
  let clip = null;
  const loadClip = () => clip || (clip = fetch('demo.webm').then(r => { if (!r.ok) throw new Error('clip'); return r.blob(); }));

  const file = (name, size, modified) => async () => {
    let blob;
    try { blob = await loadClip(); } catch { blob = new Blob([]); }
    const f = new File([blob], name, { lastModified: modified });
    Object.defineProperty(f, 'size', { value: size }); // ukuran tampil seperti film sungguhan
    return f;
  };
  const ts = n => `00:${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')},000`;
  const srt = (lines) => new File([lines.map((t, i) => `${i + 1}\n${ts(i * 5 + 1)} --> ${ts(i * 5 + 4)}\n${t}\n`).join('\n')], 'x.srt');
  const LINES = {
    id: ['Ini hanya preview.', 'Subtitle ini contoh bawaan.', 'Pakai tombol CC untuk mengganti bahasa.', 'Atur jeda dan ukuran teks di menu yang sama.', 'Film asli dimuat dari HDD kamu.'],
    en: ['This is only a preview.', 'These subtitles are a sample.', 'Use the CC button to switch language.', 'Adjust delay and size in the same menu.', 'Real films load from your own drive.']
  };
  const subsFor = base => [['id', 'id'], ['en', 'en']].map(([code, key]) => ({ name: `${base}.${code}.srt`, getFile: async () => { const f = srt(LINES[key].concat(LINES[key], LINES[key], LINES[key])); return f; } }));

  const entries = [], meta = {};
  const DAY = 864e5, now = Date.now();
  let n = 0;
  const add = (path, size, extra) => {
    const name = path[path.length - 1];
    const modified = now - (n++ * 9 + 3) * DAY;
    entries.push({ path: ['Preview', ...path], getFile: file(name, size, modified) });
    const base = name.replace(/\.[^.]+$/, '');
    subsFor(base).forEach(s => entries.push({ path: ['Preview', ...path.slice(0, -1), s.name], getFile: async () => s.getFile() }));
    return extra;
  };

  // film: [folder, judul, tahun, durasi menit, rating, genre, koleksi, sinopsis, sutradara, pemeran]
  const MOVIES = [
    ['Aksi', 'Bintang Fajar', 2019, 118, 7.4, ['Aksi', 'Petualangan'], 'Seri Bintang Fajar', 'Seorang pilot kargo menemukan peta kuno di antara puing pesawat dan terseret ke perburuan harta di atas lautan awan.', 'Raka Wirasena', ['Dimas Aryo', 'Laras Kemuning', 'Bagas Prawira']],
    ['Aksi', 'Bintang Fajar 2', 2021, 126, 7.1, ['Aksi', 'Petualangan'], 'Seri Bintang Fajar', 'Peta kedua membawa awak kapal udara ke pulau yang tidak pernah muncul di catatan mana pun.', 'Raka Wirasena', ['Dimas Aryo', 'Laras Kemuning', 'Sekar Ayu']],
    ['Aksi', 'Bintang Fajar 3', 2024, 131, 7.8, ['Aksi', 'Petualangan'], 'Seri Bintang Fajar', 'Perburuan terakhir. Semua yang selama ini mereka kira kebetulan ternyata sudah direncanakan.', 'Raka Wirasena', ['Dimas Aryo', 'Laras Kemuning', 'Sekar Ayu']],
    ['Aksi', 'Garis Merah', 2016, 104, 6.5, ['Aksi', 'Thriller'], null, 'Mantan negosiator sandera harus menembus kota yang terkunci dalam satu malam.', 'Dewi Santika', ['Bayu Kertarajasa', 'Hana Pradipta']],
    ['Aksi', 'Sabuk Hitam Terakhir', 2012, 97, 6.2, ['Aksi', 'Drama'], null, 'Guru silat tua dipaksa turun gelanggang demi menyelamatkan perguruannya.', 'Hendra Lukito', ['Joko Mahendra', 'Rina Wulandari']],
    ['Drama', 'Surat dari Senja', 2018, 112, 8.1, ['Drama', 'Romansa'], null, 'Dua orang asing saling berkirim surat tanpa tahu mereka tinggal di gedung yang sama.', 'Maya Anindita', ['Nadia Paramesti', 'Rio Hartanto']],
    ['Drama', 'Rumah di Ujung Jalan', 2020, 108, 7.6, ['Drama', 'Keluarga'], null, 'Tiga bersaudara pulang ke rumah masa kecil untuk menjualnya, dan malah menemukan rahasia ibu mereka.', 'Maya Anindita', ['Tika Salim', 'Arman Putra', 'Wulan Sari']],
    ['Drama', 'Hujan Terakhir Bulan Juni', 2022, 122, 7.9, ['Drama'], null, 'Kisah satu musim kemarau panjang dari sudut pandang seorang petani garam.', 'Eko Prasetyo', ['Slamet Riyadi', 'Yuni Astuti']],
    ['Drama', 'Kopi dan Kenangan', 2015, 95, 6.9, ['Drama', 'Romansa'], null, 'Pemilik kedai kopi kecil bertemu lagi dengan cinta lamanya lewat pesanan yang sama.', 'Dewi Santika', ['Anya Larasati', 'Dito Wibisono']],
    ['Komedi', 'Salah Alamat', 2017, 92, 6.7, ['Komedi'], null, 'Kurir paket salah mengantar satu kotak dan membuat satu kompleks perumahan kacau.', 'Hendra Lukito', ['Cindy Maheswari', 'Tono Harjono']],
    ['Komedi', 'Reuni Berantakan', 2023, 99, 6.4, ['Komedi', 'Drama'], null, 'Reuni SMA yang direncanakan rapi berubah jadi semalam penuh kejujuran.', 'Maya Anindita', ['Bayu Kertarajasa', 'Hana Pradipta', 'Tono Harjono']],
    ['Fiksi Ilmiah', 'Gema Orbit', 2021, 138, 8.3, ['Fiksi Ilmiah', 'Drama'], null, 'Stasiun luar angkasa menerima sinyal yang ternyata suara mereka sendiri dari masa depan.', 'Raka Wirasena', ['Laras Kemuning', 'Joko Mahendra']],
    ['Fiksi Ilmiah', 'Kota di Bawah Laut', 2014, 115, 6.8, ['Fiksi Ilmiah', 'Petualangan'], null, 'Setelah banjir besar, satu-satunya kota yang tersisa ada di dasar laut.', 'Eko Prasetyo', ['Dimas Aryo', 'Sekar Ayu']],
    ['Dokumenter', 'Pasar Subuh', 2019, 74, 7.5, ['Dokumenter'], null, 'Sehari sebelum matahari terbit di salah satu pasar tertua di kota ini.', 'Eko Prasetyo', []]
  ];
  MOVIES.forEach(([dir, title, year, min, rating, genres, coll, overview, dirName, cast]) => {
    const folder = `${title} (${year})`, file = `${folder}.mp4`;
    add([dir, folder, file], (900 + (title.length * 137) % 2600) * FAKE_MB);
    meta[`${dir}/${folder}/${file}`] = {
      tmdbId: 0, title, original: title, year: String(year), overview, tagline: '', runtime: min, rating, genres,
      directors: [dirName], cast: cast.map(name => ({ name })), collection: coll, manual: true
    };
  });

  // serial: [folder, judul, tahun, genre, sinopsis, musim -> judul episode]
  const SHOWS = [
    ['Kota Hujan', 2020, ['Drama', 'Misteri'], 'Seorang jurnalis kembali ke kota kelahirannya dan menemukan hilangnya seorang gadis belum pernah benar-benar dilupakan.', 'sxe',
      { 1: ['Pulang', 'Peta Lama', 'Saksi', 'Jam Dinding'], 2: ['Setelah Banjir', 'Dua Cerita', 'Pintu Belakang'] }],
    ['Dapur Nenek', 2022, ['Komedi', 'Keluarga'], 'Cucu yang tidak bisa memasak ditugasi mewarisi warung makan neneknya.', 'eps',
      { 1: ['Hari Pertama', 'Sambal Rahasia', 'Pesanan Besar', 'Tamu Tak Diundang', 'Musim Hujan'] }]
  ];
  SHOWS.forEach(([title, year, genres, overview, style, seasons]) => {
    const seasonsMeta = {};
    Object.entries(seasons).forEach(([s, names]) => {
      seasonsMeta[s] = {};
      names.forEach((name, i) => {
        const e = i + 1;
        const file = style === 'sxe' ? `${title} S${String(s).padStart(2, '0')}E${String(e).padStart(2, '0')}.mp4` : `${title} Eps ${e}.mp4`;
        add(['Serial', title, ...(style === 'sxe' ? [`Season ${s}`] : []), file], (350 + e * 40) * FAKE_MB);
        seasonsMeta[s][e] = { name, overview: `Ringkasan contoh untuk episode ${e}: ${name}.`, runtime: 42 };
      });
    });
    meta['tv:' + Series.keyOf(title)] = {
      type: 'tv', tmdbId: 0, title, original: title, year: String(year), overview, tagline: '', runtime: 0,
      rating: 7.7, genres, directors: ['Maya Anindita'], cast: [{ name: 'Nadia Paramesti' }, { name: 'Rio Hartanto' }], collection: null,
      seasons: seasonsMeta, manual: true
    };
  });

  window.DEMO = { entries, meta, root: 'Preview' };
})();
