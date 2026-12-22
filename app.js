/* Pulse Stream — music, lyrics, podcasts and live radio.
   Plain JavaScript, no build step. Online data:
   - Songs & podcasts: Apple iTunes Search API (30-second song previews, full podcast episodes)
   - Podcast feeds: the show's own RSS feed when its server allows it
   - Live radio: Radio Browser (radio-browser.info), a free community station directory
   - Lyrics: LRCLIB (free synced lyrics)
*/
'use strict';

const APP_NAME = 'Pulse Stream';
// Optional: paste your Apple Music developer token here to turn on full songs for everyone
// who opens the app (see README). Leave empty to let each person paste one in Settings.
const APPLE_MUSIC_TOKEN = '';

/* ---------- small helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (sec) => { if (!isFinite(sec) || sec < 0) sec = 0; const m = Math.floor(sec / 60); const s = Math.floor(sec % 60); return `${m}:${String(s).padStart(2, '0')}`; };
const load = (k, d) => { try { const v = localStorage.getItem('ps:' + k); return v ? JSON.parse(v) : d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem('ps:' + k, JSON.stringify(v)); } catch { /* storage full or blocked */ } };
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

const ICON = {
  play: '<svg viewBox="0 0 24 24" class="fill"><path d="M7 4l13 8-13 8z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" class="fill"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>',
  prev: '<svg viewBox="0 0 24 24" class="fill"><path d="M19.5 4.6v14.8a.8.8 0 0 1-1.2.7L7.5 12.7a.8.8 0 0 1 0-1.4l10.8-7.4a.8.8 0 0 1 1.2.7z"/><rect x="4" y="4" width="2.6" height="16" rx="1.1"/></svg>',
  next: '<svg viewBox="0 0 24 24" class="fill"><path d="M4.5 4.6v14.8a.8.8 0 0 0 1.2.7l10.8-7.4a.8.8 0 0 0 0-1.4L5.7 3.9a.8.8 0 0 0-1.2.7z"/><rect x="17.4" y="4" width="2.6" height="16" rx="1.1"/></svg>',
  heart: '<svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-9-9a4.8 4.8 0 0 1 9-3 4.8 4.8 0 0 1 9 3c-2 4.6-9 9-9 9z"/></svg>',
  heartFill: '<svg viewBox="0 0 24 24" class="hf"><path fill="currentColor" d="M12 20s-7-4.4-9-9a4.8 4.8 0 0 1 9-3 4.8 4.8 0 0 1 9 3c-2 4.6-9 9-9 9z"/></svg>',
  eye: '<svg viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  shield: '<svg viewBox="0 0 24 24"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/></svg>',
  camera: '<svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
  faceid: '<svg viewBox="0 0 24 24"><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><path d="M9 9.5v1M15 9.5v1M12 9.5v3.5h-1M9.5 15.5a3.5 3.5 0 0 0 5 0"/></svg>',
  mic: '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
  cloud: '<svg viewBox="0 0 24 24"><path d="M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.1 9.6 4.2 4.2 0 0 0 7 18z"/></svg>',
  user: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>',
  calendar: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  bag: '<svg viewBox="0 0 24 24"><path d="M5 8h14l-1 13H6z"/><path d="M9 8a3 3 0 0 1 6 0"/></svg>',
  info: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 11v5M12 8h.01"/></svg>',
  undo: '<svg viewBox="0 0 24 24"><path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg>',
  transcript: '<svg viewBox="0 0 24 24"><path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h3M8 12h2M13 9h3M13 12h3"/></svg>',
  link: '<svg viewBox="0 0 24 24"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>',
  bookmark: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M6 3h12v18l-6-4-6 4z"/></svg>',
  search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
  shuffle: '<svg viewBox="0 0 24 24"><path d="M2.5 6.5h3c3.5 0 5 3 6.5 5.5s3 5.5 6.5 5.5h3M2.5 17.5h3c2 0 3.3-1 4.4-2.4M14 8.9c1.1-1.4 2.4-2.4 4.5-2.4h3M18.5 3.5l3 3-3 3M18.5 14.5l3 3-3 3"/></svg>',
  repeat: '<svg viewBox="0 0 24 24"><path d="M9 6h8.5A3.5 3.5 0 0 1 21 9.5v3A3.5 3.5 0 0 1 17.5 16H6.5A3.5 3.5 0 0 1 3 12.5v-3A3.5 3.5 0 0 1 6.5 6H7M11 3L8 6l3 3"/></svg>',
  down: '<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  chev: '<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
  download: '<svg viewBox="0 0 24 24"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M5 12l5 5 9-10"/></svg>',
  rss: '<svg viewBox="0 0 24 24"><path d="M5 11a8 8 0 0 1 8 8M5 5a14 14 0 0 1 14 14"/><circle cx="6" cy="18" r="1.5" class="dot"/></svg>',
  back15: '<svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 2.3-5.6M4 4v4h4"/><text x="12" y="15.5" text-anchor="middle" font-size="7.5" font-weight="800" fill="currentColor" stroke="none">15</text></svg>',
  fwd30: '<svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v4h-4"/><text x="12" y="15.5" text-anchor="middle" font-size="7.5" font-weight="800" fill="currentColor" stroke="none">30</text></svg>',
  radio: '<svg viewBox="0 0 24 24"><rect x="3" y="8" width="18" height="12" rx="2"/><path d="M7 8l10-5"/><circle cx="15" cy="14" r="2.5"/><path d="M6 12h4M6 15h4"/></svg>',
  music: '<svg viewBox="0 0 24 24"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>',
  queue: '<svg viewBox="0 0 24 24"><path d="M4 6h11M4 12h11M4 18h7M18 15v6M15 18h6"/></svg>',
  moon: '<svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>',
  listadd: '<svg viewBox="0 0 24 24"><path d="M4 6h12M4 12h12M4 18h7M17 14v8M13 18h8"/></svg>',
  close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  sparkle: '<svg viewBox="0 0 24 24"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/></svg>',
  up: '<svg viewBox="0 0 24 24"><path d="M6 15l6-6 6 6"/></svg>',
  edit: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4"/></svg>',
  share: '<svg viewBox="0 0 24 24"><path d="M12 15V3M8 7l4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>',
  speaker: '<svg viewBox="0 0 24 24"><rect x="5" y="2.5" width="14" height="19" rx="2.5"/><circle cx="12" cy="14" r="3.5"/><circle cx="12" cy="7" r="1" class="dot"/></svg>',
  lines: '<svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg>',
  share2: '<svg viewBox="0 0 24 24"><path d="M12 14V3M8 7l4-4 4 4M7 10H5.5A1.5 1.5 0 0 0 4 11.5v8A1.5 1.5 0 0 0 5.5 21h13a1.5 1.5 0 0 0 1.5-1.5v-8a1.5 1.5 0 0 0-1.5-1.5H17"/></svg>',
  expand: '<svg viewBox="0 0 24 24"><path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/></svg>',
  plusc: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></svg>',
  checkc: '<svg viewBox="0 0 24 24" class="fill"><circle cx="12" cy="12" r="10"/><path d="M7.5 12.5l3 3 6-6.5" fill="none" stroke="#121315" stroke-width="2.4"/></svg>',
  show: '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
  more: '<svg viewBox="0 0 24 24" class="fill"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>',
};

/* ---------- built-in demo track (works offline) ---------- */
const DEMO = {
  id: 'demo-midnight-pulse', kind: 'song', title: 'Midnight Pulse', artist: 'Pulse Stream Demo',
  src: 'assets/midnight-pulse.mp3', art: '', duration: 38, preview: false,
  lrc: [
    [0.0, '♪'], [2.4, 'City lights are fading slow'], [4.8, 'Every street I used to know'],
    [7.2, 'Hold the night, don’t let it go'], [9.6, 'Feel the pulse beneath the glow'],
    [12.0, 'Midnight calling, here we go'], [14.4, 'Turn it up and let it show'],
    [16.8, 'Neon rivers, purple skies'], [19.2, 'Every heartbeat amplified'],
    [21.6, 'Hold the night, don’t let it go'], [24.0, 'Feel the pulse beneath the glow'],
    [26.4, 'Midnight calling, here we go'], [28.8, 'Turn it up and let it show'],
    [31.2, 'Fading out, but never gone'], [33.6, 'Pulse keeps playing on and on'], [36.0, '♪'],
  ],
};

const GENRES = [
  { key: 'trance', label: 'Trance', term: 'trance', color: 'var(--green)' },
  { key: 'hiphop', label: 'Hip-Hop', term: 'hip hop', color: 'var(--orange)' },
  { key: 'chill', label: 'Chill', term: 'chill lofi', color: 'var(--purple)' },
  { key: 'jazz', label: 'Jazz', term: 'jazz', color: 'var(--red)' },
  // Discover: more to explore (Music tab)
  { key: 'recite', label: 'Recitations', term: 'quran recitation', color: 'var(--teal)' },
  { key: 'nasheed', label: 'Nasheeds', term: 'nasheed', color: 'var(--green)' },
  { key: 'amharic', label: 'Amharic', term: 'amharic music', color: 'var(--orange)' },
  { key: 'arabic', label: 'Arabic', term: 'arabic music', color: 'var(--red)' },
  { key: 'afro', label: 'Afrobeats', term: 'afrobeats', color: 'var(--purple)' },
  { key: 'classical', label: 'Classical', term: 'classical piano', color: 'var(--teal)' },
  { key: 'focus', label: 'Focus', term: 'focus instrumental', color: 'var(--grey)' },
  { key: 'oromo', label: 'Oromo', term: 'afaan oromoo music', color: 'var(--green)' },
];
const HOME_GENRES = GENRES.slice(0, 4);
GENRES.push(
  { key: 'popular', label: 'Popular Music', terms: ['pop hits', 'r&b hits', 'hip hop hits', 'classic hits'], color: 'var(--purple)', hidden: true },
  { key: 'nasheeds', label: 'Islamic Nasheeds', terms: ['nasheed', 'islamic nasheed', 'nasheed vocals only', 'anasheed', 'maher zain', 'sami yusuf', 'نشيد'], color: 'var(--green)', hidden: true });
GENRES.find((g) => g.key === 'nasheed').terms = ['nasheed', 'islamic nasheed', 'nasheed vocals only', 'anasheed', 'نشيد'];
const MUSIC_CATS = [
  { label: 'Nasheed', sub: 'Beautiful nasheeds & vocals', img: 'assets/cat-nasheeds.jpg', view: 'music' },
  { label: 'Quran', sub: 'Different reciters & surahs', img: 'assets/cat-quranrec.jpg', view: 'islam/quran' },
  { label: 'Dua', sub: 'Daily supplications & remembrance', img: 'assets/cat-dua.jpg', act: 'pod-sub', key: 'dua' },
  { label: 'Podcast', sub: 'Knowledge, news & reflections', img: 'assets/cat-podcasts.jpg', view: 'podcasts' },
  { label: 'Lectures', sub: 'Scholars, history & wisdom', img: 'assets/cat-lectures.jpg', act: 'pod-sub', key: 'lectures' },
  { label: 'Videos', sub: 'Islamic channels & nature films', img: 'assets/cat-videos.jpg', view: 'videos' },
];
async function genreSongs(g) {
  if (lists['g-' + g.key]?.length) return lists['g-' + g.key];
  const terms = g.terms || [g.term];
  const runs = await Promise.allSettled(terms.map((t) => searchSongs(t, terms.length > 1 ? 20 : 30)));
  if (runs.every((r) => r.status === 'rejected')) throw new Error('offline');
  const seen = new Set(); const out = [];
  // interleave the searches so the list mixes styles
  for (let k = 0; k < 30; k++) runs.forEach((r) => { const t = r.status === 'fulfilled' && r.value[k]; if (t && !seen.has(t.id)) { seen.add(t.id); out.push(t); } });
  return (lists['g-' + g.key] = out);
}
const ORNAMENT = '<svg class="ornament" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="5" width="14" height="14"/><rect x="5" y="5" width="14" height="14" transform="rotate(45 12 12)"/><circle cx="12" cy="12" r="3.2"/></svg>';
const musicCat = (c) => `<button class="mcat" ${c.view ? `data-act="goto" data-view="${c.view}"` : `data-act="${c.act}" data-key="${c.key}"`}>
  <img src="${c.img}" alt="" loading="lazy"><span class="mcat-title">${esc(c.label)}</span><span class="mcat-sub">${esc(c.sub)}</span></button>`;
// Religious categories search many terms at once and keep only shows Apple files under religion,
// or whose name clearly matches, so the list is as complete as Apple's catalog allows.
const ISLAM_WORDS = /islam|muslim|quran|qur'an|koran|hadith|seerah|sirah|sunnah|tafsir|tafseer|khutbah|khutba|dawah|da'wah|ramadan|salah|deen|iman|imaan|allah|prophet|sheikh|shaykh|ustadh|ustaz|masjid|mosque|fiqh|aqeedah|aqidah|dua|dhikr|القرآن|إسلام|اسلام|حديث|تفسير|سيرة/i;
const RELIGION_GENRE = /religion|spirituality|islam|christian|judaism|buddhism|hinduism|bible|theology/i;
const GEEZ = /[\u1200-\u137F]/;   // Amharic / Tigrinya / Ge'ez letters
// The Islamic section opens on these four collections (pictures in assets/).
const ISLAMIC_CATS = [
  { key: 'reminders', label: 'Islamic Reminders', ar: 'تذكير', desc: 'Short daily reminders, faith and spirituality.', img: 'assets/cat-reminders.jpg',
    terms: ['islamic reminders', 'daily islamic reminder', 'muslim reminders', 'islamic motivation', 'iman boost', 'islamic advice', 'omar suleiman', 'mufti menk', 'yaqeen', 'deen reminder'],
    keep: (s) => ISLAM_WORDS.test(s.title + ' ' + s.author) || /islam/i.test(s.genres.join(' ')) },
  { key: 'quran', label: 'Quran & Tafsir', ar: 'القرآن والتفسير', desc: 'Quran explanations and lessons.', img: 'assets/cat-quran.jpg',
    terms: ['quran tafsir', 'tafsir', 'quran', 'quran explanation', 'quran recitation', 'tafseer', 'quran lessons', 'تفسير القرآن', 'القرآن الكريم', 'quran amharic', 'quran oromo'],
    keep: (s) => /quran|qur'an|koran|tafsir|tafseer|tilawa|recit|surah|القرآن|قرآن|تفسير|تلاوة/i.test(s.title + ' ' + s.author) },
  { key: 'prophets', label: 'Stories of the Prophets', ar: 'قصص الأنبياء', desc: 'Islamic history and prophetic stories.', img: 'assets/cat-prophets.jpg',
    terms: ['stories of the prophets', 'prophet stories islam', 'seerah', 'sirah', 'prophets in islam', 'islamic history', 'life of prophet muhammad', 'qasas al anbiya', 'قصص الأنبياء', 'السيرة النبوية'],
    keep: (s) => /prophet|seerah|sirah|anbiya|history|stories|story|قصص|سيرة/i.test(s.title) && (ISLAM_WORDS.test(s.title + ' ' + s.author) || /islam/i.test(s.genres.join(' '))) },
  { key: 'dua', label: 'Dua & Dhikr', ar: 'الدعاء والذكر', desc: 'Supplications and remembrance of Allah.', img: 'assets/cat-dua.jpg',
    terms: ['dua', 'duas', 'dhikr', 'adhkar', 'azkar', 'islamic supplication', 'remembrance of allah', 'morning adhkar', 'أذكار', 'دعاء', 'ذكر'],
    keep: (s) => /\bdua|du'a|dhikr|zikr|adhkar|azkar|supplication|remembrance|أذكار|دعاء|ذكر/i.test(s.title + ' ' + s.author)
      && (/islam|religion|spiritual/i.test(s.genres.join(' ')) || /islam|muslim|allah|quran|sunnah|salawat|dhikr|adhkar|azkar|أذكار|دعاء/i.test(s.title + ' ' + s.author)) },
];
const POD_CATS = [
  { label: 'Islamic', islamic: true, picks: [1211894042, 592746186, 1504509247, 1617868660, 424397634, 1471798762, 491945086, 1503592895, 1522412155, 1617365785], terms: ['islam', 'islamic', 'muslim', 'islamic lectures', 'islamic reminders', 'hadith', 'seerah', 'sunnah', 'dawah', 'khutbah', 'islamic history', 'fiqh', 'aqeedah', 'ramadan', 'muslim central', 'yaqeen', 'mufti menk', 'nouman ali khan', 'omar suleiman', 'islam amharic', 'إسلام', 'محاضرات إسلامية', 'خطبة'],
    keep: (s) => ISLAM_WORDS.test(s.title + ' ' + s.author) || /islam/i.test(s.genres.join(' ')) },
  { label: 'Muslim Central', terms: ['muslim central', 'muslimcentral', 'muslim central quran', 'muslim central lectures', 'muslim central kids', 'islam', 'islamic lectures', 'quran', 'seerah', 'tafsir', 'hadith', 'khutbah', 'mufti menk', 'omar suleiman', 'yasir qadhi', 'nouman ali khan', 'bilal assad', 'hamza yusuf', 'abdul nasir jangda', 'tim humble', 'navaid aziz', 'mohammed hoblos', 'ali hammuda', 'muhammad alshareef'],
    keep: (s) => /muslim ?central/i.test(s.author) },
  { label: 'Quran', picks: [625975033, 1020156851], terms: ['quran', 'quran recitation', 'quran tafsir', 'tafsir', 'quran translation', 'koran', 'القرآن الكريم', 'تلاوة', 'تفسير القرآن', 'quran amharic', 'quran oromo'],
    keep: (s) => /quran|qur'an|koran|tafsir|tafseer|tilawa|recit|surah|القرآن|قرآن|تفسير|تلاوة/i.test(s.title + ' ' + s.author) },
  { label: 'Ethiopian & Amharic', extra: () => ETH_ARCHIVE, picks: [878077329, 1649098661], terms: ['amharic', 'amharic podcast', 'ethiopia', 'ethiopian', 'ethiopian podcast', 'habesha', 'addis ababa', 'አማርኛ', 'ኢትዮጵያ', 'afaan oromoo', 'oromo', 'tigrinya', 'eritrea', 'ethiopian news', 'amharic islam'],
    keep: (s) => /amharic|ethiopia|ethiopian|habesha|addis|oromo|oromia|afaan|tigrinya|tigray|eritrea|ኢትዮጵያ/i.test(s.title + ' ' + s.author) || GEEZ.test(s.title + ' ' + s.author) },
  // Speakers featured on kalamullah.com (Anwar al-Awlaki, Ahmad Jibril and Tarek Mehanna left out on purpose).
  { label: 'Kalamullah speakers',
    terms: ['Ali Hammuda', 'Yasmin Mogahed', 'Omar Suleiman', 'Nouman Ali Khan', 'Ali Albarghouthi', 'Zahir Mahmood', 'Muhammad Alshareef', 'Abdul Basit Ahmad', 'Mufti Menk', 'Yasir Qadhi', 'Heroes of Islam', 'Mad Mamluks', 'Daniel Haqiqatjou', 'Muhammad al-Jibaly'],
    keep: (s) => /hammuda|mogahed|omar suleiman|nouman|albarghouthi|zahir mahmood|al-?shareef|alshareef|abdul basit|menk|yasir qadh?i|heroes of islam|mad mamluks|haqiqatjou|jibaly/i.test(s.title + ' ' + s.author) && !/awlaki|jibril|mehanna/i.test(s.title + ' ' + s.author) },
  { label: 'Orthodox & Christian', picks: [1724747291, 1785533011, 1512157344, 1478895835, 1050832450, 1440833267, 1539568321, 580032221, 1495085996, 1457400599, 1436331739],
    terms: ['ethiopian orthodox', 'tewahedo', 'orthodox christian', 'coptic orthodox', 'bible study', 'daily bible', 'christian podcast', 'sermon'],
    keep: (s) => /tewahedo|orthodox|bible|christian|church|gospel|scripture|sermon|ኦርቶዶክስ/i.test(s.title + ' ' + s.author) && /christian|religion|spirituality/i.test(s.genres.join(' ')) },
  { label: 'International', terms: ['podcast', 'news', 'history', 'society culture', 'true crime', 'comedy', 'science', 'health', 'technology', 'documentary'] },
  { label: 'Business & Education', terms: ['business', 'entrepreneur', 'startup', 'investing', 'education', 'learning', 'self improvement', 'language learning', 'career', 'productivity'],
    keep: (s) => /business|education|economics|career|entrepreneur|management|marketing|investing|self-improvement|language|courses|how to|science/i.test(s.genres.join(' ')) },
  { label: 'Religion', terms: ['religion', 'spirituality', 'faith', 'islam', 'christianity', 'bible', 'sermon', 'theology', 'judaism', 'prayer', 'religious history', 'comparative religion'],
    keep: (s) => RELIGION_GENRE.test(s.genres.join(' ')) || ISLAM_WORDS.test(s.title) },
  { label: 'News',
    terms: ['world news', 'news podcast', 'daily news', 'bbc news', 'npr news', 'al jazeera', 'dw news', 'ethiopia news', 'amharic news', 'middle east news', 'africa news'],
    keep: (s) => /news/i.test(s.genres.join(' ') + ' ' + s.title) },
  { label: 'History', terms: ['history', 'islamic history', 'world history', 'history podcast', 'ancient history', 'history of africa', 'ethiopian history', 'ottoman history', 'history of islam'],
    keep: (s) => /history/i.test(s.genres.join(' ') + ' ' + s.title) },
  { label: 'Science', terms: ['science', 'science podcast', 'technology', 'tech news', 'artificial intelligence', 'space', 'physics', 'engineering', 'nature', 'wildlife', 'bbc earth', 'national geographic', 'natural history', 'planet earth', 'environment', 'ocean'],
    keep: (s) => /technolog|science|tech|engineering|space|physics|ai\b|nature|natural|earth|wildlife|animal|environment|ocean|planet/i.test(s.genres.join(' ') + ' ' + s.title) },
  { label: 'Documentaries', terms: ['documentary', 'documentary podcast', 'investigative documentary', 'bbc documentary', 'audio documentary', 'true stories documentary'],
    keep: (s) => /documentar|history|society|news/i.test(s.genres.join(' ') + ' ' + s.title) },
  { label: 'Stories', term: 'stories' },
];
// Order of the chips: the four main collections first.
{ const first = ['Islamic', 'Kalamullah speakers', 'Ethiopian & Amharic', 'News', 'History', 'Documentaries', 'Science', 'Orthodox & Christian', 'International', 'Business & Education'];
  const rank = (c) => (first.includes(c.label) ? first.indexOf(c.label) : 99);
  POD_CATS.sort((x, y) => rank(x) - rank(y)); }
ISLAMIC_CATS.forEach((c) => POD_CATS.push({ ...c, sub: true, parent: 0 }));
[
  { key: 'lectures', label: 'Islamic lectures', ar: 'محاضرات إسلامية', desc: 'Talks, series and classes.', img: 'assets/cat-reminders.jpg',
    terms: ['islamic lectures', 'islamic talks', 'muslim central', 'mufti menk', 'omar suleiman', 'yasir qadhi', 'nouman ali khan', 'hamza yusuf', 'bilal assad', 'islamic class', 'محاضرات إسلامية'],
    keep: (s) => ISLAM_WORDS.test(s.title + ' ' + s.author) || /islam/i.test(s.genres.join(' ')) },
  { key: 'ramadan', label: 'Ramadan collection', ar: 'رمضان', desc: 'Ramadan series, reminders and tafsir.', img: 'assets/cat-reminders.jpg',
    terms: ['ramadan', 'ramadan series', 'ramadan reminders', 'ramadan tafsir', 'taraweeh', 'ramadan daily', 'رمضان'],
    keep: (s) => /ramadan|ramadhan|ramazan|taraweeh|tarawih|fasting|رمضان/i.test(s.title + ' ' + s.author) && (ISLAM_WORDS.test(s.title + ' ' + s.author) || /islam|religion/i.test(s.genres.join(' '))) },
  { key: 'khutbah', label: 'Khutbah', ar: 'خطبة الجمعة', desc: 'Friday sermons.', img: 'assets/cat-quran.jpg',
    terms: ['khutbah', 'jumuah khutbah', 'friday khutbah', 'friday sermon islam', 'jumma khutba', 'خطبة الجمعة'],
    keep: (s) => /khutb|jumu|jumm|friday|sermon|خطب|جمعة/i.test(s.title + ' ' + s.author) && (ISLAM_WORDS.test(s.title + ' ' + s.author) || /islam/i.test(s.genres.join(' '))) },
].forEach((c) => POD_CATS.push({ ...c, sub: true, parent: 0 }));

// Live radio collections (Radio Browser). Each runs a few searches and merges them.
const RADIO_CATS = [
  { label: 'Islamic & Quran', extra: true, q: [{ tag: 'quran' }, { tag: 'islam' }, { tag: 'islamic' }, { tag: 'koran' }, { tag: 'quran radio' }, { tag: 'nasheed' }, { tag: 'القرآن الكريم' }, { name: 'quran' }] },
  { label: 'Ethiopia', q: [{ countrycode: 'ET' }, { language: 'amharic' }, { language: 'oromo' }, { language: 'tigrinya' }, { tag: 'ethiopia' }, { tag: 'amharic' }] },
  { label: 'News & Talk', q: [{ tag: 'news' }, { tag: 'talk' }] },
  { label: 'Arabic', q: [{ language: 'arabic' }], keep: (s) => KEEP_TAGS.test(s.tags + ' ' + s.title) || /إذاعة|اذاعة|news|أخبار|اخبار/i.test(s.title + ' ' + s.tags) },
  { label: 'Nature sounds', q: [{ tag: 'nature' }, { tag: 'nature sounds' }, { tag: 'rain' }, { tag: 'relaxation' }], keep: (s) => /nature|\brain\b|ocean|forest|bird|thunder/i.test(s.title + ' ' + s.tags) && !/chill|relax|хіт|hits|music|lounge|ukraine/i.test(s.title + ' ' + s.tags) },
];
const CARD_COLORS = ['var(--green)', 'var(--orange)', 'var(--purple)', 'var(--red)', 'var(--pink)', 'var(--grey)'];

/* ---------- state ---------- */
const state = {
  view: 'home', khutbaLang: load('khutbaLang', 'am'), libQuery: '', fileTab: 'albums', fileGroup: null, dlGroup: null, podCat: 0, podQuery: '', podShow: null, podScroll: 0, podEpQuery: '', rssOpen: false,
  radioCat: 0, radioQuery: '', favTab: 'episodes', searchQuery: '',
  history: load('history', []), playlists: load('playlists', []), openPlaylist: null, sleep: null,
  follows: load('follows', []), latest: load('latest', {}), stations: load('stations', []),
  downloads: new Map(), downloading: new Map(), dlBlocked: new Set(), speed: load('speed', 1), autoplay: load('autoplay', true),
  queue: [], index: -1, shuffle: load('shuffle', false), repeat: load('repeat', 'off'),
  liked: load('liked', []), progress: load('progress', {}), files: [],
  lyrics: { status: 'none', lines: [], plain: '', trackId: null }, lyricIdx: -1,
  offsets: load('offsets', {}), played: load('played', {}),
  token: load('token', ''), me: load('me', null), accTab: 'feed', authMode: 'signin', profile: null, profileTab: 'activity',
  artist: null, artistTab: 'music', artistAlbum: null, artistsFollowed: load('artists', []), plays: load('plays', {}), artistPlays: load('artistPlays', {}),
};
// Music was removed from the app: drop old songs from history, "continue listening" and playlists.
state.history = state.history.filter((t) => t.kind !== 'song');
Object.keys(state.progress).forEach((k) => { if (state.progress[k]?.track?.kind === 'song') delete state.progress[k]; });
state.playlists.forEach((pl) => { if (Array.isArray(pl.tracks)) pl.tracks = pl.tracks.filter((t) => t.kind !== 'song'); });
const lists = {};      // named track lists for click-to-play
const cache = new Map();

const audio = $('#audio');
audio.referrerPolicy = 'no-referrer';
const main = $('#main');

/* ---------- online APIs ---------- */
async function getJSON(url) {
  if (cache.has(url)) return cache.get(url);
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 12000);
  try {
    const r = await fetch(url, { signal: ctl.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const data = await r.json();
    cache.set(url, data);
    return data;
  } finally { clearTimeout(timer); }
}
const big = (u) => (u || '').replace(/\/\d+x\d+bb\./, '/600x600bb.');

function mapSong(r) {
  return {
    id: 'it-' + r.trackId, appleId: String(r.trackId), kind: 'song', title: r.trackName, artist: r.artistName, album: r.collectionName,
    art: big(r.artworkUrl100), src: r.previewUrl, duration: 30, fullDuration: (r.trackTimeMillis || 0) / 1000, preview: true,
  };
}
async function searchSongs(term, limit = 25) {
  const url = `https://itunes.apple.com/search?${new URLSearchParams({ term, media: 'music', entity: 'song', limit })}`;
  const d = await getJSON(url);
  return (d.results || []).filter((r) => r.previewUrl).map(mapSong);
}
const mapPod = (r) => ({ id: r.collectionId, title: r.collectionName || '', author: r.artistName || '', art: r.artworkUrl600 || big(r.artworkUrl100), genre: r.primaryGenreName, genres: r.genres || [r.primaryGenreName || ''], episodes: r.trackCount || 0, feedUrl: r.feedUrl || guessFeed(r) });
// Hand-picked shows (Apple ids), always shown first in their category.
async function pickedShows(ids) {
  if (!ids?.length) return [];
  const d = await getJSON(`https://itunes.apple.com/lookup?id=${ids.join(',')}&entity=podcast`);
  const by = new Map((d.results || []).filter((r) => r.collectionId).map((r) => [r.collectionId, { ...mapPod(r), picked: true }]));
  return ids.map((id) => by.get(id)).filter(Boolean);
}
// The same show listed twice (same feed, or same name and host): keep the one with more episodes.
const showKey = (x) => (x.feedUrl ? 'f:' + x.feedUrl.replace(/^https?:\/\//, '').replace(/[?#].*$/, '').replace(/\/+$/, '').toLowerCase() : '') ;
const showNameKey = (x) => 'n:' + normT(x.title) + '|' + normT(String(x.author || '').replace(/\bpodcasts?\b/gi, ''));
// No music podcasts anywhere in the app.
const isMusicShow = (x) => /\bmusic\b/i.test((x.genres || [x.genre || '']).join(' ')) && !x.picked;
function dedupeShows(list) {
  const seen = new Map(), out = [];
  for (const x of list) {
    if (isMusicShow(x)) continue;
    const keys = [showKey(x), showNameKey(x)].filter((k) => k && k.length > 3);
    const hit = keys.map((k) => seen.get(k)).find((v) => v !== undefined);
    if (hit !== undefined) { if ((x.episodes || 0) > (out[hit].episodes || 0) && !out[hit].picked) out[hit] = x; keys.forEach((k) => seen.set(k, hit)); continue; }
    keys.forEach((k) => seen.set(k, out.length)); out.push(x);
  }
  return out;
}
async function categoryShows(c) {
  const [picks, rest] = await Promise.allSettled([pickedShows(c.picks), c.terms ? searchPodcastsMany(c.terms, c.keep) : searchPodcasts(c.term, 30)]);
  const P = picks.value || [], ids = new Set(P.map((x) => x.id));
  if (picks.status === 'rejected' && rest.status === 'rejected') throw rest.reason;
  const X = c.extra ? c.extra() : [];
  return dedupeShows([...X, ...P, ...(rest.value || []).filter((x) => !ids.has(x.id))]);
}
async function searchPodcasts(term, limit = 15) {
  const url = `https://itunes.apple.com/search?${new URLSearchParams({ term, media: 'podcast', entity: 'podcast', limit })}`;
  const d = await getJSON(url);
  return dedupeShows((d.results || []).map((r) => ({ id: r.collectionId, title: r.collectionName || '', author: r.artistName || '', art: r.artworkUrl600 || big(r.artworkUrl100), genre: r.primaryGenreName, genres: r.genres || [r.primaryGenreName || ''], episodes: r.trackCount || 0, feedUrl: r.feedUrl || guessFeed(r) })));
}
// Runs several searches together, merges them, drops duplicates and keeps only matching shows.
async function searchPodcastsMany(terms, keep) {
  const runs = await Promise.allSettled(terms.map((t) => searchPodcasts(t, 50)));
  if (runs.every((r) => r.status === 'rejected')) throw new Error('offline');
  const seen = new Map();
  runs.forEach((r, n) => r.status === 'fulfilled' && r.value.forEach((s, rank) => {
    if (keep && !keep(s)) return;
    const prev = seen.get(s.id);
    // Shows found by many searches, and near the top of them, come first.
    const score = (prev ? prev.score : 0) + 50 - rank + (n === 0 ? 5 : 0);
    seen.set(s.id, { ...s, score });
  }));
  return dedupeShows([...seen.values()].sort((a, b) => b.score - a.score));
}
// Episodes: Apple's list, and the show's own RSS feed when its server lets other sites read it
// (the feed usually has the whole archive). Whichever has more episodes wins.
// Shows kept on the Internet Archive (archive.org): each recording in the collection is an episode, in their own order.
const ETH_ARCHIVE = [
  ['shekh-zabur-lectures', 'Sheikh Zabuur · ደርስ እና ኹጥባ', 'Sheikh Zabuur'],
  ['2-253-254', 'ቁርአን ተፍሲር · Quran Tafsir', 'ሸይኽ ሰኢድ አህመድ ሙስጠፋ · Sheikh Seid Ahmed Mustafa'],
  ['0311011522of41mohammedzainzh', 'ቁርኣን ትርጉም · Tafsir Aal-Imran', 'ሼይኽ ሙሀመድዘይን ዘህረዲን · Sheikh Mohammedzain Zahreddin'],
  ['20260801_20260801_1421', 'የጁሙዓ ኹጥባ · Jumu\'ah Khutba', 'ሸይኽ ኢልያስ አህመድ · Sheikh Ilyas Ahmed'],
  ['ibnbabur_gmail_1', 'ቀዋዒዱል ኣርባዓ · The Four Principles', 'ሙሐመድ ሀሳን ማሜ · Muhammad Hassan Mame'],
  ['quraninoromignatranslation', 'Qur\'aana Afaan Oromoo · Quran in Oromo', 'Quran translation in Afaan Oromoo'],
].map(([id, title, author]) => ({ id: 'ia-' + id, title, author, art: 'https://archive.org/services/img/' + id, genre: 'Islam', genres: ['Islam'], picked: true }));
async function archiveEpisodes(show) {
  const id = String(show.id).slice(3);
  const m = await getJSON('https://archive.org/metadata/' + encodeURIComponent(id));
  const files = (m.files || []).filter((f) => /\.mp3$/i.test(f.name) && !/_(64|32|128)kb\.mp3$/i.test(f.name));
  files.sort((a, b) => coll.compare(a.name, b.name));
  return files.map((f) => {
    const name = f.name.split('/').pop().replace(/\.mp3$/i, '').replace(/_/g, ' ').trim();
    return { id: 'ia-' + id + '-' + hashId(f.name), kind: 'episode', title: name, artist: show.title, art: show.art, src: 'https://archive.org/download/' + encodeURIComponent(id) + '/' + f.name.split('/').map(encodeURIComponent).join('/'),
      duration: Math.round(parseFloat(f.length) || 0), date: '', preview: false, description: m.metadata?.description ? String(m.metadata.description).slice(0, 600) : '' };
  });
}
async function podcastEpisodes(show, { fresh = false } = {}) {
  if (String(show.id).startsWith('ia-')) { const ref = showRef(show); return (await archiveEpisodes(show)).map((e) => ({ ...e, show: ref })); }
  const fromApple = /^\d+$/.test(String(show.id)) ? appleEpisodes(show, fresh) : Promise.reject(new Error('no apple id'));
  const fromFeed = show.feedUrl ? fetchFeed(show.feedUrl, fresh).catch((err) => { if (/rss\.muslimcentral\.com/.test(show.feedUrl)) return fetchFeed(show.feedUrl.replace('rss.muslimcentral.com', 'rss.qurancentral.com'), fresh); throw err; }).then((f) => f.episodes.map((e) => ({ ...e, artist: show.title, art: e.art || show.art }))) : Promise.reject(new Error('no feed'));
  const [a, b] = await Promise.allSettled([fromApple, fromFeed]);
  const A = a.status === 'fulfilled' ? a.value : null, B = b.status === 'fulfilled' ? b.value : null;
  if (!A && !B) throw (a.reason || b.reason);
  let out = (B && (!A || B.length > A.length)) ? B : A;
  if (out === A && B) {
    const byTitle = new Map(B.filter((e) => e.transcript || e.link).map((e) => [e.title.trim().toLowerCase(), e]));
    out = A.map((e) => { const m = byTitle.get(e.title.trim().toLowerCase()); return m ? { ...e, transcript: m.transcript, link: m.link } : e; });
  }
  const ref = showRef(show);
  const seenEp = new Set();
  out = out.filter((e) => {
    const k1 = String(e.src || '').replace(/^https?:\/\//, '').replace(/[?#].*$/, '').toLowerCase() + '|' + normT(e.title);
    const k2 = normT(e.title) + '|' + String(e.date || '').slice(0, 10);
    if ((k1 && seenEp.has(k1)) || seenEp.has(k2)) return false;
    if (k1) seenEp.add(k1); seenEp.add(k2); return true;
  });
  return out.map((e) => ({ ...e, show: ref }));
}
const showRef = (s) => ({ id: s.id, title: s.title, author: s.author || '', art: s.art || '', feedUrl: s.feedUrl || '', genre: s.genre || '' });
async function appleEpisodes(show, fresh) {
  const url = `https://itunes.apple.com/lookup?${new URLSearchParams({ id: show.id, entity: 'podcastEpisode', limit: 200 })}`;
  if (fresh) cache.delete(url);
  const d = await getJSON(url);
  return (d.results || []).filter((r) => r.wrapperType === 'podcastEpisode' && r.episodeUrl).map((r) => ({
    id: 'ep-' + r.trackId, kind: 'episode', title: r.trackName, artist: show.title, art: r.artworkUrl600 || show.art,
    src: r.episodeUrl, duration: (r.trackTimeMillis || 0) / 1000, preview: false,
    date: r.releaseDate, description: r.description || r.shortDescription || '',
  })).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
}
/* ---------- RSS feeds ---------- */
// Apple lists many Muslim Central shows without episodes or a feed link; their own feeds follow a pattern.
const slugify = (t) => String(t || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function guessFeed(r) {
  if (/muslim ?central/i.test(r.artistName || '')) return `https://rss.muslimcentral.com/${slugify(r.collectionName)}.rss`;
  if (/quran ?central/i.test(r.artistName || '')) return `https://rss.qurancentral.com/${slugify(r.collectionName)}.rss`;
  return '';
}
const hashId = (str) => { let h = 5381; for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
const xtag = (el, name) => el.getElementsByTagName(name)[0] || null;
const xtext = (el, name) => (xtag(el, name)?.textContent || '').trim();
function parseDuration(v) {
  if (!v) return 0;
  if (/^\d+$/.test(v)) return +v;
  return v.split(':').reduce((acc, x) => acc * 60 + (parseFloat(x) || 0), 0);
}
// Many podcast servers (Muslim Central among them) don't let web apps read their feeds.
// Then the app asks its own small helper at feeds.dailynoor.org to fetch the feed.
const FEED_HELPER = 'https://feeds.dailynoor.org/?url=';
async function getText(url, ms = 20000) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal, referrerPolicy: 'no-referrer' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.text();
  } finally { clearTimeout(timer); }
}
const helperHosts = new Set(load('helperHosts', []));   // servers known to need the helper
async function fetchFeed(url, fresh = false) {
  const key = 'feed:' + url;
  if (!fresh && cache.has(key)) return cache.get(key);
  const host = (() => { try { return new URL(url).hostname; } catch { return ''; } })();
  let text;
  if (!helperHosts.has(host)) { try { text = await getText(url, 12000); } catch { /* blocked: use the helper */ } }
  if (text == null) {
    text = await getText(FEED_HELPER + encodeURIComponent(url));
    if (host && !helperHosts.has(host)) { helperHosts.add(host); save('helperHosts', [...helperHosts].slice(-200)); }
  }
  const xml = new DOMParser().parseFromString(text, 'text/xml');
  const ch = xtag(xml, 'channel');
  if (!ch || xtag(xml, 'parsererror')) throw new Error('not a podcast feed');
  const chArt = xtag(ch, 'itunes:image')?.getAttribute('href') || xtext(xtag(ch, 'image') || ch, 'url');
  const show = {
    id: 'rss-' + hashId(url), title: xtext(ch, 'title') || url, author: xtext(ch, 'itunes:author') || xtext(ch, 'managingEditor'),
    art: chArt, feedUrl: url, genres: [xtag(ch, 'itunes:category')?.getAttribute('text') || 'Podcast'], genre: xtag(ch, 'itunes:category')?.getAttribute('text') || '',
  };
  const episodes = [...xml.getElementsByTagName('item')].map((it) => {
    const enc = xtag(it, 'enclosure');
    const src = enc?.getAttribute('url') || '';
    const date = xtext(it, 'pubDate');
    const trs = [...it.getElementsByTagName('podcast:transcript')].map((x) => ({ url: x.getAttribute('url') || '', type: (x.getAttribute('type') || '').toLowerCase() })).filter((x) => /^https?:/.test(x.url));
    const rank = (x) => /vtt/.test(x.type) || /\.vtt(\?|$)/i.test(x.url) ? 0 : /srt/.test(x.type) || /\.srt(\?|$)/i.test(x.url) ? 1 : /json/.test(x.type) ? 2 : /html/.test(x.type) ? 3 : 4;
    const transcript = trs.sort((a, b) => rank(a) - rank(b))[0];
    return {
      transcript: transcript || undefined, link: xtext(it, 'link') || undefined,
      id: 'rss-' + hashId(xtext(it, 'guid') || src), kind: 'episode', title: xtext(it, 'title'), artist: show.title,
      art: xtag(it, 'itunes:image')?.getAttribute('href') || chArt, src, duration: parseDuration(xtext(it, 'itunes:duration')),
      preview: false, date: date ? new Date(date).toISOString() : '', description: xtext(it, 'description') || xtext(it, 'itunes:summary'),
    };
  }).filter((e) => e.src && (!enc_is_video(e.src))).sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const out = { show, episodes };
  cache.set(key, out);
  return out;
}
function enc_is_video(u) { return /\.(mp4|m4v|mov)(\?|$)/i.test(u); }

/* ---------- live radio (Radio Browser) ---------- */
const RB_HOSTS = ['de1.api.radio-browser.info', 'fi1.api.radio-browser.info', 'de2.api.radio-browser.info', 'nl1.api.radio-browser.info', 'at1.api.radio-browser.info'];
let rbHost = 0;
async function radioSearch(params) {
  const qs = new URLSearchParams({ hidebroken: 'true', order: 'clickcount', reverse: 'true', limit: '80', ...params });
  for (let n = 0; n < RB_HOSTS.length; n++) {
    const host = RB_HOSTS[(rbHost + n) % RB_HOSTS.length];
    try { const d = await getJSON(`https://${host}/json/stations/search?${qs}`); rbHost = (rbHost + n) % RB_HOSTS.length; return d; } catch { /* try the next server */ }
  }
  throw new Error('radio offline');
}
// Only stations a phone browser can play: a secure (https) stream in MP3 or AAC.
const playableStation = (s) => /^https:/i.test(s.url_resolved || '') && !+s.hls && /^(mp3|aac|aac\+|mpeg|unknown|)$/i.test(String(s.codec || '').trim());
// No music stations: drop stations tagged as music, unless they are also Quran, Islamic, nasheed, news or nature.
const MUSIC_TAGS = /music|\bpop\b|rock|hits|jazz|dance|hip ?hop|\brap\b|rnb|r&b|top ?\d+|charts?|country|classical|electronic|edm|house|techno|reggae|oldies|love ?songs|bollywood|latin|blues|soul|funk|metal|lounge|disco|trance|\b[5-9]0s\b|\b00s\b|afrobeat|bongo|zouk|salsa|k-?pop|songs?|tizta|ትዝታ|mezmur|መዝሙር|хіт|хит|chill|موسيقى|اغاني|أغاني|ሙዚቃ/i;
const KEEP_TAGS = /quran|koran|islam|muslim|nasheed|nashid|anashid|madeeh|مديح|قرآن|القرآن|إسلام|اسلام/i;
const isMusicStation = (s) => { const t = (s.tags || '') + ' ' + (s.name || ''); return MUSIC_TAGS.test(t) && !KEEP_TAGS.test(t); };
const mapStation = (s) => ({
  id: 'radio-' + s.stationuuid, kind: 'radio', live: true, title: (s.name || 'Radio').trim(),
  artist: [s.country, (s.tags || '').split(',').filter(Boolean).slice(0, 2).join(', ')].filter(Boolean).join(' · ') || 'Live radio',
  art: /^https:/i.test(s.favicon || '') ? s.favicon : '', src: s.url_resolved, codec: s.codec, bitrate: s.bitrate,
  country: s.country, language: s.language, tags: s.tags, homepage: s.homepage, votes: s.clickcount || 0,
});
async function radioMany(queries) {
  const runs = await Promise.allSettled(queries.map((q) => radioSearch(q)));
  if (runs.every((r) => r.status === 'rejected')) throw new Error('offline');
  const seen = new Map();
  runs.forEach((r) => r.status === 'fulfilled' && r.value.forEach((s) => { if (playableStation(s) && !isMusicStation(s) && !seen.has(s.stationuuid)) seen.set(s.stationuuid, s); }));
  // Drop near-duplicates that share a stream address, keep the most listened first.
  const byUrl = new Map();
  [...seen.values()].sort((a, b) => (b.clickcount || 0) - (a.clickcount || 0)).forEach((s) => { const k = s.url_resolved.replace(/[?#].*$/, ''); if (!byUrl.has(k)) byUrl.set(k, s); });
  return [...byUrl.values()].map(mapStation);
}

// Extra Quran & Islamic stations from the free Islamic Radio API (CC0, github.com/uthumany/islamic-radio-api).
async function islamicRadioApi() {
  const key = 'islamic-radio-api';
  if (cache.has(key)) return cache.get(key);
  const d = await getJSON('https://raw.githubusercontent.com/uthumany/radio-api/main/client/public/api/stations.json');
  const arr = Array.isArray(d) ? d : (d.stations || []);
  const out = arr.filter((x) => /^https:\/\//.test(x.streamUrl || '') && !/\.m3u8(\?|$)/i.test(x.streamUrl) && (x.status || 'active') === 'active').map((x) => ({
    id: 'iradio-' + x.id, kind: 'radio', live: true, title: String(x.name || 'Radio').trim(), arName: x.nameAr || '',
    artist: [x.country && x.country !== 'Multiple' ? x.country : '', (x.genre || []).slice(0, 2).join(', ')].filter(Boolean).join(' · ') || 'Islamic radio',
    art: /^https:/.test(x.img || '') ? x.img : '', src: x.streamUrl, codec: x.streamFormat && x.streamFormat !== 'unknown' ? x.streamFormat.toUpperCase() : '', bitrate: +x.bitrate || 0,
    country: x.country, language: x.language, tags: (x.genre || []).join(','), homepage: x.website, votes: 0, description: x.description,
  }));
  cache.set(key, out);
  return out;
}
async function fetchLyrics(t) {
  const q = new URLSearchParams({ track_name: t.title, artist_name: t.artist });
  const res = await getJSON('https://lrclib.net/api/search?' + q);
  if (!Array.isArray(res) || !res.length) return null;
  const want = t.fullDuration || t.duration;
  res.sort((a, b) => Math.abs((a.duration || 0) - want) - Math.abs((b.duration || 0) - want));
  return res.find((x) => x.syncedLyrics) || res.find((x) => x.plainLyrics) || null;
}
/* A preview is a 30-second clip from somewhere in the middle of the song, usually the chorus.
   Guess its start: the first repeated block of lines (the chorus) after the intro. */
function guessOffset(lines, full) {
  const norm = (w) => String(w).toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').replace(/\s+/g, ' ').trim();
  const count = {};
  lines.forEach(([, w]) => { const k = norm(w); if (k) count[k] = (count[k] || 0) + 1; });
  const maxStart = full > 30 ? full - 30 : Infinity;
  for (let i = 0; i < lines.length; i++) {
    const k = norm(lines[i][1]);
    if (!k || count[k] < 2) continue;
    const prev = i > 0 ? norm(lines[i - 1][1]) : '';
    if (prev && count[prev] >= 2) continue;          // not the first line of a repeated block
    const t = lines[i][0];
    if (t >= 20 && t <= maxStart) return Math.max(0, t - 1.5);
  }
  return Math.max(0, Math.min(isFinite(maxStart) ? maxStart : 45, (full || 150) * 0.3));
}
function parseLRC(text) {
  const out = [];
  for (const line of text.split('\n')) {
    const m = [...line.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)];
    const words = line.replace(/\[[^\]]*\]/g, '').trim();
    for (const x of m) out.push([+x[1] * 60 + +x[2], words || '♪']);
  }
  return out.sort((a, b) => a[0] - b[0]);
}

/* ---------- Apple Music (full songs) ---------- */
const AM = { music: null, status: 'off', error: '', endedFor: null };
const amToken = () => (load('amToken', '') || APPLE_MUSIC_TOKEN || '').trim();
const fullSongs = () => AM.status === 'connected';
const usesApple = (t) => fullSongs() && t && t.kind === 'song' && !!t.appleId;
const isPreview = (t) => !!t && t.preview && !usesApple(t);

function loadMusicKit() {
  return new Promise((resolve, reject) => {
    if (window.MusicKit && MusicKit.getInstance) return resolve();
    document.addEventListener('musickitloaded', () => resolve(), { once: true });
    const s = document.createElement('script');
    s.src = 'https://js-cdn.music.apple.com/musickit/v3/musickit.js';
    s.async = true;
    s.onerror = () => reject(new Error('Couldn’t load Apple Music. Check your connection.'));
    document.head.appendChild(s);
  });
}
async function setupAppleMusic(interactive) {
  const token = amToken();
  if (!token) { AM.status = 'off'; return; }
  if (!location.protocol.startsWith('http')) { AM.status = 'error'; AM.error = 'Apple Music only works when the app is opened from a web address (http://localhost or your website), not by double-clicking the file.'; return; }
  try {
    AM.status = 'connecting'; refreshSettings();
    await loadMusicKit();
    await MusicKit.configure({ developerToken: token, app: { name: APP_NAME, build: '1.1.0' } });
    AM.music = MusicKit.getInstance();
    const S = MusicKit.Events || {};
    AM.music.addEventListener(S.playbackStateDidChange || 'playbackStateDidChange', onAppleState);
    AM.music.addEventListener(S.playbackTimeDidChange || 'playbackTimeDidChange', () => { if (usesApple(current())) updateTime(); });
    if (!AM.music.isAuthorized) {
      if (!interactive) { AM.status = 'ready'; refreshSettings(); return; }
      await AM.music.authorize();
    }
    AM.status = AM.music.isAuthorized ? 'connected' : 'ready';
    AM.error = '';
    AM.music.volume = audio.volume;
  } catch (e) {
    AM.status = 'error';
    AM.error = (e && (e.message || e.errorCode || e.name)) ? String(e.message || e.errorCode || e.name) : 'Apple Music sign-in failed.';
  }
  state.lyrics = { status: 'none', lines: [], plain: '', trackId: null };
  refreshSettings();
  if (state.view === 'now') renderNow();
}
function onAppleState(e) {
  if (!usesApple(current())) return;
  updatePlayerUI();
  const PS = (window.MusicKit && MusicKit.PlaybackStates) || {};
  if (e && (e.state === PS.completed || e.state === PS.ended)) {
    const id = current()?.id;
    if (AM.endedFor === id) return;
    AM.endedFor = id;
    next(true);
  }
}
async function disconnectAppleMusic() {
  try { if (AM.music) { await AM.music.stop?.(); await AM.music.unauthorize(); } } catch { /* already signed out */ }
  AM.status = 'off';
  state.lyrics = { status: 'none', lines: [], plain: '', trackId: null };
}

/* one interface over the two engines (browser audio / Apple Music) */
const P = {
  apple: () => usesApple(current()),
  paused: () => P.apple() ? !AM.music.isPlaying : audio.paused,
  time: () => P.apple() ? (AM.music.currentPlaybackTime || 0) : audio.currentTime,
  duration: () => P.apple() ? (AM.music.currentPlaybackDuration || current()?.fullDuration || 0) : audio.duration,
  play: () => (P.apple() ? AM.music.play() : audio.play()),
  pause: () => (P.apple() ? AM.music.pause() : audio.pause()),
  seek: (t) => { if (P.apple()) AM.music.seekToTime(t); else audio.currentTime = t; },
};

/* ---------- player ---------- */
const current = () => state.queue[state.index] || null;

function setQueue(tracks, i) {
  if (!tracks || !tracks.length) return;
  state.queue = tracks.slice();
  playIndex(Math.max(0, Math.min(i, tracks.length - 1)));
}
function playIndex(i) {
  const t = state.queue[i];
  if (!t) return;
  if (t.kind === 'file' && !t.src && t.remote) {   // lives in Google Drive only: bring it to this device, then play
    gdriveFetchFile(t).then((nt) => { if (nt) { state.queue[i] = nt; if (state.queue[i] === nt) playIndex(i); } }).catch((e) => toast(e.message || 'Couldn’t get this file from Google Drive'));
    return;
  }
  state.index = i;
  state.failed = null;
  AM.endedFor = null;
  if (usesApple(t)) {
    audio.pause(); audio.removeAttribute('src'); audio.load();
    AM.music.setQueue({ song: t.appleId, startPlaying: true }).catch(() => {
      toast('Apple Music couldn’t play this one. Playing the preview.');
      t.appleId = null; playIndex(i);
    });
  } else {
    if (AM.music && AM.music.isPlaying) AM.music.pause();
    audio.src = state.downloads.get(t.id)?.url || t.src;
    const rate = t.kind === 'episode' ? state.speed : 1;
    audio.defaultPlaybackRate = rate; audio.playbackRate = rate;
    const saved = t.kind === 'episode' && state.progress[t.id];
    audio.addEventListener('loadedmetadata', function once() {
      audio.removeEventListener('loadedmetadata', once);
      if (saved && saved.t > 5 && saved.t < (audio.duration || saved.d) - 10) audio.currentTime = saved.t;
    });
    audio.play().catch(() => toast('Tap play to start'));
  }
  state.lyrics = { status: 'none', lines: [], plain: '', trackId: null };
  state.lyricIdx = -1;
  addToHistory(t);
  updatePlayerUI();
  setMediaSession(t);
  if (state.view === 'now') renderNow(); else refreshPlayingMarks();
}
function toggle() {
  if (!current()) { toast('Pick a nasheed, podcast, Quran or radio station to play'); return; }
  if (P.paused()) Promise.resolve(P.play()).catch(() => {}); else P.pause();
}
// After an episode finishes: the next unplayed episode in time order (the next part of a series),
// or, if this was the newest, the newest one you haven't heard yet.
function nextEpisodeIndex() {
  const cur = state.queue[state.index]; if (!cur || cur.kind !== 'episode') return -1;
  const when = (t) => Date.parse(t.date || '') || 0;
  const c = when(cur);
  const left = state.queue.map((t, i) => [t, i]).filter(([t, i]) => i !== state.index && t.kind === 'episode' && t.id !== cur.id && !isPlayed(t.id));
  if (!left.length) return -1;
  if (!c || left.some(([t]) => !when(t))) { const after = left.find(([, i]) => i > state.index); return (after || left[0])[1]; }
  const newer = left.filter(([t]) => when(t) > c).sort((a, b) => when(a[0]) - when(b[0]));
  if (newer.length) return newer[0][1];
  return left.sort((a, b) => when(b[0]) - when(a[0]))[0][1];
}
function next(auto = false) {
  if (!state.queue.length) return;
  if (auto && !state.autoplay && ['episode', 'file'].includes(current()?.kind) && state.repeat !== 'one') { P.pause(); return; }
  if (auto && !state.shuffle && state.repeat !== 'one' && current()?.kind === 'episode' && !(state.sleep && state.sleep.mode === 'track')) {
    const j = nextEpisodeIndex();
    if (j >= 0) { toast('Up next: ' + state.queue[j].title); playIndex(j); } else P.pause();
    return;
  }
  if (auto && state.sleep && state.sleep.mode === 'track') { P.pause(); clearSleep(); toast('Sleep timer: playback stopped'); return; }
  if (state.repeat === 'one' && auto) { if (P.apple()) playIndex(state.index); else { P.seek(0); P.play(); } return; }
  let i;
  if (state.shuffle && state.queue.length > 1) { do { i = Math.floor(Math.random() * state.queue.length); } while (i === state.index); }
  else i = state.index + 1;
  if (i >= state.queue.length) { if (state.repeat === 'all' || !auto) i = 0; else { P.pause(); return; } }
  playIndex(i);
}
function prev() {
  if (P.time() > 3 || state.index <= 0) { P.seek(0); return; }
  playIndex(state.index - 1);
}
function seekTo(frac) { const d = P.duration(); if (isFinite(d) && d > 0) P.seek(frac * d); }

const canLike = (t) => !!t && (t.kind === 'song' || t.kind === 'quran' || t.kind === 'episode');
function isLiked(t) { return !!t && state.liked.some((x) => x.id === t.id); }
const likedSongs = () => state.liked.filter((t) => t.kind !== 'episode');
const likedEpisodes = () => state.liked.filter((t) => t.kind === 'episode');
const isPlayed = (id) => !!state.played[id];
function setPlayed(t, on) {
  if (!t) return;
  if (on) { state.played[t.id] = Date.now(); delete state.progress[t.id]; save('progress', state.progress); }
  else delete state.played[t.id];
  const keys = Object.keys(state.played);
  if (keys.length > 3000) keys.sort((a, b) => state.played[a] - state.played[b]).slice(0, keys.length - 3000).forEach((k) => delete state.played[k]);
  save('played', state.played);
  $$(`[data-track-id="${CSS.escape(t.id)}"]`).forEach((row) => row.classList.toggle('played', on));
}
function toggleLike(t) {
  if (!t) return;
  if (t.kind === 'file') { toast('Files from your device can’t be saved to Liked'); return; }
  if (isLiked(t)) state.liked = state.liked.filter((x) => x.id !== t.id);
  else state.liked.unshift({ ...(t.kind === 'episode' ? slimEp(t) : t), lrc: undefined });
  save('liked', state.liked);
  const where = t.kind === 'episode' ? 'Liked Episodes' : 'Liked Songs';
  syncSoon('likes');
  if (isLiked(t)) postActivity('like', t);
  toast(isLiked(t) ? 'Added to ' + where : 'Removed from ' + where);
  updatePlayerUI();
  $$('[data-like-id]').forEach((b) => { const on = state.liked.some((x) => x.id === b.dataset.likeId); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  if (state.view === 'now') { const b = $('#nowLike'); if (b) { const on = isLiked(current()); b.classList.toggle('on', on); b.setAttribute('aria-label', on ? 'Remove from Liked' : 'Like'); } }
  if (state.view === 'library' && state.openPlaylist && String(state.openPlaylist).startsWith('liked-')) renderPlaylist();
}

function setMediaSession(t) {
  if (!('mediaSession' in navigator)) return;
  navigator.mediaSession.metadata = new MediaMetadata({ title: t.title, artist: t.artist, album: t.album || APP_NAME, artwork: t.art ? [{ src: t.art, sizes: '600x600', type: 'image/jpeg' }] : [] });
  navigator.mediaSession.setActionHandler('play', () => P.play());
  navigator.mediaSession.setActionHandler('pause', () => P.pause());
  navigator.mediaSession.setActionHandler('previoustrack', prev);
  navigator.mediaSession.setActionHandler('nexttrack', () => next());
  try {
    navigator.mediaSession.setActionHandler('seekbackward', t.live ? null : () => skip(-15));
    navigator.mediaSession.setActionHandler('seekforward', t.live ? null : () => skip(30));
    navigator.mediaSession.setActionHandler('seekto', t.live ? null : (d) => P.seek(d.seekTime));
  } catch { /* not supported on this browser */ }
}
function skip(sec) { const d = P.duration(); if (!isFinite(d)) return; P.seek(Math.max(0, Math.min(d - 1, P.time() + sec))); }

function setRange(el, frac) { if (!el) return; el.value = Math.round(frac * 1000); el.style.setProperty('--p', (frac * 100).toFixed(2) + '%'); }

function updatePlayerUI() {
  const t = current();
  const bar = $('#player');
  bar.hidden = !t;
  if (!t) return;
  $('#pArt').src = t.art || 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  $('#pTitle').textContent = t.title;
  $('#pArtist').textContent = t.artist;
  bar.classList.toggle('live', !!t.live);
  const playing = !P.paused();
  $('#pPlay').innerHTML = playing ? ICON.pause : ICON.play;
  $('#pPlay').setAttribute('aria-label', playing ? 'Pause' : 'Play');
  const lp = $('#lyfPlay');
  if (lp) { lp.innerHTML = playing ? ICON.pause : ICON.play; lp.setAttribute('aria-label', playing ? 'Pause' : 'Play'); }
  const np = $('#nowPlay');
  if (np) { np.innerHTML = playing ? ICON.pause : ICON.play; np.setAttribute('aria-label', playing ? 'Pause' : 'Play'); }

  $('#nowCover')?.classList.toggle('paused', !playing);
  const nl = $('#nowLike');
  if (nl && (t.kind === 'song' || t.kind === 'quran')) { const on = isLiked(t); nl.classList.toggle('on', on); nl.innerHTML = on ? ICON.checkc : ICON.plusc; }
  document.title = playing ? `${t.title} · ${APP_NAME}` : APP_NAME;
}
function updateTime() {
  const d = P.duration(), c = P.time();
  const frac = d ? c / d : 0;
  setRange($('#pSeek'), frac); setRange($('#nowSeek'), frac); setRange($('#lyfSeek'), frac);
  $('#pMini').style.width = (frac * 100) + '%';
  const live = !!current()?.live;
  $('#pCur').textContent = live ? '' : fmt(c); $('#pDur').textContent = live ? 'LIVE' : fmt(d);
  const nc = $('#nowCur'), nd = $('#nowDur');
  if (nc) nc.textContent = live ? '' : fmt(c);
  if (nd) nd.textContent = live ? '' : (isFinite(d) && d > 0 ? '-' + fmt(d - c) : '0:00');
  const lc = $('#lyfCur'), ld = $('#lyfDur');
  if (lc) lc.textContent = fmt(c);
  if (ld) ld.textContent = isFinite(d) && d > 0 ? '-' + fmt(d - c) : '0:00';
  syncLyrics(c);
  const t = current();
  if (t && t.kind === 'episode' && d && Math.floor(c) % 5 === 0) {
    if (d > 60 && d - c < 30) { if (!isPlayed(t.id)) setPlayed(t, true); }
    else { state.progress[t.id] = { t: c, d, at: Date.now(), track: { ...t, description: '' } }; save('progress', state.progress); }
  }
}

audio.addEventListener('play', updatePlayerUI);
audio.addEventListener('pause', updatePlayerUI);
audio.addEventListener('timeupdate', updateTime);
audio.addEventListener('loadedmetadata', updateTime);
audio.addEventListener('ended', () => {
  const t = current();
  if (t && t.kind === 'episode') setPlayed(t, true);
  next(true);
});
audio.addEventListener('error', () => {
  if (!audio.getAttribute('src')) return;
  const t = current();
  if (t && t.kind === 'episode') { toast('This episode’s website didn’t let it play here. Tap the title to open it.'); state.failed = t.id; updatePlayerUI(); return; }
  if (t && t.kind === 'radio') {
    if (state.queue.length > 1 && !t.skipped) { t.skipped = true; toast('This station isn’t on air right now. Trying the next one…'); setTimeout(() => next(), 1200); }
    else toast('This station isn’t on air right now.');
    return;
  }
  if (state.queue.length > 1) { toast('This track couldn’t be played. Skipping…'); setTimeout(() => next(true), 1200); }
  else toast('This track couldn’t be played.');
});

$('#pPlay').addEventListener('click', toggle);
$('#pPrev').addEventListener('click', prev);
$('#pNext').addEventListener('click', () => next());
$('#pSeek').addEventListener('input', (e) => seekTo(e.target.value / 1000));
$('#pVol').addEventListener('input', (e) => { audio.volume = e.target.value / 100; if (AM.music) AM.music.volume = audio.volume; setRange(e.target, e.target.value / 100); });
$('#pLyrics').addEventListener('click', () => go('now'));
$('#playerInfo').addEventListener('click', () => {
  const t = current();
  if (t && state.failed === t.id) { window.open(t.src, '_blank', 'noopener,noreferrer'); return; }
  go('now');
});
setRange($('#pVol'), 0.9); audio.volume = 0.9;

/* ---------- lyrics ---------- */
async function loadLyrics(t) {
  if (state.lyrics.trackId === t.id) return;
  state.lyrics = { status: 'loading', lines: [], plain: '', trackId: t.id };
  renderLyrics();
  if (t.lrc) { state.lyrics = { status: 'synced', lines: t.lrc, plain: '', trackId: t.id }; renderLyrics(); return; }
  if (t.kind === 'file' && t.cat && t.cat !== 'music') { state.lyrics = { status: 'episode', lines: [], plain: t.cat === 'quran' ? 'Quran recitation from your phone.' : 'Talk from your phone' + (t.album ? ' · ' + t.album : '') + '.', trackId: t.id }; renderLyrics(); return; }
  if (t.kind === 'episode') {
    if (t.transcript) {
      state.lyrics = { status: 'loading', lines: [], plain: '', trackId: t.id, transcript: true }; renderLyrics();
      try {
        const tr = await loadTranscript(t.transcript);
        if (current()?.id !== t.id) return;
        state.lyrics = tr.lines.length ? { status: 'synced', lines: tr.lines, plain: '', trackId: t.id, transcript: true } : { status: 'plain', lines: [], plain: tr.text, trackId: t.id, transcript: true };
        renderLyrics(); return;
      } catch { if (current()?.id !== t.id) return; }
    }
    state.lyrics = { status: 'episode', lines: [], plain: t.description, trackId: t.id }; renderLyrics(); return;
  }
  if (t.kind === 'quran') {
    try {
      const ayahs = await surahText(t.surah);
      if (current()?.id !== t.id) return;
      state.lyrics = { status: 'quran', lines: [], plain: '', ayahs, trackId: t.id };
    } catch { state.lyrics = { status: 'error', lines: [], plain: '', trackId: t.id }; }
    renderLyrics(); return;
  }
  if (t.kind === 'radio') {
    const info = [t.country && 'Country: ' + t.country, t.language && 'Language: ' + t.language, t.codec && 'Stream: ' + t.codec + (t.bitrate ? ' · ' + t.bitrate + ' kbps' : ''), t.tags && 'Tags: ' + t.tags.split(',').slice(0, 6).join(', ')].filter(Boolean).join('\n');
    state.lyrics = { status: 'radio', lines: [], plain: info || 'Live radio', trackId: t.id }; renderLyrics(); return;
  }
  try {
    const r = await fetchLyrics(t);
    if (current()?.id !== t.id) return;
    if (r && r.syncedLyrics) {
      const lines = parseLRC(r.syncedLyrics);
      if (isPreview(t)) {
        const saved = state.offsets[t.id];
        state.lyrics = { status: 'synced', lines, plain: '', trackId: t.id, guessed: true, fixed: saved != null, offset: saved != null ? saved : guessOffset(lines, t.fullDuration || r.duration) };
      } else state.lyrics = { status: 'synced', lines, plain: '', trackId: t.id };
    }
    else if (r && r.plainLyrics) state.lyrics = { status: 'plain', lines: [], plain: r.plainLyrics, trackId: t.id };
    else state.lyrics = { status: 'missing', lines: [], plain: '', trackId: t.id };
  } catch {
    state.lyrics = { status: 'error', lines: [], plain: '', trackId: t.id };
  }
  renderLyrics();
}
// Podcast transcripts (podcast:transcript in the show's feed): WebVTT, SRT, JSON or plain/HTML text.
async function loadTranscript(tr) {
  const key = 'tr:' + tr.url;
  if (cache.has(key)) return cache.get(key);
  let text;
  try { text = await getText(tr.url, 12000); } catch { text = await getText(FEED_HELPER + encodeURIComponent(tr.url)); }
  const out = parseTranscript(text, tr.type);
  cache.set(key, out);
  return out;
}
function parseTranscript(text, type = '') {
  const secs = (h) => { const p = h.trim().replace(',', '.').split(':').map(Number); return p.reduce((a, v) => a * 60 + v, 0); };
  let cues = [];
  const body = String(text || '').replace(/\r/g, '');
  if (/json/.test(type) || /^\s*[{[]/.test(body)) {
    try { const j = JSON.parse(body); cues = (j.segments || j || []).map((x) => [Number(x.startTime ?? x.start ?? 0), String(x.body ?? x.text ?? '').trim(), x.speaker || '']).filter((c) => c[1]); } catch { /* not json */ }
  }
  if (!cues.length && /-->/.test(body)) {
    for (const block of body.split(/\n{2,}/)) {
      const lines = block.split('\n'); const at = lines.findIndex((l) => l.includes('-->'));
      if (at < 0) continue;
      const words = lines.slice(at + 1).join(' ').replace(/<v\s+([^>]+)>/g, '').replace(/<[^>]+>/g, '').trim();
      if (words) cues.push([secs(lines[at].split('-->')[0]), words]);
    }
  }
  if (!cues.length) return { lines: [], text: /html/.test(type) || /<p|<br|<div/i.test(body) ? stripHTML(body) : body.trim() };
  // Join short cues into readable lines of a sentence or so.
  const lines = [];
  let cur = null;
  for (const [t, w] of cues) {
    if (cur && cur[1].length < 90 && !/[.?!]$/.test(cur[1])) cur[1] += ' ' + w;
    else { cur = [t, w]; lines.push(cur); }
  }
  return { lines, text: '' };
}
function renderLyrics() {
  const box = $('#lyricsLines'), note = $('#lyricsNote');
  if (!box) return;
  const L = state.lyrics;
  state.lyricIdx = -1;
  const notes = { loading: 'Loading…', synced: 'Synced', plain: 'Lyrics', episode: '', radio: '', quran: 'Arabic · English (Sahih International)', missing: '', error: '' };
  note.textContent = L.transcript ? (L.status === 'loading' ? 'Loading…' : '') : L.guessed ? (L.fixed ? 'Synced by you' : 'Auto-synced · tap the line you hear') : (notes[L.status] ?? '');
  if (L.status === 'loading') box.innerHTML = `<div class="ly past">${L.transcript ? 'Loading the transcript…' : 'Finding lyrics…'}</div>`;
  else if (L.status === 'synced') box.innerHTML = L.lines.map(([t, w], i) => `<div class="ly clickable" data-ly="${i}" data-t="${t}">${esc(w)}</div>`).join('');
  else if (L.status === 'plain' || L.status === 'episode' || L.status === 'radio') box.innerHTML = `<div class="ly plain">${esc(stripHTML(L.plain) || 'No notes for this episode.')}</div>`;
  else if (L.status === 'quran') box.innerHTML = L.ayahs.map((a) => `<div class="ayah"><div class="ayah-ar" lang="ar" dir="rtl">${esc(a.ar)} <span class="ayah-n">﴿${a.k}﴾</span></div><div class="ayah-en">${a.k}. ${esc(a.en)}</div></div>`).join('');
  else if (L.status === 'missing') box.innerHTML = '<div class="ly past">No lyrics found for this song.</div>';
  else if (L.status === 'error') box.innerHTML = '<div class="ly past">Couldn’t load lyrics. Check your connection.</div>';
  else box.innerHTML = '';
  syncLyrics(P.time());
}
function stripHTML(s) { const d = document.createElement('div'); d.innerHTML = s || ''; return (d.textContent || '').trim(); }
function syncLyrics(time) {
  if (state.lyrics.status !== 'synced') return;
  time += state.lyrics.offset || 0;
  const box = $('#lyricsLines');
  if (!box) return;
  const lines = state.lyrics.lines;
  let idx = -1;
  for (let i = 0; i < lines.length; i++) { if (lines[i][0] <= time + 0.15) idx = i; else break; }
  if (idx === state.lyricIdx) return;
  state.lyricIdx = idx;
  $$('.ly', box).forEach((el, i) => { el.classList.toggle('cur', i === idx); el.classList.toggle('past', i < idx); });
  const el = box.children[idx];
  if (el) box.scrollTop = el.offsetTop - box.offsetTop - box.clientHeight / 3;
}

/* ---------- saved files (IndexedDB, stays on this device) ---------- */
// Two shelves: 'files' (your own music) and 'downloads' (podcast episodes saved for offline).
const DB = {
  open() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('pulse-stream', 2);
      r.onupgradeneeded = () => {
        const db = r.result;
        if (!db.objectStoreNames.contains('files')) db.createObjectStore('files', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('downloads')) db.createObjectStore('downloads', { keyPath: 'id' });
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  },
  async run(store, mode, fn) {
    const db = await DB.open();
    return new Promise((res, rej) => {
      const tx = db.transaction(store, mode);
      const req = fn(tx.objectStore(store));
      tx.oncomplete = () => res(req && req.result);
      tx.onerror = () => rej(tx.error);
      tx.onabort = () => rej(tx.error);
    });
  },
  all: (store = 'files') => DB.run(store, 'readonly', (st) => st.getAll()),
  get: (id, store = 'files') => DB.run(store, 'readonly', (st) => st.get(id)),
  put: (rec, store = 'files') => DB.run(store, 'readwrite', (st) => st.put(rec)),
  del: (id, store = 'files') => DB.run(store, 'readwrite', (st) => st.delete(id)),
  clear: (store = 'files') => DB.run(store, 'readwrite', (st) => st.clear()),
};
const fileTrack = (r) => ({ id: r.id, kind: 'file', title: r.title, artist: r.artist, album: r.album || '', track: r.track || 0, year: r.year || '', genre: r.genre || '',
  cat: r.cat === 'talk' && !r.catManual && PODCAST_RE.test([r.title, r.album, r.genre, r.fileName].join(' ')) ? 'podcast' : (r.cat || 'music'), art: r.coverBlob ? URL.createObjectURL(r.coverBlob) : (r.coverUrl || ''), duration: r.duration || 0, preview: false, scanned: r.scanned || 0, added: r.added || 0,
  remote: !r.blob, driveId: r.driveId || '', coverId: r.coverId || '', fileName: r.fileName || '', catManual: !!r.catManual,
  src: r.blob ? URL.createObjectURL(r.blob) : '' });
async function loadSavedFiles() {
  try {
    const recs = await DB.all();
    recs.sort((a, b) => (a.added || 0) - (b.added || 0));
    state.files = recs.map(fileTrack);
    if (state.view === 'library') renderLibrary();
    const todo = state.files.filter((f) => !f.remote && (f.scanned || 0) < SCAN_V).map((f) => f.id);
    if (todo.length) recognizeFiles(todo);
  } catch { /* storage not available (private window) — files work for this visit only */ }
}

/* ---------- recognising your own audio files ----------
   1. read the tags inside the file (title, artist, album, track no., cover) with jsmediatags
   2. fall back to the file name ("01 - Artist - Title.mp3")
   3. sort it: music, lectures & podcasts, or Quran
   4. for music, fill a missing album or cover from Apple's catalogue */
const SCAN_V = 3;
// Files named only by number (001.mp3 … 114.mp3) are usually one surah each: give them the surah's name.
const SURAHS = 'Al-Fatiha|الفاتحة;Al-Baqarah|البقرة;Aal-Imran|آل عمران;An-Nisa|النساء;Al-Maidah|المائدة;Al-Anam|الأنعام;Al-Araf|الأعراف;Al-Anfal|الأنفال;At-Tawbah|التوبة;Yunus|يونس;Hud|هود;Yusuf|يوسف;Ar-Rad|الرعد;Ibrahim|إبراهيم;Al-Hijr|الحجر;An-Nahl|النحل;Al-Isra|الإسراء;Al-Kahf|الكهف;Maryam|مريم;Ta-Ha|طه;Al-Anbiya|الأنبياء;Al-Hajj|الحج;Al-Muminun|المؤمنون;An-Nur|النور;Al-Furqan|الفرقان;Ash-Shuara|الشعراء;An-Naml|النمل;Al-Qasas|القصص;Al-Ankabut|العنكبوت;Ar-Rum|الروم;Luqman|لقمان;As-Sajdah|السجدة;Al-Ahzab|الأحزاب;Saba|سبأ;Fatir|فاطر;Ya-Sin|يس;As-Saffat|الصافات;Sad|ص;Az-Zumar|الزمر;Ghafir|غافر;Fussilat|فصلت;Ash-Shura|الشورى;Az-Zukhruf|الزخرف;Ad-Dukhan|الدخان;Al-Jathiyah|الجاثية;Al-Ahqaf|الأحقاف;Muhammad|محمد;Al-Fath|الفتح;Al-Hujurat|الحجرات;Qaf|ق;Adh-Dhariyat|الذاريات;At-Tur|الطور;An-Najm|النجم;Al-Qamar|القمر;Ar-Rahman|الرحمن;Al-Waqiah|الواقعة;Al-Hadid|الحديد;Al-Mujadilah|المجادلة;Al-Hashr|الحشر;Al-Mumtahanah|الممتحنة;As-Saff|الصف;Al-Jumuah|الجمعة;Al-Munafiqun|المنافقون;At-Taghabun|التغابن;At-Talaq|الطلاق;At-Tahrim|التحريم;Al-Mulk|الملك;Al-Qalam|القلم;Al-Haqqah|الحاقة;Al-Maarij|المعارج;Nuh|نوح;Al-Jinn|الجن;Al-Muzzammil|المزمل;Al-Muddaththir|المدثر;Al-Qiyamah|القيامة;Al-Insan|الإنسان;Al-Mursalat|المرسلات;An-Naba|النبأ;An-Naziat|النازعات;Abasa|عبس;At-Takwir|التكوير;Al-Infitar|الانفطار;Al-Mutaffifin|المطففين;Al-Inshiqaq|الانشقاق;Al-Buruj|البروج;At-Tariq|الطارق;Al-Ala|الأعلى;Al-Ghashiyah|الغاشية;Al-Fajr|الفجر;Al-Balad|البلد;Ash-Shams|الشمس;Al-Layl|الليل;Ad-Duha|الضحى;Ash-Sharh|الشرح;At-Tin|التين;Al-Alaq|العلق;Al-Qadr|القدر;Al-Bayyinah|البينة;Az-Zalzalah|الزلزلة;Al-Adiyat|العاديات;Al-Qariah|القارعة;At-Takathur|التكاثر;Al-Asr|العصر;Al-Humazah|الهمزة;Al-Fil|الفيل;Quraysh|قريش;Al-Maun|الماعون;Al-Kawthar|الكوثر;Al-Kafirun|الكافرون;An-Nasr|النصر;Al-Masad|المسد;Al-Ikhlas|الإخلاص;Al-Falaq|الفلق;An-Nas|الناس'.split(';').map((x) => x.split('|'));
// "001", "Surah 2", "sura_002", "002 - " → 2; anything else → 0
function surahNumber(name) {
  const n = String(name || '').replace(/\.[^.]+$/, '').replace(/[_.\-]+/g, ' ').trim();
  const m = n.match(/^(?:surah?|surat|sura|suurah?)?\s*(\d{1,3})$/i);
  const k = m ? +m[1] : 0;
  return k >= 1 && k <= 114 ? k : 0;
}
const surahTitle = (k) => `${SURAHS[k - 1][0]} · ${SURAHS[k - 1][1]}`;
let tagLib = null;
const loadTagLib = () => tagLib || (tagLib = new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'assets/vendor/jsmediatags.min.js'; sc.onload = () => res(window.jsmediatags); sc.onerror = rej; document.head.appendChild(sc); }));
async function readTags(blob) {
  try {
    const lib = await loadTagLib();
    return await new Promise((res) => lib.read(blob, { onSuccess: (t) => res(t.tags || {}), onError: () => res({}) }));
  } catch { return {}; }
}
const blobDuration = (blob) => new Promise((res) => {
  const a = new Audio(); const u = URL.createObjectURL(blob); let done = false;
  const end = (v) => { if (done) return; done = true; URL.revokeObjectURL(u); a.src = ''; res(v); };
  a.preload = 'metadata'; a.onloadedmetadata = () => end(isFinite(a.duration) ? a.duration : 0); a.onerror = () => end(0); setTimeout(() => end(0), 8000); a.src = u;
});
const TALK_RE = /\b(lecture|lectures|khutba|khutbah|jumu?'?ah? khutbah|tafsir|tafseer|dars|duroos|bayan|sermon|talk|podcast|episode|ep\.? ?\d|part \d|pt\.? ?\d|session|class|halaqa|halaqah|seerah|sirah|series|reminder|q ?& ?a|muhadara|audiobook|chapter)\b|محاضرة|درس|خطبة|تفسير|ሙሐደራ|ደርስ|ኹጥባ|ተፍሲር/i;
const QURAN_RE = /\b(quran|qur'an|koran|surah|surat|sura|juz|tilawa|tilawah|recitation|murattal|mujawwad)\b|القرآن|قرآن|سورة|سورة|تلاوة|ቁርኣን|ቁርዓን|ሱረቱ/i;
const MUSIC_GENRE = /pop|rock|hip.?hop|rap|r&b|soul|jazz|blues|country|electronic|dance|reggae|classical|folk|world|latin|afro|nasheed|anasheed|soundtrack|instrumental|ethiopian|amharic|music/i;
const PODCAST_RE = /\b(podcast|episode|ep\.? ?\d+)\b|بودكاست|ፖድካስት/i;
const TALK_GENRE = /speech|spoken|podcast|lecture|talk|audiobook|religio|islam|sermon|education/i;
function classify(m, dur) {
  const text = [m.title, m.album, m.artist, m.genre, m.fileName].join(' ');
  if (QURAN_RE.test(text) && !/nasheed|anasheed/i.test(text)) return 'quran';
  if (PODCAST_RE.test(text) || /podcast/i.test(m.genre || '')) return 'podcast';
  if (TALK_GENRE.test(m.genre || '') && !/nasheed/i.test(m.genre || '')) return 'talk';
  if (TALK_RE.test(text)) return 'talk';
  if (MUSIC_GENRE.test(m.genre || '')) return 'music';
  return dur > 15 * 60 ? 'talk' : 'music';
}
function fromFileName(name) {
  let n = name.replace(/\.[^.]+$/, '').replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
  let track = 0;
  const lead = n.match(/^(\d{1,3})\s*[-.)_ ]\s*(.+)$/); if (lead && lead[2].length > 2) { track = +lead[1]; n = lead[2]; }
  n = n.replace(/\s*[([](official( music)? (audio|video)|lyrics?( video)?|audio|hq|hd|320kbps|128kbps)[)\]]/ig, '').trim();
  const parts = n.split(/\s+[-–—]\s+/);
  return parts.length > 1 ? { artist: parts[0].trim(), title: parts.slice(1).join(' - ').trim(), track } : { artist: '', title: n, track };
}
const normT = (x) => String(x || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/\(.*?\)|\[.*?\]|feat\..*$|ft\..*$/g, '').replace(/[^a-z0-9\u0600-\u06ff\u1200-\u137f]+/g, ' ').trim();
async function lookupSong(artist, title) {
  try {
    const d = await getJSON(`https://itunes.apple.com/search?${new URLSearchParams({ term: `${artist} ${title}`.trim(), media: 'music', entity: 'song', limit: 8 })}`);
    const T = normT(title), A = normT(artist);
    const best = (d.results || []).find((r) => normT(r.trackName) === T && (!A || normT(r.artistName).includes(A) || A.includes(normT(r.artistName))))
      || (d.results || []).find((r) => normT(r.trackName).startsWith(T) && (!A || normT(r.artistName).includes(A.split(' ')[0])));
    return best ? { album: best.collectionName, art: big(best.artworkUrl100), track: best.trackNumber, year: (best.releaseDate || '').slice(0, 4), genre: best.primaryGenreName, artist: best.artistName } : null;
  } catch { return null; }
}
let scanning = null;
async function recognizeFiles(ids) {
  scanning = { done: 0, total: ids.length };
  if (state.view === 'library') renderLibrary();
  const work = [...ids];
  const one = async () => {
    for (let id = work.shift(); id; id = work.shift()) {
      try {
        const rec = await DB.get(id); if (!rec || !rec.blob) continue;
        const tags = await readTags(rec.blob);
        const fn = fromFileName(rec.fileName || rec.title || '');
        const m = { fileName: rec.fileName || '', title: (tags.title || '').trim() || fn.title || rec.title, artist: (tags.artist || '').trim() || fn.artist || (rec.artist !== 'My files' ? rec.artist : ''),
          album: (tags.album || '').trim(), track: parseInt(String(tags.track || ''), 10) || fn.track || 0, year: String(tags.year || '').slice(0, 4), genre: (tags.genre || '').replace(/^\(\d+\)/, '').trim() };
        const sn = surahNumber(rec.fileName || '');
        if (sn && (!m.title || /^\s*\d{1,3}\s*$/.test(m.title) || surahNumber(m.title))) { m.title = surahTitle(sn); m.track = sn; m.surah = sn; }
        const dur = rec.duration || await blobDuration(rec.blob);
        const cat = rec.catManual ? rec.cat : classify(sn && !m.genre ? { ...m, genre: 'surah' } : m, dur);
        if ((cat === 'talk' || cat === 'podcast') && !m.album) {   // "Patience Series Part 2" → series "Patience Series", number 2
          const sm = m.title.match(/^(.{3,}?)\s*[-:,–]?\s*(?:part|pt\.?|episode|ep\.?|lecture|session|class|dars|day|vol\.?|volume)\s*(\d{1,3})\b/i);
          if (sm) { m.album = sm[1].trim(); m.track = m.track || +sm[2]; }
        }
        let coverBlob = rec.coverBlob || null, coverUrl = rec.coverUrl || '';
        const pic = tags.picture;
        if (!coverBlob && pic && pic.data && pic.data.length > 200) coverBlob = new Blob([new Uint8Array(pic.data)], { type: pic.format || 'image/jpeg' });
        if (cat === 'music' && m.title && m.artist && (!m.album || !coverBlob)) {
          const hit = await lookupSong(m.artist, m.title);
          if (hit) { m.album = m.album || hit.album; m.track = m.track || hit.track || 0; m.year = m.year || hit.year; m.genre = m.genre || hit.genre; if (!coverBlob) coverUrl = hit.art; }
        }
        const upd = { ...rec, ...(rec.edited ? {} : m), cat, duration: dur, coverBlob, coverUrl, scanned: SCAN_V, updated: Date.now() };
        await DB.put(upd);
        const i = state.files.findIndex((f) => f.id === id);
        if (i >= 0) { const nt = fileTrack(upd); URL.revokeObjectURL(nt.src); state.files[i] = { ...nt, src: state.files[i].src }; }
      } catch { /* leave as it is */ }
      scanning.done++;
      if (state.view === 'library' && !state.openPlaylist && !state.fileGroup) { const c = $('#scanNote'); if (c) c.textContent = `Sorting your files… ${scanning.done}/${scanning.total}`; }
    }
  };
  await Promise.all([one(), one()]);
  scanning = null;
  if (state.view === 'library') renderLibrary();
  gdriveSoon();
}

/* ---------- downloaded episodes ---------- */
async function loadDownloads() {
  try {
    const recs = await DB.all('downloads');
    recs.sort((a, b) => (b.added || 0) - (a.added || 0));
    recs.forEach((r) => state.downloads.set(r.id, { track: r.track, size: r.size || r.blob.size, url: URL.createObjectURL(r.blob), added: r.added }));
    if (state.view === 'library') renderLibrary();
  } catch { /* no storage */ }
}
function refreshDownloadButtons(id) {
  $$(`[data-dl-id="${CSS.escape(id)}"]`).forEach((b) => { b.outerHTML = dlButton(id, b.dataset.list, b.dataset.i); });
}
async function downloadEpisode(t, listName, i) {
  if (!t || state.downloads.has(t.id) || state.downloading.has(t.id)) return;
  state.downloading.set(t.id, 0); refreshDownloadButtons(t.id);
  try {
    const r = await fetch(t.src, { referrerPolicy: 'no-referrer' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const total = +r.headers.get('content-length') || 0;
    let blob;
    if (r.body && total) {
      const reader = r.body.getReader(); const parts = []; let got = 0, shown = -1;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        parts.push(value); got += value.length;
        const pct = Math.floor(got / total * 100);
        if (pct !== shown) { shown = pct; state.downloading.set(t.id, pct); $$(`[data-dl-id="${CSS.escape(t.id)}"] .pct`).forEach((x) => { x.textContent = pct + '%'; }); }
      }
      blob = new Blob(parts, { type: r.headers.get('content-type') || 'audio/mpeg' });
    } else blob = await r.blob();
    const track = { ...t, description: (t.description || '').slice(0, 4000) };
    await DB.put({ id: t.id, track, blob, size: blob.size, added: Date.now() }, 'downloads');
    state.downloads.set(t.id, { track, size: blob.size, url: URL.createObjectURL(blob), added: Date.now() });
    toast('Downloaded · plays without internet');
  } catch {
    state.dlBlocked.add(t.id);
    toast('This show doesn’t allow saving inside the app. Tap the arrow again to save the file to your phone instead.');
  } finally {
    state.downloading.delete(t.id); refreshDownloadButtons(t.id);
  }
}
async function removeDownload(id) {
  const d = state.downloads.get(id);
  if (d) URL.revokeObjectURL(d.url);
  state.downloads.delete(id);
  await DB.del(id, 'downloads').catch(() => {});
}
const mb = (n) => (n / 1048576).toFixed(n > 104857600 ? 0 : 1) + ' MB';
function dlButton(id, list, i) {
  if (state.downloads.has(id)) return `<button class="icon-btn dl done" data-act="dl-remove" data-id="${esc(id)}" data-dl-id="${esc(id)}" data-list="${list}" data-i="${i}" aria-label="Downloaded. Tap to remove">${ICON.check}</button>`;
  if (state.downloading.has(id)) return `<span class="icon-btn dl busy" data-dl-id="${esc(id)}" data-list="${list}" data-i="${i}" role="status"><span class="pct">${state.downloading.get(id)}%</span></span>`;
  const t = (lists[list] || [])[i];
  if (state.dlBlocked.has(id) && t) return `<a class="icon-btn dl ext" href="${esc(t.src)}" target="_blank" rel="noopener noreferrer" download data-dl-id="${esc(id)}" data-list="${list}" data-i="${i}" aria-label="Save the episode file to your phone">${ICON.download}</a>`;
  return `<button class="icon-btn dl" data-act="dl" data-dl-id="${esc(id)}" data-list="${list}" data-i="${i}" aria-label="Download episode">${ICON.download}</button>`;
}

/* ---------- followed podcasts: new-episode updates ---------- */
const isFollowed = (id) => state.follows.some((f) => String(f.id) === String(id));
function followShow(show) {
  if (isFollowed(show.id)) {
    state.follows = state.follows.filter((f) => String(f.id) !== String(show.id));
    delete state.latest[show.id];
    toast('Removed from Favorites');
  } else {
    const newest = (lists.eps && lists.eps[0] && lists.eps[0].date) || '';
    state.follows.unshift({ id: show.id, title: show.title, author: show.author, art: show.art, feedUrl: show.feedUrl || '', genre: show.genre || '', seen: newest, newest });
    if (lists.eps) state.latest[show.id] = lists.eps.slice(0, 3).map(slimEp);
    toast('Following · new episodes will show on Home');
  }
  save('follows', state.follows); save('latest', state.latest); updateBadges();
}
const slimEp = (e) => ({ show: e.show, transcript: e.transcript, link: e.link, id: e.id, kind: 'episode', title: e.title, artist: e.artist, art: e.art, src: e.src, duration: e.duration, date: e.date, preview: false, description: (e.description || '').slice(0, 1500) });
const newCount = (f) => (state.latest[f.id] || []).filter((e) => e.date && (!f.seen || e.date > f.seen)).length;
function markSeen(id) {
  const f = state.follows.find((x) => String(x.id) === String(id));
  if (!f) return;
  const top = (state.latest[id] || [])[0];
  f.seen = (top && top.date) || f.newest || new Date().toISOString();
  save('follows', state.follows); updateBadges();
}
function updateBadges() {
  const n = state.follows.reduce((a, f) => a + newCount(f), 0);
  $$('[data-view="podcasts"] .badge, [data-view="favorites"] .badge').forEach((b) => { b.textContent = n > 9 ? '9+' : n; b.hidden = !n; });
}
let checking = false;
async function checkNewEpisodes() {
  if (checking || !state.follows.length || !navigator.onLine) return;
  checking = true;
  try {
    await Promise.allSettled(state.follows.slice(0, 30).map(async (f) => {
      const eps = await podcastEpisodes(f, { fresh: true });
      state.latest[f.id] = eps.slice(0, 3).map(slimEp);
      if (eps[0]) f.newest = eps[0].date;
    }));
    save('latest', state.latest); save('follows', state.follows);
    updateBadges();
    if (state.view === 'home') renderNewEpisodes();
  } finally { checking = false; }
}
function allNewEpisodes() {
  return state.follows.flatMap((f) => (state.latest[f.id] || []).map((e) => ({ ...e, isNew: !!e.date && (!f.seen || e.date > f.seen), showId: f.id })))
    .sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 12);
}

/* ---------- favorite stations ---------- */
const isFavStation = (id) => state.stations.some((s) => s.id === id);
function toggleStation(st) {
  if (!st) return;
  if (isFavStation(st.id)) { state.stations = state.stations.filter((s) => s.id !== st.id); toast('Removed from Favorites'); }
  else { state.stations.unshift({ ...st, skipped: undefined }); toast('Saved to Favorites'); }
  save('stations', state.stations);
  $$(`[data-fav-station="${CSS.escape(st.id)}"]`).forEach((b) => b.classList.toggle('on', isFavStation(st.id)));
  const nl = $('#nowLike'); if (nl && current()?.id === st.id) { const on = isFavStation(st.id); nl.classList.toggle('on', on); nl.innerHTML = on ? ICON.checkc : ICON.plusc; }
}

/* ---------- recently played ---------- */
const slimTrack = (t) => ({ id: t.id, kind: t.kind, title: t.title, artist: t.artist, art: t.art, src: t.src, duration: t.duration, preview: t.preview,
  appleId: t.appleId, fullDuration: t.fullDuration, live: t.live, date: t.date, country: t.country, codec: t.codec, bitrate: t.bitrate, tags: t.tags, language: t.language,
  description: t.kind === 'episode' ? (t.description || '').slice(0, 1500) : undefined, lrc: t.lrc, show: t.show, transcript: t.transcript, link: t.link });
function addToHistory(t) {
  if (!t || t.kind === 'file') return;   // your own files live in My Library already
  if (t.kind === 'song') {
    state.plays[t.id] = (state.plays[t.id] || 0) + 1;
    const a = artistKey(t.artist); state.artistPlays[a] = (state.artistPlays[a] || 0) + 1;
    save('plays', state.plays); save('artistPlays', state.artistPlays);
  }
  state.history = [slimTrack(t), ...state.history.filter((x) => x.id !== t.id)].slice(0, 40);
  save('history', state.history);
}

/* ---------- Daily Mix: new every day, built from what you like and play ---------- */
const todayKey = () => new Date().toISOString().slice(0, 10);
function seededShuffle(arr, seedStr) {
  let h = 2166136261; for (const ch of seedStr) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const rnd = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 100000) / 100000; };
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function mixSeeds() {
  const score = new Map();
  state.liked.forEach((t) => t.kind === 'song' && score.set(t.artist, (score.get(t.artist) || 0) + 3));
  state.history.forEach((t, i) => t.kind === 'song' && t.artist && !/demo/i.test(t.artist) && score.set(t.artist, (score.get(t.artist) || 0) + Math.max(0.3, 1 - i / 40)));
  return [...score.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([a]) => a);
}
// "Maher Zain", "Maher Zain & Humood Alkhudher" → Maher Zain, Humood Alkhudher (each name once)
function uniqArtists(list) {
  const seen = new Set(), out = [];
  list.flatMap((a) => String(a || '').split(/\s*(?:&|,|\bfeat\.?|\bft\.?|\bx\b|\band\b)\s*/i)).map((x) => x.trim()).filter(Boolean)
    .forEach((n) => { const k = n.toLowerCase(); if (!seen.has(k)) { seen.add(k); out.push(n); } });
  return out;
}
async function dailyMix() {
  const seeds = mixSeeds();
  const cached = load('dailyMix', null);
  if (cached && cached.date === todayKey() && cached.seeds === seeds.join('|') && cached.tracks?.length) return cached;
  const terms = seeds.length ? seeds : ['top hits', HOME_GENRES[new Date().getDate() % 4].term, 'nasheed'];
  const runs = await Promise.allSettled(terms.map((t) => searchSongs(t, 15)));
  const seen = new Set(); const pool = [];
  runs.forEach((r) => r.status === 'fulfilled' && r.value.forEach((t) => { if (!seen.has(t.id)) { seen.add(t.id); pool.push(t); } }));
  if (!pool.length) throw new Error('offline');
  const tracks = seededShuffle(pool, todayKey()).slice(0, 30);
  const mix = { date: todayKey(), seeds: seeds.join('|'), based: seeds.slice(0, 3), tracks };
  save('dailyMix', mix);
  return mix;
}

/* ---------- bottom sheets (queue, sleep timer, playlists) ---------- */
function openSheet(title, html, onReady) {
  closeSheet();
  const wrap = document.createElement('div');
  wrap.className = 'sheet-wrap'; wrap.id = 'sheet';
  wrap.innerHTML = `<div class="sheet-back" data-act="sheet-close"></div>
    <div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="sheet-grab"></div>
      <div class="sheet-head"><h2>${esc(title)}</h2><button class="icon-btn" data-act="sheet-close" aria-label="Close">${ICON.close}</button></div>
      <div class="sheet-body">${html}</div></div>`;
  document.body.appendChild(wrap);
  requestAnimationFrame(() => wrap.classList.add('open'));
  if (onReady) onReady(wrap);
  wrap.querySelector('.sheet [data-act="sheet-close"]').focus({ preventScroll: true });
}
function closeSheet() {
  const w = $('#sheet');
  if (!w) return;
  w.classList.remove('open');
  w.id = '';
  setTimeout(() => w.remove(), 250);
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('#sheet')) closeSheet(); });

/* play queue */
function showQueue() {
  const q = state.queue, cur = state.index;
  if (!q.length) { toast('Nothing is playing yet'); return; }
  lists.queue = q;
  const row = (t, i) => `<div class="item q-item ${i === cur ? 'playing' : ''}">
    <button class="item" style="min-height:0;padding:0;flex:1;min-width:0;width:auto" data-act="q-jump" data-i="${i}">${t.kind === 'radio' ? stationLogo(t) : img(t.art)}
      <span class="item-text"><span class="item-title" style="display:block">${esc(t.title)}</span><span class="item-sub" style="display:block">${esc(t.artist)}</span></span></button>
    ${i > cur + 1 ? `<button class="icon-btn" data-act="q-up" data-i="${i}" aria-label="Move up">${ICON.up}</button>` : ''}
    ${i !== cur ? `<button class="icon-btn" data-act="q-remove" data-i="${i}" aria-label="Remove from queue">${ICON.close}</button>` : ''}</div>`;
  const upcoming = q.map((t, i) => [t, i]).filter(([, i]) => i > cur);
  const before = q.map((t, i) => [t, i]).filter(([, i]) => i < cur);
  openSheet('Play queue', `
    <div class="eyebrow" style="margin-top:4px">Now playing</div>${row(q[cur], cur)}
    <div class="sec-head"><div class="eyebrow">Coming up · ${upcoming.length}</div>${upcoming.length ? '<button class="more" data-act="q-clear">Clear</button>' : ''}</div>
    ${upcoming.length ? upcoming.map(([t, i]) => row(t, i)).join('') : '<div class="empty">Nothing else queued. Add songs with “Add to queue” in a song’s menu.</div>'}
    ${before.length ? `<div class="eyebrow">Played</div>${before.map(([t, i]) => row(t, i)).join('')}` : ''}`);
}
function queueNext(t) {
  if (!t) return;
  if (!state.queue.length) { setQueue([t], 0); return; }
  state.queue.splice(state.index + 1, 0, { ...t });
  toast('Plays next');
}

/* sleep timer */
let sleepTick = null, sleepBaseVol = null;
function setSleep(mode, minutes) {
  clearSleep(true);
  if (mode === 'off') { toast('Sleep timer off'); updateSleepUI(); return; }
  state.sleep = mode === 'track' ? { mode: 'track' } : { mode: 'min', end: Date.now() + minutes * 60000 };
  sleepTick = setInterval(sleepCheck, 1000);
  toast(mode === 'track' ? 'Stops at the end of this ' + (current()?.kind === 'episode' ? 'episode' : 'track') : `Stops in ${minutes} minutes`);
  updateSleepUI();
}
function sleepCheck() {
  if (!state.sleep || state.sleep.mode !== 'min') { updateSleepUI(); return; }
  const left = (state.sleep.end - Date.now()) / 1000;
  if (left <= 12 && left > 0) {            // gentle fade-out over the last seconds
    if (sleepBaseVol == null) sleepBaseVol = audio.volume;
    audio.volume = Math.max(0, sleepBaseVol * (left / 12));
    if (AM.music) AM.music.volume = audio.volume;
  }
  if (left <= 0) { P.pause(); clearSleep(); toast('Sleep timer: playback stopped'); }
  updateSleepUI();
}
function clearSleep(silent) {
  clearInterval(sleepTick); sleepTick = null;
  if (sleepBaseVol != null) { audio.volume = sleepBaseVol; if (AM.music) AM.music.volume = sleepBaseVol; sleepBaseVol = null; }
  state.sleep = null;
  if (!silent) updateSleepUI();
}
function sleepLabel() {
  if (!state.sleep) return 'Sleep timer';
  if (state.sleep.mode === 'track') return 'End of ' + (current()?.kind === 'episode' ? 'episode' : 'track');
  const s = Math.max(0, Math.round((state.sleep.end - Date.now()) / 1000));
  return fmt(s) + ' left';
}
function updateSleepUI() { $$('[data-sleep-label]').forEach((el) => { el.textContent = sleepLabel(); }); $$('.tool-sleep').forEach((b) => b.classList.toggle('on', !!state.sleep)); }
function showSleep() {
  const live = !!current()?.live;
  const opt = (label, mode, m) => `<button class="sheet-opt" data-act="sleep-set" data-mode="${mode}" data-m="${m || 0}">${label}</button>`;
  openSheet('Sleep timer', `<p class="empty" style="padding-top:0">${state.sleep ? 'On · <span data-sleep-label>' + esc(sleepLabel()) + '</span>' : 'Playback fades out and stops when the time is up.'}</p>
    <div class="sheet-opts">${opt('15 minutes', 'min', 15)}${opt('30 minutes', 'min', 30)}${opt('45 minutes', 'min', 45)}${opt('1 hour', 'min', 60)}${opt('2 hours', 'min', 120)}
    ${live ? '' : opt('End of ' + (current()?.kind === 'episode' ? 'episode' : 'track'), 'track')}${state.sleep ? opt('Turn off', 'off') : ''}</div>`);
}

/* playlists */
const savePlaylists = () => save('playlists', state.playlists);
function newPlaylist(name, first) {
  const pl = { id: 'pl-' + Date.now().toString(36), name: (name || 'My playlist').trim().slice(0, 60), tracks: first ? [slimTrack(first)] : [], created: Date.now() };
  state.playlists.unshift(pl); savePlaylists();
  return pl;
}
function addToPlaylist(plId, t) {
  const pl = state.playlists.find((p) => p.id === plId);
  if (!pl || !t) return;
  if (pl.tracks.some((x) => x.id === t.id)) { toast('Already in ' + pl.name); return; }
  pl.tracks.push(slimTrack(t)); savePlaylists();
  toast('Added to ' + pl.name);
}
function showAddToPlaylist(t) {
  if (!t) return;
  if (t.kind === 'file') { toast('Your own files can’t go in playlists yet; they’re in My Library'); return; }
  state.pendingTrack = t;
  openSheet('Add to playlist', `
    <div class="newpl"><input id="plName" class="field" style="margin:0;font:14px Montserrat,sans-serif" placeholder="New playlist name" maxlength="60"><button class="btn btn-solid" data-act="pl-create-add">Create</button></div>
    ${state.playlists.length ? state.playlists.map((pl) => `<button class="item" data-act="pl-add" data-id="${pl.id}">${plCover(pl, 'pl-mini')}
      <span class="item-text"><span class="item-title" style="display:block">${esc(pl.name)}</span><span class="item-sub" style="display:block">${pl.tracks.length} items</span></span>
      ${pl.tracks.some((x) => x.id === t.id) ? `<span class="gold">${ICON.check}</span>` : ICON.plus}</button>`).join('') : '<div class="empty">No playlists yet. Name one above.</div>'}`,
  (w) => w.querySelector('#plName').addEventListener('keydown', (e) => { if (e.key === 'Enter') w.querySelector('[data-act="pl-create-add"]').click(); }));
}
function plCover(pl, cls = 'pl-cover') {
  const arts = pl.tracks.map((t) => t.art).filter(Boolean).slice(0, 4);
  if (arts.length >= 4) return `<span class="${cls} grid4">${arts.map((a) => `<img src="${esc(a)}" alt="" loading="lazy">`).join('')}</span>`;
  if (arts.length) return `<span class="${cls}"><img src="${esc(arts[0])}" alt="" loading="lazy"></span>`;
  return `<span class="${cls} empty-cover">${ICON.music}</span>`;
}
function episodeMenu(t, inPlayer = false) {
  state.pendingTrack = t;
  const opt = (act, icon, label, cls = '') => `<button class="sheet-opt ${cls}" data-act="${act}">${icon}<span>${label}</span></button>`;
  const dl = state.downloads.has(t.id);
  openSheet(t.title, `<div class="item" style="pointer-events:none">${img(t.art)}<span class="item-text"><span class="item-title" style="display:block">${esc(t.title)}</span><span class="item-sub" style="display:block">${esc(t.artist)}</span></span></div>
    <div class="sheet-opts">
      ${dl ? opt('ep-dl-remove', ICON.trash, 'Remove Download', 'danger') : state.downloading.has(t.id) ? '' : opt('ep-dl', ICON.download, 'Download Episode')}
      ${opt('ep-info', ICON.info, 'Go to Episode')}
      ${opt('ep-show', ICON.show, 'Go to Show')}
      <hr>
      ${inPlayer ? '' : opt('menu-next', ICON.queue, 'Play Next')}
      ${opt('ep-queue', ICON.queue, 'Add to Queue')}
      ${opt('ep-save', isLiked(t) ? ICON.heartFill : ICON.heart, isLiked(t) ? 'Remove from Liked Episodes' : 'Save Episode · Liked Episodes', isLiked(t) ? 'on' : '')}
      ${opt('menu-playlist', ICON.listadd, 'Add to Playlist')}
      ${opt('ep-played', isPlayed(t.id) ? ICON.undo : ICON.checkc, isPlayed(t.id) ? 'Mark as Unplayed' : 'Mark as Played')}
      ${opt('ep-transcript', ICON.transcript, t.transcript ? 'View Transcript' : 'Episode Notes')}
      <hr>
      ${inPlayer ? opt('speed', ICON.sparkle, `Playback Speed · ${state.speed}×`) + opt('sleep', ICON.moon, state.sleep ? 'Sleep Timer · ' + esc(sleepLabel()) : 'Sleep Timer') + opt('queue', ICON.lines, 'View Queue') + '<hr>' : ''}
      ${opt('ep-share', ICON.share, 'Share Episode…')}
      ${opt('ep-link', ICON.link, 'Copy Link')}
    </div>`);
}
function episodeInfo(t) {
  state.pendingTrack = t;
  const date = t.date ? new Date(t.date).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }) : '';
  openSheet('Episode', `<div class="ep-info">${img(t.art)}<div><div class="item-title">${esc(t.title)}</div><div class="item-sub">${esc(t.artist)}</div>
      <div class="item-sub">${[date, t.duration ? Math.round(t.duration / 60) + ' min' : '', isPlayed(t.id) ? 'Played' : '', state.downloads.has(t.id) ? 'Downloaded' : ''].filter(Boolean).join(' · ')}</div></div></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin:12px 0"><button class="btn btn-solid" data-act="ep-play">${ICON.play} Play</button>
      ${t.transcript ? `<button class="btn" data-act="ep-transcript">${ICON.transcript} Transcript</button>` : ''}
      <button class="btn" data-act="ep-show">${ICON.show} Go to Show</button></div>
    <div class="ep-notes">${esc(stripHTML(t.description) || 'No notes for this episode.')}</div>`);
}
async function openTranscript(t) {
  if (current()?.id === t.id) { closeSheet(); if (state.view !== 'now') location.hash = 'now'; setTimeout(() => setLyricsFull(true), 60); return; }
  openSheet(t.transcript ? 'Transcript' : 'Episode notes', `<div class="ep-notes" id="trBox">${t.transcript ? 'Loading the transcript…' : esc(stripHTML(t.description) || 'No notes for this episode.')}</div>`);
  if (!t.transcript) return;
  try {
    const tr = await loadTranscript(t.transcript);
    const box = $('#trBox'); if (!box) return;
    box.innerHTML = tr.lines.length ? tr.lines.map(([s, w]) => `<p><span class="tr-time">${fmt(s)}</span> ${esc(w)}</p>`).join('') : esc(tr.text);
  } catch { const box = $('#trBox'); if (box) box.textContent = 'Couldn’t load the transcript.'; }
}
async function goToShow(t) {
  closeSheet();
  let show = t.show;
  if (!show) {
    try { const r = await searchPodcasts(t.artist, 10); show = r.find((s) => s.title.toLowerCase() === String(t.artist).toLowerCase()) || r[0]; } catch { /* offline */ }
  }
  if (!show) { toast('Couldn’t find this show'); return; }
  state.podShow = show; state.podEpQuery = ''; lists.allEps = null;
  if (location.hash === '#podcasts/show') { state.view = 'podcasts'; render(); } else location.hash = 'podcasts/show';
}
function songMenu(t) {
  if (!t) return;
  if (t.kind === 'episode') return episodeMenu(t);
  state.pendingTrack = t;
  openSheet(t.title, `<div class="item" style="pointer-events:none">${t.kind === 'radio' ? stationLogo(t) : img(t.art)}<span class="item-text"><span class="item-title" style="display:block">${esc(t.title)}</span><span class="item-sub" style="display:block">${esc(t.artist)}</span></span></div>
    <div class="sheet-opts">
      <button class="sheet-opt" data-act="menu-next">${ICON.queue} Play next</button>
      <button class="sheet-opt" data-act="menu-playlist">${ICON.listadd} Add to playlist</button>
      ${t.kind === 'song' ? `<button class="sheet-opt" data-act="artist-open" data-name="${esc(mainArtist(t.artist))}">${ICON.user} Go to artist</button>` : ''}
      ${canLike(t) ? `<button class="sheet-opt ${isLiked(t) ? 'on' : ''}" data-act="menu-like">${isLiked(t) ? ICON.heartFill : ICON.heart} ${isLiked(t) ? 'Remove from Liked Songs' : 'Like · add to Liked Songs'}</button>` : ''}
    </div>`);
}

/* ---------- toast ---------- */
let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}

/* ---------- markup pieces ---------- */
const img = (src, cls = 'art') => src ? `<img class="${cls}" src="${esc(src)}" alt="" loading="lazy">` : `<div class="ph ${cls}"></div>`;
function itemRow(t, list, i, opts = {}) {
  const playing = current()?.id === t.id;
  const sub = t.kind === 'episode' ? [t.date ? new Date(t.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', ...(new Date(t.date).getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) }) : '', t.duration ? Math.round(t.duration / 60) + ' min' : ''].filter(Boolean).join(' · ') : t.artist;
  const like = canLike(t) ? `<button class="icon-btn heart ${isLiked(t) ? 'on' : ''}" data-act="like" data-list="${list}" data-i="${i}" data-like-id="${esc(t.id)}" aria-pressed="${isLiked(t)}" aria-label="Like ${esc(t.title)}">${ICON.heart}</button>` : '';
  const marks = `${t.kind === 'file' && t.remote ? `<i class="cloud-dot" title="In Google Drive · plays after downloading">${ICON.cloud}</i>` : ''}${state.downloads.has(t.id) ? `<i class="dl-dot" title="Downloaded" aria-label="Downloaded">${ICON.download}</i>` : ''}${t.kind === 'episode' ? `<i class="played-mark" aria-label="Played">${ICON.check}Played</i>` : ''}${t.transcript ? '<i class="tr-mark" title="Has a transcript">CC</i>' : ''}`;
  return `<div class="item ${playing ? 'playing' : ''} ${t.kind === 'episode' && isPlayed(t.id) ? 'played' : ''}" data-track-id="${esc(t.id)}">
    <button class="item" style="min-height:0;padding:0;flex:1;min-width:0;width:auto" data-act="play" data-list="${list}" data-i="${i}">
      ${img(t.art)}
      <span class="item-text"><span class="item-title" style="display:block">${esc(t.title)}</span><span class="item-sub" style="display:block">${marks}${esc(sub)}</span></span>
    </button>${like}${opts.extra || ''}${opts.menu === false || t.kind === 'file' ? '' : `<button class="icon-btn more-btn" data-act="menu" data-list="${list}" data-i="${i}" aria-label="More for ${esc(t.title)}">${ICON.more}</button>`}</div>`;
}
function skeletonList(n) { return Array.from({ length: n }, () => '<div class="skeleton" style="height:56px;margin:6px 0"></div>').join(''); }
function errorBox(msg) { return `<div class="empty">${esc(msg)}<br><button class="btn btn-solid" style="margin-top:10px" data-act="demo">${ICON.play} Play the built-in demo</button></div>`; }
function refreshPlayingMarks() { const id = current()?.id; $$('[data-track-id]').forEach((el) => el.classList.toggle('playing', el.dataset.trackId === id)); }

/* ---------- views ---------- */
const VIEWS = ['home', 'videos', 'khutba', 'links', 'music', 'podcasts', 'radio', 'favorites', 'library', 'now', 'settings', 'search', 'islam', 'artist', 'shared', 'account', 'user', 'manager'];
function go(view, extra = {}) {
  Object.assign(state, extra);
  if (location.hash !== '#' + view) location.hash = view; else render();
}
// The address keeps sub-pages too (#podcasts/show), so the phone's back button
// returns to the podcast list or search you came from instead of leaving Podcasts.
function readHash() {
  const [view, sub] = location.hash.slice(1).split('/');
  state.view = view || 'home';
  if (view === 'play') {                       // a shared link: #play/<packed track>[/<seconds>]
    const t = unpackTrack(sub);
    if (t) { state.sharedTrack = t; state.sharedAt = Number(location.hash.split('/')[2]) || 0; state.view = 'shared'; }
    else { state.view = 'home'; history.replaceState(null, '', '#home'); }
    return;
  }
  if (state.view === 'podcasts' && sub !== 'show') state.podShow = null;
  if (state.view === 'podcasts' && sub === 'show' && !state.podShow) { history.replaceState(null, '', '#podcasts'); }
  if (state.view === 'islam') state.islamSub = sub || null;
  if (state.view === 'music') { if (sub !== 'genre') state.genreOpen = null; else if (!state.genreOpen) history.replaceState(null, '', '#music'); }
  if (state.view === 'library' && sub !== 'playlist') state.openPlaylist = null;
  if (view === 'reset') { state.resetToken = /^[0-9a-f]{48}$/.test(sub || '') ? sub : null; state.authMode = state.resetToken ? 'newpass' : 'forgot'; state.view = 'account'; history.replaceState(null, '', '#account'); return; }
  if (state.view === 'user') { const n = decodeURIComponent(sub || '').toLowerCase(); if (n) { if (state.profile?.name !== n) state.profile = { name: n }; } else history.replaceState(null, '', '#account'); }
  if (state.view === 'artist' && !state.artist) { const n = decodeURIComponent(sub || ''); if (n) state.artist = { name: n }; else history.replaceState(null, '', '#home'); }
  if (state.view === 'library' && sub === 'playlist' && !state.openPlaylist) { history.replaceState(null, '', '#library'); }
}
window.addEventListener('hashchange', () => { readHash(); render(); });
const scrollPos = () => Math.max(main.scrollTop, window.scrollY);
function restoreScroll(y) { if (!y) return; requestAnimationFrame(() => { main.scrollTop = y; window.scrollTo(0, y); }); }

function render() {
  const v = VIEWS.includes(state.view) ? state.view : 'home';
  state.view = v;
  if ($('#sheet')) closeSheet();   // a panel (or a playing video) never stays open over another page
  $$('[data-view]').forEach((b) => b.classList.toggle('active', b.dataset.view === v && !b.dataset.tab && !b.closest('#main')));
  main.scrollTop = 0; window.scrollTo(0, 0);
  document.body.dataset.page = v;
  document.body.classList.remove('lyrics-open');
  ({ home: renderHome, videos: renderVideos, khutba: renderKhutba, links: renderLinks, music: renderMusic, podcasts: renderPodcasts, radio: renderRadio, favorites: renderFavorites, library: renderLibrary, now: renderNow, settings: renderSettings, search: renderSearch, islam: renderIslam, artist: renderArtist, shared: renderShared, account: renderAccount, user: renderUser, manager: renderManager })[v]();
}

const section = (title, more) => `<div class="sec-head"><h2 class="eyebrow">${title}</h2>${more ? `<button class="more" data-act="goto" data-view="${more}">See all</button>` : ''}</div>`;
const rowSkeleton = (n = 5, w = 132, h = 180) => Array.from({ length: n }, () => `<div class="skeleton" style="width:${w}px;height:${h}px;flex-shrink:0"></div>`).join('');
const catCard = (c, i) => `<button class="cat" data-act="pod-sub" data-key="${c.key}">
  <img src="${c.img}" alt="" loading="lazy"><span class="cat-text"><span class="cat-title">${esc(c.label)}</span>
  <span class="cat-ar" lang="ar" dir="rtl">${esc(c.ar)}</span><span class="cat-desc">${esc(c.desc)}</span></span></button>`;
const stationLogo = (s) => s.art ? `<img class="art st-logo" src="${esc(s.art)}" alt="" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'st-logo st-ph',textContent:'${esc((s.title || 'R').slice(0, 1).toUpperCase())}'}))">`
  : `<span class="st-logo st-ph">${esc((s.title || 'R').slice(0, 1).toUpperCase())}</span>`;
function stationRow(s, list, i) {
  const playing = current()?.id === s.id;
  return `<div class="item ${playing ? 'playing' : ''}" data-track-id="${esc(s.id)}">
    <button class="item" style="min-height:0;padding:0;flex:1;min-width:0;width:auto" data-act="play" data-list="${list}" data-i="${i}">
      ${stationLogo(s)}<span class="item-text"><span class="item-title" style="display:block">${esc(s.title)}</span><span class="item-sub" style="display:block">${esc(s.artist)}</span></span>
    </button><button class="icon-btn heart ${isFavStation(s.id) ? 'on' : ''}" data-act="fav-station" data-list="${list}" data-i="${i}" data-fav-station="${esc(s.id)}" aria-label="Save ${esc(s.title)} to Favorites">${ICON.heart}</button></div>`;
}
function showRow(s, list, i) {
  const f = state.follows.find((x) => String(x.id) === String(s.id));
  const n = f ? newCount(f) : 0;
  return `<button class="item" data-act="show" data-list="${list}" data-i="${i}">${img(s.art)}
    <span class="item-text"><span class="item-title" style="display:block">${esc(s.title)}</span><span class="item-sub" style="display:block">${s.picked ? '<i class="pick-tag">PICK</i>' : ''}${esc(s.author || '')}${s.genre ? ' · ' + esc(s.genre) : ''}</span></span>
    ${n ? `<span class="new-pill">${n} new</span>` : ''}${ICON.chev}</button>`;
}
const epRow = (t, list, i) => itemRow(t, list, i, { extra: dlButton(t.id, list, i) });


/* ----- Videos: latest uploads from chosen YouTube channels (their public RSS feeds), played in YouTube's own player ----- */
const YT_CHANNELS = [
  { id: 'UC3vHW2h22WE-pNi5WJtRIjg', name: 'Yaqeen', group: 'islamic' },
  { id: 'UCNB_OaI4524fASt8h0IL8dw', name: 'Mufti Menk', group: 'islamic' },
  { id: 'UCtm8rtofLSnaIBi3noB0INg', name: 'Omar Suleiman', group: 'islamic' },
  { id: 'UCQHRLH8RQIrdGWMhf5heWiA', name: 'OnePath', group: 'islamic' },
  { id: 'UCHGAqdQBKTVON_FUCIYCh3Q', name: 'MercifulServant', group: 'islamic' },
  { id: 'UCRtiU-lpcBSi-ipFKyfIkug', name: 'Nouman Ali Khan', group: 'islamic' },
  { id: 'UCWsdcrre0WbCWML_PnuzoAg', name: 'Assim Al-Hakeem', group: 'islamic' },
  { id: 'UCeCAQhKbU2ETNWxWxB94HgA', name: 'Muslim Lantern', group: 'islamic' },
  { id: 'UC_R_mftD1FUNCKOq20jI_TA', name: 'WhyIslam', group: 'islamic' },
  { id: 'UCXHz5brnR9qwqvQvF3VJdgQ', name: 'The Deen Show', group: 'islamic' },
  { id: 'UCxBR44IXdJY0gsfHcIDMQuQ', name: 'Talk Islam', group: 'islamic' },
  { id: 'UCNDpwS2nEiGiJAW3Oe-3zBg', name: 'Islamic Guidance', group: 'islamic' },
  { id: 'UC34dxKHa9n9ggxz4m7bztfA', name: 'Belal Assaad', group: 'islamic' },
  { id: 'UC6Ltxzr6oRbZ9uBQYY3OXrg', name: 'I Am The Warner', group: 'dawah' },
  { id: 'UCvJyEIx_it2jFYP5M1OzGng', name: 'One Message Foundation', group: 'dawah' },
  { id: 'UCK9GD2WRxJxbDz9croru9UQ', name: 'Ali Dawah', group: 'dawah' },
  { id: 'UCQwkEQ6EQc4jM2QnrvubBHg', name: 'DawahWise', group: 'dawah' },
  { id: 'UCnZPtuya_yUUqGZGHk1nEOA', name: 'SCDawah', group: 'dawah' },
  { id: 'UC9zz50H6HKkWs7veJP6vTDQ', name: 'Sam Dawah', group: 'dawah' },
  { id: 'UCdlJCDI4HGLodmHahSxHz5g', name: 'sFDawah', group: 'dawah' },
  { id: 'UCMBXjVFU51CJ047U1Wp3JKQ', name: 'Maher Zain', group: 'nasheeds' },
  { id: 'UCMBNjDVgy1lc_FyePVg60_Q', name: 'Sami Yusuf', group: 'nasheeds' },
  { id: 'UCBq5hp6DvwWam2XOXw6lYJA', name: 'Awakening', group: 'nasheeds' },
  { id: 'UCheBIbE_7Trrhatjt9LIteQ', name: 'Al-Muqit', group: 'nasheeds' },
  { id: 'UCmMcOjsVehVlEOteyrhjI2Q', name: 'Mishary', group: 'nasheeds' },
  { id: 'UCB9Iev_eM4rQBlaaVr0qVxw', name: 'Humood', group: 'nasheeds' },
  { id: 'UCzVyRGnKoxIXPxnx31ZfiOQ', name: 'Mesut Kurtis', group: 'nasheeds' },
  { id: 'UC1K5QaAMxnVBkLX50UfNobw', name: 'Ethio Neshida', group: 'nasheeds' },
  { id: 'UCaSe6laYTR5ncwa8HmBipsA', name: 'Ustaz Raya Abba Macca', group: 'nasheeds' },
  { id: 'UCT13Cc473Y7XT7PIhoN1DLA', name: 'Sudan Nasheed', group: 'nasheeds' },
  { id: 'UCQQWZ1IeswjheSTSEXKcQsA', name: 'Minber TV', group: 'ethiopian' },
  { id: 'UCzVwMyeW9rvUbc2Gtz72WRg', name: 'Africa TV', group: 'ethiopian' },
  { id: 'UCzdP5uB7INVbISSZbLy1KpA', name: 'Elaf Tube', group: 'ethiopian' },
  { id: 'UCriMjuMrhDlxSzieh5NnLYQ', name: 'Nejashi TV', group: 'ethiopian' },
  { id: 'UCVcc_sbg3AcXLV9vVufJrGg', name: 'EBS TV', group: 'ethiopian' },
  { id: 'UCNye-wNBqNL5ZzHSJj3l8Bg', name: 'Al Jazeera', group: 'news' },
  { id: 'UC16niRr50-MSBwiO3YDb3RA', name: 'BBC News', group: 'news' },
  { id: 'UCknLrEdhRCp1aegoMqRaCZg', name: 'DW News', group: 'news' },
  { id: 'UCwmZiChSryoWQCZMIQezgTg', name: 'BBC Earth', group: 'nature' },
  { id: 'UCMmaBzfCCwZ2KqaBJjkj0fw', name: 'Kings & Generals', group: 'history' },
  { id: 'UCsXVk37bltHxD1rDPwtNM8Q', name: 'Kurzgesagt', group: 'science' },
  { id: 'UCHnyfMqiRRG1u-2MsSQLbXA', name: 'Veritasium', group: 'science' },
  { id: 'UCLA_DiR1FfKNvjuUpBHmylQ', name: 'NASA', group: 'science' },
  { id: 'UCZYTClx2T1of7BRZ86-8fow', name: 'SciShow', group: 'science' },
  { id: 'UCsooa4yRKGN_zEE8iknghZA', name: 'TED-Ed', group: 'science' },
  { id: 'UCBJycsmduvYEL83R_U4JriQ', name: 'MKBHD', group: 'science' },
  { id: 'UCW39zufHfsuGgpLviKh297Q', name: 'DW Documentary', group: 'documentary' },
  { id: 'UCijcd0GR0fkxCAZwkiuWqtQ', name: 'Free Documentary', group: 'documentary' },
  { id: 'UCpVm7bg6pXKo1Pr6k5kxG9A', name: 'Nat Geo', group: 'nature' },
];
const YT_GROUPS = [['islamic', 'Islamic'], ['dawah', 'Street dawah'], ['nasheeds', 'Nasheeds'], ['ethiopian', 'Ethiopian'], ['history', 'History'], ['documentary', 'Documentary'], ['science', 'Science'], ['news', 'News'], ['nature', 'Nature']];
const ytCache = new Map();
async function ytFeed(ch) {
  const hit = ytCache.get(ch.id);
  if (hit && Date.now() - hit.at < 15 * 60e3) return hit.items;
  let r = /^PL/.test(ch.id) ? await fetch(FEED_HELPER + encodeURIComponent('https://www.youtube.com/feeds/videos.xml?playlist_id=' + ch.id)).catch(() => null) : null;
  if (!r || !r.ok) r = /^PL/.test(ch.id) ? r : await fetch(FEED_HELPER + encodeURIComponent('https://www.youtube.com/feeds/videos.xml?playlist_id=UULF' + ch.id.slice(2))).catch(() => null);
  if ((!r || !r.ok) && !/^PL/.test(ch.id)) r = await fetch(FEED_HELPER + encodeURIComponent('https://www.youtube.com/feeds/videos.xml?channel_id=' + ch.id));
  if (!r || !r.ok) throw new Error('feed');
  const d = new DOMParser().parseFromString(await r.text(), 'text/xml');
  const items = [...d.getElementsByTagName('entry')].map((e) => {
    const vid = e.getElementsByTagName('yt:videoId')[0]?.textContent || '';
    const link = e.getElementsByTagName('link')[0]?.getAttribute('href') || '';
    return { vid, title: e.getElementsByTagName('title')[0]?.textContent || '', date: e.getElementsByTagName('published')[0]?.textContent || '',
      thumb: `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`, channel: ch.name, group: ch.group, short: /\/shorts\//.test(link) };
  }).filter((v) => v.vid && !v.short);
  ytCache.set(ch.id, { at: Date.now(), items });
  return items;
}
async function ytLatest(channels) {
  const runs = await Promise.allSettled(channels.map(ytFeed));
  if (runs.every((x) => x.status === 'rejected')) throw new Error('offline');
  return runs.flatMap((x) => x.value || []).sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
}
const vidAgo = (iso) => { const m = (Date.now() - Date.parse(iso)) / 60e3; return m < 60 ? Math.max(1, Math.round(m)) + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; };
const videoTile = (v, list, i) => `<button class="vtile" data-act="video-play" data-list="${list}" data-i="${i}">
  <span class="vthumb"><img src="${esc(v.thumb)}" alt="" loading="lazy"><span class="vplay">${ICON.play}</span></span>
  <span class="vtitle">${esc(v.title)}</span><span class="vsub">${esc(v.channel)} · ${vidAgo(v.date)}</span></button>`;
function playVideo(v) {
  if (!v) return;
  if (!P.paused()) P.pause();
  openSheet(v.title, `<div class="yt-frame"><iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.vid)}?autoplay=1&rel=0&modestbranding=1&playsinline=1" title="${esc(v.title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>
    <p class="item-sub" style="margin:10px 0">${esc(v.channel)} · ${vidAgo(v.date)}</p>
    <a class="btn" href="https://www.youtube.com/watch?v=${encodeURIComponent(v.vid)}" target="_blank" rel="noopener">Open in YouTube</a>`, (w) => w.classList.add('video-wrap'));
}
async function renderVideos() {
  const grp = state.videoGroup || 'islamic';
  const chans = YT_CHANNELS.filter((c) => c.group === grp);
  const one = state.videoChannel && chans.find((c) => c.id === state.videoChannel);
  main.innerHTML = `
    <div class="header"><h1 class="h-wide">Videos</h1></div>
    <div class="chips">${YT_GROUPS.map(([k, l]) => `<button class="chip ${grp === k ? 'active' : ''}" data-act="video-group" data-key="${k}">${l}</button>`).join('')}</div>
    <div class="chips">${[`<button class="chip ${one ? '' : 'active'}" data-act="video-channel" data-key="">All channels</button>`, ...chans.map((c) => `<button class="chip ${one?.id === c.id ? 'active' : ''}" data-act="video-channel" data-key="${c.id}">${esc(c.name)}</button>`)].join('')}</div>
    <div class="vgrid" id="vgrid">${Array.from({ length: 6 }, () => '<div class="skeleton" style="aspect-ratio:16/12;border-radius:14px"></div>').join('')}</div>
    <p class="item-sub" style="margin-top:18px">Videos play in YouTube’s own player.</p>`;
  try {
    const L = (await ytLatest(one ? [one] : chans)).slice(0, 40);
    if (state.view !== 'videos' || !$('#vgrid')) return;
    lists.videos = L;
    $('#vgrid').innerHTML = L.length ? L.map((v, i) => videoTile(v, 'videos', i)).join('') : '<div class="empty">No videos right now.</div>';
  } catch { if ($('#vgrid')) $('#vgrid').outerHTML = '<div class="empty">Videos need an internet connection.</div>'; }
}

/* ----- Weather (Open-Meteo, free, no account). Location stays on this device. ----- */
const WX = { 0: ['Clear', '☀'], 1: ['Mostly clear', '🌤'], 2: ['Partly cloudy', '⛅'], 3: ['Cloudy', '☁'], 45: ['Fog', '🌫'], 48: ['Fog', '🌫'], 51: ['Drizzle', '🌦'], 53: ['Drizzle', '🌦'], 55: ['Drizzle', '🌦'],
  61: ['Rain', '🌧'], 63: ['Rain', '🌧'], 65: ['Heavy rain', '🌧'], 66: ['Freezing rain', '🌧'], 67: ['Freezing rain', '🌧'], 71: ['Snow', '🌨'], 73: ['Snow', '🌨'], 75: ['Heavy snow', '❄'], 77: ['Snow', '🌨'],
  80: ['Showers', '🌦'], 81: ['Showers', '🌦'], 82: ['Heavy showers', '⛈'], 85: ['Snow showers', '🌨'], 86: ['Snow showers', '🌨'], 95: ['Thunderstorm', '⛈'], 96: ['Thunderstorm', '⛈'], 99: ['Thunderstorm', '⛈'] };
const wxUnit = () => load('wxUnit', /^en-US/.test(navigator.language) ? 'f' : 'c');
async function weatherData(place) {
  const u = wxUnit();
  const q = new URLSearchParams({ latitude: place.lat, longitude: place.lon, current: 'temperature_2m,weather_code,wind_speed_10m,is_day', daily: 'weather_code,temperature_2m_max,temperature_2m_min',
    timezone: 'auto', forecast_days: 5, temperature_unit: u === 'f' ? 'fahrenheit' : 'celsius', wind_speed_unit: u === 'f' ? 'mph' : 'kmh' });
  return getJSON('https://api.open-meteo.com/v1/forecast?' + q);
}
function weatherCard() {
  const place = load('wxPlace', null);
  if (!place) return `<div class="wx wx-empty" id="wxBox"><div><b>Weather</b><div class="item-sub">See today’s weather and the next days.</div></div>
    <span style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-solid" data-act="wx-locate">Use my location</button><button class="btn" data-act="wx-city">Choose city</button></span></div>`;
  return `<div class="wx" id="wxBox" data-act="wx-more"><div class="skeleton" style="height:70px;border-radius:14px;flex:1"></div></div>`;
}
async function fillWeather() {
  const box = $('#wxBox'); const place = load('wxPlace', null);
  if (!box || !place) return;
  try {
    const d = await weatherData(place);
    if (!$('#wxBox')) return;
    const c = d.current, [label, icon] = WX[c.weather_code] || ['', '🌡'], u = wxUnit() === 'f' ? '°F' : '°C';
    const days = d.daily.time.map((t, i) => `<span class="wx-day"><small>${i ? new Date(t + 'T12:00').toLocaleDateString(undefined, { weekday: 'short' }) : 'Today'}</small><i>${(WX[d.daily.weather_code[i]] || ['', '·'])[1]}</i><b>${Math.round(d.daily.temperature_2m_max[i])}°</b><small>${Math.round(d.daily.temperature_2m_min[i])}°</small></span>`).join('');
    $('#wxBox').innerHTML = `<div class="wx-now"><span class="wx-icon">${c.is_day || c.weather_code > 3 ? icon : '🌙'}</span><div><div class="wx-temp">${Math.round(c.temperature_2m)}${u}</div>
      <div class="item-sub">${esc(label)} · ${esc(place.name)}</div></div><button class="icon-btn" data-act="wx-menu" aria-label="Weather options">${ICON.more}</button></div><div class="wx-days">${days}</div>`;
  } catch { if ($('#wxBox')) $('#wxBox').innerHTML = `<div class="item-sub">Weather needs an internet connection.</div>`; }
}
function wxCitySheet() {
  openSheet('Choose city', `<label class="search">${ICON.search}<input id="wxQ" type="search" placeholder="City, e.g. Addis Ababa" aria-label="City"></label><div id="wxRes"></div>`);
  const run = debounce(async (q) => {
    const box = $('#wxRes'); if (!box) return;
    if (q.trim().length < 2) { box.innerHTML = ''; return; }
    try {
      const d = await getJSON('https://geocoding-api.open-meteo.com/v1/search?' + new URLSearchParams({ name: q, count: 8, language: 'en' }));
      lists.wxCities = d.results || [];
      box.innerHTML = lists.wxCities.length ? `<div class="list">${lists.wxCities.map((r, i) => `<button class="item" data-act="wx-pick" data-i="${i}"><span class="item-text"><span class="item-title" style="display:block">${esc(r.name)}</span><span class="item-sub" style="display:block">${esc([r.admin1, r.country].filter(Boolean).join(', '))}</span></span></button>`).join('')}</div>` : '<div class="empty">No city found.</div>';
    } catch { box.innerHTML = '<div class="empty">Needs an internet connection.</div>'; }
  }, 300);
  $('#wxQ').addEventListener('input', (e) => run(e.target.value)); setTimeout(() => $('#wxQ')?.focus(), 50);
}
function wxLocate() {
  if (!navigator.geolocation) { wxCitySheet(); return; }
  toast('Finding your location…');
  navigator.geolocation.getCurrentPosition(async (pos) => {
    const lat = +pos.coords.latitude.toFixed(2), lon = +pos.coords.longitude.toFixed(2);
    let name = 'Your location';
    try { const g = await getJSON(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`); name = g.city || g.locality || name; } catch {}
    save('wxPlace', { lat, lon, name }); if (state.view === 'home') renderHome();
  }, () => { toast('Location is off. Choose a city instead.'); wxCitySheet(); }, { timeout: 10000, maximumAge: 3600e3 });
}


/* ----- Jumaa Khutba: Friday sermons in English and Amharic, as videos (YouTube playlists) and audio (podcasts). ----- */
const KHUTBA = {
  en: { label: 'English', videos: [
      ['PLutdSTmJ7bAJi20r4ZAVKR-DfzJm99Tlv', 'Nouman Ali Khan'], ['PLQ02IYL5pmhHsQdB21nVwbhX32rMthUyD', 'Omar Suleiman · Yaqeen'],
      ['PL2F889671AB85DDCC', 'Green Lane Masjid'], ['PLa2yJTGKUoK0rYAQ5QTQUHYziYxM6oNJs', 'Al-Amaan Center'], ['PLFyO0Qx1e9fvCwNKK0xL-vSSByelpr56-', 'Abu Bakr Zoud'],
      ['PLUZ1Z8sdJwYvZ6sHbXLDCJupc7I7iZJjN', 'MIA Liverpool'], ['PL53177EEC8ED8B6F6', 'Yasir Qadhi'], ['PLs-QYOYqew76MEeUyS0i1gHCE-5Wn49m6', 'Mufti Menk']],
    picks: [1501099621, 951366827, 1501450841, 1527815185, 1663681533] },
  am: { label: 'Amharic', videos: [
      ['PL36bhVTcrBX7Imx57m0Zx6xPlc1mFnNpz', 'Africa TV'], ['PLXVB8L_zcvX2xxDYGqJNGg_0DPqnFuoYS', 'Nejashi TV'], ['PLbnuE3PWXSiPfZPEnqiL9EF0bk1ZccElC', 'Minber Al-Elm'],
      ['PLq7ivTCvwf4jZwsDzIZwTSaQnYbq9os45', 'Sheikh Mohammed Hamidin'], ['PLrgl7AjWrymHO8o0f69DZ8AtPgwc4P9hD', 'Daewa TV'], ['PLdzWDK0gJgWC6yIlJjdKrLCdd2KBWzJkk', 'Minber TV'],
      ['PLIUs-NE_7pNnbVHkJOBJQ889p_72K01gk', 'Ustaz Abu Muslim'], ['PL0egsosIsGEVv0i2F6Q_tiTxngkMODb9c', 'Ustaz Ahmed Sheikh Adem'], ['PLt8CW5UUDKYhZxZ-QY8sATUOuQcl8g1Jl', 'Ustaz Abdulwasie']],
    archive: ['ia-20260801_20260801_1421', 'ia-shekh-zabur-lectures'] },
};
async function renderKhutba() {
  const lang = state.khutbaLang || 'am', K = KHUTBA[lang];
  const chans = K.videos.map(([id, name]) => ({ id, name, group: 'khutba' }));
  const one = state.khutbaChannel && chans.find((c) => c.id === state.khutbaChannel);
  main.innerHTML = `
    <div class="header"><h1 class="h-wide">Jumaa Khutba</h1></div>
    <p class="item-sub" style="margin:-6px 0 12px">خطبة الجمعة · የጁሙዓ ኹጥባ · Friday sermons</p>
    <div class="chips">${Object.entries(KHUTBA).map(([k, v]) => `<button class="chip ${lang === k ? 'active' : ''}" data-act="khutba-lang" data-key="${k}">${v.label}</button>`).join('')}</div>
    <div class="sec-head"><h2 class="eyebrow">Audio khutbas</h2></div>
    <div class="list" id="khAudio">${skeletonList(3)}</div>
    <div class="sec-head" style="margin-top:22px"><h2 class="eyebrow">Video khutbas</h2></div>
    <div class="chips">${[`<button class="chip ${one ? '' : 'active'}" data-act="khutba-channel" data-key="">All</button>`, ...chans.map((c) => `<button class="chip ${one?.id === c.id ? 'active' : ''}" data-act="khutba-channel" data-key="${c.id}">${esc(c.name)}</button>`)].join('')}</div>
    <div class="vgrid" id="khVideos">${Array.from({ length: 6 }, () => '<div class="skeleton" style="aspect-ratio:16/12;border-radius:14px"></div>').join('')}</div>
    <p class="item-sub" style="margin-top:18px">Videos play in YouTube’s own player.</p>`;
  (async () => {
    try {
      const shows = [...(K.archive ? ETH_ARCHIVE.filter((x) => K.archive.includes(x.id)) : []), ...(K.picks ? await pickedShows(K.picks).catch(() => []) : [])];
      if (state.view !== 'khutba' || !$('#khAudio')) return;
      lists.khShows = shows;
      $('#khAudio').innerHTML = shows.length ? shows.map((x, i) => showRow(x, 'khShows', i)).join('') : '<div class="empty">No audio right now.</div>';
    } catch { if ($('#khAudio')) $('#khAudio').innerHTML = errorBox('Audio needs an internet connection.'); }
  })();
  try {
    const seen = new Set();
    const L = (await ytLatest(one ? [one] : chans)).filter((v) => !seen.has(v.vid) && seen.add(v.vid)).slice(0, 40);
    if (state.view !== 'khutba' || !$('#khVideos')) return;
    lists.khutba = L;
    $('#khVideos').innerHTML = L.length ? L.map((v, i) => videoTile(v, 'khutba', i)).join('') : '<div class="empty">No videos right now.</div>';
  } catch { if ($('#khVideos')) $('#khVideos').outerHTML = '<div class="empty">Videos need an internet connection.</div>'; }
}

/* ----- Useful sites ----- */
const SITES = [
  ['Quran & Islam', [
    ['Quran.com', 'quran.com', 'Read and listen to the Quran with translations'],
    ['Sunnah.com', 'sunnah.com', 'Hadith collections, searchable'],
    ['IslamQA', 'islamqa.info', 'Questions and answers on Islam'],
    ['Yaqeen Institute', 'yaqeeninstitute.org', 'Research, videos and articles'],
    ['Muslim Central', 'muslimcentral.com', 'Free Islamic audio lectures'],
    ['IslamicFinder', 'islamicfinder.org', 'Prayer times, qibla and Hijri calendar'],
  ]],
  ['Daily Noor', [
    ['Daily Noor', 'dailynoor.org', 'Today’s Noor, adhkar and more'],
    ['Noor Academy', 'academy.dailynoor.org', 'Learn Arabic and the Quran'],
  ]],
  ['Learning & science', [
    ['Khan Academy', 'khanacademy.org', 'Free courses in maths, science and more'],
    ['Wikipedia', 'wikipedia.org', 'The free encyclopedia'],
    ['NASA', 'nasa.gov', 'Space, Earth and science news'],
    ['TED', 'ted.com', 'Talks on ideas and science'],
  ]],
  ['News', [
    ['Al Jazeera', 'aljazeera.com', 'World news'],
    ['BBC News', 'bbc.com/news', 'World news'],
    ['BBC Amharic', 'bbc.com/amharic', 'ዜና በአማርኛ'],
    ['BBC Afaan Oromoo', 'bbc.com/afaanoromoo', 'Oduu Afaan Oromootiin'],
  ]],
  ['Everyday tools', [
    ['Google Translate', 'translate.google.com', 'Translate Amharic, Oromo, Arabic and more'],
    ['Google Maps', 'maps.google.com', 'Maps and directions'],
    ['Weather.gov', 'weather.gov', 'US weather forecasts and alerts'],
  ]],
];
function renderLinks() {
  const tile = ([name, host, sub]) => `<a class="site" href="https://${host}" target="_blank" rel="noopener"><span class="site-ic" style="${smokeStyle(name)}">${esc(monogram(name))}</span><span class="site-text"><b>${esc(name)}</b><small>${esc(sub)}</small><i>${esc(host)}</i></span>${ICON.chev}</a>`;
  main.innerHTML = `<div class="header"><h1 class="h-wide">Useful sites</h1></div>
    ${SITES.map(([group, list]) => `${section(esc(group))}<div class="sites">${list.map(tile).join('')}</div>`).join('')}
    <p class="item-sub" style="margin-top:18px">Sites open in your browser.</p>`;
}

/* ----- Home ----- */
async function renderHome() {
  const hour = new Date().getHours();
  const inProgress = Object.entries(state.progress).sort((a, b) => b[1].at - a[1].at)[0];
  main.innerHTML = `
    <div class="header"><div class="home-brand"><img class="home-logo" src="assets/icon-192.png" alt="" width="44" height="44"><div class="brand-sm">${APP_NAME}</div></div>
      <span style="display:flex;gap:8px"><button class="round" data-act="goto" data-view="search" aria-label="Search">${ICON.search}</button>
      <button class="round avatar-btn" data-act="goto" data-view="account" aria-label="${state.me ? 'Your profile' : 'Sign in'}">${state.me ? avatar(state.me, 'sm') : ICON.user}</button>
      <button class="round" data-act="goto" data-view="settings" aria-label="Settings">${ICON.gear}</button></span></div>
    ${heroSlides()}
    ${weatherCard()}
    ${state.history.length ? `${section('Recently played', 'library')}<div class="row">${(lists.history = state.history).slice(0, 12).map((t, i) => histTile(t, i)).join('')}</div>` : ''}
    ${inProgress ? continueCard(inProgress) : ''}
    <div id="newEps"></div>
    ${section('Islamic', 'islam')}
    <div class="row irow">${ISLAM_TILES.map(islamTile).join('')}</div>
    <div class="sec-head"><h2 class="eyebrow cat-head">Explore ${ORNAMENT}</h2></div>
    <div class="mcats mcats-wide">${MUSIC_CATS.map(musicCat).join('')}</div>
    <div class="explore-more">${[['Khutba', 'goto', 'khutba'], ['Dawah', 'video-go', 'dawah'], ['History', 'video-go', 'history'], ['Documentary', 'video-go', 'documentary'], ['Science', 'video-go', 'science'], ['News', 'video-go', 'news'], ['Nature', 'video-go', 'nature'], ['Ethiopian', 'video-go', 'ethiopian'], ['Radio', 'goto', 'radio'], ['Sites', 'goto', 'links']].map(([l, a, k]) => `<button class="xchip" data-act="${a}" ${a === 'goto' ? `data-view="${k}"` : `data-key="${k}"`}>${l}</button>`).join('')}</div>
    ${section('Watch', 'videos')}
    <div class="row" id="homeVideos">${rowSkeleton(4, 240, 190)}</div>
    ${section('Nasheeds', 'music')}
    <div class="row" id="homeNasheeds">${rowSkeleton(4, 240, 190)}</div>
    ${section('Live radio', 'radio')}
    <div class="row" id="homeRadio">${rowSkeleton(5, 132, 170)}</div>`;
  renderNewEpisodes();
  heroRun();
  fillWeather();
  ytLatest(YT_CHANNELS.filter((c) => c.group === 'islamic')).then((L) => {
    if (state.view !== 'home' || !$('#homeVideos')) return;
    lists.homeVideos = L.slice(0, 12);
    $('#homeVideos').innerHTML = lists.homeVideos.map((v, i) => videoTile(v, 'homeVideos', i)).join('');
  }).catch(() => { if ($('#homeVideos')) $('#homeVideos').innerHTML = '<div class="empty">Videos need an internet connection.</div>'; });

  radioMany(RADIO_CATS[0].q).then((st) => {
    if (state.view !== 'home') return;
    lists.homeRadio = st.slice(0, 12);
    $('#homeRadio').innerHTML = lists.homeRadio.map((s, i) => `<button class="tile st-tile" style="background:${CARD_COLORS[i % CARD_COLORS.length]}" data-act="play" data-list="homeRadio" data-i="${i}">
      <span class="st-art">${stationLogo(s)}<span class="live-tag">LIVE</span></span><span class="tile-body"><span class="tile-title" style="display:block">${esc(s.title)}</span><span class="tile-sub" style="display:block">${esc(s.country || '')}</span></span></button>`).join('');
  }).catch(() => { if ($('#homeRadio')) $('#homeRadio').innerHTML = '<div class="empty">Live radio needs an internet connection.</div>'; });

  ytLatest(YT_CHANNELS.filter((c) => c.group === 'nasheeds')).then((L) => {
    if (state.view !== 'home' || !$('#homeNasheeds')) return;
    lists.homeNasheeds = L.slice(0, 12);
    $('#homeNasheeds').innerHTML = lists.homeNasheeds.length ? lists.homeNasheeds.map((v, i) => videoTile(v, 'homeNasheeds', i)).join('') : '<div class="empty">No nasheeds right now.</div>';
  }).catch(() => { if ($('#homeNasheeds')) $('#homeNasheeds').outerHTML = errorBox('Nasheeds need an internet connection.'); });
}
function mixCard(mix) {
  const arts = mix ? mix.tracks.map((t) => t.art).filter(Boolean).slice(0, 4) : [];
  return `<div class="mix">
    <div class="mix-art">${arts.length >= 4 ? arts.map((a) => `<img src="${esc(a)}" alt="">`).join('') : `<span class="mix-ph">${ICON.sparkle}</span>`}</div>
    <div class="mix-body"><div class="mix-label">${ICON.sparkle} Daily Mix · ${new Date().toLocaleDateString(undefined, { weekday: 'long' })}</div>
      <div class="mix-title">Made for you</div>
      <div class="mix-sub">${mix ? (mix.based.length ? 'With ' + esc(uniqArtists(mix.based).slice(0, 3).join(', ')) + ' and more' : 'A fresh mix every day. Like songs to make it yours.') : 'Getting today’s mix ready…'}</div>
      <div class="mix-btns"><button class="btn btn-gold" data-act="mix-play" ${mix ? '' : 'disabled'}>${ICON.play} Play</button>
      <button class="btn" data-act="mix-shuffle" ${mix ? '' : 'disabled'}>${ICON.shuffle} Shuffle</button></div></div></div>`;
}
async function loadMix() {
  try {
    const mix = await dailyMix();
    lists.mix = mix.tracks;
    if ($('#mixBox')) $('#mixBox').innerHTML = mixCard(mix);
  } catch { if ($('#mixBox')) $('#mixBox').innerHTML = ''; }
}
const histTile = (t, i) => `<button class="tile hist" data-act="play" data-list="history" data-i="${i}">
  ${t.kind === 'radio' ? `<span class="st-art">${stationLogo(t)}<span class="live-tag">LIVE</span></span>` : img(t.art)}
  <div class="tile-body"><div class="tile-title">${esc(t.title)}</div><div class="tile-sub">${esc(t.kind === 'episode' ? 'Podcast · ' + t.artist : t.artist)}</div></div></button>`;
const songTile = (t, list, i) => `<button class="tile" style="background:${CARD_COLORS[i % CARD_COLORS.length]}" data-act="play" data-list="${list}" data-i="${i}">
  ${img(t.art)}<div class="tile-body"><div class="tile-title">${esc(t.title)}</div><div class="tile-sub">${esc(t.artist)}</div></div></button>`;
async function genreCards(list = HOME_GENRES) {
  await Promise.all(list.map(async (g) => { if (!lists['g-' + g.key]?.length) { try { lists['g-' + g.key] = await searchSongs(g.term, 25); } catch { lists['g-' + g.key] = []; } } }));
  const box = $('#cards');
  if (!box) return;
  box.innerHTML = list.map((g) => {
    const L = lists['g-' + g.key];
    return `<button class="card" style="background:${g.color}" data-act="play" data-list="g-${g.key}" data-i="0" ${L.length ? '' : 'disabled'}>
      ${img(L[0]?.art, 'card-photo art')}
      <span class="card-body"><span><span class="card-title" style="display:block">${esc(g.label)}</span>
      <span class="card-sub" style="display:block">${L.length ? esc(L.slice(0, 3).map((t) => t.artist).join(', ')) : 'Offline'}</span></span>
      <span class="card-play">${ICON.play}</span></span></button>`;
  }).join('');
}
function continueCard([id, p]) {
  return `${section('Continue listening')}
    <button class="continue" data-act="resume" data-id="${esc(id)}">
      ${img(p.track.art)}
      <span class="item-text"><span class="item-title" style="display:block">${esc(p.track.title)}</span>
      <span style="display:block;font-size:12px">${esc(p.track.artist)} · ${fmt(p.d - p.t)} left</span>
      <span class="bar" style="display:block"><span style="display:block;height:3px;border-radius:2px;background:#fff;width:${Math.round(p.t / p.d * 100)}%"></span></span></span>
      <span class="card-play">${ICON.play}</span></button>`;
}
function renderNewEpisodes() {
  const box = $('#newEps');
  if (!box) return;
  const eps = allNewEpisodes();
  lists.newEps = eps;
  box.innerHTML = eps.length ? `${section('New episodes', 'favorites')}<div class="list">${eps.slice(0, 5).map((t, i) => epRow({ ...t, title: (t.isNew ? '● ' : '') + t.title }, 'newEps', i)).join('')}</div>` : '';
}

/* ----- Music ----- */
async function searchNasheeds(q, limit = 30) {
  const runs = await Promise.allSettled([searchSongs(q + ' nasheed', limit), searchSongs(q + ' islamic', 15)]);
  if (runs.every((r) => r.status === 'rejected')) throw new Error('offline');
  const seen = new Set();
  return runs.flatMap((r) => r.value || []).filter((t) => !seen.has(t.id) && seen.add(t.id));
}
async function renderMusic() {
  if (state.genreOpen) return renderGenre();
  const chans = YT_CHANNELS.filter((c) => c.group === 'nasheeds');
  const one = state.nasheedChannel && chans.find((c) => c.id === state.nasheedChannel);
  main.innerHTML = `
    <div class="header"><h1 class="h-wide">Nasheed</h1></div>
    <div class="nasheed-head"><img src="assets/cat-nasheeds.jpg" alt=""><div><div class="show-title">Nasheed</div><div class="item-sub">Full nasheeds: Arabic (Al-Muqit, Alafasy, Humood, Mesut Kurtis), Maher Zain, Sami Yusuf, Ethiopian neshida & menzuma, Ustaz Raya Abba Macca and Sudan nasheed</div></div></div>
    <div style="margin-top:16px">${featuredClip()}</div>
    <div class="chips">${[`<button class="chip ${one ? '' : 'active'}" data-act="nasheed-channel" data-key="">All</button>`, ...chans.map((c) => `<button class="chip ${one?.id === c.id ? 'active' : ''}" data-act="nasheed-channel" data-key="${c.id}">${esc(c.name)}</button>`)].join('')}</div>
    <div class="vgrid" id="vgrid">${Array.from({ length: 6 }, () => '<div class="skeleton" style="aspect-ratio:16/12;border-radius:14px"></div>').join('')}</div>`;
  try {
    const L = await ytLatest(one ? [one] : chans);
    if (state.view !== 'music' || !$('#vgrid')) return;
    lists.nVideos = L;
    $('#vgrid').innerHTML = L.length ? L.map((v, i) => videoTile(v, 'nVideos', i)).join('') : '<div class="empty">No nasheeds right now.</div>';
  } catch { if ($('#vgrid')) $('#vgrid').outerHTML = '<div class="empty">Nasheeds need an internet connection.</div>'; }
}

function renderGenre() {
  const g = GENRES.find((x) => x.key === state.genreOpen);
  if (!g) { state.genreOpen = null; return renderMusic(); }
  const cat = MUSIC_CATS.find((c) => c.key === g.key);
  main.innerHTML = `
    <div class="header"><button class="round" data-act="back" aria-label="Back">${ICON.back}</button><div style="font-size:11px;font-weight:600;letter-spacing:4px">NASHEEDS</div><span style="width:44px"></span></div>
    <div class="show-head">${cat ? `<img src="${cat.img}" alt="">` : `<span class="pl-big" style="background:${g.color}">${ICON.music}</span>`}<div style="min-width:0"><div class="show-title">${esc(g.label)}</div>
      <div class="item-sub" style="margin-top:6px">${esc(cat ? cat.sub : 'Songs to discover')}</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn btn-gold" data-act="play" data-list="g-${g.key}" data-i="0">${ICON.play} Play</button>
      <button class="btn" data-act="genre-shuffle">${ICON.shuffle} Shuffle</button></div></div></div>
    <div id="gList" style="margin-top:12px">${skeletonList(8)}</div>`;
  genreSongs(g).then((L) => {
    if (!$('#gList')) return;
    $('#gList').innerHTML = L.length ? `<div class="list">${L.map((t, i) => itemRow(t, 'g-' + g.key, i)).join('')}</div>` : '<div class="empty">Nothing found.</div>';
  }).catch(() => { if ($('#gList')) $('#gList').innerHTML = errorBox('Needs an internet connection.'); });
}

/* ----- Podcasts ----- */
// Podcast page "Categories": big picture cards that open into a row of episodes (from the design video).
// Home banner: a slideshow that slides sideways through the app's sections. Two slides fill in with what's new.
const HERO = [
  { key: 'doc', badge: 'Documentary · وثائقي', title: 'Forests, Oceans & Wildlife', text: 'Films that bring the wonders of creation close: mountains, rivers and the animals that live there.', img: 'assets/pod-documentary.jpg', act: 'data-act="pcat-home" data-key="doc"' },
  { key: 'newpod', badge: 'New podcast · بودكاست جديد', title: 'Fresh Islamic episodes', text: 'The newest episodes from the shows you follow and our Islamic picks.', img: 'assets/cat-podcasts.jpg', act: 'data-act="goto" data-view="podcasts"' },
  { key: 'history', badge: 'History · التاريخ', title: 'Arches & Golden Lanterns', text: 'Journey through the luminous courts, manuscripts, and scholars of Islamic civilization.', img: 'assets/pod-history.jpg', act: 'data-act="pcat-home" data-key="history"' },
  { key: 'khutba', badge: 'Jumaa Khutba · خطبة الجمعة', title: 'This week’s Friday khutbas', text: 'Friday sermons in English and Amharic, to watch or listen.', img: 'assets/cat-lectures.jpg', act: 'data-act="goto" data-view="khutba"' },
  { key: 'newnasheed', badge: 'New nasheed · نشيد جديد', title: 'Latest nasheeds', text: 'Full nasheeds from Maher Zain, Sami Yusuf, Alafasy, Ethiopian neshida and Sudan.', img: 'assets/cat-nasheeds.jpg', act: 'data-act="goto" data-view="music"' },
  { key: 'science', badge: 'Science · العلوم', title: 'Cosmos, Tech & Wildlife', text: 'From distant galaxies to the tiny building blocks of life, explained clearly.', img: 'assets/pod-science.jpg', act: 'data-act="pcat-home" data-key="science"' },
  { key: 'quran', badge: 'Quran · القرآن الكريم', title: 'Listen to the Quran', text: 'Every surah, by your favourite reciters.', img: 'assets/cat-quranrec.jpg', act: 'data-act="goto" data-view="islam/quran"' },
];
let heroTimer = null;
function heroSlides() {
  return `<section class="hero-slides" id="heroSlides" aria-roledescription="carousel" aria-label="Discover">
    ${HERO.map((h, i) => `<button class="hs ${i === 0 ? 'on' : ''}" id="hs-${h.key}" ${h.act} aria-hidden="${i !== 0}" tabindex="${i === 0 ? 0 : -1}">
      <img src="${esc(h.img)}" alt="" ${i ? 'loading="lazy"' : ''}><span class="hs-shade"></span>
      <span class="hs-badge">${h.badge}</span>
      <span class="hs-text"><b>${esc(h.title)}</b><small>${esc(h.text)}</small></span></button>`).join('')}
    <button class="hs-pause" data-act="hero-pause" aria-label="Pause slideshow">${ICON.pause || '❚❚'}</button>
    <div class="hs-dots">${HERO.map((_, i) => `<button class="${i === 0 ? 'on' : ''}" data-act="hero-go" data-i="${i}" aria-label="Slide ${i + 1}"></button>`).join('')}</div>
  </section>`;
}
// Puts something new on a slide: its picture, title, text and what a tap does.
function heroSet(key, { img, title, text, act }) {
  const el = $('#hs-' + key); if (!el) return;
  if (img) { const im = el.querySelector('img'); im.src = img; }
  if (title) el.querySelector('.hs-text b').textContent = title;
  if (text) el.querySelector('.hs-text small').textContent = text;
  if (act) { ['data-act', 'data-view', 'data-key', 'data-list', 'data-i'].forEach((a) => el.removeAttribute(a)); Object.entries(act).forEach(([k, v]) => el.setAttribute(k, v)); }
}
async function heroFill() {
  // Newest nasheed video
  ytLatest(YT_CHANNELS.filter((c) => c.group === 'nasheeds')).then((L) => {
    const v = L[0]; if (!v) return;
    lists.heroVid = [v];
    heroSet('newnasheed', { img: `https://i.ytimg.com/vi/${v.vid}/maxresdefault.jpg`, title: v.title, text: v.channel + ' · ' + vidAgo(v.date), act: { 'data-act': 'video-play', 'data-list': 'heroVid', 'data-i': '0' } });
    const im = $('#hs-newnasheed img'); if (im) { im.onerror = () => { im.onerror = null; im.src = v.thumb; }; im.onload = () => { if (im.naturalWidth <= 120) { im.onload = null; im.src = v.thumb; } }; }
  }).catch(() => {});
  // Newest podcast episode: from the shows you follow, or else from the Islamic picks
  try {
    const shows = state.follows.length ? state.follows.slice(0, 4) : await pickedShows(POD_CATS.find((c) => c.islamic).picks.slice(0, 4));
    const runs = await Promise.allSettled(shows.map((sh) => podcastEpisodes(sh).then((eps) => eps.map((e) => ({ e, sh })))));
    const all = runs.flatMap((r) => r.value || []).filter((x) => x.e.date).sort((a, b) => Date.parse(b.e.date) - Date.parse(a.e.date));
    const top = all[0]; if (!top) return;
    lists.heroShows = [top.sh];
    heroSet('newpod', { img: top.e.art || top.sh.art, title: top.e.title, text: top.sh.title + (top.sh.author ? ' · ' + top.sh.author : ''), act: { 'data-act': 'show', 'data-list': 'heroShows', 'data-i': '0' } });
    const el = $('#hs-newpod');
    if (el && !el.querySelector('.hs-art')) { el.classList.add('square'); el.insertAdjacentHTML('beforeend', `<img class="hs-art" src="${esc(top.e.art || top.sh.art)}" alt="">`); }
  } catch {}
}
const HERO_MS = 7000;
let heroIdx = 0, heroStart = 0, heroPaused = false;
function heroShow(i, dir = 1) {
  const box = $('#heroSlides'); if (!box) return;
  const slides = [...box.querySelectorAll('.hs')];
  const next = (i + HERO.length) % HERO.length;
  const from = slides[heroIdx], to = slides[next];
  if (from && to && from !== to) {
    to.style.transition = 'none'; to.style.transform = `translateX(${dir * 100}%)`; void to.offsetWidth;
    to.style.transition = ''; to.style.transform = 'translateX(0)';
    from.style.transform = `translateX(${-dir * 100}%)`;
  } else if (to) to.style.transform = 'translateX(0)';
  heroIdx = next; heroStart = performance.now();
  slides.forEach((el, k) => { el.classList.toggle('on', k === heroIdx); el.setAttribute('aria-hidden', k !== heroIdx); el.tabIndex = k === heroIdx ? 0 : -1; });
  box.querySelectorAll('.hs-dots button').forEach((el, k) => el.classList.toggle('on', k === heroIdx));
  const fill = $('#hsFill'); if (fill) fill.style.width = '0%';
  const c = $('#hsCount'); if (c) c.textContent = `${String(heroIdx + 1).padStart(2, '0')} / ${String(HERO.length).padStart(2, '0')}`;
}
function heroRun() {
  cancelAnimationFrame(heroTimer); heroIdx = 0; heroShow(0);
  heroFill();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let pausedAt = 0;
  const tick = (now) => {
    const box = $('#heroSlides'); if (!box) return;
    if (heroPaused || document.hidden || reduce) { if (!pausedAt) pausedAt = now; }
    else { if (pausedAt) { heroStart += now - pausedAt; pausedAt = 0; } const f = Math.min(1, (now - heroStart) / HERO_MS); const fill = $('#hsFill'); if (fill) fill.style.width = (f * 100) + '%'; if (f >= 1) heroShow(heroIdx + 1, 1); }
    heroTimer = requestAnimationFrame(tick);
  };
  heroTimer = requestAnimationFrame(tick);
  // swipe
  const box = $('#heroSlides'); let x0 = null;
  box?.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  box?.addEventListener('click', (e) => { if (heroSwiped && e.target.closest('.hs')) { e.stopPropagation(); e.preventDefault(); } }, true);
  box?.addEventListener('touchend', (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 40) { heroShow(heroIdx + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1); heroSwiped = true; setTimeout(() => { heroSwiped = false; }, 300); } });
}
let heroSwiped = false;
// The owner's favourite clip, shown under the banner on Home.
const FEATURED = { vid: '7d16CpWp-ok', title: 'The Meaning of Life', sub: 'Muslim spoken word · Talk Islam', channel: 'Talk Islam', date: '2024-10-08T00:00:00Z' };
function featuredClip() {
  const v = FEATURED;
  lists.featured = [{ ...v, thumb: `https://i.ytimg.com/vi/${v.vid}/hqdefault.jpg`, group: 'islamic' }];
  return `<button class="feat-clip" data-act="video-play" data-list="featured" data-i="0" aria-label="Play ${esc(v.title)}">
    <span class="feat-thumb"><img src="https://i.ytimg.com/vi/${v.vid}/maxresdefault.jpg" onload="if(this.naturalWidth<=120)this.src='https://i.ytimg.com/vi/${v.vid}/hqdefault.jpg'" onerror="this.onerror=null;this.src='https://i.ytimg.com/vi/${v.vid}/hqdefault.jpg'" alt=""><span class="vplay">${ICON.play}</span></span>
    <span class="feat-text"><i>Favourite clip · المقطع المفضل</i><b>${esc(v.title)}</b><small>${esc(v.sub)}</small></span></button>`;
}
const PCATS = [
  { key: 'doc', title: 'Documentary', sub: 'Explore nature & wildlife', img: 'pod-documentary', groups: ['documentary', 'nature'], podcasts: 'Documentaries' },
  { key: 'history', title: 'History', sub: 'Ancient civilizations & stories', img: 'pod-history', groups: ['history'], podcasts: 'History' },
  { key: 'science', title: 'Science', sub: 'Cosmos, technology & wildlife', img: 'pod-science', groups: ['science', 'nature'], podcasts: 'Science' },
];
function pcatPanel() {
  const c = PCATS.find((x) => x.key === state.pcatOpen); if (!c) return '';
  return `<div class="pcat-panel pcat-${c.key}"><img class="pcat-hero" src="assets/${c.img}.jpg" alt="">
    <div class="pcat-panel-body"><div class="pcat-panel-head"><h3>${c.title}</h3><span>${c.sub}</span>
      <button class="btn btn-gold" data-act="pod-cat-label" data-key="${c.podcasts}">${ICON.mic} ${c.title} podcasts</button>
      <button class="btn" data-act="video-go" data-key="${c.groups[0]}">${ICON.play} All videos</button></div>
      <div class="pcat-eps" id="pcatEps">${rowSkeleton(4, 200, 150)}</div></div></div>`;
}
function fillPcat() {
  const c = PCATS.find((x) => x.key === state.pcatOpen); if (!c) return;
  ytLatest(YT_CHANNELS.filter((ch) => c.groups.includes(ch.group))).then((L) => {
    if (!$('#pcatEps') || state.pcatOpen !== c.key) return;
    lists.pcatEps = L.slice(0, 12);
    $('#pcatEps').innerHTML = lists.pcatEps.map((v, i) => `<button class="pep" data-act="video-play" data-list="pcatEps" data-i="${i}"><img src="${esc(v.thumb)}" alt="" loading="lazy"><span><b>${esc(v.title)}</b><small>${esc(v.channel)}</small></span></button>`).join('');
  }).catch(() => { if ($('#pcatEps')) $('#pcatEps').innerHTML = '<div class="empty">Needs an internet connection.</div>'; });
}
function fillPodFilms() {
  ytLatest(YT_CHANNELS.filter((ch) => ['nature', 'documentary'].includes(ch.group))).then((L) => {
    if (!$('#podFilms')) return;
    lists.podFilms = L.slice(0, 14);
    $('#podFilms').innerHTML = lists.podFilms.map((v, i) => videoTile(v, 'podFilms', i)).join('');
  }).catch(() => { if ($('#podFilms')) $('#podFilms').innerHTML = '<div class="empty">Needs an internet connection.</div>'; });
}
async function renderPodcasts() {
  if (state.podShow) return renderShow(state.podShow);
  const cat = POD_CATS[state.podCat];
  const activeChip = cat.sub ? cat.parent : state.podCat;
  const inProgress = Object.entries(state.progress).sort((a, b) => b[1].at - a[1].at)[0];
  main.innerHTML = `
    <div class="header"><h1 class="h-wide">Podcasts</h1>
      <span style="display:flex;gap:8px"><button class="btn" data-act="goto" data-view="videos">▶ Videos</button>
      <button class="round ${state.rssOpen ? 'on' : ''}" data-act="rss-toggle" aria-label="Add a podcast by RSS link" aria-expanded="${state.rssOpen}">${ICON.rss}</button></span></div>
    <div class="panel rss-panel" id="rssPanel" ${state.rssOpen ? '' : 'hidden'}>
      <label class="field-label" for="rssUrl">Add a podcast by its RSS link</label>
      <div style="display:flex;gap:8px"><input id="rssUrl" class="field" style="margin:0;font-family:inherit;font-size:14px" type="url" placeholder="https://example.com/feed.xml" inputmode="url">
      <button class="btn btn-solid" data-act="rss-add">Open</button></div>
      <p class="empty" style="padding-bottom:0">Most podcast apps show the RSS link under “Share” or on the show’s website.</p>
    </div>
    <label class="search">${ICON.search}<input id="podSearch" type="search" placeholder="Search and discover podcasts" value="${esc(state.podQuery)}" aria-label="Search podcasts"></label>
    <div class="chips">${POD_CATS.map((c, i) => c.sub ? '' : `<button class="chip ${!state.podQuery && activeChip === i ? 'active' : ''}" data-act="pod-cat" data-i="${i}">${c.label}</button>`).join('')}</div>
    ${inProgress ? continueCard(inProgress) : ''}
    ${!state.podQuery && cat.islamic ? `<button class="kh-banner" data-act="goto" data-view="khutba"><img src="assets/cat-lectures.jpg" alt="" loading="lazy"><span><b>Jumaa Khutba</b><i>خطبة الجمعة · English &amp; Amharic · audio and video</i></span>${ICON.chev}</button>
    <div class="sec-head"><h2 class="eyebrow">Categories</h2></div>
    <div class="pcats">${PCATS.map((c) => `<button class="pcat pcat-${c.key} ${state.pcatOpen === c.key ? 'on' : ''}" data-act="pcat-open" data-key="${c.key}" aria-expanded="${state.pcatOpen === c.key}"><img src="assets/${c.img}.jpg" alt="" loading="lazy"><span class="pcat-text"><b>${c.title}</b><small>${c.sub}</small></span><span class="pcat-go">${ICON.play}</span></button>`).join('')}</div>
    <div id="pcatPanel">${state.pcatOpen ? pcatPanel() : ''}</div>
    <div class="sec-head"><h2 class="eyebrow">Films &amp; documentaries</h2><button class="more" data-act="video-go" data-key="documentary">See all</button></div>
    <div class="row" id="podFilms">${rowSkeleton(4, 240, 190)}</div>
    <div class="sec-head"><h2 class="eyebrow cat-head">${ORNAMENT} Islamic topics &amp; categories</h2></div><div class="cats cats-wide">${ISLAMIC_CATS.map(catCard).join('')}</div>` : ''}
    ${!state.podQuery && cat.sub ? `<div class="crumb"><button class="chip" data-act="pod-cat" data-i="${cat.parent}">${ICON.back} Islamic</button>
      <div class="crumb-head"><img src="${cat.img}" alt=""><div><div class="show-title">${esc(cat.label)}</div><div class="cat-ar" lang="ar" dir="rtl">${esc(cat.ar)}</div><div class="item-sub">${esc(cat.desc)}</div></div></div></div>` : ''}
    <div id="podList">${skeletonList(6)}</div>`;
  if ($('#podFilms')) fillPodFilms();
  if (state.pcatOpen && $('#pcatEps')) fillPcat();
  const scrollBack = state.podScroll; state.podScroll = 0;
  const loadList = async (q) => {
    const box = $('#podList');
    box.innerHTML = skeletonList(6);
    const c = POD_CATS[state.podCat];
    try {
      const shows = q ? await searchPodcasts(q, 50) : await categoryShows(c);
      if (!$('#podList') || q !== state.podQuery.trim()) return;
      lists.shows = shows;
      if (!shows.length) { box.innerHTML = '<div class="empty">No podcasts found. You can also add one by its RSS link with the button at the top.</div>'; return; }
      const f = shows[0];
      box.innerHTML = `
        ${c.sub || c.islamic ? '' : `<div class="hero" style="height:200px;margin-top:20px">${f.art ? `<img src="${esc(f.art)}" alt="">` : ''}
          <div class="hero-body" style="text-align:left;flex-direction:row;justify-content:space-between;align-items:flex-end">
            <div style="min-width:0"><div class="hero-label">FEATURED SHOW</div>
            <div style="font-size:22px;font-weight:800;text-transform:uppercase;line-height:1.05;margin-top:4px">${esc(f.title)}</div>
            <div style="font-size:12px;margin-top:4px">${esc(f.author)}</div></div>
            <button class="ctrl-big" style="width:52px;height:52px;flex-shrink:0" data-act="show" data-list="shows" data-i="0" aria-label="Open ${esc(f.title)}">${ICON.chev}</button></div></div>`}
        <h2 class="eyebrow">${q ? 'Results' : esc(c.islamic ? 'All Islamic podcasts' : c.label)} · ${shows.length} shows</h2>
        <div class="list">${shows.map((s, i) => showRow(s, 'shows', i)).join('')}</div>`;
      restoreScroll(scrollBack);
    } catch { if ($('#podList')) box.innerHTML = errorBox('Podcasts need an internet connection.'); }
  };
  loadList(state.podQuery.trim());
  $('#podSearch').addEventListener('input', debounce((e) => {
    state.podQuery = e.target.value;
    $$('.chips .chip').forEach((ch) => ch.classList.toggle('active', !state.podQuery.trim() && +ch.dataset.i === activeChip));
    loadList(state.podQuery.trim());
  }, 400));
  $('#rssUrl')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') openRss(); });
}
async function openRss() {
  const input = $('#rssUrl');
  let url = (input?.value || '').trim();
  if (!url) { toast('Paste the podcast’s RSS link first'); return; }
  if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
  // A secure page can only read secure feeds, so try the https address.
  if (location.protocol === 'https:') url = url.replace(/^http:\/\//i, 'https://');
  toast('Opening feed…');
  try {
    const { show, episodes } = await fetchFeed(url, true);
    if (!episodes.length) { toast('That feed has no playable episodes.'); return; }
    state.podShow = show; state.rssOpen = false;
    location.hash = 'podcasts/show';
  } catch {
    toast('Couldn’t open that feed. Check the link, or the show’s server may not allow other apps to read it.');
  }
}

async function renderShow(show) {
  const followed = isFollowed(show.id);
  main.innerHTML = `
    <div class="header"><button class="round" data-act="pod-back" aria-label="Back to podcasts">${ICON.back}</button><div style="font-size:11px;font-weight:600;letter-spacing:4px">PODCAST</div><span style="width:44px"></span></div>
    <div class="show-head">${img(show.art)}<div style="min-width:0"><div class="show-title">${esc(show.title)}</div><div class="item-sub" style="margin-top:6px">${esc(show.author || '')}</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">
        <button class="btn ${followed ? '' : 'btn-solid'}" id="followBtn" data-act="follow">${followed ? ICON.check + ' Following' : ICON.heart + ' Follow'}</button>
        ${show.feedUrl ? `<a class="btn" href="${esc(show.feedUrl)}" target="_blank" rel="noopener noreferrer">${ICON.rss} RSS</a>` : ''}</div></div></div>
    <label class="search">${ICON.search}<input id="epSearch" type="search" placeholder="Search episodes" value="${esc(state.podEpQuery)}" aria-label="Search episodes"></label>
    <div class="sec-head"><h2 class="eyebrow" id="epCount">Episodes</h2><button class="more" data-act="play-latest">${ICON.play} Play latest</button></div>
    <div id="eps">${skeletonList(6)}</div>`;
  const draw = () => {
    const q = state.podEpQuery.trim().toLowerCase();
    const all = lists.allEps || [];
    const eps = q ? all.filter((e) => (e.title + ' ' + stripHTML(e.description)).toLowerCase().includes(q)) : all;
    lists.eps = eps;
    $('#epCount').textContent = `Episodes · ${eps.length}${q ? ' found' : ''}`;
    $('#eps').innerHTML = eps.length ? `<div class="list">${eps.slice(0, 300).map((t, i) => epRow(t, 'eps', i)).join('')}</div>` : `<div class="empty">${q ? 'No episodes match your search.' : 'No playable episodes found for this show.'}</div>`;
  };
  $('#epSearch').addEventListener('input', debounce((e) => { state.podEpQuery = e.target.value; draw(); }, 200));
  try {
    const eps = show.id && String(show.id).startsWith('rss-') && show.feedUrl ? (await fetchFeed(show.feedUrl)).episodes.map((e) => ({ ...e, art: e.art || show.art })) : await podcastEpisodes(show);
    if (!$('#eps')) return;
    lists.allEps = eps;
    if (followed) { state.latest[show.id] = eps.slice(0, 3).map(slimEp); save('latest', state.latest); markSeen(show.id); }
    draw();
  } catch { if ($('#eps')) $('#eps').innerHTML = errorBox('Episodes need an internet connection.'); }
}

/* ----- Live radio ----- */
async function renderRadio() {
  main.innerHTML = `
    <div class="header"><h1 class="h-wide">Live radio</h1><span class="on-air">● ON AIR</span></div>
    <label class="search">${ICON.search}<input id="radioSearch" type="search" placeholder="Search stations by name" value="${esc(state.radioQuery)}" aria-label="Search radio stations"></label>
    <div class="chips">${RADIO_CATS.map((c, i) => `<button class="chip ${!state.radioQuery && state.radioCat === i ? 'active' : ''}" data-act="radio-cat" data-i="${i}">${c.label}</button>`).join('')}</div>
    ${state.stations.length ? `${section('Your stations', 'favorites')}<div class="row" id="favRow">${(lists.favStations = state.stations).slice(0, 10).map((s, i) => `<button class="tile st-tile" style="background:${CARD_COLORS[i % CARD_COLORS.length]}" data-act="play" data-list="favStations" data-i="${i}"><span class="st-art">${stationLogo(s)}<span class="live-tag">LIVE</span></span><span class="tile-body"><span class="tile-title" style="display:block">${esc(s.title)}</span><span class="tile-sub" style="display:block">${esc(s.country || '')}</span></span></button>`).join('')}</div>` : ''}
    <div id="radioList">${skeletonList(8)}</div>`;
  const loadList = async () => {
    const q = state.radioQuery.trim();
    const box = $('#radioList');
    box.innerHTML = skeletonList(8);
    try {
      const cat = RADIO_CATS[state.radioCat];
      const [rb, ex] = await Promise.allSettled([radioMany(q ? [{ name: q }, { tag: q.toLowerCase() }] : cat.q), !q && cat.extra ? islamicRadioApi() : Promise.resolve([])]);
      if (rb.status === 'rejected' && ex.status === 'rejected') throw rb.reason;
      // Join both lists; the same stream address only once.
      const seenSrc = new Set();
      const norm = (u) => String(u || '').replace(/^https?:\/\//, '').replace(/[?#].*$/, '').replace(/\/+$/, '').toLowerCase();
      const st = [...(rb.value || []), ...(ex.value || [])].filter((x) => q || !cat.keep || cat.keep(x)).filter((x) => { const k = norm(x.src); if (seenSrc.has(k)) return false; seenSrc.add(k); return true; });
      if (!$('#radioList') || q !== state.radioQuery.trim()) return;
      lists.radio = st.slice(0, 300);
      box.innerHTML = `<h2 class="eyebrow">${q ? 'Results' : esc(RADIO_CATS[state.radioCat].label)} · ${lists.radio.length} stations</h2>` +
        (lists.radio.length ? `<div class="list">${lists.radio.map((s, i) => stationRow(s, 'radio', i)).join('')}</div>` : '<div class="empty">No stations found that can play here.</div>');
    } catch { if ($('#radioList')) box.innerHTML = errorBox('Live radio needs an internet connection.'); }
  };
  loadList();
  $('#radioSearch').addEventListener('input', debounce((e) => {
    state.radioQuery = e.target.value;
    $$('.chips .chip').forEach((ch, i) => ch.classList.toggle('active', !state.radioQuery.trim() && i === state.radioCat));
    loadList();
  }, 400));
}

/* ----- Favorites ----- */
function renderFavorites() {
  const n = state.follows.reduce((a, f) => a + newCount(f), 0);
  if (state.favTab === 'songs') state.favTab = 'episodes';
  const tabs = [['episodes', `Episodes · ${likedEpisodes().length}`], ['podcasts', `Podcasts · ${state.follows.length}${n ? ` (${n} new)` : ''}`], ['stations', `Stations · ${state.stations.length}`]];
  main.innerHTML = `
    <div class="header"><h1 class="h-wide">Favorites</h1></div>
    <div class="chips" role="tablist">${tabs.map(([k, l]) => `<button class="chip ${state.favTab === k ? 'active' : ''}" role="tab" aria-selected="${state.favTab === k}" data-act="fav-tab" data-tab="${k}">${l}</button>`).join('')}</div>
    <div id="favBody"></div>`;
  const body = $('#favBody');
  if (state.favTab === 'podcasts') {
    lists.follows = state.follows;
    const eps = allNewEpisodes(); lists.newEps = eps;
    body.innerHTML = state.follows.length
      ? `${eps.length ? `${section('Latest episodes')}<div class="list">${eps.map((t, i) => epRow({ ...t, title: (t.isNew ? '● ' : '') + t.title }, 'newEps', i)).join('')}</div>` : ''}
         ${section('Shows you follow')}<div class="list">${state.follows.map((s, i) => showRow(s, 'follows', i)).join('')}</div>
         <button class="btn" style="margin-top:12px" data-act="check-new">Check for new episodes</button>`
      : '<div class="empty">Open any podcast and tap Follow. New episodes then appear here and on Home automatically.</div>';
  } else if (state.favTab === 'stations') {
    lists.favStations = state.stations;
    body.innerHTML = state.stations.length ? `<div class="list" style="margin-top:12px">${state.stations.map((s, i) => stationRow(s, 'favStations', i)).join('')}</div>`
      : '<div class="empty">Tap the heart next to any radio station to keep it here.</div>';
  } else if (state.favTab === 'episodes') {
    lists.liked = likedEpisodes();
    body.innerHTML = lists.liked.length ? `<div class="list" style="margin-top:12px">${lists.liked.map((t, i) => epRow(t, 'liked', i)).join('')}</div>`
      : '<div class="empty">Tap the heart next to any episode to save it here.</div>';
  } else {
    lists.liked = likedSongs();
    body.innerHTML = lists.liked.length ? `<div class="list" style="margin-top:12px">${lists.liked.map((t, i) => itemRow(t, 'liked', i)).join('')}</div>`
      : '<div class="empty">Tap the heart on any song to save it here.</div>';
  }
}

/* ----- one playlist ----- */
const LIKED = {
  'liked-songs': { name: 'Liked Songs', tracks: likedSongs, kind: 'songs' },
  'liked-eps': { name: 'Liked Episodes', tracks: likedEpisodes, kind: 'episodes' },
};
function getPlaylist(id = state.openPlaylist) {
  const L = LIKED[id];
  if (L) return { id, name: L.name, tracks: L.tracks(), liked: L.kind };
  return state.playlists.find((p) => p.id === id);
}
const likedCover = (kind, cls = '') => `<div class="liked-cover ${kind} ${cls}">${kind === 'episodes' ? ICON.bookmark : ICON.heartFill}</div>`;
function renderLikedList(pl) {
  lists.pl = pl.tracks;
  const eps = pl.liked === 'episodes';
  const todo = eps ? pl.tracks.filter((t) => !state.downloads.has(t.id)).length : 0;
  main.innerHTML = `
    <div class="header"><button class="round" data-act="back" aria-label="Back">${ICON.back}</button><span></span><span style="width:44px"></span></div>
    <div class="album-head">${likedCover(pl.liked, 'big')}
      <h1 class="album-title">${esc(pl.name)}</h1>
      <div class="album-sub">${pl.tracks.length} ${eps ? 'episode' : 'song'}${pl.tracks.length === 1 ? '' : 's'}${eps ? ` · ${pl.tracks.filter((t) => state.downloads.has(t.id)).length} downloaded · ${pl.tracks.filter((t) => isPlayed(t.id)).length} played` : ''}</div>
      <div class="album-actions">
        <button class="circle-btn" data-act="pl-shuffle" aria-label="Shuffle" ${pl.tracks.length ? '' : 'disabled'}>${ICON.shuffle}</button>
        <button class="pill-play" data-act="pl-play" ${pl.tracks.length ? '' : 'disabled'}>${ICON.play} Play</button>
        ${eps ? `<button class="circle-btn ${todo ? '' : 'done'}" data-act="pl-dl-all" aria-label="${todo ? 'Download all episodes' : 'All downloaded'}" ${pl.tracks.length ? '' : 'disabled'}>${todo ? ICON.download : ICON.check}</button>` : '<span class="circle-btn ghost"></span>'}
      </div></div>
    <div class="list numbered">${pl.tracks.length ? pl.tracks.map((t, i) => itemRow(t, 'pl', i, { extra: eps ? dlButton(t.id, 'pl', i) : '' })).join('')
      : `<div class="empty">${eps ? 'Tap the heart next to any episode, or “Save Episode” in its ⋯ menu, to keep it here.' : 'Tap the heart next to any song or recitation to keep it here.'}</div>`}</div>`;
}
function renderPlaylist() {
  const pl = getPlaylist();
  if (!pl) { state.openPlaylist = null; return renderLibrary(); }
  if (pl.liked) return renderLikedList(pl);
  lists.pl = pl.tracks;
  main.innerHTML = `
    <div class="header"><button class="round" data-act="back" aria-label="Back">${ICON.back}</button><div style="font-size:11px;font-weight:600;letter-spacing:4px">PLAYLIST</div>
      <button class="round" data-act="pl-delete" aria-label="Delete playlist">${ICON.trash}</button></div>
    <div class="show-head">${plCover(pl, 'pl-big')}<div style="min-width:0"><div class="show-title">${esc(pl.name)}</div>
      <div class="item-sub" style="margin-top:6px">${pl.tracks.length} items</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn btn-gold" data-act="pl-play" ${pl.tracks.length ? '' : 'disabled'}>${ICON.play} Play</button>
      <button class="btn" data-act="pl-shuffle" ${pl.tracks.length ? '' : 'disabled'}>${ICON.shuffle} Shuffle</button>
      <button class="btn" data-act="pl-rename">${ICON.edit} Rename</button></div></div></div>
    <div class="list" style="margin-top:16px">${pl.tracks.length ? pl.tracks.map((t, i) => (t.kind === 'radio' ? stationRow(t, 'pl', i) : itemRow(t, 'pl', i, { menu: false })).replace(/<\/div>$/, `<button class="icon-btn" data-act="pl-remove" data-i="${i}" aria-label="Remove from playlist">${ICON.close}</button></div>`)).join('')
      : '<div class="empty">Empty for now. Tap ⋯ next to a song, episode or station and choose “Add to playlist”.</div>'}</div>`;
}

/* ---------- Islamic section: Quran by surah & reciter, adhkar, Friday ---------- */
const FEATURED_RECITERS = /alafas|abdulbasit|husar|minshaw|meaqli|sudaes|shuraim|ghamd|ajmy|yasser al-dosari|shatri|qatami|abbad|idrees|rifai|ayyub|jibreel|albanna/i;
const pad3 = (n) => String(n).padStart(3, '0');
async function quranReciters() {
  const c = load('reciters', null);
  if (c && Date.now() - c.at < 7 * 864e5) return c.list;
  const d = await getJSON('https://mp3quran.net/api/v3/reciters?language=eng');
  const list = (d.reciters || []).map((r) => {
    // prefer the complete Hafs 'an 'Asim murattal recording
    const ms = (r.moshaf || []).filter((m) => m.surah_total >= 114);
    const m = ms.find((x) => /hafs/i.test(x.name) && /murattal/i.test(x.name)) || ms.find((x) => /hafs/i.test(x.name)) || ms[0] || (r.moshaf || [])[0];
    return m ? { id: r.id, name: r.name.replace(/\s+/g, ' ').trim(), server: m.server, style: m.name, surahs: String(m.surah_list || '').split(',').map(Number).filter(Boolean) } : null;
  }).filter(Boolean).sort((a, b) => (FEATURED_RECITERS.test(b.name) - FEATURED_RECITERS.test(a.name)) || a.name.localeCompare(b.name));
  save('reciters', { at: Date.now(), list });
  return list;
}
async function surahList() {
  const c = load('surahs', null);
  if (c && c.length === 114) return c;
  const d = await getJSON('https://api.alquran.cloud/v1/surah');
  const list = d.data.map((s) => ({ n: s.number, en: s.englishName, meaning: s.englishNameTranslation, ar: s.name, ayahs: s.numberOfAyahs, type: s.revelationType }));
  save('surahs', list);
  return list;
}
const surahTrack = (s, rec) => ({
  id: `quran-${rec.id}-${s.n}`, kind: 'quran', title: `${s.n}. ${s.en}`, artist: rec.name, art: 'assets/music-quran.jpg',
  src: rec.server + pad3(s.n) + '.mp3', surah: s.n, arName: s.ar, ayahs: s.ayahs, revelation: s.type, meaning: s.meaning, preview: false,
});
async function surahText(n) {
  const key = 'qtext:' + n;
  if (cache.has(key)) return cache.get(key);
  const d = await getJSON(`https://api.alquran.cloud/v1/surah/${n}/editions/quran-uthmani,en.sahih`);
  const ar = d.data[0].ayahs, en = d.data[1].ayahs;
  const out = ar.map((a, i) => ({ k: a.numberInSurah, ar: a.text, en: en[i]?.text || '' }));
  cache.set(key, out);
  return out;
}

// Well-known adhkar from Hisn al-Muslim (Fortress of the Muslim). Quranic ones load their exact text from the Quran service.
const ADHKAR = [
  { q: '2:255', n: 1, t: 'Ayat al-Kursi', when: 'both', src: 'Al-Baqarah 2:255 · An-Nasa’i' },
  { q: '112', n: 3, t: 'Surah Al-Ikhlas', when: 'both', src: 'Abu Dawud, At-Tirmidhi' },
  { q: '113', n: 3, t: 'Surah Al-Falaq', when: 'both', src: 'Abu Dawud, At-Tirmidhi' },
  { q: '114', n: 3, t: 'Surah An-Nas', when: 'both', src: 'Abu Dawud, At-Tirmidhi' },
  { when: 'morning', n: 1, src: 'Muslim',
    ar: 'أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ، رَبِّ أَسْأَلُكَ خَيْرَ مَا فِي هَٰذَا الْيَوْمِ وَخَيْرَ مَا بَعْدَهُ، وَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِي هَٰذَا الْيَوْمِ وَشَرِّ مَا بَعْدَهُ، رَبِّ أَعُوذُ بِكَ مِنَ الْكَسَلِ وَسُوءِ الْكِبَرِ، رَبِّ أَعُوذُ بِكَ مِنْ عَذَابٍ فِي النَّارِ وَعَذَابٍ فِي الْقَبْرِ',
    en: 'We have entered the morning and all sovereignty belongs to Allah. Praise is for Allah. None has the right to be worshipped but Allah alone, without partner. His is the dominion and His is the praise, and He is over all things capable. My Lord, I ask You for the good of this day and the good after it, and I seek refuge in You from the evil of this day and the evil after it. My Lord, I seek refuge in You from laziness and the misery of old age. My Lord, I seek refuge in You from punishment in the Fire and punishment in the grave.' },
  { when: 'evening', n: 1, src: 'Muslim',
    ar: 'أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ، رَبِّ أَسْأَلُكَ خَيْرَ مَا فِي هَٰذِهِ اللَّيْلَةِ وَخَيْرَ مَا بَعْدَهَا، وَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِي هَٰذِهِ اللَّيْلَةِ وَشَرِّ مَا بَعْدَهَا، رَبِّ أَعُوذُ بِكَ مِنَ الْكَسَلِ وَسُوءِ الْكِبَرِ، رَبِّ أَعُوذُ بِكَ مِنْ عَذَابٍ فِي النَّارِ وَعَذَابٍ فِي الْقَبْرِ',
    en: 'We have entered the evening and all sovereignty belongs to Allah. Praise is for Allah. None has the right to be worshipped but Allah alone, without partner. His is the dominion and His is the praise, and He is over all things capable. My Lord, I ask You for the good of this night and the good after it, and I seek refuge in You from the evil of this night and the evil after it. My Lord, I seek refuge in You from laziness and the misery of old age. My Lord, I seek refuge in You from punishment in the Fire and punishment in the grave.' },
  { when: 'morning', n: 1, src: 'At-Tirmidhi',
    ar: 'اللَّهُمَّ بِكَ أَصْبَحْنَا، وَبِكَ أَمْسَيْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ النُّشُورُ',
    en: 'O Allah, by You we enter the morning and by You we enter the evening, by You we live and by You we die, and to You is the resurrection.' },
  { when: 'evening', n: 1, src: 'At-Tirmidhi',
    ar: 'اللَّهُمَّ بِكَ أَمْسَيْنَا، وَبِكَ أَصْبَحْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ الْمَصِيرُ',
    en: 'O Allah, by You we enter the evening and by You we enter the morning, by You we live and by You we die, and to You is the final return.' },
  { when: 'both', n: 1, src: 'Al-Bukhari · Sayyid al-Istighfar',
    ar: 'اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَٰهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَىٰ عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ، وَأَبُوءُ بِذَنْبِي فَاغْفِرْ لِي، فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ',
    en: 'O Allah, You are my Lord; none has the right to be worshipped but You. You created me and I am Your servant, and I keep Your covenant and promise as best I can. I seek refuge in You from the evil I have done. I acknowledge Your favour upon me and I acknowledge my sin, so forgive me, for none forgives sins but You.' },
  { when: 'both', n: 3, src: 'Abu Dawud, At-Tirmidhi',
    ar: 'بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ، وَهُوَ السَّمِيعُ الْعَلِيمُ',
    en: 'In the name of Allah, with whose name nothing on earth or in heaven can cause harm, and He is the All-Hearing, the All-Knowing.' },
  { when: 'both', n: 3, src: 'Abu Dawud, At-Tirmidhi',
    ar: 'رَضِيتُ بِاللَّهِ رَبًّا، وَبِالْإِسْلَامِ دِينًا، وَبِمُحَمَّدٍ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ نَبِيًّا',
    en: 'I am pleased with Allah as my Lord, with Islam as my religion, and with Muhammad ﷺ as my Prophet.' },
  { when: 'both', n: 7, src: 'Abu Dawud',
    ar: 'حَسْبِيَ اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ، عَلَيْهِ تَوَكَّلْتُ، وَهُوَ رَبُّ الْعَرْشِ الْعَظِيمِ',
    en: 'Allah is sufficient for me. None has the right to be worshipped but Him. In Him I place my trust, and He is the Lord of the Mighty Throne.' },
  { when: 'both', n: 1, src: 'Al-Hakim, An-Nasa’i',
    ar: 'يَا حَيُّ يَا قَيُّومُ، بِرَحْمَتِكَ أَسْتَغِيثُ، أَصْلِحْ لِي شَأْنِي كُلَّهُ، وَلَا تَكِلْنِي إِلَىٰ نَفْسِي طَرْفَةَ عَيْنٍ',
    en: 'O Ever-Living, O Sustainer, by Your mercy I seek help. Set right all my affairs and do not leave me to myself even for the blink of an eye.' },
  { when: 'evening', n: 3, src: 'Muslim',
    ar: 'أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ',
    en: 'I seek refuge in the perfect words of Allah from the evil of what He has created.' },
  { when: 'both', n: 100, src: 'Muslim',
    ar: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ',
    en: 'Glory be to Allah and praise be to Him.' },
];
const SALAWAT = { ar: 'اللَّهُمَّ صَلِّ عَلَىٰ مُحَمَّدٍ وَعَلَىٰ آلِ مُحَمَّدٍ، كَمَا صَلَّيْتَ عَلَىٰ إِبْرَاهِيمَ وَعَلَىٰ آلِ إِبْرَاهِيمَ، إِنَّكَ حَمِيدٌ مَجِيدٌ', en: 'O Allah, send prayers upon Muhammad and the family of Muhammad, as You sent prayers upon Ibrahim and the family of Ibrahim. You are Praiseworthy, Glorious.', src: 'Al-Bukhari' };

async function quranicDhikr(q) {
  const key = 'qd:' + q;
  if (cache.has(key)) return cache.get(key);
  let ar, en;
  if (q.includes(':')) {
    const d = await getJSON(`https://api.alquran.cloud/v1/ayah/${q}/editions/quran-uthmani,en.sahih`);
    ar = d.data[0].text; en = d.data[1].text;
  } else {
    const t = await surahText(+q);
    ar = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ ' + t.map((a, i) => (i === 0 ? a.ar.replace(/^بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ\s*/, '') : a.ar) + ` ﴿${a.k}﴾`).join(' ');
    en = t.map((a) => a.en).join(' ');
  }
  const out = { ar, en };
  cache.set(key, out);
  return out;
}
const counts = () => { const c = load('dhikrCounts', {}); return c.day === todayKey() ? c : { day: todayKey() }; };

const ISLAM_TILES = [
  { key: 'quran', label: 'Quran', sub: 'By surah and reciter', ar: 'القرآن الكريم', img: 'assets/music-quran.jpg', go: 'islam/quran' },
  { key: 'morning', label: 'Morning adhkar', sub: 'After Fajr', ar: 'أذكار الصباح', img: 'assets/cat-dua.jpg', go: 'islam/morning' },
  { key: 'evening', label: 'Evening adhkar', sub: 'After Asr', ar: 'أذكار المساء', img: 'assets/cat-prophets.jpg', go: 'islam/evening' },
  { key: 'lectures', label: 'Islamic lectures', sub: 'Talks and series', ar: 'محاضرات', img: 'assets/cat-reminders.jpg', pod: 'lectures' },
  { key: 'prophets', label: 'Stories of the Prophets', sub: 'Seerah and history', ar: 'قصص الأنبياء', img: 'assets/cat-prophets.jpg', pod: 'prophets' },
  { key: 'dua', label: 'Daily duas', sub: 'Dua and dhikr audio', ar: 'أدعية', img: 'assets/cat-dua.jpg', pod: 'dua' },
  { key: 'khutba', label: 'Jumaa Khutba', sub: 'English & Amharic, audio and video', ar: 'خطبة الجمعة', img: 'assets/cat-lectures.jpg', go: 'khutba' },
  { key: 'friday', label: 'Friday reminders', sub: 'Al-Kahf, salawat, khutbah', ar: 'الجمعة', img: 'assets/cat-quran.jpg', go: 'islam/friday' },
  { key: 'ramadan', label: 'Ramadan collection', sub: 'Series and reminders', ar: 'رمضان', img: 'assets/cat-reminders.jpg', pod: 'ramadan' },
];
function islamTile(t) {
  return `<button class="itile" ${t.go ? `data-act="goto" data-view="${t.go}"` : `data-act="pod-sub" data-key="${t.pod}"`}>
    <img src="${t.img}" alt="" loading="lazy"><span class="itile-text"><span class="itile-ar" lang="ar" dir="rtl">${t.ar}</span>
    <span class="itile-title">${esc(t.label)}</span><span class="itile-sub">${esc(t.sub)}</span></span></button>`;
}
function renderIslam() {
  const sub = state.islamSub;
  if (sub === 'quran') return renderQuran();
  if (sub === 'morning' || sub === 'evening') return renderAdhkar(sub);
  if (sub === 'friday') return renderFriday();
  const isFri = new Date().getDay() === 5;
  const hr = new Date().getHours();
  const suggest = hr >= 4 && hr < 12 ? ISLAM_TILES[1] : hr >= 15 && hr < 22 ? ISLAM_TILES[2] : null;
  main.innerHTML = `
    <div class="header"><button class="round" data-act="back" aria-label="Back">${ICON.back}</button><h1 class="h-wide" style="flex:1">Islamic</h1></div>
    <div class="islam-hero"><div class="islam-hero-ar" lang="ar" dir="rtl">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div><div class="islam-hero-sub">Quran, adhkar, lectures and reminders</div></div>
    ${isFri ? `<button class="fri-banner" data-act="goto" data-view="islam/friday"><b>Jumu’ah Mubarak</b><span>Read Surah Al-Kahf and send salawat today</span>${ICON.chev}</button>` : ''}
    ${suggest ? `<button class="fri-banner soft" data-act="goto" data-view="${suggest.go}"><b>${esc(suggest.label)}</b><span>A good time for them now</span>${ICON.chev}</button>` : ''}
    <div class="itiles">${ISLAM_TILES.map(islamTile).join('')}</div>`;
}
async function renderQuran() {
  main.innerHTML = `
    <div class="header"><button class="round" data-act="back" aria-label="Back">${ICON.back}</button><h1 class="h-wide" style="flex:1">Quran</h1></div>
    <label class="field-label" for="reciter" style="margin-top:16px">Reciter</label>
    <select id="reciter" class="select" aria-label="Choose a reciter"><option>Loading reciters…</option></select>
    <div class="chips" id="recChips"></div>
    <label class="search">${ICON.search}<input id="surahSearch" type="search" placeholder="Search surah by name or number" aria-label="Search surahs"></label>
    <div id="surahs">${skeletonList(10)}</div>`;
  let recs, surahs;
  try { [recs, surahs] = await Promise.all([quranReciters(), surahList()]); }
  catch { if ($('#surahs')) $('#surahs').innerHTML = errorBox('The Quran needs an internet connection the first time.'); return; }
  if (!$('#surahs')) return;
  let rec = recs.find((r) => r.id === load('reciter', null)) || recs.find((r) => /alafas/i.test(r.name)) || recs[0];
  const sel = $('#reciter');
  sel.innerHTML = recs.map((r) => `<option value="${r.id}" ${r.id === rec.id ? 'selected' : ''}>${esc(r.name)}</option>`).join('');
  const chips = () => { $('#recChips').innerHTML = recs.filter((r) => FEATURED_RECITERS.test(r.name)).slice(0, 12).map((r) => `<button class="chip ${r.id === rec.id ? 'active' : ''}" data-rec="${r.id}">${esc(r.name)}</button>`).join(''); };
  const draw = () => {
    const q = ($('#surahSearch').value || '').trim().toLowerCase();
    const have = new Set(rec.surahs);
    const list = surahs.filter((s) => (!have.size || have.has(s.n)) && (!q || String(s.n) === q || s.en.toLowerCase().includes(q) || s.meaning.toLowerCase().includes(q) || s.ar.includes(q)));
    lists.surahs = list.map((s) => surahTrack(s, rec));
    $('#surahs').innerHTML = `<h2 class="eyebrow">${esc(rec.name)} · ${list.length} surahs</h2><div class="list">${list.map((s, i) => `<div class="item surah ${current()?.id === lists.surahs[i].id ? 'playing' : ''}" data-track-id="${esc(lists.surahs[i].id)}">
      <button class="item" style="min-height:0;padding:0;flex:1;min-width:0;width:auto" data-act="play" data-list="surahs" data-i="${i}">
        <span class="snum">${s.n}</span><span class="item-text"><span class="item-title" style="display:block">${esc(s.en)}</span><span class="item-sub" style="display:block">${esc(s.meaning)} · ${s.ayahs} verses · ${s.type}</span></span>
        <span class="sar" lang="ar" dir="rtl">${esc(s.ar)}</span></button>
      <button class="icon-btn more-btn" data-act="menu" data-list="surahs" data-i="${i}" aria-label="More for ${esc(s.en)}">${ICON.more}</button></div>`).join('')}</div>`;
  };
  const pick = (id) => { rec = recs.find((r) => r.id === +id) || rec; save('reciter', rec.id); sel.value = rec.id; chips(); draw(); };
  chips(); draw();
  sel.addEventListener('change', () => pick(sel.value));
  $('#recChips').addEventListener('click', (e) => { const b = e.target.closest('[data-rec]'); if (b) pick(b.dataset.rec); });
  $('#surahSearch').addEventListener('input', debounce(draw, 150));
}
async function renderAdhkar(when) {
  const c = counts();
  const items = ADHKAR.filter((a) => a.when === 'both' || a.when === when);
  main.innerHTML = `
    <div class="header"><button class="round" data-act="back" aria-label="Back">${ICON.back}</button><h1 class="h-wide" style="flex:1">${when === 'morning' ? 'Morning' : 'Evening'} adhkar</h1></div>
    <div class="islam-hero small"><div class="islam-hero-ar" lang="ar" dir="rtl">${when === 'morning' ? 'أذكار الصباح' : 'أذكار المساء'}</div>
      <div class="islam-hero-sub">${when === 'morning' ? 'Said after Fajr until sunrise' : 'Said after Asr until Maghrib'} · tap a card to count</div></div>
    <div class="dhikr-list">${items.map((a, i) => {
      const id = when + '-' + i, done = c[id] || 0;
      return `<button class="dhikr ${done >= a.n ? 'done' : ''}" data-act="dhikr" data-id="${id}" data-n="${a.n}" ${a.q ? `data-q="${a.q}"` : ''}>
        ${a.t ? `<span class="dhikr-t">${esc(a.t)}</span>` : ''}
        <span class="dhikr-ar" lang="ar" dir="rtl">${a.ar ? esc(a.ar) : '…'}</span>
        <span class="dhikr-en">${a.en ? esc(a.en) : ''}</span>
        <span class="dhikr-foot"><span class="dhikr-src">${esc(a.src)}</span><span class="dhikr-count"><b>${Math.min(done, a.n)}</b> / ${a.n}</span></span></button>`;
    }).join('')}</div>
    <button class="btn" style="margin-top:14px" data-act="dhikr-reset" data-when="${when}">Reset counts</button>
    <button class="btn btn-solid" style="margin:14px 0 0 8px" data-act="pod-sub" data-key="dua">${ICON.play} Listen to dua & dhikr</button>
    <p class="empty">Text from Hisn al-Muslim (Fortress of the Muslim). Quranic passages load from the Quran text service.</p>`;
  for (const el of $$('[data-q]')) {
    quranicDhikr(el.dataset.q).then((d) => {
      el.querySelector('.dhikr-ar').textContent = d.ar;
      el.querySelector('.dhikr-en').textContent = d.en.length > 420 ? d.en.slice(0, 400).replace(/\s\S*$/, '') + '…' : d.en;
    }).catch(() => { el.querySelector('.dhikr-ar').textContent = 'Needs an internet connection to load.'; });
  }
}
async function renderFriday() {
  const c = counts();
  let recs = null, surahs = null;
  main.innerHTML = `
    <div class="header"><button class="round" data-act="back" aria-label="Back">${ICON.back}</button><h1 class="h-wide" style="flex:1">Friday</h1></div>
    <div class="islam-hero small"><div class="islam-hero-ar" lang="ar" dir="rtl">جُمُعَة مُبَارَكَة</div><div class="islam-hero-sub">Sunnahs of Jumu’ah</div></div>
    <button class="fri-banner" id="kahfBtn" data-act="kahf"><b>Listen to Surah Al-Kahf</b><span>Surah 18 · 110 verses</span>${ICON.play}</button>
    <button class="dhikr ${(c.salawat || 0) >= 100 ? 'done' : ''}" data-act="dhikr" data-id="salawat" data-n="100">
      <span class="dhikr-t">Salawat on the Prophet ﷺ</span><span class="dhikr-ar" lang="ar" dir="rtl">${esc(SALAWAT.ar)}</span>
      <span class="dhikr-en">${esc(SALAWAT.en)}</span><span class="dhikr-foot"><span class="dhikr-src">${SALAWAT.src}</span><span class="dhikr-count"><b>${Math.min(c.salawat || 0, 100)}</b> / 100</span></span></button>
    <div class="panel" style="margin-top:12px"><div class="eyebrow" style="margin-top:0">Friday reminders</div>
      <ul class="fri-list"><li>Take a bath (ghusl), wear clean clothes and perfume, and go early to Jumu’ah.</li>
      <li>Read or listen to Surah Al-Kahf.</li><li>Send many salawat on the Prophet ﷺ.</li>
      <li>Make plenty of dua, especially in the last hour before Maghrib.</li></ul></div>
    ${section('Khutbah & Friday talks')}<div id="khutbah">${skeletonList(4)}</div>`;
  const kc = POD_CATS.find((x) => x.key === 'khutbah');
  searchPodcastsMany(kc.terms, kc.keep).then((shows) => {
    if (!$('#khutbah')) return;
    lists.shows = shows;
    $('#khutbah').innerHTML = shows.length ? `<div class="list">${shows.slice(0, 15).map((s, i) => showRow(s, 'shows', i)).join('')}</div>` : '<div class="empty">No khutbah podcasts found.</div>';
  }).catch(() => { if ($('#khutbah')) $('#khutbah').innerHTML = errorBox('Needs an internet connection.'); });
}
async function playKahf() {
  try {
    const [recs, surahs] = await Promise.all([quranReciters(), surahList()]);
    const rec = recs.find((r) => r.id === load('reciter', null)) || recs.find((r) => /alafas/i.test(r.name)) || recs[0];
    setQueue([surahTrack(surahs[17], rec)], 0);
    go('now');
  } catch { toast('Needs an internet connection'); }
}

function contextFor(name = '') {
  if (name === 'liked') return 'Liked Songs';
  if (name === 'mix') return 'Daily Mix';
  if (name === 'popular') return 'Popular songs';
  if (name.startsWith('g-')) return GENRES.find((g) => 'g-' + g.key === name)?.label || 'Music';
  if (name === 'eps' || name === 'allEps') return state.podShow?.title || 'Podcast';
  if (name === 'newEps') return 'New episodes';
  if (name === 'radio' || name === 'homeRadio' || name === 'favStations' || name === 'sRadio') return 'Live Radio';
  if (name === 'surahs') return 'Quran';
  if (name === 'pl') return state.playlists.find((p) => p.id === state.openPlaylist)?.name || 'Playlist';
  if (name === 'history') return 'Recently played';
  if (name === 'search' || name === 'sSongs') return 'Search';
  if (name === 'files') return 'My files';
  if (name === 'downloads') return 'Downloads';
  if (name === 'progress') return 'Continue listening';
  return APP_NAME;
}

/* ----- Search everything ----- */
function renderSearch() {
  main.innerHTML = `
    <div class="header"><h1 class="h-wide">Search</h1></div>
    <label class="search">${ICON.search}<input id="allSearch" type="search" placeholder="Podcasts, lectures, stations" value="${esc(state.searchQuery)}" aria-label="Search everything" autofocus></label>
    <div class="chips">${['Quran recitation', 'Khutbah', 'Mufti Menk', 'Tafsir', 'Seerah', 'Sheger FM'].map((x) => `<button class="chip" data-act="search-try">${x}</button>`).join('')}</div>
    <div id="allResults"></div>`;
  const run = debounce(async (q) => {
    state.searchQuery = q;
    const box = $('#allResults');
    if (!box) return;
    if (!q.trim()) { box.innerHTML = '<div class="empty">Search podcasts, lectures and live radio at once.</div>'; return; }
    box.innerHTML = `<div class="eyebrow">Searching…</div>${skeletonList(5)}`;
    const [songs, pods, radio] = await Promise.allSettled([Promise.resolve([]), searchPodcasts(q, 10), radioMany([{ name: q }])]);
    if (state.searchQuery !== q || !$('#allResults')) return;
    const S = (songs.value || []).slice(0, 12), Pd = pods.value || [], Rd = (radio.value || []).slice(0, 8);
    lists.sSongs = S; lists.shows = Pd; lists.sRadio = Rd;
    box.innerHTML = (Pd.length ? `${section('Podcasts')}<div class="list">${Pd.map((x, i) => showRow(x, 'shows', i)).join('')}</div>` : '') + (S.length ? `${section('Nasheeds')}<div class="list">${S.map((t, i) => itemRow(t, 'sSongs', i)).join('')}</div>` : '')
      + (Rd.length ? `${section('Live radio')}<div class="list">${Rd.map((x, i) => stationRow(x, 'sRadio', i)).join('')}</div>` : '')
      || (songs.status === 'rejected' && pods.status === 'rejected' ? errorBox('Search needs an internet connection.') : '<div class="empty">Nothing found. Try another spelling.</div>');
  }, 350);
  const input = $('#allSearch');
  input.addEventListener('input', (e) => run(e.target.value));
  run(state.searchQuery);
  setTimeout(() => input.focus(), 50);
}

/* ----- My Library ----- */
const plTile = (pl) => `<button class="tile pl-tile" data-act="pl-open" data-id="${pl.id}">${plCover(pl)}<div class="tile-body"><div class="tile-title">${esc(pl.name)}</div><div class="tile-sub">${pl.tracks.length} items</div></div></button>`;
function renderLibrary() {
  if (state.openPlaylist) return renderPlaylist();
  if (state.fileGroup) return renderFileGroup();
  if (state.dlGroup) { const dls0 = [...state.downloads.values()]; lists.downloads = dls0.map((d) => d.track); downloadShowsBlock(); return renderDownloadGroup(); }
  const prog = Object.entries(state.progress).sort((a, b) => b[1].at - a[1].at);
  lists.progress = prog.map(([, p]) => p.track);
  const dls = [...state.downloads.values()].sort((a, b) => (b.added || 0) - (a.added || 0));
  lists.downloads = dls.map((d) => d.track);
  const total = dls.reduce((a, d) => a + (d.size || 0), 0);
  lists.files = [...state.files];
  main.innerHTML = `
    <div class="header"><h1 class="h-wide">My library</h1>
      <button class="round" data-act="add-files" aria-label="Add files from this device">${ICON.plus}</button></div>
    <div class="liked-row">
      <button class="liked-tile" data-act="pl-open" data-id="liked-eps">${likedCover('episodes')}<span><b>Liked Episodes</b><small>${likedEpisodes().length} episode${likedEpisodes().length === 1 ? '' : 's'}</small></span></button>
    </div>
    ${myFilesBlock()}
    <div class="sec-head"><h2 class="eyebrow">My playlists</h2><button class="more" data-act="pl-new">${ICON.plus} New playlist</button></div>
    ${state.playlists.length ? `<div class="row">${state.playlists.map(plTile).join('')}</div>` : '<div class="empty">Make collections of recitations, episodes and stations. Tap ⋯ next to anything, or “Add to playlist” in the player.</div>'}
    ${state.history.length ? `${section('Recently played')}<div class="list">${(lists.history = state.history).slice(0, 8).map((t, i) => t.kind === 'radio' ? stationRow(t, 'history', i) : itemRow(t, 'history', i)).join('')}</div>` : ''}
    ${prog.length ? `${section('Continue listening')}<div class="list">${prog.slice(0, 10).map(([id, p], i) => itemRow({ ...p.track, title: p.track.title }, 'progress', i, { extra: `<span class="left">${fmt(p.d - p.t)} left</span>` })).join('')}</div>` : ''}
    ${section(`Downloaded episodes${dls.length ? ' · ' + mb(total) : ''}`)}
    ${dls.length ? downloadShowsBlock()
      : '<div class="empty">Tap the download arrow next to any episode to keep it on this device for listening without internet.</div>'}
`;
}
/* ---------- Google Drive: the same files on every device ----------
   Files go to a "Pulse Stream" folder in the person's own Drive. The app may only see files it created there
   (scope drive.file). pulse-library.json in that folder lists every file with its details, so other devices
   can show the library at once and fetch the audio when it's first played. */
const GDRIVE_CLIENT = '441493187588-0oas290ilsjjgcc5gm1nr1o2ko1ha1i1.apps.googleusercontent.com';
const GD = { token: '', exp: 0, folder: '', libId: '', busy: false, note: '', client: null };
const gdOn = () => !!load('gdrive', false);
{ const t = load('gdTok', null); if (t && t.exp > Date.now() + 60000) { GD.token = t.token; GD.exp = t.exp; } }
let gisLoad = null;
const loadGis = () => gisLoad || (gisLoad = new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'https://accounts.google.com/gsi/client'; sc.onload = () => res(window.google); sc.onerror = () => { gisLoad = null; rej(new Error('Couldn’t reach Google. Check your connection.')); }; document.head.appendChild(sc); }));
async function gdToken(interactive) {
  if (GD.token && Date.now() < GD.exp - 60000) return GD.token;
  if (!interactive) throw new Error('needs-tap');
  const g = await loadGis();
  return new Promise((res, rej) => {
    GD.client = g.accounts.oauth2.initTokenClient({ client_id: GDRIVE_CLIENT, scope: 'https://www.googleapis.com/auth/drive.file', prompt: gdOn() ? '' : 'consent', hint: load('gdUser', '') || undefined,
      callback: (r) => { if (r.error) return rej(new Error(r.error === 'access_denied' ? 'Google Drive wasn’t connected.' : 'Google sign-in didn’t finish.')); GD.token = r.access_token; GD.exp = Date.now() + (Number(r.expires_in) || 3600) * 1000; save('gdTok', { token: GD.token, exp: GD.exp });
        if (!load('gdUser', '')) fetch('https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)', { headers: { Authorization: 'Bearer ' + GD.token } }).then((x) => x.json()).then((d) => d.user?.emailAddress && save('gdUser', d.user.emailAddress)).catch(() => {}); save('gdrive', true); res(GD.token); },
      error_callback: (e) => rej(new Error(e?.type === 'popup_closed' ? 'Google sign-in was closed.' : 'Google sign-in was blocked. Allow pop-ups for this site.')) });
    GD.client.requestAccessToken();
  });
}
async function gfetch(url, opts = {}, raw = false) {
  const r = await fetch(url.startsWith('http') ? url : 'https://www.googleapis.com' + url, { ...opts, headers: { Authorization: 'Bearer ' + GD.token, ...(opts.headers || {}) } });
  if (r.status === 401) { GD.token = ''; save('gdTok', null); throw new Error('needs-tap'); }
  if (!r.ok) throw new Error('Google Drive error ' + r.status);
  return raw ? r : (r.status === 204 ? null : r.json());
}
const gq = (q) => '/drive/v3/files?' + new URLSearchParams({ q, fields: 'files(id,name)', spaces: 'drive', pageSize: '10' });
async function gdFolder() {
  if (GD.folder) return GD.folder;
  const f = await gfetch(gq("name = 'Pulse Stream' and mimeType = 'application/vnd.google-apps.folder' and trashed = false"));
  GD.folder = f.files[0]?.id || (await gfetch('/drive/v3/files', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Pulse Stream', mimeType: 'application/vnd.google-apps.folder' }) })).id;
  return GD.folder;
}
async function gdReadLibrary() {
  const folder = await gdFolder();
  const f = await gfetch(gq(`name = 'pulse-library.json' and '${folder}' in parents and trashed = false`));
  GD.libId = f.files[0]?.id || '';
  if (!GD.libId) return { v: 1, files: {} };
  try { const lib = await (await gfetch(`/drive/v3/files/${GD.libId}?alt=media`, {}, true)).json(); return lib && lib.files ? lib : { v: 1, files: {} }; } catch { return { v: 1, files: {} }; }
}
async function gdWriteLibrary(lib) {
  const body = JSON.stringify(lib);
  if (GD.libId) { await gfetch(`/upload/drive/v3/files/${GD.libId}?uploadType=media`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body }); return; }
  GD.libId = (await gdUploadSmall(new Blob([body], { type: 'application/json' }), 'pulse-library.json')).id;
}
async function gdUploadSmall(blob, name) {
  const boundary = 'ps' + Math.random().toString(36).slice(2);
  const meta = JSON.stringify({ name, parents: [await gdFolder()] });
  const body = new Blob([`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${boundary}\r\nContent-Type: ${blob.type || 'application/octet-stream'}\r\n\r\n`, blob, `\r\n--${boundary}--`]);
  return gfetch('/upload/drive/v3/files?uploadType=multipart&fields=id', { method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${boundary}` }, body });
}
// Big files: resumable upload with progress.
async function gdUploadBig(blob, name, onProgress) {
  const start = await gfetch('/upload/drive/v3/files?uploadType=resumable&fields=id', { method: 'POST', headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': blob.type || 'audio/mpeg', 'X-Upload-Content-Length': String(blob.size) },
    body: JSON.stringify({ name, parents: [await gdFolder()] }) }, true);
  const loc = start.headers.get('Location'); if (!loc) throw new Error('Google Drive didn’t accept the upload');
  return new Promise((res, rej) => {
    const x = new XMLHttpRequest(); x.open('PUT', loc); x.setRequestHeader('Content-Type', blob.type || 'audio/mpeg');
    x.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
    x.onload = () => (x.status < 300 ? res(JSON.parse(x.responseText || '{}')) : rej(new Error('Upload failed ' + x.status)));
    x.onerror = () => rej(new Error('Upload stopped. Check your connection.'));
    x.send(blob);
  });
}
const metaOf = (r) => ({ title: r.title, artist: r.artist, album: r.album || '', track: r.track || 0, year: r.year || '', genre: r.genre || '', cat: r.cat || 'music', duration: r.duration || 0,
  fileName: r.fileName || '', catManual: !!r.catManual, edited: !!r.edited, added: r.added || Date.now(), updated: r.updated || r.added || Date.now() });
function gdSetNote(t) { GD.note = t; const n = $('#gdNote'); if (n) n.textContent = t; }
let gdTimer = null;
function gdriveSoon() { if (!gdOn() || !GD.token) return; clearTimeout(gdTimer); gdTimer = setTimeout(() => gdriveSync(false).catch(() => {}), 2500); }
async function gdriveSync(interactive = true) {
  if (GD.busy) return;
  if (load('gdriveWifi', true) && navigator.connection?.type === 'cellular' && interactive !== 'force') { toast('Waiting for Wi-Fi to sync (change this in the ⋯ next to Google Drive)'); return; }
  GD.busy = true;
  try {
    await gdToken(!!interactive);
    gdSetNote('Syncing with Google Drive…'); if (state.view === 'library') renderLibrary();
    const lib = await gdReadLibrary();
    const recs = await DB.all().catch(() => []);
    const byId = new Map(recs.map((r) => [r.id, r]));
    // 0. files removed on this device while Drive wasn't reachable
    const pend = load('gdriveDeletes', []);
    for (const d of pend) { await gfetch(`/drive/v3/files/${d.driveId}`, { method: 'DELETE' }).catch(() => {}); if (d.coverId) await gfetch(`/drive/v3/files/${d.coverId}`, { method: 'DELETE' }).catch(() => {}); lib.files[d.id] = { deleted: true, updated: Date.now() }; }
    if (pend.length) save('gdriveDeletes', []);
    // 1. files removed on another device
    let removed = 0;
    for (const [id, e] of Object.entries(lib.files)) if (e.deleted && byId.has(id)) { await DB.del(id).catch(() => {}); byId.delete(id); removed++; }
    // 2. new or changed files from this device go up
    const dup = new Set(fileDuplicates().map((f) => f.id));
    const up = recs.filter((r) => r.blob && byId.has(r.id) && !dup.has(r.id) && (!lib.files[r.id] || lib.files[r.id].deleted));
    let n = 0;
    for (const r of up) {
      n++;
      gdSetNote(`Uploading ${n} of ${up.length} · ${r.title}`);
      const name = r.fileName || (r.title + '.mp3');
      const aud = await gdUploadBig(r.blob, name, (p) => gdSetNote(`Uploading ${n} of ${up.length} · ${r.title} · ${Math.round(p * 100)}%`));
      let coverId = '';
      if (r.coverBlob) { try { coverId = (await gdUploadSmall(r.coverBlob, name.replace(/\.[^.]+$/, '') + ' cover.jpg')).id; } catch { /* no cover then */ } }
      lib.files[r.id] = { ...metaOf(r), driveId: aud.id, coverId, coverUrl: r.coverUrl || '', size: r.blob.size, type: r.blob.type || 'audio/mpeg' };
      await DB.put({ ...r, driveId: aud.id, coverId }).catch(() => {});
      if (n % 5 === 0) await gdWriteLibrary(lib);
    }
    for (const r of recs) { const e = lib.files[r.id]; if (e && !e.deleted && (r.updated || 0) > (e.updated || 0)) Object.assign(e, metaOf(r)); }
    // 3. files from other devices come down as entries (audio fetched when first played)
    let added = 0;
    for (const [id, e] of Object.entries(lib.files)) {
      if (e.deleted) continue;
      const have = byId.get(id);
      if (!have) {
        let coverBlob = null;
        if (e.coverId) { try { coverBlob = await (await gfetch(`/drive/v3/files/${e.coverId}?alt=media`, {}, true)).blob(); } catch { /* skip */ } }
        await DB.put({ id, ...e, blob: null, coverBlob, coverUrl: e.coverUrl || '', scanned: SCAN_V }).catch(() => {});
        added++;
      } else if ((e.updated || 0) > (have.updated || 0) && have.edited !== true) {
        await DB.put({ ...have, ...e, blob: have.blob, coverBlob: have.coverBlob }).catch(() => {});
      }
    }
    await gdWriteLibrary(lib);
    save('gdriveLast', Date.now());
    if (added || up.length || removed) await loadSavedFiles();
    gdSetNote('');
    if (up.length || added) toast(`Google Drive synced${up.length ? ` · ${up.length} uploaded` : ''}${added ? ` · ${added} from your other devices` : ''}`);
  } catch (e) {
    gdSetNote('');
    if (e.message !== 'needs-tap') toast(e.message || 'Google Drive sync didn’t finish');
  } finally { GD.busy = false; if (state.view === 'library' && !state.fileGroup && !state.openPlaylist) renderLibrary(); }
}
async function gdriveFetchFile(t) {
  await gdToken(true);
  toast('Getting it from Google Drive…');
  const r = await gfetch(`/drive/v3/files/${t.driveId}?alt=media`, {}, true);
  const blob = await r.blob();
  const rec = await DB.get(t.id);
  const upd = { ...(rec || {}), id: t.id, blob };
  await DB.put(upd);
  const nt = { ...fileTrack(upd) };
  const i = state.files.findIndex((f) => f.id === t.id); if (i >= 0) state.files[i] = nt;
  return nt;
}
async function removeMyFiles(ids) {
  const set = new Set(ids);
  const gone = state.files.filter((f) => set.has(f.id));
  await Promise.all(ids.map((id) => DB.del(id).catch(() => {})));
  gone.forEach((f) => { if (f.src) URL.revokeObjectURL(f.src); if (f.art?.startsWith('blob:')) URL.revokeObjectURL(f.art); });
  state.files = state.files.filter((f) => !set.has(f.id));
  if (gdOn() && GD.token && gone.some((f) => f.driveId)) {   // remove from Drive too, and tell other devices
    try {
      const lib = await gdReadLibrary();
      for (const f of gone) {
        if (f.driveId) await gfetch(`/drive/v3/files/${f.driveId}`, { method: 'DELETE' }).catch(() => {});
        if (f.coverId) await gfetch(`/drive/v3/files/${f.coverId}`, { method: 'DELETE' }).catch(() => {});
        lib.files[f.id] = { deleted: true, updated: Date.now() };
      }
      await gdWriteLibrary(lib);
    } catch { /* next sync tidies up */ }
  } else if (gone.some((f) => f.driveId)) {
    const pend = load('gdriveDeletes', []); save('gdriveDeletes', [...pend, ...gone.filter((f) => f.driveId).map((f) => ({ id: f.id, driveId: f.driveId, coverId: f.coverId }))]);
  }
}
function gdriveBar() {
  const last = load('gdriveLast', 0);
  if (!gdOn()) return `<button class="gd-bar" data-act="gd-connect">${ICON.cloud}<span><b>Same files on all your screens</b><small>Connect Google Drive · free, private to you</small></span>${ICON.chev}</button>`;
  return `<div class="gd-bar on">${ICON.cloud}<span><b>Google Drive</b><small id="gdNote">${esc(GD.note || (last ? (ago(last) === 'now' ? 'Synced just now' : 'Synced ' + ago(last) + ' ago') : 'Connected'))}</small></span>
    <button class="btn" data-act="gd-sync" ${GD.busy ? 'disabled' : ''}>Sync now</button><button class="icon-btn" data-act="gd-menu" aria-label="Google Drive options">${ICON.more}</button></div>`;
}

/* "On this phone": your own files as albums, artists, songs, lectures and Quran */
const coll = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
const byOrder = (a, b) => (a.track || 999) - (b.track || 999) || coll.compare(a.title, b.title);
// One speaker, many spellings: "Imam Anwar Al-Awlaki" = "Anwar al Awlaki"; "Shaykh"/"Sheikh"/"Dr." etc. ignored for matching.
const HONOR = /^(?:(?:imam|imaam|shaykh|shaikh|sheikh|sheik|sh|shk|dr|doctor|prof|ustadh|ustaz|ustadha|mufti|mawlana|maulana|moulana|molana|sayyid|syed|shaheed|shahid|hafiz|hafidh|qari|qaari|br|brother|sis|sister|the|al-?imam|al-?shaykh|al-?sheikh)\.?\s+)+/i;
const speakerKey = (n) => String(n || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/['’`ʿʾ]/g, '').replace(HONOR, '').replace(/\b(al|el|ul|ad|ar|as|at|an|ash|az)[\s-]+/g, 'al').replace(/[^a-z0-9\u0600-\u06ff\u1200-\u137f]+/g, '').replace(/^al/, '');
// "Al-Ma'thurat - Imam Shaheed Hasan Al-Banna" → speaker "Imam Shaheed Hasan Al-Banna", series "Al-Ma'thurat"
function splitSpeaker(artist, album) {
  const parts = String(artist || '').split(/\s+[-–—|]\s+/).map((x) => x.trim()).filter(Boolean);
  if (parts.length < 2) return { name: artist || '', series: album || '' };
  let i = parts.findIndex((x) => HONOR.test(x + ' '));
  if (i < 0) i = parts.length - 1;
  return { name: parts[i], series: album || parts.filter((_, k) => k !== i).join(' - ') };
}
// The same song or talk added more than once: same name and speaker, about the same length.
const fileDupKey = (f) => normT(f.title) + '|' + speakerKey(splitSpeaker(f.artist, f.album).name) + '|' + Math.round((f.duration || 0) / 4);
function fileDuplicates() {
  const best = new Map(), extra = [];
  const score = (f) => (f.art ? 4 : 0) + (f.album ? 2 : 0) + (f.track ? 1 : 0);
  state.files.forEach((f) => { const k = fileDupKey(f); const b = best.get(k); if (!b) best.set(k, f); else if (score(f) > score(b)) { extra.push(b); best.set(k, f); } else extra.push(f); });
  return extra;
}
function fileGroups(kind) {
  const dup = new Set(fileDuplicates().map((f) => f.id));
  const F = state.files.filter((f) => !dup.has(f.id)).filter((f) => kind === 'albums' || kind === 'artists' || kind === 'songs' ? f.cat === 'music' : kind === 'talks' ? f.cat === 'talk' : kind === 'podcasts' ? f.cat === 'podcast' : f.cat === 'quran');
  const map = new Map();
  const add = (key, name, sub, f) => { if (!map.has(key)) map.set(key, { key, name, sub, items: [], art: '' }); const g = map.get(key); g.items.push(f); if (!g.art && f.art) g.art = f.art; };
  F.forEach((f) => {
    const artist = f.artist || 'Unknown artist';
    if (kind === 'albums') add('al:' + (f.album || 'Singles · ' + artist).toLowerCase() + '|' + (f.album ? '' : artist.toLowerCase()), f.album || 'Singles', artist, f);
    else {   // artists, Quran reciters and speakers: merge spellings of the same person
      const sp = kind === 'artists' ? { name: artist, series: f.album } : splitSpeaker(f.artist, f.album);
      const k = speakerKey(sp.name) || 'unknown';
      add((kind === 'talks' || kind === 'podcasts' ? 'sp:' : 'ar:') + k, sp.name || (kind === 'talks' || kind === 'podcasts' ? 'Unknown speaker' : 'Unknown'), '', sp.series !== f.album ? { ...f, album: sp.series } : f);
      const g = map.get((kind === 'talks' || kind === 'podcasts' ? 'sp:' : 'ar:') + k); (g.names ||= []).push(sp.name);
    }
  });
  // Show each merged person under the spelling used most (the fuller one on a tie).
  map.forEach((g) => { const nm = (g.names || []).map((n) => String(n || '').trim()).filter((n) => /[\p{L}\p{N}]/u.test(n)); g.names = nm; if (!nm.length) g.name = g.name && /[\p{L}\p{N}]/u.test(g.name) ? g.name : (kind === 'talks' ? 'Unknown speaker' : 'Unknown'); if (nm.length) { const c = new Map(); g.names.forEach((n) => c.set(n, (c.get(n) || 0) + 1)); g.name = [...c.entries()].sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)[0][0]; } });
  return [...map.values()].map((g) => ({ ...g, items: g.items.sort(kind === 'talks' || kind === 'podcasts' ? (a, b) => coll.compare(a.album || '', b.album || '') || byOrder(a, b) : byOrder) })).sort((a, b) => coll.compare(a.name.replace(HONOR, ''), b.name.replace(HONOR, '')));
}
// Covers are rounded squares. Without a picture: a two-letter monogram on a colour gradient, with a small mark for the kind.
function monogram(name) {
  const w = String(name || '').replace(HONOR, '').replace(/\b(al|el|ul|ad|ar|as|ash|at|az)-/gi, '').split(/[\s-]+/).filter((x) => /[\p{L}\p{N}]/u.test(x));
  const first = (x) => [...(x || '')].find((c) => /[\p{L}\p{N}]/u.test(c)) || '';
  return ((first(w[0]) + (w.length > 1 ? first(w[w.length - 1]) : '')).toUpperCase()) || '♪';
}
// Wide cards with a colourful "smoke" background made from the name (or the real cover), name on a glass strip.
function smokeStyle(name) {
  let h = 2166136261; for (const c of String(name)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const r = (n) => ((h >>> n) & 255) / 255;
  const a = Math.round(r(0) * 360), b = (a + 40 + Math.round(r(8) * 80)) % 360, c = (a + 160 + Math.round(r(16) * 60)) % 360;
  return `--a:${a};--b:${b};--c:${c};--x1:${15 + Math.round(r(4) * 30)}%;--y1:${20 + Math.round(r(12) * 30)}%;--x2:${55 + Math.round(r(20) * 30)}%;--y2:${25 + Math.round(r(24) * 40)}%`;
}
function mediaCard(g, kind, act, i, sub) {
  const icon = kind === 'talks' || kind === 'podcasts' ? ICON.mic : kind === 'quran' ? ICON.moon : kind === 'episodes' ? ICON.download : ICON.music;
  return `<button class="mcard" data-act="${act}" data-i="${i}">
    <span class="mcard-bg ${g.art ? 'photo' : 'smoke'}" style="${g.art ? '' : smokeStyle(g.name)}">${g.art ? `<img src="${esc(g.art)}" alt="" loading="lazy">` : ''}</span>
    <span class="mcard-kind">${icon}</span>
    <span class="mcard-bar"><b>${esc(g.name).replace(/-/g, '\u2011')}</b><small>${sub}</small></span></button>`;
}
function mediaHero(g, kind, label, sub, back, actions) {
  return `<div class="mhero">
    <span class="mcard-bg ${g.art ? 'photo' : 'smoke'}" style="${g.art ? '' : smokeStyle(g.name)}">${g.art ? `<img src="${esc(g.art)}" alt="">` : ''}</span>
    <button class="round mhero-back" data-act="${back}" aria-label="Back">${ICON.back}</button>
    <div class="mhero-text"><span class="mhero-label">${label}</span><h1>${esc(g.name).replace(/-/g, '\u2011')}</h1><p>${sub}</p><div class="mhero-actions">${actions}</div></div></div>`;
}
function groupCover(g, kind = '') {
  if (g.art) return `<img class="fg-cover" src="${esc(g.art)}" alt="" loading="lazy">`;
  const hue = [...g.name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
  const mark = kind === 'talks' || kind === 'podcasts' ? ICON.mic : kind === 'quran' ? ICON.moon : ICON.music;
  return `<span class="fg-cover fg-ph" style="--h:${hue}"><b>${esc(monogram(g.name))}</b><i>${mark}</i></span>`;
}
// Your own files that are nasheeds. Other music files are kept out of sight (and can be removed).
const NASHEED_WORDS = /nasheed|nashe?id|anashe?e?d|menzuma|manzuma|neshida|nashida|madeeh|madih|madh|qasida|qaseeda|ilahi|salawat|salawaat|mawlid|burda|tala.?al.?badru|maher zain|sami yusuf|mishary|alafasy|humood|mesut kurtis|muqit|harris j|raef|zain bhikha|bukhatir|nadeem|siedd|omar esa|muad|raya abba|raayyaa|abbaa maccaa|neshida|نشيد|أناشيد|اناشيد|مديح|قصيدة|ابتهال|صلوات|مولد|መንዙማ|ነሺዳ|ነሽዳ|መዲህ|ሰለዋት|ኢስላም|አላህ|ረሱል|ነቢ/i;
const isNasheedFile = (f) => f.cat === 'music' && (f.catManual || NASHEED_WORDS.test([f.title, f.artist, f.album, f.genre, f.fileName].join(' ')) || /[\u0600-\u06FF]/.test(f.title + ' ' + f.artist));
const hiddenMusic = () => state.files.filter((f) => f.cat === 'music' && !isNasheedFile(f));
function myFilesBlock() {
  const counts = { songs: state.files.filter(isNasheedFile).length, talks: state.files.filter((f) => f.cat === 'talk').length, podcasts: state.files.filter((f) => f.cat === 'podcast').length, quran: state.files.filter((f) => f.cat === 'quran').length };
  const tabs = [['songs', 'Nasheed', counts.songs], ['talks', 'Lectures', counts.talks], ['podcasts', 'Podcasts', counts.podcasts], ['quran', 'Quran', counts.quran]];
  if (!tabs.some((x) => x[0] === state.fileTab)) state.fileTab = counts.talks ? 'talks' : counts.songs ? 'songs' : counts.podcasts ? 'podcasts' : counts.quran ? 'quran' : 'talks';
  const t = state.fileTab;
  const hid = hiddenMusic().length;
  let body = '';
  if (!state.files.length) {
    lists.files = [];
    body = `<div class="empty">Add lectures, Quran recitations, podcasts or nasheeds from your phone. Pulse Stream reads their names and sorts them for you.</div>`;
  } else if (t === 'songs') {
    const dupIds = new Set(fileDuplicates().map((f) => f.id));
    lists.files = state.files.filter((f) => isNasheedFile(f) && !dupIds.has(f.id)).sort((a, b) => coll.compare(a.artist, b.artist) || byOrder(a, b)).map((f) => ({ ...f, art: '' }));
    body = lists.files.length ? `<div class="list">${lists.files.map((f, i) => itemRow(f, 'files', i)).join('')}</div>` : '<div class="empty">No nasheeds in your files yet.</div>';
  } else {
    const G = fileGroups(t); lists.fileGroups = G;
    body = G.length ? `<div class="mcard-grid">${G.map((g, i) => mediaCard(g, t, 'fg-open', i, `${g.items.length} ${t === 'talks' ? 'talk' : t === 'podcasts' ? 'episode' : 'recitation'}${g.items.length === 1 ? '' : 's'}`)).join('')}</div>`
      : `<div class="empty">No ${t === 'podcasts' ? 'podcast episodes' : t === 'talks' ? 'lectures' : 'Quran recitations'} in your files yet. You can move a file here with Edit.</div>`;
  }
  if (hid) body += `<button class="dup-note" data-act="music-files-remove">${ICON.trash} ${hid} music file${hid === 1 ? ' is' : 's are'} hidden · <u>Remove ${hid === 1 ? 'it' : 'them'} from the app</u></button>`;
  return `<div class="sec-head"><h2 class="eyebrow">${gdOn() ? 'My files' : 'On this phone'} · ${state.files.length}</h2><button class="more" data-act="add-files">${ICON.plus} Add files</button></div>
    ${gdriveBar()}
    ${!scanning && fileDuplicates().length ? `<button class="dup-note" data-act="dup-clean">${ICON.sparkle} ${fileDuplicates().length} duplicate${fileDuplicates().length === 1 ? '' : 's'} found · <u>Remove extra copies</u></button>` : ''}
    ${scanning ? `<div class="scan-note" id="scanNote">Sorting your files… ${scanning.done}/${scanning.total}</div>` : ''}
    ${state.files.length ? `<div class="chips fg-chips">${tabs.map(([k, l, n]) => `<button class="chip ${t === k ? 'active' : ''}" data-act="fg-tab" data-tab="${k}">${l} · ${n}</button>`).join('')}</div>` : ''}
    ${body}`;
}
// Downloaded episodes, sorted into one tile per show.
function downloadShowsBlock() {
  const map = new Map();
  lists.downloads.forEach((t) => { const k = (t.show?.id || t.artist || 'Other').toString(); if (!map.has(k)) map.set(k, { key: k, name: t.show?.title || t.artist || 'Other', art: t.show?.art || t.art || '', items: [] }); map.get(k).items.push(t); });
  const G = [...map.values()].map((g) => ({ ...g, items: g.items.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0)) })).sort((a, b) => coll.compare(a.name, b.name));
  lists.dlGroups = G;
  return `<div class="mcard-grid">${G.map((g, i) => mediaCard(g, 'episodes', 'dlg-open', i, `${g.items.length} episode${g.items.length === 1 ? '' : 's'} · ${mb(g.items.reduce((a, t) => a + (state.downloads.get(t.id)?.size || 0), 0))}`)).join('')}</div>`;
}
function renderDownloadGroup() {
  const g = (lists.dlGroups || []).find((x) => x.key === state.dlGroup) ;
  if (!g) { state.dlGroup = null; return renderLibrary(); }
  lists.fgItems = g.items;
  main.innerHTML = mediaHero(g, 'episodes', 'Downloaded podcast', `${g.items.length} episode${g.items.length === 1 ? '' : 's'} · plays without internet`, 'dlg-back',
      `<button class="mh-play" data-act="fg-play">${ICON.play} Play newest</button>`) + `
    <div class="list">${g.items.map((t, i) => itemRow(t, 'fgItems', i, { extra: `<button class="icon-btn" data-act="dl-remove" data-id="${esc(t.id)}" aria-label="Delete download">${ICON.trash}</button>` })).join('')}</div>`;
}
function renderFileGroup() {
  const fg = state.fileGroup;
  const G = fileGroups(fg.tab), g = G.find((x) => x.key === fg.key);
  if (!g) { state.fileGroup = null; return renderLibrary(); }
  const talk = fg.tab === 'talks' || fg.tab === 'podcasts';
  lists.fgItems = g.items;
  let rows = '';
  if (talk || fg.tab === 'artists') {   // sections by series / album
    const by = new Map(); g.items.forEach((f, i) => { const k = f.album || (talk ? 'Talks' : 'Singles'); if (!by.has(k)) by.set(k, []); by.get(k).push([f, i]); });
    rows = [...by.entries()].map(([name, xs]) => `${by.size > 1 || talk ? section(esc(name) + ' · ' + xs.length) : ''}<div class="list numbered">${xs.map(([f, i]) => itemRow(f, 'fgItems', i, { extra: fileMenuBtn(i) })).join('')}</div>`).join('');
  } else rows = `<div class="list numbered">${g.items.map((f, i) => itemRow(f, 'fgItems', i, { extra: fileMenuBtn(i) })).join('')}</div>`;
  const total = g.items.reduce((a, f) => a + (f.duration || 0), 0);
  const label = { albums: 'Album', artists: 'Artist', talks: 'Speaker', quran: 'Reciter' }[fg.tab] || '';
  const series = talk ? new Set(g.items.map((f) => f.album).filter(Boolean)).size : 0;
  main.innerHTML = mediaHero(g, fg.tab, label,
      `${fg.tab === 'albums' ? esc(g.sub) + ' · ' : ''}${g.items.length} ${talk ? 'talk' : fg.tab === 'quran' ? 'recitation' : 'song'}${g.items.length === 1 ? '' : 's'}${series > 1 ? ' · ' + series + ' series' : ''}${total >= 60 ? ' · ' + (total >= 3600 ? Math.floor(total / 3600) + ' h ' : '') + Math.round((total % 3600) / 60) + ' min' : ''}`,
      'fg-back', `<button class="mh-play" data-act="fg-play">${ICON.play} Play</button><button class="mh-ghost" data-act="fg-shuffle">${ICON.shuffle} Shuffle</button><button class="mh-ghost" data-act="fg-editall">${ICON.edit || ICON.more} Edit all</button>`)
    + `<div class="mhero-list">${rows}</div>`;
}
// Change the speaker, series or section of every file in this group at once. Empty boxes leave things as they are.
function editAllFiles(items, tab) {
  const one = (k) => { const v = new Set(items.map((f) => f[k] || '')); return v.size === 1 ? [...v][0] : ''; };
  const who = tab === 'albums' || tab === 'artists' ? 'Artist' : tab === 'quran' ? 'Reciter' : 'Speaker';
  openSheet(`Edit all ${items.length}`, `<form id="allForm">
    <p class="muted" style="margin:0 0 10px">Changes every file here. Leave a box empty to keep what each file has.</p>
    <label class="field-label">${who}<input class="field" name="artist" value="${esc(one('artist'))}" maxlength="120" placeholder="Keep as it is"></label>
    <label class="field-label">${tab === 'albums' || tab === 'artists' ? 'Album' : 'Series'}<input class="field" name="album" value="${esc(one('album'))}" maxlength="160" placeholder="Keep as it is"></label>
    <label class="field-label">Put them in<select class="field" name="cat"><option value="">Keep as it is</option><option value="music">Nasheed</option><option value="talk">Lectures</option><option value="podcast">Podcasts</option><option value="quran">Quran</option></select></label>
    <label class="check-row"><input type="checkbox" name="surah" checked> Name numbered files after their surah (001 → Al-Fatiha)</label>
    <div style="display:flex;gap:8px;margin-top:14px"><button class="btn btn-solid" type="submit">Save all</button></div></form>`);
  $('#allForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = new FormData(e.target);
    const artist = String(d.get('artist') || '').trim(), album = String(d.get('album') || '').trim(), cat = d.get('cat'), sur = !!d.get('surah');
    let n = 0;
    for (const f of items) {
      const rec = await DB.get(f.id).catch(() => null); if (!rec) continue;
      const upd = { ...rec, edited: true, scanned: Math.max(rec.scanned || 0, SCAN_V), updated: Date.now() };
      if (artist) upd.artist = artist;
      if (album) upd.album = album;
      if (cat) { upd.cat = cat; upd.catManual = true; }
      const sn = sur ? surahNumber(rec.fileName || '') : 0;
      if (sn && (/^\s*\d{1,3}\s*$/.test(rec.title || '') || surahNumber(rec.title))) { upd.title = surahTitle(sn); upd.track = sn; }
      await DB.put(upd); n++;
      const i = state.files.findIndex((x) => x.id === f.id); if (i >= 0) state.files[i] = { ...fileTrack(upd), src: state.files[i].src };
    }
    closeSheet(); toast(`Saved ${n} file${n === 1 ? '' : 's'}`); gdriveSoon();
    // Reopen the group these files are in now (its name or section may have changed).
    const tabNow = cat ? (cat === 'talk' ? 'talks' : cat === 'podcast' ? 'podcasts' : cat === 'quran' ? 'quran' : (tab === 'artists' ? 'artists' : 'albums')) : tab;
    const g2 = fileGroups(tabNow).find((g) => g.items.some((x) => x.id === items[0].id));
    state.fileTab = tabNow; state.fileGroup = g2 ? { tab: tabNow, key: g2.key } : null;
    renderLibrary();
  });
}
const fileMenuBtn = (i) => `<button class="icon-btn" data-act="file-menu" data-i="${i}" aria-label="More">${ICON.more}</button>`;
function fileMenu(f) {
  state.pendingFile = f;
  openSheet(f.title, `<form id="fileForm">
    <label class="field-label">Title<input class="field" name="title" value="${esc(f.title)}" maxlength="200"></label>
    <label class="field-label">${f.cat === 'music' ? 'Artist' : f.cat === 'quran' ? 'Reciter' : 'Speaker'}<input class="field" name="artist" value="${esc(f.artist)}" maxlength="120"></label>
    <label class="field-label">${f.cat === 'music' ? 'Album' : 'Series'}<input class="field" name="album" value="${esc(f.album)}" maxlength="160"></label>
    <label class="field-label">Number in ${f.cat === 'music' ? 'album' : 'series'}<input class="field" name="track" type="number" min="0" max="999" value="${f.track || ''}"></label>
    <label class="field-label">Put it in<select class="field" name="cat"><option value="music" ${f.cat === 'music' ? 'selected' : ''}>Nasheed</option><option value="talk" ${f.cat === 'talk' ? 'selected' : ''}>Lectures</option><option value="podcast" ${f.cat === 'podcast' ? 'selected' : ''}>Podcasts</option><option value="quran" ${f.cat === 'quran' ? 'selected' : ''}>Quran</option></select></label>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px"><button class="btn btn-solid" type="submit">Save</button><button class="btn" type="button" data-act="file-rescan">${ICON.sparkle} Recognise again</button><button class="btn danger-btn" type="button" data-act="file-remove" data-id="${esc(f.id)}">${ICON.trash} Remove</button></div></form>`);
  $('#fileForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = new FormData(e.target);
    const rec = await DB.get(f.id).catch(() => null); if (!rec) { closeSheet(); return; }
    const upd = { ...rec, title: String(d.get('title') || rec.title).trim(), artist: String(d.get('artist') || '').trim(), album: String(d.get('album') || '').trim(), track: +d.get('track') || 0, cat: d.get('cat'), catManual: true, edited: true, scanned: SCAN_V, updated: Date.now() };
    await DB.put(upd);
    const i = state.files.findIndex((x) => x.id === f.id); if (i >= 0) state.files[i] = { ...fileTrack(upd), src: state.files[i].src };
    closeSheet(); toast('Saved'); gdriveSoon();
    if (state.fileGroup) { if (upd.cat !== state.fileGroup.tab && !(upd.cat === 'music' && ['albums', 'artists'].includes(state.fileGroup.tab))) state.fileGroup = null; else state.fileGroup.key = state.fileGroup.key; }
    renderLibrary();
  });
}

function renderNow() {
  const t = current();
  if (!t) {
    lists.demo = [DEMO];
    main.innerHTML = `<div class="header"><h1 class="h-wide">Now playing</h1></div>
      <div class="empty" style="margin-top:20px">Nothing is playing yet. Pick a nasheed, podcast, Quran recitation or radio station.</div>`;
    return;
  }
  const playing = !P.paused();
  const ep = t.kind === 'episode', live = !!t.live, likeable = canLike(t);
  const faved = likeable ? isLiked(t) : live ? isFavStation(t.id) : false;
  const from = state.context || (ep ? t.artist : live ? 'Live Radio' : t.kind === 'quran' ? 'Quran' : APP_NAME);
  const source = live ? 'Live radio' : isPreview(t) ? '30-second preview' : usesApple(t) ? 'Apple Music' : state.downloads.has(t.id) ? 'Downloaded' : t.kind === 'quran' ? 'mp3quran.net' : APP_NAME;
  lists.queueNow = [t];
  main.innerHTML = `
    <div class="np" id="np">
      <div class="np-top">
        <button class="np-icon" data-act="back" aria-label="Close player">${ICON.down}</button>
        <div class="np-from"><span>PLAYING FROM</span><b>${esc(from)}</b></div>
        <button class="np-icon" data-act="np-menu" aria-label="More options">${ICON.more}</button>
      </div>
      <div class="np-cover ${playing ? '' : 'paused'}" id="nowCover">${t.art ? `<img src="${esc(t.art)}" alt="" onerror="this.remove()">` : `<span class="np-cover-ph">${t.kind === 'quran' ? `<span lang="ar" dir="rtl">${esc(t.arName || '')}</span>` : ICON.music}</span>`}${live ? '<span class="live-tag">LIVE</span>' : ''}</div>
      <div class="np-meta">
        <div class="np-text">${t.kind === 'quran' ? `<div class="now-ar" lang="ar" dir="rtl">${esc(t.arName)}</div>` : ''}<h1 class="np-title">${esc(t.title)}</h1>${t.kind === 'song' ? `<button class="np-artist link" data-act="artist-open" data-name="${esc(mainArtist(t.artist))}">${esc(t.artist)}</button>` : `<div class="np-artist">${esc(t.artist)}</div>`}</div>
        ${ep ? dlButton(t.id, 'queueNow', 0) : ''}
        ${likeable || live ? `<button class="np-like ${faved ? 'on' : ''}" id="nowLike" data-act="${live ? 'fav-current' : 'like-current'}" aria-label="${faved ? 'Remove from Liked' : 'Like'}">${ICON.heart}</button>` : ''}
      </div>
      ${live ? '<div class="live-bar"><span class="live-dot"></span> Live · streaming now</div>' : `<input type="range" class="np-seek" id="nowSeek" min="0" max="1000" value="0" aria-label="Seek">
      <div class="np-times"><span id="nowCur">0:00</span><span id="nowDur">0:00</span></div>`}
      <div class="np-controls">
        <button class="np-icon toggle ${state.shuffle ? 'on' : ''}" data-act="shuffle" aria-label="Shuffle" aria-pressed="${state.shuffle}" ${live ? 'disabled' : ''}>${ICON.shuffle}${state.shuffle ? '<i class="np-dot"></i>' : ''}</button>
        <button class="np-skip" data-act="prev" aria-label="Previous">${ICON.prev}</button>
        <button class="np-play" id="nowPlay" data-act="toggle" aria-label="${playing ? 'Pause' : 'Play'}">${playing ? ICON.pause : ICON.play}</button>
        <button class="np-skip" data-act="next" aria-label="Next">${ICON.next}</button>
        <button class="np-icon toggle ${state.repeat !== 'off' ? 'on' : ''}" data-act="repeat" aria-label="Repeat: ${state.repeat}" style="position:relative" ${live ? 'disabled' : ''}>${ICON.repeat}${state.repeat === 'one' ? '<span class="rep1">1</span>' : ''}${state.repeat !== 'off' ? '<i class="np-dot"></i>' : ''}</button>
      </div>
      <div class="np-bottom">
        <span class="np-source">${ICON.speaker}<span>${esc(source)}</span>${state.sleep ? ` · <span class="gold" data-sleep-label>${esc(sleepLabel())}</span>` : ''}</span>
        <span style="display:flex;gap:4px">
          ${ep ? `<button class="np-icon np-speed" data-act="speed" aria-label="Playback speed">${state.speed}×</button>` : ''}
          <button class="np-icon" data-act="share" aria-label="Share">${ICON.share2}</button>
          <button class="np-icon" data-act="queue" aria-label="Play queue">${ICON.lines}</button></span>
      </div>
      <section class="np-lyrics" id="npLyrics" aria-label="${ep ? 'Episode notes' : live ? 'Station' : 'Lyrics'}">
        <div class="lyf-top"><button class="np-icon" data-act="lyrics-full" aria-label="Close lyrics">${ICON.down}</button>
          <div class="lyf-song"><b>${esc(t.title)}</b><span>${esc(t.artist)}</span></div>
          <button class="np-icon" data-act="share" aria-label="Share lyrics">${ICON.share2}</button></div>
        <div class="np-lyrics-head"><button class="lyr-open" data-act="lyrics-full" aria-label="Open ${ep ? 'episode notes' : live ? 'station info' : t.kind === 'quran' ? 'surah text' : 'lyrics'} full screen"><h2>${ep ? (t.transcript ? 'Transcript' : 'About this episode') : live ? 'Station' : t.kind === 'quran' ? 'Surah text' : 'Lyrics'}</h2></button>
          <span id="lyricsNote"></span>
          <span style="display:flex;gap:8px"><button class="np-icon sm" data-act="share" aria-label="Share lyrics">${ICON.share2}</button>
          <button class="np-icon sm" data-act="lyrics-full" aria-label="Full screen">${ICON.expand}</button></span></div>
        <div class="lyrics-lines" id="lyricsLines"></div>
        <div class="lyf-foot">${live ? '<div class="live-bar"><span class="live-dot"></span> Live</div>' : `<input type="range" class="np-seek" id="lyfSeek" min="0" max="1000" value="0" aria-label="Seek">
          <div class="np-times"><span id="lyfCur">0:00</span><span id="lyfDur">0:00</span></div>`}
          <div class="lyf-ctrl"><button class="np-play sm" id="lyfPlay" data-act="toggle" aria-label="${playing ? 'Pause' : 'Play'}">${playing ? ICON.pause : ICON.play}</button></div></div>
      </section>
    </div>`;
  $('#nowSeek')?.addEventListener('input', (e) => seekTo(e.target.value / 1000));
  $('#lyfSeek')?.addEventListener('input', (e) => seekTo(e.target.value / 1000));
  tintFromCover(t);
  updateTime();
  if (state.lyrics.trackId === t.id) renderLyrics(); else loadLyrics(t);
}
// The player background takes its colour from the cover, like the big streaming apps.
const tintCache = new Map();
function tintFromCover(t) {
  const np = $('#np');
  const apply = (rgb) => { if (np && rgb) { np.style.setProperty('--tint', `rgb(${rgb.join(',')})`); np.style.setProperty('--tint-deep', `rgb(${rgb.map((v) => Math.round(v * 0.45)).join(',')})`); np.style.setProperty('--tint-card', `rgb(${rgb.map((v) => Math.round(Math.min(255, v * 1.25 + 18))).join(',')})`); } };
  if (!t.art) { apply([14, 90, 69]); return; }
  if (tintCache.has(t.art)) { apply(tintCache.get(t.art)); return; }
  apply([14, 90, 69]);
  const im = new Image();
  im.crossOrigin = 'anonymous'; im.referrerPolicy = 'no-referrer';
  im.onload = () => {
    try {
      const c = document.createElement('canvas'); c.width = c.height = 24;
      const g = c.getContext('2d'); g.drawImage(im, 0, 0, 24, 24);
      const d = g.getImageData(0, 0, 24, 24).data;
      let r = 0, gg = 0, b = 0, n = 0;
      for (let i = 0; i < d.length; i += 4) {
        const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]);
        const w = 1 + (mx - mn) / 32;                 // favour colourful pixels over greys
        r += d[i] * w; gg += d[i + 1] * w; b += d[i + 2] * w; n += w;
      }
      let rgb = [r / n, gg / n, b / n];
      const lum = 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2];
      const k = lum > 110 ? 110 / lum : lum < 50 ? Math.min(2, 50 / Math.max(lum, 1)) : 1;  // keep it dark enough for white text
      rgb = rgb.map((v) => Math.round(Math.min(255, v * k)));
      tintCache.set(t.art, rgb);
      if (current()?.art === t.art) apply(rgb);
    } catch { /* picture doesn't allow reading its colours: keep emerald */ }
  };
  im.src = t.art;
}
function showNowMenu() {
  const t = current(); if (!t) return;
  if (t.kind === 'episode') return episodeMenu(t, true);
  state.pendingTrack = t;
  const ep = t.kind === 'episode', live = !!t.live, likeable = t.kind === 'song' || t.kind === 'quran';
  const fav = likeable ? isLiked(t) : live ? isFavStation(t.id) : false;
  const opt = (act, icon, label, extra = '') => `<button class="sheet-opt" data-act="${act}" ${extra}>${icon}<span>${label}</span></button>`;
  openSheet(t.title, `
    <div class="item" style="pointer-events:none">${live ? stationLogo(t) : img(t.art)}<span class="item-text"><span class="item-title" style="display:block">${esc(t.title)}</span><span class="item-sub" style="display:block">${esc(t.artist)}</span></span></div>
    <div class="sheet-opts">
      ${likeable ? opt('nm-like', fav ? ICON.heartFill : ICON.heart, fav ? 'Remove from Liked Songs' : 'Like · add to Liked Songs') : ''}
      ${live ? opt('nm-fav-station', ICON.heart, fav ? 'Remove from Favorites' : 'Add to Favorites') : ''}
      ${!live ? opt('menu-playlist', ICON.listadd, 'Add to playlist') : opt('menu-playlist', ICON.listadd, 'Add station to playlist')}
      ${t.kind === 'song' ? `<button class="sheet-opt" data-act="artist-open" data-name="${esc(mainArtist(t.artist))}">${ICON.user}<span>Go to artist</span></button>` : ''}
      ${opt('nm-queue', ICON.queue, 'Add to queue')}
      ${opt('queue', ICON.queue, 'View queue')}
      ${ep ? (state.downloads.has(t.id) ? opt('nm-dl-remove', ICON.trash, 'Remove download') : opt('nm-dl', ICON.download, 'Download episode')) : ''}
      ${ep && state.podShow ? opt('nm-show', ICON.show, 'Go to podcast') : ''}
      ${ep && isFollowed(state.podShow?.id) === false && state.podShow ? opt('nm-follow', ICON.plus, 'Follow this podcast') : ''}
      ${ep ? opt('speed', ICON.sparkle, `Playback speed · ${state.speed}×`) : ''}
      ${ep || t.kind === 'file' ? opt('autoplay', ICON.play, `Autoplay next · ${state.autoplay ? 'On' : 'Off'}`) : ''}
      ${opt('sleep', ICON.moon, state.sleep ? 'Sleep timer · ' + esc(sleepLabel()) : 'Sleep timer')}
      ${opt('share', ICON.share, 'Share')}
      ${!live ? opt('lyrics-full', ICON.expand, ep ? 'Episode notes' : t.kind === 'quran' ? 'Surah text, full screen' : 'Lyrics, full screen') : ''}
    </div>`);
}
/* ---------- share links that open the same song or episode ---------- */
// The link carries the track itself, so it plays on any phone without accounts or a server.
const b64url = (str) => btoa(String.fromCharCode(...new TextEncoder().encode(str))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64url = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));
function packTrack(t) {
  const keep = { k: t.kind, i: t.id, n: t.title, a: t.artist, p: t.art && !/^(blob:|data:)/.test(t.art) ? new URL(t.art, location.href).href : undefined, s: t.src, d: Math.round(t.duration || 0) || undefined,
    pv: t.preview || undefined, fd: Math.round(t.fullDuration || 0) || undefined, ap: t.appleId || undefined, al: t.album || undefined, lv: t.live || undefined,
    sh: t.show ? { id: t.show.id, title: t.show.title, art: t.show.art, feedUrl: t.show.feedUrl } : undefined, tr: t.transcript, ln: t.link, dt: t.date,
    su: t.surah, ar: t.arName, co: t.country, cd: t.codec };
  return b64url(JSON.stringify(keep));
}
function unpackTrack(s) {
  try {
    const o = JSON.parse(unb64url(decodeURIComponent(s || '')));
    if (!o || !o.s || !/^https:\/\//.test(o.s) || !['song', 'episode', 'quran', 'radio'].includes(o.k)) return null;
    return { kind: o.k, id: String(o.i || 'shared-' + hashId(o.s)), title: String(o.n || 'Shared'), artist: String(o.a || ''), art: /^https:\/\//.test(o.p || '') ? o.p : '', src: o.s,
      duration: o.d || 0, preview: !!o.pv, fullDuration: o.fd || 0, appleId: o.ap, album: o.al, live: !!o.lv, show: o.sh, transcript: o.tr, link: o.ln, date: o.dt,
      surah: o.su, arName: o.ar, country: o.co, codec: o.cd, description: '' };
  } catch { return null; }
}
function shareLink(t, at = 0) {
  return 'https://pulse.dailynoor.org/#play/' + packTrack(t) + (at > 10 ? '/' + Math.floor(at) : '');
}
async function shortLink(t, at) {
  const p = packTrack(t);
  const long = 'https://pulse.dailynoor.org/#play/' + p + (at > 10 ? '/' + Math.floor(at) : '');
  try {
    const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), 4000);
    const r = await fetch(API + '/s', { method: 'POST', signal: ctl.signal, headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ p, at: at > 10 ? Math.floor(at) : 0, title: t.title, artist: t.artist, art: t.art && /^https:/.test(t.art) ? t.art : '', kind: t.kind }) });
    clearTimeout(timer);
    const d = await r.json();
    return d.url || long;
  } catch {
    try {   // one more try with more time before falling back to the long link
      const r = await fetch(API + '/s', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ p, at: at > 10 ? Math.floor(at) : 0, title: t.title, artist: t.artist, art: t.art && /^https:/.test(t.art) ? t.art : '', kind: t.kind }) });
      return (await r.json()).url || long;
    } catch { return long; }
  }
}
async function shareTrack(t, { copyOnly = false } = {}) {
  if (!t) return;
  if (t.kind === 'file') { toast('Music files from your phone can’t be shared'); return; }
  const at = current()?.id === t.id && t.kind === 'episode' ? P.time() : 0;
  const url = await shortLink(t, at);
  const by = t.artist ? (t.kind === 'episode' ? ` from ${t.artist}` : ` by ${t.artist}`) : '';
  const msg = `🎧 ${t.title}${by}${at > 10 ? ` (from ${fmt(at)})` : ''}\n${url}`;
  if (!copyOnly) postActivity('share', t);
  try {
    // The link goes inside the text too: some apps keep only the text of a share.
    if (!copyOnly && navigator.share) await navigator.share({ title: t.title, text: msg });
    else { await navigator.clipboard.writeText(copyOnly ? url : msg); toast(at > 10 ? `Link copied · starts at ${fmt(at)}` : 'Link copied'); }
  } catch { /* closed */ }
}
function renderShared() {
  const t = state.sharedTrack;
  if (!t) return go('home');
  const at = state.sharedAt || 0;
  const what = t.kind === 'episode' ? 'Episode' : t.kind === 'radio' ? 'Live station' : t.kind === 'quran' ? 'Quran recitation' : 'Song';
  lists.shared = [t];
  main.innerHTML = `<div class="shared">
    <div class="shared-tag">${ICON.share2} Shared with you</div>
    <div class="shared-cover">${t.art ? `<img src="${esc(t.art)}" alt="">` : `<span class="np-cover-ph">${ICON.music}</span>`}</div>
    <div class="eyebrow" style="margin-top:18px">${what}${t.date ? ' · ' + new Date(t.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : ''}</div>
    <h1 class="shared-title">${esc(t.title)}</h1>
    <div class="shared-artist">${esc(t.artist)}</div>
    <button class="pill-play shared-play" data-act="shared-play">${ICON.play} ${at > 10 ? 'Play from ' + fmt(at) : 'Play'}</button>
    <div class="shared-more">
      ${t.kind === 'episode' && t.show ? `<button class="btn" data-act="shared-show">${ICON.show} Go to show</button>` : ''}
      ${t.kind === 'song' ? `<button class="btn" data-act="artist-open" data-name="${esc(mainArtist(t.artist))}">${ICON.user} Go to artist</button>` : ''}
      ${canLike(t) ? `<button class="btn heart ${isLiked(t) ? 'on' : ''}" data-act="like" data-list="shared" data-i="0" data-like-id="${esc(t.id)}">${ICON.heart} Like</button>` : ''}
    </div>
    <button class="more" style="margin-top:22px" data-act="go-home">Explore ${APP_NAME}</button></div>`;
}

/* ---------- artist pages (Deezer: photo, fans, top songs, albums, similar artists) ---------- */
// Deezer's public API doesn't allow other sites to read it directly, but it offers JSONP.
function deezer(path) {
  const key = 'dz:' + path;
  if (cache.has(key)) return Promise.resolve(cache.get(key));
  return new Promise((res, rej) => {
    const cb = 'dz' + Math.random().toString(36).slice(2);
    const sc = document.createElement('script');
    const done = () => { delete window[cb]; sc.remove(); clearTimeout(timer); };
    const timer = setTimeout(() => { done(); rej(new Error('timeout')); }, 12000);
    window[cb] = (d) => { done(); if (d && d.error) rej(new Error(d.error.message || 'deezer')); else { cache.set(key, d); res(d); } };
    sc.onerror = () => { done(); rej(new Error('offline')); };
    sc.src = 'https://api.deezer.com' + path + (path.includes('?') ? '&' : '?') + 'output=jsonp&callback=' + cb;
    document.head.appendChild(sc);
  });
}
const artistKey = (n) => String(n || '').toLowerCase().trim();
const mainArtist = (n) => String(n || '').split(/\s*(?:,|&| feat\.?| ft\.?| x | with )\s*/i)[0].trim();
const nice = (n) => n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'M' : n >= 1e4 ? Math.round(n / 1e3) + 'K' : Number(n || 0).toLocaleString();
const dzSong = (t, artistName) => ({ id: 'dz-' + t.id, kind: 'song', title: t.title, artist: t.artist?.name || artistName, album: t.album?.title || '',
  art: t.album?.cover_xl || t.album?.cover_big || '', src: t.preview, duration: 30, fullDuration: t.duration || 0, preview: true, explicit: !!t.explicit_lyrics });
const isFollowingArtist = (id) => state.artistsFollowed.some((a) => String(a.id) === String(id));
function artistBubble(a) {
  const pic = a.picture_xl || a.picture_big || a.picture_medium || a.pic || '';
  return `<button class="artist-bubble" data-act="artist-open" data-id="${a.id}" data-name="${esc(a.name)}">${pic ? `<img src="${esc(pic)}" alt="" loading="lazy">` : `<span class="ph">${ICON.user}</span>`}<b>${esc(a.name)}</b><small>${a.nb_fan != null || a.fans != null ? nice(a.nb_fan ?? a.fans) + ' fans' : 'Artist'}</small></button>`;
}
function openArtist(name, id) {
  state.artist = { name, id: id ? Number(id) : undefined }; state.artistTab = 'music'; state.artistAlbum = null;
  closeSheet();
  const h = '#artist/' + encodeURIComponent(name);
  if (location.hash === h) render(); else location.hash = h.slice(1);
}
async function loadArtist(a) {
  if (a.info) return a;
  let info;
  if (a.id) info = await deezer('/artist/' + a.id);
  else {
    const r = await deezer(`/search/artist?q=${encodeURIComponent(a.name)}&limit=5`);
    const list = r.data || [];
    info = list.find((x) => artistKey(x.name) === artistKey(a.name)) || list[0];
    if (!info) throw new Error('not found');
  }
  a.id = info.id; a.name = info.name; a.info = info;
  return a;
}
async function renderArtist() {
  const a = state.artist;
  if (!a) return go('home');
  main.innerHTML = `<div class="artist-page"><div class="artist-hero skeleton"></div>${skeletonList(5)}</div>`;
  try { await loadArtist(a); } catch {
    main.innerHTML = `<div class="header"><button class="round" data-act="back" aria-label="Back">${ICON.back}</button></div>${errorBox('Couldn’t find this artist. Check your connection.')}`; return;
  }
  if (state.artist !== a || state.view !== 'artist') return;
  const info = a.info, followed = isFollowingArtist(a.id), mine = state.artistPlays[artistKey(a.name)] || 0;
  const tabs = [['music', 'Music'], ['clips', 'Clips'], ['events', 'Events'], ['merch', 'Merch']];
  main.innerHTML = `<div class="artist-page">
    <div class="artist-hero" style="background-image:url('${esc(info.picture_xl || info.picture_big || '')}')">
      <button class="round hero-back" data-act="back" aria-label="Back">${ICON.back}</button>
      <h1 class="artist-name">${esc(info.name)}</h1>
    </div>
    <div class="artist-bar">
      <div class="artist-stats"><b>${nice(info.nb_fan)}</b> fans on Deezer${mine ? ` · <b>${mine}</b> play${mine === 1 ? '' : 's'} by you` : ''}${info.nb_album ? ` · ${info.nb_album} releases` : ''}</div>
      <div class="artist-actions">
        <button class="follow-pill ${followed ? 'on' : ''}" data-act="artist-follow" aria-pressed="${followed}">${followed ? 'Following' : 'Follow'}</button>
        <button class="np-icon" data-act="artist-menu" aria-label="More for ${esc(info.name)}">${ICON.more}</button>
        <span style="flex:1"></span>
        <button class="np-icon" data-act="artist-shuffle" aria-label="Shuffle ${esc(info.name)}">${ICON.shuffle}</button>
        <button class="green-play" data-act="artist-play" aria-label="Play ${esc(info.name)}">${ICON.play}</button>
      </div>
    </div>
    <div class="artist-tabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" aria-selected="${state.artistTab === k}" class="${state.artistTab === k ? 'on' : ''}" data-act="artist-tab" data-tab="${k}">${l}</button>`).join('')}</div>
    <div id="artistBody">${skeletonList(5)}</div></div>`;
  renderArtistTab();
}
async function artistTop(a) {
  const d = await deezer(`/artist/${a.id}/top?limit=20`);
  return (d.data || []).filter((t) => t.preview).map((t) => dzSong(t, a.name));
}
async function renderArtistTab() {
  const a = state.artist, body = $('#artistBody');
  if (!a || !body) return;
  const tab = state.artistTab, name = a.name, q = encodeURIComponent(name);
  if (tab === 'music') {
    if (state.artistAlbum) return renderArtistAlbum();
    const [top, albums, rel] = await Promise.allSettled([artistTop(a), deezer(`/artist/${a.id}/albums?limit=40`), deezer(`/artist/${a.id}/related?limit=12`)]);
    if (state.artist !== a || state.artistTab !== 'music' || !$('#artistBody')) return;
    const T = top.value || [];
    lists.artistTop = T; lists.artistAlbums = albums.value?.data || [];
    const plays = (t) => state.plays[t.id] ? `<span class="my-plays">${state.plays[t.id]}×</span>` : '';
    $('#artistBody').innerHTML = (T.length ? `${section('Popular')}<div class="list numbered">${T.slice(0, 10).map((t, i) => itemRow(t, 'artistTop', i, { extra: plays(t) })).join('')}</div>` : '<div class="empty">No songs found for this artist.</div>')
      + (lists.artistAlbums.length ? `${section('Discography')}<div class="row">${lists.artistAlbums.map((al, i) => `<button class="tile" data-act="artist-album" data-i="${i}">${img(al.cover_xl || al.cover_big)}<div class="tile-body"><div class="tile-title">${esc(al.title)}</div><div class="tile-sub">${esc((al.release_date || '').slice(0, 4))} · ${esc(al.record_type || 'album')}</div></div></button>`).join('')}</div>` : '')
      + ((rel.value?.data || []).length ? `${section('Fans also like')}<div class="row">${rel.value.data.map(artistBubble).join('')}</div>` : '');
  } else if (tab === 'clips') {
    body.innerHTML = skeletonList(3);
    let vids = [];
    try { const d = await getJSON(`https://itunes.apple.com/search?${new URLSearchParams({ term: name, media: 'musicVideo', limit: 30 })}`); vids = (d.results || []).filter((v) => v.previewUrl && artistKey(v.artistName).includes(artistKey(name).split(' ')[0])); } catch { /* offline */ }
    if (state.artistTab !== 'clips' || !$('#artistBody')) return;
    lists.clips = vids;
    $('#artistBody').innerHTML = vids.length ? `<div class="clip-grid">${vids.map((v, i) => `<button class="clip" data-act="clip-play" data-i="${i}"><span class="clip-art">${img(big(v.artworkUrl100))}<i>${ICON.play}</i></span><b>${esc(v.trackName)}</b><small>Clip · ${esc((v.releaseDate || '').slice(0, 4))}</small></button>`).join('')}</div>`
      : '<div class="empty">No video clips found for this artist.</div>';
  } else if (tab === 'events') {
    const sites = [['Bandsintown', `https://www.bandsintown.com/search?search_term=${q}`, 'Concert dates and tickets near you'], ['Songkick', `https://www.songkick.com/search?query=${q}&type=artists`, 'Tour dates and alerts'], ['Ticketmaster', `https://www.ticketmaster.com/search?q=${q}`, 'Buy tickets']];
    body.innerHTML = `${section('Concerts')}<div class="list">${sites.map(([n, u, d]) => `<a class="item" href="${u}" target="_blank" rel="noopener noreferrer"><span class="cal">${ICON.calendar}</span><span class="item-text"><span class="item-title" style="display:block">See ${esc(name)} on ${n}</span><span class="item-sub" style="display:block">${d}</span></span>${ICON.chev}</a>`).join('')}</div>
      <div class="empty">Concert dates open on these sites, which keep the official tour listings.</div>`;
  } else if (tab === 'merch') {
    const links = [['Official merch', `https://www.google.com/search?q=${encodeURIComponent(name + ' official merch store')}`, 'Find the artist’s official store'], ['Deezer', info_link(a), 'Artist page on Deezer'], ['Apple Music', `https://music.apple.com/us/search?term=${q}`, 'Albums and full songs']];
    body.innerHTML = `${section('Merch & more')}<div class="list">${links.map(([n, u, d]) => `<a class="item" href="${esc(u)}" target="_blank" rel="noopener noreferrer"><span class="cal">${n === 'Official merch' ? ICON.bag : ICON.music}</span><span class="item-text"><span class="item-title" style="display:block">${n}</span><span class="item-sub" style="display:block">${d}</span></span>${ICON.chev}</a>`).join('')}</div>`;
  }
}
const info_link = (a) => a.info?.link || `https://www.deezer.com/search/${encodeURIComponent(a.name)}`;
async function renderArtistAlbum() {
  const al = state.artistAlbum, body = $('#artistBody');
  body.innerHTML = skeletonList(6);
  let tracks = [];
  try { const d = await deezer(`/album/${al.id}/tracks?limit=100`); tracks = (d.data || []).filter((t) => t.preview).map((t) => ({ ...dzSong(t, state.artist.name), art: al.cover_xl || al.cover_big, album: al.title })); } catch { /* offline */ }
  if (state.artistAlbum !== al || !$('#artistBody')) return;
  lists.albumTracks = tracks;
  $('#artistBody').innerHTML = `<div class="album-head">${img(al.cover_xl || al.cover_big, 'album-cover')}<h2 class="album-title">${esc(al.title)}</h2>
      <div class="album-sub">${esc(state.artist.name)} · ${esc((al.release_date || '').slice(0, 4))} · ${tracks.length} songs</div>
      <div class="album-actions"><button class="circle-btn" data-act="album-back" aria-label="Back to the artist">${ICON.back}</button>
      <button class="pill-play" data-act="album-play" ${tracks.length ? '' : 'disabled'}>${ICON.play} Play</button><span class="circle-btn ghost"></span></div></div>
    <div class="list numbered">${tracks.map((t, i) => itemRow(t, 'albumTracks', i)).join('') || '<div class="empty">No previews for this release.</div>'}</div>`;
}
function playClip(v) {
  if (!P.paused()) P.pause();
  openSheet(v.trackName, `<video class="clip-video" src="${esc(v.previewUrl)}" poster="${esc(big(v.artworkUrl100))}" controls autoplay playsinline></video>
    <div class="item-sub" style="margin-top:8px">${esc(v.artistName)} · 30-second clip from Apple Music</div>`);
}
function followArtist() {
  const a = state.artist; if (!a?.info) return;
  if (isFollowingArtist(a.id)) state.artistsFollowed = state.artistsFollowed.filter((x) => String(x.id) !== String(a.id));
  else state.artistsFollowed.unshift({ id: a.id, name: a.info.name, pic: a.info.picture_xl || a.info.picture_big, fans: a.info.nb_fan });
  save('artists', state.artistsFollowed);
  const on = isFollowingArtist(a.id);
  syncSoon('artists');
  if (on) postActivity('artist', { id: 'artist-' + a.id, kind: 'artist', title: a.info.name, name: a.info.name, pic: a.info.picture_xl || a.info.picture_big, fans: a.info.nb_fan, artistId: a.id });
  const b = $('[data-act="artist-follow"]'); if (b) { b.classList.toggle('on', on); b.textContent = on ? 'Following' : 'Follow'; b.setAttribute('aria-pressed', on); }
  toast(on ? `Following ${a.info.name}` : `Unfollowed ${a.info.name}`);
}
function artistMenu() {
  const a = state.artist; if (!a?.info) return;
  const on = isFollowingArtist(a.id);
  openSheet(a.info.name, `<div class="sheet-opts">
    <button class="sheet-opt" data-act="artist-follow">${on ? ICON.check : ICON.plus}<span>${on ? 'Unfollow' : 'Follow'}</span></button>
    <button class="sheet-opt" data-act="artist-mix">${ICON.sparkle}<span>Artist mix · ${esc(a.info.name)} and similar artists</span></button>
    <button class="sheet-opt" data-act="artist-following">${ICON.user}<span>Artists you follow · ${state.artistsFollowed.length}</span></button>
    <button class="sheet-opt" data-act="artist-share">${ICON.share}<span>Share artist</span></button>
    <a class="sheet-opt" href="${esc(info_link(a))}" target="_blank" rel="noopener noreferrer">${ICON.music}<span>Open on Deezer</span></a></div>`);
}
async function artistMix() {
  const a = state.artist; if (!a?.info) return;
  toast('Making the mix…');
  try {
    const rel = (await deezer(`/artist/${a.id}/related?limit=6`)).data || [];
    const parts = await Promise.allSettled([artistTop(a), ...rel.map((r) => artistTop({ id: r.id, name: r.name }))]);
    const all = parts.flatMap((p, i) => (p.value || []).slice(0, i ? 4 : 8));
    if (!all.length) throw new Error('empty');
    state.context = a.info.name + ' mix'; setQueue(seededShuffle(all, String(Date.now())), 0);
  } catch { toast('Couldn’t make the mix. Check your connection.'); }
}

/* ---------- accounts: sign in, profiles, follow people, activity feed ---------- */
const API = 'https://pulse-api.dailynoor.org';
async function api(path, { method = 'GET', body } = {}) {
  const r = await fetch(API + path, { method, headers: { 'Content-Type': 'application/json', ...(state.token ? { Authorization: 'Bearer ' + state.token } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const d = await r.json().catch(() => ({}));
  if (r.status === 401 && state.token && !/^\/(login|signup)/.test(path)) { signOutLocal(); toast('Please sign in again'); }
  if (!r.ok) throw new Error(d.error || 'Something went wrong. Check your connection.');
  return d;
}
const avatar = (u, size = '') => u?.avatar && /^https:\/\/pulse-api\.dailynoor\.org\/avatar\//.test(u.avatar) ? `<img class="avatar ${size}" src="${esc(u.avatar)}" alt="" loading="lazy">` : `<span class="avatar ${size}" style="background:${/^#[0-9a-f]{6}$/i.test(u?.color || '') ? u.color : '#10B981'}">${esc((u?.name || u?.username || '?').trim().charAt(0).toUpperCase())}</span>`;
const ago = (ms) => { const m = Math.round((Date.now() - ms) / 60000); return m < 1 ? 'now' : m < 60 ? m + 'm' : m < 1440 ? Math.round(m / 60) + 'h' : m < 10080 ? Math.round(m / 1440) + 'd' : new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); };
function setSession(token, user) { state.token = token; state.me = user; save('token', token); save('me', user); }
function signOutLocal() { state.authMode = 'signin'; state.token = ''; state.me = null; save('token', ''); save('me', null); }
const syncTimers = {};
function syncSoon(what) {
  if (!state.token) return;
  clearTimeout(syncTimers[what]);
  syncTimers[what] = setTimeout(() => {
    const items = what === 'likes' ? state.liked.map((t) => (t.kind === 'episode' ? slimEp(t) : slimTrack(t))) : state.artistsFollowed;
    api('/me/' + what, { method: 'PUT', body: { items } }).catch(() => {});
  }, 1500);
}
function postActivity(type, item) {
  if (!state.token || !state.me?.public) return;
  api('/me/activity', { method: 'POST', body: { type, item: item.kind === 'episode' ? slimEp(item) : item.kind === 'artist' ? item : slimTrack(item) } }).catch(() => {});
}
// After signing in, likes and followed artists from this phone and from the account are joined.
async function mergeFromAccount() {
  const d = await api('/me');
  state.me = d.user; save('me', d.user);
  const ids = new Set(state.liked.map((t) => t.id));
  (d.likes || []).forEach((t) => { if (t.id && !ids.has(t.id)) state.liked.push(t); });
  const aIds = new Set(state.artistsFollowed.map((a) => String(a.id)));
  (d.artists || []).forEach((a) => { if (a.id && !aIds.has(String(a.id))) state.artistsFollowed.push(a); });
  save('liked', state.liked); save('artists', state.artistsFollowed);
  syncSoon('likes'); syncSoon('artists');
  return d;
}
function userRow(u, opts = {}) {
  return `<div class="item user-row"><button class="item" style="min-height:0;padding:0;flex:1;min-width:0;width:auto" data-act="user-open" data-u="${esc(u.username)}">${avatar(u)}
    <span class="item-text"><span class="item-title" style="display:block">${esc(u.name)}</span><span class="item-sub" style="display:block">@${esc(u.username)}${u.bio ? ' · ' + esc(u.bio) : ''}</span></span></button>
    ${opts.follow && state.me && u.username !== state.me.username ? `<button class="follow-pill sm" data-act="user-follow" data-u="${esc(u.username)}">Follow</button>` : ''}</div>`;
}
function feedItem(it, list, i) {
  const d = it.data || {}, who = `<button class="feed-who" data-act="user-open" data-u="${esc(it.user.username)}">${esc(it.user.name)}</button>`;
  let what = '', thing = '';
  if (it.type === 'like') { what = d.kind === 'episode' ? 'liked an episode' : 'liked a song'; thing = `<button class="feed-thing" data-act="play" data-list="${list}" data-i="${i}">${img(d.art)}<span><b>${esc(d.title)}</b><small>${esc(d.artist)}</small></span><i>${ICON.play}</i></button>`; }
  else if (it.type === 'artist') { what = 'followed an artist'; thing = `<button class="feed-thing" data-act="artist-open" data-name="${esc(d.name)}" data-id="${esc(String(d.artistId || '').replace(/\D/g, ''))}">${d.pic ? `<img class="art round-art" src="${esc(d.pic)}" alt="">` : ''}<span><b>${esc(d.name)}</b><small>Artist</small></span>${ICON.chev}</button>`; }
  else if (it.type === 'follow') { what = `started following <button class="feed-who" data-act="user-open" data-u="${esc(d.username)}">${esc(d.name)}</button>`; }
  else if (it.type === 'share') { what = 'shared'; thing = `<button class="feed-thing" data-act="play" data-list="${list}" data-i="${i}">${img(d.art)}<span><b>${esc(d.title)}</b><small>${esc(d.artist)}</small></span><i>${ICON.play}</i></button>`; }
  return `<div class="feed-item">${avatar(it.user)}<div class="feed-body"><div class="feed-line">${who} ${what} <span class="feed-time">${ago(it.at)}</span></div>${thing}</div></div>`;
}
async function renderAccount() {
  if (!state.me) return renderSignIn();
  const me = state.me;
  main.innerHTML = `<div class="header"><h1 class="h-wide">Profile</h1><button class="round" data-act="goto" data-view="settings" aria-label="Settings">${ICON.gear}</button></div>
    <div class="profile-head"><button class="pic-tap" data-act="pic-tap" aria-label="Change profile picture">${avatar(me, 'xl')}<i>${ICON.camera}</i></button><div class="profile-info"><div class="profile-name">${esc(me.name)}</div><div class="item-sub">@${esc(me.username)}</div>
      ${me.bio ? `<div class="profile-bio">${esc(me.bio)}</div>` : ''}
      <div class="profile-counts" id="myCounts"><button data-act="user-list" data-u="${esc(me.username)}" data-kind="followers"><b>–</b> followers</button><button data-act="user-list" data-u="${esc(me.username)}" data-kind="following"><b>–</b> following</button></div></div></div>
    <div class="profile-btns"><button class="btn" data-act="acc-edit">${ICON.edit} Edit profile</button><button class="btn" data-act="user-share" data-u="${esc(me.username)}">${ICON.share2} Share profile</button><button class="btn" data-act="user-open" data-u="${esc(me.username)}">${ICON.user} View as others</button></div>
    <div class="artist-tabs" role="tablist">${[['feed', 'Activity'], ['people', 'Find people'], ['privacy', 'Account']].map(([k, l]) => `<button role="tab" aria-selected="${state.accTab === k}" class="${state.accTab === k ? 'on' : ''}" data-act="acc-tab" data-tab="${k}">${l}</button>`).join('')}</div>
    <div id="accBody" style="padding-top:8px">${skeletonList(4)}</div>`;
  api('/me').then((d) => { state.me = d.user; save('me', d.user); const c = $('#myCounts'); if (c) c.innerHTML = `<button data-act="user-list" data-u="${esc(me.username)}" data-kind="followers"><b>${d.followers}</b> follower${d.followers === 1 ? '' : 's'}</button><button data-act="user-list" data-u="${esc(me.username)}" data-kind="following"><b>${d.following}</b> following</button>`; }).catch(() => {});
  if (me.isAdmin) $('.profile-btns')?.insertAdjacentHTML('beforeend', `<button class="btn btn-gold" data-act="goto" data-view="manager">${ICON.shield} Manager</button>`);
  if (!me.email) $('.profile-btns')?.insertAdjacentHTML('afterend', `<button class="email-nudge" data-act="acc-email">${ICON.info}<span><b>Add your email</b><small>So you can reset your password if you forget it</small></span>${ICON.chev}</button>`);
  renderAccTab();
}
async function renderAccTab() {
  const body = $('#accBody'); if (!body) return;
  if (state.accTab === 'feed') {
    try {
      const d = await api('/feed');
      if (state.accTab !== 'feed' || !$('#accBody')) return;
      lists.feed = d.items.map((it) => it.data);
      $('#accBody').innerHTML = d.items.length ? `<div class="feed">${d.items.map((it, i) => feedItem(it, 'feed', i)).join('')}</div>`
        : `<div class="empty">Nothing here yet. Follow people to see the songs and episodes they like and the artists they follow.</div><button class="btn btn-solid" data-act="acc-tab" data-tab="people">${ICON.user} Find people</button>`;
    } catch (e) { const box = $('#accBody'); if (box) box.innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
  } else if (state.accTab === 'people') {
    body.innerHTML = `<label class="search">${ICON.search}<input id="peopleQ" type="search" placeholder="Search by name or @username" aria-label="Search people"></label><div id="peopleRes">${skeletonList(4)}</div>`;
    const run = debounce(async (q) => {
      try {
        const d = q.trim() ? await api('/search?q=' + encodeURIComponent(q)) : await api('/people');
        const box = $('#peopleRes'); if (!box) return;
        const others = d.users.filter((u) => u.username !== state.me?.username);
        box.innerHTML = (q.trim() ? '' : section('New on ' + APP_NAME)) + (others.length ? `<div class="list">${others.map((u) => userRow(u, { follow: true })).join('')}</div>` : '<div class="empty">No one found.</div>');
        markFollowButtons();
      } catch (e) { const box = $('#peopleRes'); if (box) box.innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
    }, 300);
    $('#peopleQ').addEventListener('input', (e) => run(e.target.value));
    run('');
  } else {
    const me = state.me;
    body.innerHTML = `<div class="setting-row"><div><b>Public activity</b><div class="item-sub">Let people see your likes, followed artists and activity. Your name and @username are always visible.</div></div>
        <button class="switch ${me.public ? 'on' : ''}" data-act="acc-public" role="switch" aria-checked="${!!me.public}" aria-label="Public activity"><i></i></button></div>
      <div class="setting-row pk-setting"><div style="flex:1"><b>${bioName()} / fingerprint sign-in</b><div class="item-sub">Sign in with your face or fingerprint instead of typing your password. Each device you add appears here.</div><div id="pkBox" style="margin-top:8px">${skeletonList(1)}</div></div></div>
      <div class="setting-row"><div><b>Email</b><div class="item-sub">${me.email ? esc(me.email) + ' · only used to reset your password' : 'Add an email so you can reset your password if you forget it.'}</div></div>
        <button class="btn" data-act="acc-email">${me.email ? 'Change' : 'Add email'}</button></div>
      <div class="setting-row"><div><b>Synced</b><div class="item-sub">${likedSongs().length} liked songs, ${likedEpisodes().length} liked episodes and ${state.artistsFollowed.length} artists are saved to your account, so they appear on any phone you sign in on.</div></div></div>
      <button class="btn" style="margin-top:12px" data-act="acc-signout">Sign out</button>
      <button class="btn danger-btn" style="margin-top:12px" data-act="acc-delete">Delete my account</button>`;
    renderPasskeys();
  }
}
// Follow buttons in a people list show the right state.
async function markFollowButtons() {
  if (!state.me) return;
  try {
    const d = await api(`/users/${state.me.username}/following`);
    const set = new Set(d.users.map((u) => u.username));
    $$('[data-act="user-follow"]').forEach((b) => { const on = set.has(b.dataset.u); b.classList.toggle('on', on); b.textContent = on ? 'Following' : 'Follow'; });
  } catch { /* offline */ }
}
function renderSignIn() {
  const mode = state.authMode;   // signin | signup | forgot | code | newpass
  const remembered = load('lastLogin', '');
  const titles = { signin: 'Sign in', signup: 'Create account', forgot: 'Reset password', code: 'Reset password', newpass: 'New password' };
  let form = '';
  if (mode === 'signin' || mode === 'signup') {
    const up = mode === 'signup';
    form = `${!up && pkSupported() ? `<button class="pk-go" data-act="pk-signin">${ICON.faceid}<span>Sign in with ${bioName()}</span></button><div class="or-line"><span>or use your password</span></div>` : ''}
      <div class="chips" role="tablist"><button class="chip ${up ? '' : 'active'}" data-act="auth-mode" data-mode="signin">Sign in</button><button class="chip ${up ? 'active' : ''}" data-act="auth-mode" data-mode="signup">Create account</button></div>
      <form id="authForm" method="post" action="#account" autocomplete="on">
        ${up ? `<label class="field-label">Email<input class="field" name="email" id="username" type="email" autocomplete="username email" required maxlength="254" inputmode="email" autocapitalize="none" spellcheck="false" placeholder="you@example.com"></label>
        <label class="field-label">Username<input class="field" name="handle" id="handle" autocomplete="nickname" required minlength="3" maxlength="20" pattern="[A-Za-z0-9_.]{3,20}" autocapitalize="none" spellcheck="false" placeholder="letters, numbers, _ or ."></label>
        <label class="field-label">Your name<input class="field" name="name" autocomplete="name" maxlength="40" placeholder="How friends will see you"></label>`
        : `<label class="field-label">Email or username<input class="field" name="username" id="username" autocomplete="username webauthn" required maxlength="254" autocapitalize="none" spellcheck="false" value="${esc(remembered)}" placeholder="you@example.com or @username"></label>`}
        <label class="field-label">Password<span class="pw-wrap"><input class="field" name="password" id="password" type="password" autocomplete="${up ? 'new-password' : 'current-password'}" required minlength="${up ? 8 : 1}" placeholder="${up ? 'At least 8 characters' : ''}"><button type="button" class="pw-eye" data-act="pw-toggle" aria-label="Show password">${ICON.eye}</button></span></label>
        <label class="check-row"><input type="checkbox" name="remember" ${load('rememberLogin', true) ? 'checked' : ''}> Remember my email on this phone</label>
        <div class="auth-err" id="authErr" role="alert"></div>
        <button class="btn btn-solid auth-go" type="submit">${up ? 'Create account' : 'Sign in'}</button>
      </form>
      ${up ? '<p class="item-sub" style="margin-top:12px">Your email is only used to reset your password. Nobody else sees it.</p>' : '<button class="more forgot-link" data-act="auth-mode" data-mode="forgot">Forgot password?</button>'}`;
  } else if (mode === 'forgot') {
    form = `<p class="item-sub">Type the email on your account. We’ll send a 6-digit code and a link to choose a new password.</p>
      <form id="authForm"><label class="field-label">Email<input class="field" name="email" type="email" autocomplete="email" required inputmode="email" autocapitalize="none" value="${esc(remembered.includes('@') ? remembered : '')}"></label>
      <div class="auth-err" id="authErr" role="alert"></div><button class="btn btn-solid auth-go" type="submit">Send reset email</button></form>
      <button class="more forgot-link" data-act="auth-mode" data-mode="signin">Back to sign in</button>`;
  } else if (mode === 'code') {
    form = `<p class="item-sub">We sent a code to <b>${esc(state.resetEmail || '')}</b>. It works for 30 minutes. Check spam if you don’t see it.</p>
      <form id="authForm" method="post" action="#account"><input type="text" name="username" autocomplete="username" value="${esc(state.resetEmail || '')}" hidden><label class="field-label">6-digit code<input class="field code-field" name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required></label>
      <label class="field-label">New password<input class="field" name="password" type="password" autocomplete="new-password" minlength="8" required placeholder="At least 8 characters"></label>
      <div class="auth-err" id="authErr" role="alert"></div><button class="btn btn-solid auth-go" type="submit">Save new password</button></form>
      <button class="more forgot-link" data-act="auth-mode" data-mode="forgot">Send another email</button>`;
  } else {
    form = `<p class="item-sub">Choose a new password for your account.</p>
      <form id="authForm" method="post" action="#account"><input type="text" name="username" autocomplete="username" value="${esc(remembered)}" hidden>
      <label class="field-label">New password<input class="field" name="password" type="password" autocomplete="new-password" minlength="8" required placeholder="At least 8 characters"></label>
      <div class="auth-err" id="authErr" role="alert"></div><button class="btn btn-solid auth-go" type="submit">Save new password</button></form>`;
  }
  main.innerHTML = `<div class="header"><h1 class="h-wide">${titles[mode]}</h1></div>
    <div class="auth">${mode === 'signin' || mode === 'signup' ? '<p class="item-sub" style="margin:0 0 14px">Sign in to follow friends, see what they like, share your profile, and keep your likes and artists on every phone.</p>' : ''}${form}</div>`;
  $('#authForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.target), btn = $('.auth-go'), err = $('#authErr');
    btn.disabled = true; err.textContent = '';
    try {
      if (mode === 'forgot') {
        const email = String(f.get('email') || '').trim().toLowerCase();
        await api('/forgot', { method: 'POST', body: { email } });
        state.resetEmail = email; state.authMode = 'code'; renderSignIn(); return;
      }
      let d;
      if (mode === 'code') d = await api('/reset', { method: 'POST', body: { email: state.resetEmail, code: String(f.get('code') || '').trim(), password: f.get('password') } });
      else if (mode === 'newpass') d = await api('/reset', { method: 'POST', body: { token: state.resetToken, password: f.get('password') } });
      else {
        const up = mode === 'signup';
        const ident = String(f.get(up ? 'email' : 'username') || '').trim().toLowerCase();
        d = await api(up ? '/signup' : '/login', { method: 'POST', body: { username: up ? String(f.get('handle') || '').trim().toLowerCase() : ident, email: up ? ident : undefined, name: f.get('name') || undefined, password: f.get('password') } });
        const remember = !!f.get('remember');
        save('rememberLogin', remember); save('lastLogin', remember ? ident : '');
      }
      setSession(d.token, d.user);
      state.resetToken = null;
      savePasswordOnPhone(d.user.email || String(f.get('username') || f.get('email') || d.user.username), f.get('password'), d.user.name);
      await mergeFromAccount().catch(() => {});
      toast(mode === 'signup' ? `Welcome, ${d.user.name}` : mode === 'signin' ? `Signed in as @${d.user.username}` : 'Password changed · you’re signed in');
      state.accTab = mode === 'signup' ? 'people' : 'feed';
      pkAbort?.abort();
      renderAccount();
      setTimeout(offerPasskey, 700);
    } catch (x) { err.textContent = x.message; btn.disabled = false; }
  });
  if (mode === 'signin') (async () => { if (!load('pkOn', false)) await offerSavedPassword(); if (pkSupported() && state.authMode === 'signin' && !state.me) passkeySignIn(true); })();
}
/* ---------- passkeys: sign in with Face ID / fingerprint ---------- */
const pkSupported = () => !!(window.PublicKeyCredential && navigator.credentials?.create) && location.protocol === 'https:' || (window.PublicKeyCredential && location.hostname === 'localhost');
const b64uEnc = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64uDec = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0)).buffer;
const bioName = () => /iPhone|iPad/.test(navigator.userAgent) ? 'Face ID' : /Mac/.test(navigator.userAgent) ? 'Touch ID' : /Android/.test(navigator.userAgent) ? 'fingerprint' : 'Windows Hello';
function deviceName() {
  const ua = navigator.userAgent;
  const dev = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? ((ua.match(/Android [^;]*;\s*([^;)]+)/) || [])[1] || 'Android phone').replace(/ Build.*/, '') : /Mac/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows PC' : 'This device';
  return dev.slice(0, 40);
}
let pkAbort = null;
async function setupPasskey() {
  if (!pkSupported()) { toast('This browser can’t use Face ID / fingerprint sign-in'); return false; }
  try {
    const o = await api('/passkey/register/options', { method: 'POST' });
    const pk = o.publicKey;
    pk.challenge = b64uDec(pk.challenge); pk.user.id = b64uDec(pk.user.id);
    pk.excludeCredentials = (pk.excludeCredentials || []).map((c) => ({ ...c, id: b64uDec(c.id) }));
    pkAbort?.abort();
    const cred = await navigator.credentials.create({ publicKey: pk });
    await api('/passkey/register/verify', { method: 'POST', body: { challengeId: o.challengeId, name: deviceName(),
      credential: { id: cred.id, type: cred.type, response: { clientDataJSON: b64uEnc(cred.response.clientDataJSON), attestationObject: b64uEnc(cred.response.attestationObject), transports: cred.response.getTransports?.() || [] } } } });
    save('pkOn', true);
    toast(`${bioName()} sign-in is on for this device`);
    return true;
  } catch (x) {
    if (x.name === 'InvalidStateError') toast('This device already has Face ID / fingerprint sign-in for your account');
    else if (x.name === 'NotAllowedError') toast('Cancelled');
    else toast(x.message || 'Couldn’t set it up. Try again.');
    return false;
  }
}
// conditional = true: offer the passkey quietly in the email box's autofill list
async function passkeySignIn(conditional = false) {
  if (!pkSupported()) return;
  if (conditional && !(await PublicKeyCredential.isConditionalMediationAvailable?.().catch(() => false))) return;
  pkAbort?.abort();
  const ctl = new AbortController(); pkAbort = ctl;
  try {
    const o = await api('/passkey/login/options', { method: 'POST' });
    const pk = { ...o.publicKey, challenge: b64uDec(o.publicKey.challenge) };
    const cred = await navigator.credentials.get({ publicKey: pk, signal: ctl.signal, ...(conditional ? { mediation: 'conditional' } : {}) });
    if (!cred) return;
    const btn = $('.pk-go'); if (btn) btn.disabled = true;
    const d = await api('/passkey/login/verify', { method: 'POST', body: { challengeId: o.challengeId, credential: { id: cred.id, type: cred.type,
      response: { clientDataJSON: b64uEnc(cred.response.clientDataJSON), authenticatorData: b64uEnc(cred.response.authenticatorData), signature: b64uEnc(cred.response.signature), userHandle: cred.response.userHandle ? b64uEnc(cred.response.userHandle) : null } } } });
    setSession(d.token, d.user); save('pkOn', true);
    await mergeFromAccount().catch(() => {});
    toast(`Signed in as @${d.user.username}`);
    state.accTab = 'feed'; renderAccount();
  } catch (x) {
    if (ctl.signal.aborted || x.name === 'AbortError') return;
    const err = $('#authErr');
    const msg = x.name === 'NotAllowedError' ? 'Cancelled, or no Face ID / fingerprint sign-in saved on this device yet. Sign in with your password, then turn it on.' : x.message;
    if (!conditional && err) err.textContent = msg;
    const btn = $('.pk-go'); if (btn) btn.disabled = false;
  } finally { if (pkAbort === ctl) pkAbort = null; }
}
// After a password sign-in, offer to turn it on (once per device unless they choose it later).
function offerPasskey() {
  if (!pkSupported() || load('pkOn', false) || load('pkAsked', false)) return;
  save('pkAsked', true);
  openSheet('Sign in faster', `<div class="pk-offer"><div class="pk-icon">${ICON.faceid}</div>
    <p>Use <b>${bioName()}</b> to sign in to Pulse Stream next time. No password to type.</p>
    <p class="item-sub">Your face or fingerprint never leaves this device. Pulse Stream only gets a secure key that works on this site alone.</p>
    <button class="btn btn-solid pk-wide" data-act="pk-setup">${ICON.faceid} Turn on ${bioName()}</button>
    <button class="more" data-act="sheet-close" style="margin-top:10px">Not now</button></div>`);
}
async function renderPasskeys() {
  const box = $('#pkBox'); if (!box) return;
  if (!pkSupported()) { box.innerHTML = '<div class="item-sub">This browser can’t use Face ID / fingerprint sign-in. Open Pulse Stream in Safari or Chrome on your phone.</div>'; return; }
  try {
    const d = await api('/passkeys');
    if (!$('#pkBox')) return;
    lists.passkeys = d.passkeys;
    $('#pkBox').innerHTML = (d.passkeys.length ? d.passkeys.map((k, i) => `<div class="pk-row">${ICON.faceid}<span><b>${esc(k.name)}</b><small>Added ${dt(k.created)}${k.last_used ? ' · last used ' + ago(k.last_used) : ''}</small></span><button class="btn" data-act="pk-remove" data-i="${i}">Remove</button></div>`).join('')
      : `<div class="item-sub">Not set up yet.</div>`) + `<button class="btn btn-solid" style="margin-top:10px" data-act="pk-setup">${ICON.faceid} ${d.passkeys.length ? 'Add this device' : 'Turn on ' + bioName()}</button>`;
  } catch (x) { if ($('#pkBox')) $('#pkBox').innerHTML = `<div class="item-sub">${esc(x.message)}</div>`; }
}
// Ask the phone's password manager to keep the sign-in (Android / Chrome do this here;
// iPhone's Keychain offers on its own when the form is sent, thanks to the autocomplete markup).
function savePasswordOnPhone(id, password, name) {
  if (!id || !password || !window.PasswordCredential || !navigator.credentials?.store) return;
  try { navigator.credentials.store(new PasswordCredential({ id, password: String(password), name: name || id })).catch(() => {}); } catch { /* not allowed here */ }
}
// On the sign-in screen, offer the saved sign-in from the phone's password manager.
async function offerSavedPassword() {
  if (!window.PasswordCredential || !navigator.credentials?.get || state.me) return;
  try {
    const c = await navigator.credentials.get({ password: true, mediation: 'optional' });
    if (!c || !c.password || state.me || state.authMode !== 'signin') return;
    const u = $('#username'), pw = $('#password');
    if (u && pw) { u.value = c.id; pw.value = c.password; $('.auth-go')?.focus(); toast('Saved sign-in filled in · tap Sign in'); }
  } catch { /* none saved */ }
}
function editEmail() {
  const me = state.me;
  openSheet(me.email ? 'Change email' : 'Add email', `<form id="emailForm"><p class="item-sub">Used only to reset your password. Nobody else sees it.</p>
    <label class="field-label">Email<input class="field" name="email" type="email" autocomplete="email" required value="${esc(me.email || '')}" inputmode="email" autocapitalize="none"></label>
    <label class="field-label">Your password<input class="field" name="password" type="password" autocomplete="current-password" required></label>
    <div class="auth-err" id="emailErr" role="alert"></div><button class="btn btn-solid" type="submit">Save email</button></form>`);
  $('#emailForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    try {
      const d = await api('/me/email', { method: 'PUT', body: { email: f.get('email'), password: f.get('password') } });
      state.me = d.user; save('me', d.user);
      if (load('rememberLogin', true)) save('lastLogin', d.user.email);
      closeSheet(); toast('Email saved'); renderAccTab();
    } catch (x) { $('#emailErr').textContent = x.message; }
  });
}
async function renderUser() {
  const name = state.profile?.name;
  if (!name) return go('account');
  main.innerHTML = `<div class="header"><button class="round" data-act="back" aria-label="Back">${ICON.back}</button></div>${skeletonList(5)}`;
  let d;
  try { d = await api('/users/' + encodeURIComponent(name)); } catch (e) { main.innerHTML = `<div class="header"><button class="round" data-act="back" aria-label="Back">${ICON.back}</button></div><div class="empty">${esc(e.message)}</div>`; return; }
  if (state.profile?.name !== name || state.view !== 'user') return;
  state.profile.data = d;
  const u = d.user, hidden = !u.public && !d.self;
  lists.uLikes = d.likes; lists.uFeed = d.activity.map((it) => it.data);
  main.innerHTML = `<div class="header"><button class="round" data-act="back" aria-label="Back">${ICON.back}</button><button class="round" data-act="user-share" data-u="${esc(u.username)}" aria-label="Share profile">${ICON.share2}</button></div>
    <div class="profile-head">${avatar(u, 'xl')}<div class="profile-info"><div class="profile-name">${esc(u.name)}</div><div class="item-sub">@${esc(u.username)}${d.followsYou ? ' <span class="follows-you">Follows you</span>' : ''}</div>
      ${u.bio ? `<div class="profile-bio">${esc(u.bio)}</div>` : ''}
      <div class="profile-counts"><button data-act="user-list" data-u="${esc(u.username)}" data-kind="followers"><b id="uFollowers">${d.followers}</b> follower${d.followers === 1 ? '' : 's'}</button><button data-act="user-list" data-u="${esc(u.username)}" data-kind="following"><b>${d.following}</b> following</button></div></div></div>
    <div class="profile-btns">${d.self ? `<button class="btn" data-act="goto" data-view="account">${ICON.edit} Your profile</button>`
      : state.me ? `<button class="follow-pill big ${d.isFollowing ? 'on' : ''}" data-act="user-follow" data-u="${esc(u.username)}">${d.isFollowing ? 'Following' : d.followsYou ? 'Follow back' : 'Follow'}</button>`
      : `<button class="btn btn-solid" data-act="goto" data-view="account">Sign in to follow</button>`}</div>
    ${hidden ? '<div class="empty">This profile’s activity is private.</div>' : `
    <div class="artist-tabs" role="tablist">${[['activity', 'Activity'], ['liked', `Liked · ${d.likes.length}`], ['artists', `Artists · ${d.artists.length}`]].map(([k, l]) => `<button role="tab" aria-selected="${state.profileTab === k}" class="${state.profileTab === k ? 'on' : ''}" data-act="profile-tab" data-tab="${k}">${l}</button>`).join('')}</div>
    <div id="profileBody" style="padding-top:8px"></div>`}`;
  if (!hidden) renderProfileTab();
}
function renderProfileTab() {
  const d = state.profile?.data, body = $('#profileBody'); if (!d || !body) return;
  if (state.profileTab === 'liked') body.innerHTML = d.likes.length ? `<div class="list">${d.likes.map((t, i) => (t.kind === 'episode' ? epRow : itemRow)(t, 'uLikes', i)).join('')}</div>` : '<div class="empty">No likes yet.</div>';
  else if (state.profileTab === 'artists') body.innerHTML = d.artists.length ? `<div class="row wrap">${d.artists.map(artistBubble).join('')}</div>` : '<div class="empty">Not following any artists yet.</div>';
  else body.innerHTML = d.activity.length ? `<div class="feed">${d.activity.map((it, i) => feedItem(it, 'uFeed', i)).join('')}</div>` : '<div class="empty">No activity yet.</div>';
}
async function toggleUserFollow(btn) {
  if (!state.me) { go('account'); return; }
  const u = btn.dataset.u, on = !btn.classList.contains('on');
  btn.classList.toggle('on', on); btn.textContent = on ? 'Following' : 'Follow';
  try {
    const d = await api(`/users/${encodeURIComponent(u)}/follow`, { method: on ? 'POST' : 'DELETE' });
    const c = $('#uFollowers'); if (c && state.profile?.name === u) c.textContent = d.followers;
    toast(on ? `Following @${u}` : `Unfollowed @${u}`);
  } catch (e) { btn.classList.toggle('on', !on); btn.textContent = !on ? 'Following' : 'Follow'; toast(e.message); }
}
async function showUserList(u, kind) {
  openSheet(kind === 'followers' ? `Followers of @${u}` : `@${u} follows`, `<div id="ulist">${skeletonList(3)}</div>`);
  try {
    const d = await api(`/users/${encodeURIComponent(u)}/${kind}`);
    const box = $('#ulist'); if (!box) return;
    box.innerHTML = d.users.length ? `<div class="list">${d.users.map((x) => userRow(x, { follow: true })).join('')}</div>` : `<div class="empty">${kind === 'followers' ? 'No followers yet.' : 'Not following anyone yet.'}</div>`;
    markFollowButtons();
  } catch (e) { const box = $('#ulist'); if (box) box.innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
}
// Profile picture: cropped to a square and shrunk on the phone (about 30 KB), then saved to the account.
async function uploadPicture(file) {
  if (!/^image\//.test(file.type) && !/\.(heic|heif|jpe?g|png|webp|gif)$/i.test(file.name)) { toast('Choose a photo'); return; }
  try {
    toast('Saving picture…');
    const url = URL.createObjectURL(file);
    const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('This photo type can’t be read here. Try a JPEG or PNG.')); i.src = url; });
    const side = Math.min(im.naturalWidth, im.naturalHeight), size = 320;
    const c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d'); g.fillStyle = '#121315'; g.fillRect(0, 0, size, size);
    g.drawImage(im, (im.naturalWidth - side) / 2, (im.naturalHeight - side) / 2, side, side, 0, 0, size, size);
    URL.revokeObjectURL(url);
    let q = 0.86, data = c.toDataURL('image/jpeg', q);
    while (data.length > 190000 && q > 0.4) { q -= 0.12; data = c.toDataURL('image/jpeg', q); }
    const d = await api('/me/avatar', { method: 'PUT', body: { image: data } });
    state.me = d.user; save('me', d.user);
    const pv = $('#picPreview'); if (pv) pv.innerHTML = avatar(d.user, 'xl');
    toast('Profile picture saved');
    if (state.view === 'account') { closeSheet(); renderAccount(); }
  } catch (x) { toast(x.message); }
}
function editProfile() {
  const me = state.me;
  const colors = ['#10B981', '#E3C26B', '#6C8CF5', '#F26D6D', '#B57CF2', '#F2A65A', '#3CC6D8', '#E06AB0'];
  openSheet('Edit profile', `<div class="pic-edit"><span id="picPreview">${avatar(me, 'xl')}</span><div>
      <label class="btn btn-solid pic-btn">${ICON.camera} ${me.avatar ? 'Change picture' : 'Add picture'}<input type="file" accept="image/*" id="picFile" hidden></label>
      ${me.avatar ? `<button class="btn" type="button" data-act="pic-remove">${ICON.trash} Remove</button>` : ''}</div></div>
    <form id="editForm">
    <label class="field-label">Name<input class="field" name="name" maxlength="40" value="${esc(me.name)}"></label>
    <label class="field-label">Bio<input class="field" name="bio" maxlength="160" value="${esc(me.bio || '')}" placeholder="A few words about you"></label>
    <div class="field-label">Colour</div><div class="color-pick">${colors.map((c) => `<label><input type="radio" name="color" value="${c}" ${c === me.color ? 'checked' : ''}><span style="background:${c}"></span></label>`).join('')}</div>
    <button class="btn btn-solid" type="submit" style="margin-top:14px">Save</button></form>`);
  $('#picFile').addEventListener('change', (e) => { const f = e.target.files?.[0]; if (f) uploadPicture(f); });
  $('#editForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    try { const d = await api('/me', { method: 'PATCH', body: { name: f.get('name'), bio: f.get('bio'), color: f.get('color') } }); state.me = d.user; save('me', d.user); closeSheet(); renderAccount(); toast('Profile saved'); }
    catch (x) { toast(x.message); }
  });
}

/* ---------- Manager page (owner only; the server checks this too) ---------- */
const dt = (ms) => ms ? new Date(ms).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '—';
async function renderManager() {
  if (!state.me?.isAdmin) { main.innerHTML = `<div class="header"><h1 class="h-wide">Manager</h1></div><div class="empty">Only the Pulse Stream manager can open this page.</div>`; return; }
  main.innerHTML = `<div class="header"><button class="round" data-act="back" aria-label="Back">${ICON.back}</button><h1 class="h-wide">Manager</h1><button class="round" data-act="mgr-export" aria-label="Download backup">${ICON.download}</button></div>
    <div class="mgr-stats" id="mgrStats">${skeletonList(2)}</div>
    <label class="search">${ICON.search}<input id="mgrQ" type="search" placeholder="Search name, @username or email" aria-label="Search users"></label>
    <div id="mgrUsers">${skeletonList(5)}</div>
    <button class="btn" style="margin-top:14px" data-act="mgr-export">${ICON.download} Download backup to this device</button>
    <p class="item-sub" style="white-space:normal">The backup has every account’s name, @username, email, join date and who follows whom. Passwords are never included: nobody can read them.</p>`;
  api('/admin/stats').then((d) => {
    const box = $('#mgrStats'); if (!box) return;
    const card = (n, l) => `<div class="mgr-card"><b>${Number(n).toLocaleString()}</b><span>${l}</span></div>`;
    box.innerHTML = card(d.users, 'accounts') + card(d.newThisWeek, 'new this week') + card(d.activeThisMonth, 'active this month') + card(d.follows, 'follows') + card(d.likes, 'likes shared') + card(d.shareOpens, 'share-link opens')
      + `<div class="mgr-note">${d.emailReset ? 'Reset emails: on' : 'Reset emails: off (connect Resend)'} · ${d.noEmail} without email · ${d.blocked} blocked</div>`;
  }).catch((e) => { const box = $('#mgrStats'); if (box) box.innerHTML = `<div class="empty">${esc(e.message)}</div>`; });
  const run = debounce(async (q) => {
    try {
      const d = await api('/admin/users?q=' + encodeURIComponent(q));
      const box = $('#mgrUsers'); if (!box) return;
      lists.mgr = d.users;
      box.innerHTML = d.users.length ? `<div class="list">${d.users.map((u, i) => `<button class="item mgr-row ${u.blocked ? 'blocked' : ''}" data-act="mgr-user" data-i="${i}">${avatar(u)}
          <span class="item-text"><span class="item-title" style="display:block">${esc(u.name)} ${u.admin ? '<i class="mgr-tag gold">Manager</i>' : ''}${u.blocked ? '<i class="mgr-tag red">Blocked</i>' : ''}</span>
          <span class="item-sub" style="display:block">@${esc(u.username)} · ${u.email ? esc(u.email) : 'no email'}</span>
          <span class="item-sub" style="display:block">Joined ${dt(u.created)} · last seen ${u.lastSeen ? ago(u.lastSeen) : 'never'} · ${u.followers} followers</span></span>${ICON.chev}</button>`).join('')}</div>`
        : '<div class="empty">No accounts found.</div>';
    } catch (e) { const box = $('#mgrUsers'); if (box) box.innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
  }, 300);
  $('#mgrQ').addEventListener('input', (e) => run(e.target.value));
  run('');
}
function managerUserSheet(u) {
  state.mgrUser = u;
  const opt = (act, icon, label, cls = '') => `<button class="sheet-opt ${cls}" data-act="${act}">${icon}<span>${label}</span></button>`;
  openSheet('@' + u.username, `<div class="item" style="pointer-events:none">${avatar(u)}<span class="item-text"><span class="item-title" style="display:block">${esc(u.name)}</span><span class="item-sub" style="display:block">${u.email ? esc(u.email) : 'No email'} · signed in on ${u.devices} device${u.devices === 1 ? '' : 's'}</span></span></div>
    <div class="sheet-opts">
      ${opt('mgr-view', ICON.user, 'View profile')}
      ${opt('mgr-reset', ICON.info, u.email ? 'Send password reset email' : 'Send reset email (needs an email on the account)')}
      ${opt('mgr-temp', ICON.edit, 'Set a temporary password')}
      ${opt('mgr-signout', ICON.undo, 'Sign out of all devices')}
      ${u.admin ? '' : opt('mgr-block', ICON.shield, u.blocked ? 'Unblock account' : 'Block account', u.blocked ? '' : 'danger')}
      ${u.admin ? '' : opt('mgr-delete', ICON.trash, 'Delete account', 'danger')}
    </div>`);
}
async function mgrAction(act) {
  const u = state.mgrUser; if (!u) return;
  const path = '/admin/users/' + encodeURIComponent(u.username);
  try {
    if (act === 'mgr-view') { closeSheet(); state.profile = { name: u.username }; location.hash = 'user/' + u.username; return; }
    if (act === 'mgr-reset') { const d = await api(path + '/reset-email', { method: 'POST' }); closeSheet(); toast('Reset email sent to ' + d.to); return; }
    if (act === 'mgr-signout') { await api(path + '/signout', { method: 'POST' }); closeSheet(); toast(`@${u.username} is signed out everywhere`); return; }
    if (act === 'mgr-temp') {
      openSheet('Temporary password', `<p class="item-sub">This replaces @${esc(u.username)}’s password and signs them out everywhere. Give them the new password privately; they can change it with “Forgot password?” later.</p><button class="btn btn-solid" data-act="mgr-temp-yes">Make a temporary password</button>`);
      return;
    }
    if (act === 'mgr-temp-yes') {
      const d = await api(path + '/temp-password', { method: 'POST' });
      openSheet('Temporary password', `<p class="item-sub">New password for @${esc(u.username)}. It’s shown only now.</p><div class="temp-pw" id="tempPw">${esc(d.password)}</div><button class="btn btn-solid" data-act="mgr-copy">${ICON.link} Copy</button>`);
      return;
    }
    if (act === 'mgr-copy') { navigator.clipboard.writeText($('#tempPw').textContent).then(() => toast('Copied'), () => {}); return; }
    if (act === 'mgr-block') { const d = await api(path + '/block', { method: 'POST', body: { blocked: !u.blocked } }); closeSheet(); toast(d.blocked ? `@${u.username} is blocked` : `@${u.username} is unblocked`); renderManager(); return; }
    if (act === 'mgr-delete') { openSheet('Delete account?', `<p class="item-sub">This removes @${esc(u.username)}’s profile, follows and activity. It can’t be undone.</p><button class="btn danger-btn" data-act="mgr-delete-yes">Delete @${esc(u.username)}</button>`); return; }
    if (act === 'mgr-delete-yes') { await api(path, { method: 'DELETE' }); closeSheet(); toast('Account deleted'); renderManager(); return; }
  } catch (e) { toast(e.message); }
}
async function mgrExport() {
  try {
    const d = await api('/admin/export');
    const csvCell = (v) => { const t = String(v ?? ''); return /[",\n]/.test(t) || /^[=+\-@]/.test(t) ? '"' + t.replace(/"/g, '""').replace(/^([=+\-@])/, "'$1") + '"' : t; };
    const head = ['username', 'name', 'email', 'bio', 'public', 'blocked', 'joined', 'followers', 'following', 'last_seen'];
    const lines = [head.join(','), ...d.users.map((u) => [u.username, u.name, u.email, u.bio, u.public ? 'yes' : 'no', u.blocked ? 'yes' : 'no', u.created ? new Date(u.created).toISOString() : '', u.followers, u.following, u.lastSeen ? new Date(u.lastSeen).toISOString() : ''].map(csvCell).join(','))];
    const flines = ['follower,follows,since', ...d.follows.map((f) => [f.follower, f.follows, new Date(f.created).toISOString()].map(csvCell).join(','))];
    const day = new Date().toISOString().slice(0, 10);
    const dl = (name, text) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + text], { type: 'text/csv' })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); };
    dl(`pulse-stream-users-${day}.csv`, lines.join('\n'));
    setTimeout(() => dl(`pulse-stream-follows-${day}.csv`, flines.join('\n')), 600);
    toast(`Backup saved · ${d.users.length} accounts`);
  } catch (e) { toast(e.message); }
}

function refreshSettings() { if (state.view === 'settings') renderSettings(); }
const APP_VERSION = '1.4.0';
const CONTACT_EMAIL = 'info@dailynoor.org';
function renderSettings() {
  const label = { off: 'Not connected', connecting: 'Connecting…', ready: 'Token saved · sign in to finish', connected: 'Connected · songs play in full', error: 'Problem: ' + AM.error }[AM.status];
  const color = { connected: 'var(--green)', error: 'var(--red)', connecting: 'var(--grey)', ready: 'var(--orange)', off: 'var(--chip)' }[AM.status];
  const fixedCount = Object.keys(state.offsets).length;
  const nFiles = state.files.length, nDl = state.downloads.size;
  const row = (title, sub, ctl) => `<div class="setting-row"><div style="flex:1;min-width:0"><b>${title}</b>${sub ? `<div class="item-sub">${sub}</div>` : ''}</div>${ctl || ''}</div>`;
  const sw = (act, on, name) => `<button class="switch ${on ? 'on' : ''}" data-act="${act}" role="switch" aria-checked="${!!on}" aria-label="${name}"><i></i></button>`;
  const driveOn = gdOn();
  main.innerHTML = `
    <div class="header"><h1 class="h-wide">Settings</h1></div>
    <h2 class="eyebrow">Playback</h2>
    <div class="panel settings">
      ${row('Autoplay next episode', 'When a podcast episode or lecture ends, the next one starts by itself.', sw('autoplay', state.autoplay, 'Autoplay next episode'))}
      ${row('Podcast speed', 'Speed for podcasts and lectures. Music always plays at normal speed.', `<button class="btn" data-act="speed">${state.speed}×</button>`)}
    </div>
    <h2 class="eyebrow">Your files &amp; downloads</h2>
    <div class="panel settings">
      ${row(`${nFiles} file${nFiles === 1 ? '' : 's'} in My Files`, 'Songs, lectures and Quran you added from this device.', `<button class="btn btn-solid" data-act="add-files">${ICON.plus} Add</button>`)}
      ${row('Google Drive sync', driveOn ? 'On · your files appear on every device you connect.' : 'Off · turn it on in My Library to see your files on every device.', `<button class="btn" data-act="goto" data-view="library">${driveOn ? 'Manage' : 'Set up'}</button>`)}
      ${row(`${nDl} downloaded episode${nDl === 1 ? '' : 's'}`, `${mb([...state.downloads.values()].reduce((x, d) => x + (d.size || 0), 0))} on this device, playable offline.`, nDl ? '<button class="btn" data-act="dl-clear">Delete all</button>' : '')}
      ${nFiles ? row('Remove all my files', 'Removes them from this device only.', '<button class="btn danger-btn" data-act="files-clear">Remove</button>') : ''}
    </div>
    <h2 class="eyebrow">Lyrics</h2>
    <div class="panel settings">
      ${row('Lyric timing fixes', `On 30-second previews the app guesses where the clip starts. Tap the line you hear and it remembers. You’ve fixed ${fixedCount} song${fixedCount === 1 ? '' : 's'}.`, fixedCount ? '<button class="btn" data-act="offsets-clear">Reset</button>' : '')}
    </div>
    ${APPLE_MUSIC_TOKEN || load('amToken', '') || state.me?.isAdmin || AM.status === 'connected' ? `    <h2 class="eyebrow">Apple Music · full songs</h2>
    <div class="panel">
      <span class="pill" style="background:${color}">${esc(label)}</span>
      <p class="empty">Without this, online songs are 30-second previews. With it, every song plays in full and the lyrics follow along exactly. Needs an Apple Music subscription.</p>
      ${AM.status === 'connected'
        ? '<button class="btn btn-solid" data-act="am-disconnect">Disconnect Apple Music</button>'
        : `${APPLE_MUSIC_TOKEN || !state.me?.isAdmin ? '' : `<label class="field-label" for="amTok">Developer token (manager only)</label>
          <textarea id="amTok" class="field" rows="3" placeholder="eyJhbGciOiJFUzI1NiIs…" spellcheck="false">${esc(load('amToken', ''))}</textarea>`}
          <button class="btn btn-solid" data-act="am-connect" ${AM.status === 'connecting' || (!APPLE_MUSIC_TOKEN && !load('amToken', '')) ? 'disabled' : ''}>Connect Apple Music</button>
          ${!APPLE_MUSIC_TOKEN && !load('amToken', '') ? '<p class="item-sub" style="margin-top:8px">Coming soon.</p>' : ''}`}
    </div>
` : ''}
    <h2 class="eyebrow">About</h2>
    <div class="panel settings">
      ${row('Pulse Stream', `Version ${APP_VERSION} · Free, no ads.`, '<button class="btn" data-act="check-update">Check for updates</button>')}
      ${row('Privacy Policy', 'What the app keeps and where.', '<a class="btn" href="privacy.html" target="_blank" rel="noopener">Open</a>')}
      ${row('Terms of Use', '', '<a class="btn" href="terms.html" target="_blank" rel="noopener">Open</a>')}
      ${!CONTACT_EMAIL.includes('@') ? '' : row('Contact &amp; feedback', 'Questions, ideas or a problem? Write to us.', '<a class="btn" href="mailto:${CONTACT_EMAIL}?subject=Pulse%20Stream">Email</a>')}
    </div>`;
}

/* ---------- clicks (one delegated handler) ---------- */
document.addEventListener('click', (e) => {
  const nav = e.target.closest('[data-view]');
  if (nav && !nav.dataset.act) {
    if (nav.dataset.tab) state.favTab = nav.dataset.tab;
    if (nav.dataset.view === 'podcasts') state.podShow = null;
    go(nav.dataset.view);
    return;
  }
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;
  const list = lists[el.dataset.list];
  const i = +el.dataset.i;
  switch (act) {
    case 'play': if (list) { state.context = contextFor(el.dataset.list); setQueue(list, i); if (window.innerWidth < 960 && el.closest('.hero')) go('now'); } break;
    case 'like': if (list) toggleLike(list[i]); break;
    case 'like-current': toggleLike(current()); break;
    case 'toggle': toggle(); break;
    case 'prev': prev(); break;
    case 'next': next(); break;
    case 'shuffle': state.shuffle = !state.shuffle; save('shuffle', state.shuffle); if (state.view === 'now') renderNow(); else { el.classList.toggle('on', state.shuffle); el.setAttribute('aria-pressed', state.shuffle); } toast(state.shuffle ? 'Shuffle on' : 'Shuffle off'); break;
    case 'repeat': state.repeat = { off: 'all', all: 'one', one: 'off' }[state.repeat]; save('repeat', state.repeat); renderNow(); toast('Repeat: ' + state.repeat); break;
    case 'back': if (history.length > 1) history.back(); else go(state.openPlaylist ? 'library' : state.islamSub ? 'islam' : 'home'); break;
    case 'goto': go(el.dataset.view); break;
    case 'add-files': $('#fileInput').click(); break;
    case 'fg-tab': state.fileTab = el.dataset.tab; renderLibrary(); break;
    case 'fg-open': { const g = lists.fileGroups?.[i]; if (g) { state.fileGroup = { tab: state.fileTab, key: g.key }; renderLibrary(); window.scrollTo?.(0, 0); main.scrollTop = 0; } break; }
    case 'fg-back': state.fileGroup = null; renderLibrary(); break;
    case 'gd-connect':
      openSheet('Same files on all your screens', `<div class="pk-offer"><div class="pk-icon">${ICON.cloud}</div>
        <p>Pulse Stream keeps your songs, lectures and Quran files in a <b>Pulse Stream</b> folder in your own Google Drive. Sign in to Google on each phone or computer and the same library appears.</p>
        <p class="item-sub">Pulse Stream can only see files it puts in that folder, not the rest of your Drive. Uses your free 15 GB. Google may say the app isn’t verified yet: tap <b>Continue</b>.</p>
        <button class="btn btn-solid pk-wide" data-act="gd-go">${ICON.cloud} Connect Google Drive</button></div>`);
      break;
    case 'gd-go': closeSheet(); gdriveSync('force'); break;
    case 'gd-sync': gdriveSync('force'); break;
    case 'gd-menu': {
      const wifi = load('gdriveWifi', true);
      openSheet('Google Drive', `<div class="sheet-opts">
        <button class="sheet-opt" data-act="gd-wifi">${ICON.radio}<span>${wifi ? 'Uploading only on Wi-Fi · tap to allow mobile data' : 'Uploading on Wi-Fi and mobile data · tap for Wi-Fi only'}</span></button>
        <a class="sheet-opt" href="https://drive.google.com/drive/search?q=Pulse%20Stream" target="_blank" rel="noopener">${ICON.link}<span>Open the Pulse Stream folder in Drive</span></a>
        <button class="sheet-opt danger" data-act="gd-off">${ICON.close}<span>Disconnect Google Drive on this device</span></button></div>
        <p class="item-sub" style="margin-top:8px">Disconnecting keeps your files in Drive and on this device.</p>`);
      break;
    }
    case 'gd-wifi': save('gdriveWifi', !load('gdriveWifi', true)); closeSheet(); toast(load('gdriveWifi', true) ? 'Uploads wait for Wi-Fi' : 'Uploads use mobile data too'); break;
    case 'gd-off': {
      try { if (GD.token && window.google?.accounts?.oauth2) window.google.accounts.oauth2.revoke(GD.token, () => {}); } catch { /* fine */ }
      GD.token = ''; GD.folder = ''; GD.libId = ''; save('gdrive', false); save('gdTok', null); save('gdUser', ''); closeSheet(); toast('Google Drive disconnected on this device'); renderLibrary(); break;
    }
    case 'dup-clean': {
      const extra = fileDuplicates(); if (!extra.length) break;
      openSheet('Remove duplicates?', `<p class="item-sub">${extra.length} file${extra.length === 1 ? ' is' : 's are'} the same as another file in your library. The copy with the most details (cover, album, number) is kept.</p>
        <div class="list" style="max-height:40vh;overflow:auto">${extra.map((f) => `<div class="item" style="pointer-events:none"><span class="item-text"><span class="item-title" style="display:block">${esc(f.title)}</span><span class="item-sub" style="display:block">${esc(f.artist)}</span></span></div>`).join('')}</div>
        <button class="btn btn-solid" style="margin-top:12px" data-act="dup-clean-yes">Remove ${extra.length} extra cop${extra.length === 1 ? 'y' : 'ies'}</button>`);
      break;
    }
    case 'dup-clean-yes': {
      const extra = fileDuplicates(); const ids = new Set(extra.map((f) => f.id));
      removeMyFiles([...ids]).then(() => { closeSheet(); toast(`Removed ${ids.size} duplicate${ids.size === 1 ? '' : 's'}`); renderLibrary(); });
      break;
    }
    case 'dlg-open': { const g = lists.dlGroups?.[i]; if (g) { state.dlGroup = g.key; renderLibrary(); } break; }
    case 'dlg-back': state.dlGroup = null; renderLibrary(); break;
    case 'fg-play': case 'fg-shuffle': { const xs = lists.fgItems || []; if (xs.length) { state.context = 'On this phone'; setQueue(act === 'fg-shuffle' ? seededShuffle(xs, String(Date.now())) : xs, 0); } break; }
    case 'fg-editall': { const xs = lists.fgItems || []; if (xs.length) editAllFiles(xs, state.fileGroup?.tab); break; }
    case 'file-menu': { const f = lists.fgItems?.[i]; if (f) fileMenu(f); break; }
    case 'file-rescan': { const f = state.pendingFile; closeSheet(); if (f) DB.get(f.id).then((rec) => rec && DB.put({ ...rec, scanned: 0, edited: false, catManual: false })).then(() => recognizeFiles([f.id])); break; }
    case 'genre': {
      const g = GENRES.find((x) => x.key === el.dataset.key);
      const L = lists['g-' + g.key];
      if (L && L.length) setQueue(L, 0);
      else searchSongs(g.term).then((r) => { lists['g-' + g.key] = r; setQueue(r, 0); }).catch(() => toast('Genres need an internet connection'));
      break;
    }
    case 'pod-cat': state.podCat = i; state.podQuery = ''; renderPodcasts(); break;
    case 'hero-pause': { heroPaused = !heroPaused; el.innerHTML = heroPaused ? ICON.play : (ICON.pause || '❚❚'); el.setAttribute('aria-label', heroPaused ? 'Play slideshow' : 'Pause slideshow'); break; }
    case 'hero-go': heroShow(i, i >= heroIdx ? 1 : -1); break;
    case 'pcat-home': { if (heroSwiped) break; state.pcatOpen = el.dataset.key; state.podCat = 0; state.podQuery = ''; state.podShow = null; go('podcasts'); setTimeout(() => $('#pcatPanel')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 400); break; }
    case 'pcat-open': {
      state.pcatOpen = state.pcatOpen === el.dataset.key ? '' : el.dataset.key;
      $$('.pcat').forEach((b) => { const on = b.dataset.key === state.pcatOpen; b.classList.toggle('on', on); b.setAttribute('aria-expanded', on); });
      const box = $('#pcatPanel'); if (box) { box.innerHTML = pcatPanel(); if (state.pcatOpen) { fillPcat(); box.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } }
      break;
    }
    case 'pod-cat-label': { const k = POD_CATS.findIndex((c) => c.label === el.dataset.key); if (k >= 0) { state.podCat = k; state.podQuery = ''; renderPodcasts(); main.scrollTop = 0; window.scrollTo(0, 0); } break; }
    case 'pod-sub': {
      state.podCat = POD_CATS.findIndex((c) => c.key === el.dataset.key); state.podQuery = ''; state.podShow = null;
      if (state.view === 'podcasts' && location.hash === '#podcasts') { renderPodcasts(); main.scrollTop = 0; window.scrollTo(0, 0); } else go('podcasts');
      break;
    }
    case 'show': {
      const L = lists[el.dataset.list || 'shows'];
      if (!L || !L[i]) break;
      state.podScroll = scrollPos(); state.podShow = L[i]; state.podEpQuery = ''; lists.allEps = null;
      if (state.view === 'podcasts') location.hash = 'podcasts/show'; else { state.view = 'podcasts'; location.hash = 'podcasts/show'; }
      break;
    }
    case 'rss-toggle': state.rssOpen = !state.rssOpen; $('#rssPanel').hidden = !state.rssOpen; el.classList.toggle('on', state.rssOpen); el.setAttribute('aria-expanded', state.rssOpen); if (state.rssOpen) $('#rssUrl').focus(); break;
    case 'rss-add': openRss(); break;
    case 'follow': {
      const show = state.podShow; if (!show) break;
      followShow(show);
      const on = isFollowed(show.id);
      el.className = 'btn ' + (on ? '' : 'btn-solid'); el.innerHTML = on ? ICON.check + ' Following' : ICON.heart + ' Follow';
      break;
    }
    case 'play-latest': if (lists.eps && lists.eps.length) setQueue(lists.eps, 0); break;
    case 'dl': { const t = list && list[i]; if (t) downloadEpisode(t, el.dataset.list, i); break; }
    case 'dl-remove': {
      const id = el.dataset.id;
      if (!confirmInline(el, 'Tap again to delete this download')) break;
      removeDownload(id).then(() => { toast('Download deleted'); if (state.view === 'library') renderLibrary(); else refreshDownloadButtons(id); });
      break;
    }
    case 'fav-station': if (list) toggleStation(list[i]); break;
    case 'fav-current': toggleStation(current()); break;
    case 'radio-cat': state.radioCat = i; state.radioQuery = ''; renderRadio(); break;
    case 'fav-tab': state.favTab = el.dataset.tab; renderFavorites(); break;
    case 'check-new': toast('Checking for new episodes…'); checkNewEpisodes().then(() => { if (state.view === 'favorites') renderFavorites(); toast('Up to date'); }); break;
    case 'skip': skip(+el.dataset.s); break;
    case 'sheet-close': closeSheet(); break;
    case 'np-menu': showNowMenu(); break;
    case 'nm-like': toggleLike(current()); closeSheet(); break;
    case 'nm-fav-station': toggleStation(current()); closeSheet(); break;
    case 'nm-queue': { const t = current(); state.queue.push({ ...t, id: t.id }); toast('Added to queue'); closeSheet(); break; }
    case 'nm-dl': { const t = current(); closeSheet(); lists.queueNow = [t]; downloadEpisode(t, 'queueNow', 0); break; }
    case 'nm-dl-remove': { const id = current()?.id; closeSheet(); removeDownload(id).then(() => { toast('Download deleted'); renderNow(); }); break; }
    case 'nm-show': closeSheet(); location.hash = 'podcasts/show'; break;
    case 'nm-follow': if (state.podShow) followShow(state.podShow); closeSheet(); break;
    case 'share': closeSheet(); shareTrack(current()); break;
    case 'lyrics-full': { closeSheet(); setLyricsFull(!$('#npLyrics')?.classList.contains('full')); break; }
    case 'queue': showQueue(); break;
    case 'q-jump': closeSheet(); playIndex(i); break;
    case 'q-remove': {
      state.queue.splice(i, 1); if (i < state.index) state.index--;
      showQueue(); break;
    }
    case 'q-up': { const q = state.queue; [q[i - 1], q[i]] = [q[i], q[i - 1]]; showQueue(); break; }
    case 'q-clear': state.queue = state.queue.slice(0, state.index + 1); showQueue(); if (state.view === 'now') renderNow(); break;
    case 'sleep': showSleep(); break;
    case 'sleep-set': setSleep(el.dataset.mode, +el.dataset.m); closeSheet(); break;
    case 'menu': if (list && list[i]) songMenu(list[i]); break;
    case 'artist-open': openArtist(el.dataset.name, el.dataset.id); break;
    case 'auth-mode': state.authMode = el.dataset.mode; renderSignIn(); break;
    case 'acc-tab': state.accTab = el.dataset.tab; $$('.artist-tabs button').forEach((b) => { const on = b.dataset.tab === state.accTab; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); }); renderAccTab(); break;
    case 'profile-tab': state.profileTab = el.dataset.tab; $$('.artist-tabs button').forEach((b) => { const on = b.dataset.tab === state.profileTab; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); }); renderProfileTab(); break;
    case 'acc-edit': editProfile(); break;
    case 'acc-email': editEmail(); break;
    case 'pk-signin': { const err = $('#authErr'); if (err) err.textContent = ''; passkeySignIn(false); break; }
    case 'pk-setup': closeSheet(); setupPasskey().then((okd) => { if (okd) renderPasskeys(); }); break;
    case 'pk-remove': {
      const k = lists.passkeys?.[i]; if (!k) break;
      openSheet('Remove sign-in?', `<p class="item-sub">${esc(k.name)} will need your password to sign in again. To delete the key from the device too, remove “pulse.dailynoor.org” in the phone’s Passwords settings.</p><button class="btn danger-btn" data-act="pk-remove-yes" data-i="${i}">Remove ${esc(k.name)}</button>`);
      break;
    }
    case 'pk-remove-yes': { const k = lists.passkeys?.[i]; if (k) api('/passkeys/' + encodeURIComponent(k.id), { method: 'DELETE' }).then(() => { closeSheet(); toast('Removed'); save('pkOn', false); renderPasskeys(); }, (x) => toast(x.message)); break; }
    case 'pic-remove': api('/me/avatar', { method: 'DELETE' }).then((d) => { state.me = d.user; save('me', d.user); closeSheet(); toast('Picture removed'); renderAccount(); }, (x) => toast(x.message)); break;
    case 'pic-tap': if (state.me) editProfile(); break;
    case 'mgr-user': if (lists.mgr?.[i]) managerUserSheet(lists.mgr[i]); break;
    case 'mgr-view': case 'mgr-reset': case 'mgr-signout': case 'mgr-temp': case 'mgr-temp-yes': case 'mgr-copy': case 'mgr-block': case 'mgr-delete': case 'mgr-delete-yes': mgrAction(act); break;
    case 'mgr-export': mgrExport(); break;
    case 'pw-toggle': { const inp = el.previousElementSibling; const show = inp.type === 'password'; inp.type = show ? 'text' : 'password'; el.setAttribute('aria-label', show ? 'Hide password' : 'Show password'); el.classList.toggle('on', show); break; }
    case 'acc-public': {
      const on = !state.me.public;
      api('/me', { method: 'PATCH', body: { public: on } }).then((d) => { state.me = d.user; save('me', d.user); renderAccTab(); toast(on ? 'Your activity is public' : 'Your activity is private'); }, (x) => toast(x.message));
      break;
    }
    case 'acc-signout': api('/logout', { method: 'POST' }).catch(() => {}).finally(() => { signOutLocal(); toast('Signed out'); renderAccount(); }); break;
    case 'acc-delete':
      openSheet('Delete account?', `<p class="item-sub">This removes your profile, followers, following and activity from ${APP_NAME}. Likes stay on this phone. It can’t be undone.</p><button class="btn danger-btn" data-act="acc-delete-yes">Delete my account</button>`);
      break;
    case 'acc-delete-yes': api('/me', { method: 'DELETE' }).then(() => { signOutLocal(); closeSheet(); toast('Account deleted'); renderAccount(); }, (x) => toast(x.message)); break;
    case 'user-open': closeSheet(); state.profile = { name: el.dataset.u }; state.profileTab = 'activity'; if (location.hash === '#user/' + el.dataset.u) render(); else location.hash = 'user/' + el.dataset.u; break;
    case 'user-follow': toggleUserFollow(el); break;
    case 'user-list': showUserList(el.dataset.u, el.dataset.kind); break;
    case 'user-share': {
      const url = 'https://pulse.dailynoor.org/#user/' + el.dataset.u;
      if (navigator.share) navigator.share({ title: '@' + el.dataset.u + ' on ' + APP_NAME, url }).catch(() => {}); else navigator.clipboard.writeText(url).then(() => toast('Profile link copied'), () => {});
      break;
    }
    case 'shared-play': {
      const t = state.sharedTrack; if (!t) break;
      if (state.sharedAt > 10 && t.kind === 'episode') { state.progress[t.id] = { t: state.sharedAt, d: t.duration || state.sharedAt + 60, at: Date.now(), track: t }; save('progress', state.progress); }
      state.context = 'Shared with you'; setQueue([t], 0); history.replaceState(null, '', '#home'); go('now'); break;
    }
    case 'shared-show': { const t = state.sharedTrack; if (t?.show) goToShow(t); break; }
    case 'go-home': go('home'); break;
    case 'artist-tab': state.artistTab = el.dataset.tab; state.artistAlbum = null; $$('.artist-tabs button').forEach((b) => { const on = b.dataset.tab === state.artistTab; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); }); renderArtistTab(); break;
    case 'artist-follow': closeSheet(); followArtist(); break;
    case 'artist-menu': artistMenu(); break;
    case 'artist-mix': closeSheet(); artistMix(); break;
    case 'artist-following': {
      openSheet('Artists you follow', state.artistsFollowed.length ? `<div class="row wrap">${state.artistsFollowed.map(artistBubble).join('')}</div>` : '<div class="empty">Tap Follow on any artist page to keep them here.</div>');
      break;
    }
    case 'artist-share': { closeSheet(); const a = state.artist; const url = location.origin + location.pathname + '#artist/' + encodeURIComponent(a.name);
      if (navigator.share) navigator.share({ title: a.name, url }).catch(() => {}); else navigator.clipboard.writeText(url).then(() => toast('Link copied'), () => {}); break; }
    case 'artist-play': case 'artist-shuffle': {
      const a = state.artist; if (!a?.info) break;
      (lists.artistTop?.length ? Promise.resolve(lists.artistTop) : artistTop(a)).then((T) => {
        if (!T.length) { toast('No songs to play'); return; }
        state.context = a.info.name; setQueue(act === 'artist-shuffle' ? seededShuffle(T, String(Date.now())) : T, 0);
      }, () => toast('Check your connection'));
      break;
    }
    case 'artist-album': { const al = lists.artistAlbums?.[i]; if (al) { state.artistAlbum = al; renderArtistTab(); $('.artist-tabs')?.scrollIntoView({ behavior: 'smooth' }); } break; }
    case 'album-back': state.artistAlbum = null; renderArtistTab(); break;
    case 'album-play': if (lists.albumTracks?.length) { state.context = state.artistAlbum?.title || ''; setQueue(lists.albumTracks, 0); } break;
    case 'clip-play': { const v = lists.clips?.[i]; if (v) playClip(v); break; }
    case 'ep-dl': { const t = state.pendingTrack; closeSheet(); if (t) { lists.pendingOne = [t]; downloadEpisode(t, 'pendingOne', 0).then(() => { if (state.view === 'now') renderNow(); else refreshDownloadButtons(t.id); }); } break; }
    case 'ep-dl-remove': { const t = state.pendingTrack; closeSheet(); if (t) removeDownload(t.id).then(() => { toast('Download removed'); render(); }); break; }
    case 'ep-info': if (state.pendingTrack) episodeInfo(state.pendingTrack); break;
    case 'ep-show': if (state.pendingTrack) goToShow(state.pendingTrack); break;
    case 'ep-play': { closeSheet(); const t = state.pendingTrack; if (!t) break; const L = [lists.eps, lists.newEps, lists.fgItems, lists.liked].find((x) => x && x.some((e) => e.id === t.id)); if (L) setQueue(L, L.findIndex((e) => e.id === t.id)); else setQueue([t], 0); break; }
    case 'ep-queue': { const t = state.pendingTrack; if (t) { state.queue.push({ ...t }); toast('Added to queue'); } closeSheet(); break; }
    case 'ep-save': { const t = state.pendingTrack; closeSheet(); toggleLike(t); break; }
    case 'ep-played': { const t = state.pendingTrack; closeSheet(); if (t) { const on = !isPlayed(t.id); setPlayed(t, on); toast(on ? 'Marked as played' : 'Marked as unplayed'); } break; }
    case 'ep-transcript': if (state.pendingTrack) openTranscript(state.pendingTrack); break;
    case 'ep-share': { const t = state.pendingTrack; closeSheet(); shareTrack(t); break; }
    case 'ep-link': {
      const t = state.pendingTrack; closeSheet();
      if (t) shareTrack(t, { copyOnly: true });
      break;
    }
    case 'menu-next': queueNext(state.pendingTrack); closeSheet(); if (state.view === 'now') renderNow(); break;
    case 'menu-playlist': showAddToPlaylist(state.pendingTrack); break;
    case 'menu-playlist-current': showAddToPlaylist(current()); break;
    case 'menu-like': toggleLike(state.pendingTrack); closeSheet(); break;
    case 'pl-add': addToPlaylist(el.dataset.id, state.pendingTrack); closeSheet(); break;
    case 'pl-create-add': {
      const name = $('#plName')?.value.trim();
      if (!name) { toast('Give the playlist a name'); $('#plName')?.focus(); break; }
      newPlaylist(name, state.pendingTrack); toast('Created ' + name); closeSheet(); break;
    }
    case 'pl-new': {
      openSheet('New playlist', `<div class="newpl"><input id="plName" class="field" style="margin:0;font:14px Montserrat,sans-serif" placeholder="Playlist name" maxlength="60"><button class="btn btn-solid" data-act="pl-create">Create</button></div>`,
        (w) => { const inp = w.querySelector('#plName'); setTimeout(() => inp.focus(), 100); inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') w.querySelector('[data-act="pl-create"]').click(); }); });
      break;
    }
    case 'pl-create': {
      const name = $('#plName')?.value.trim();
      if (!name) { toast('Give the playlist a name'); break; }
      const pl = newPlaylist(name); closeSheet(); state.openPlaylist = pl.id; location.hash = 'library/playlist'; break;
    }
    case 'pl-open': state.openPlaylist = el.dataset.id; if (location.hash === '#library/playlist') renderLibrary(); else location.hash = 'library/playlist'; break;
    case 'pl-dl-all': {
      const pl = getPlaylist(); if (!pl) break;
      const todo = pl.tracks.filter((t) => t.kind === 'episode' && !state.downloads.has(t.id) && !state.downloading.has(t.id));
      if (!todo.length) { toast('All episodes are downloaded'); break; }
      toast(`Downloading ${todo.length} episode${todo.length === 1 ? '' : 's'}…`);
      (async () => { for (const t of todo) { const i = lists.pl.findIndex((x) => x.id === t.id); await downloadEpisode(t, 'pl', i); } if (state.openPlaylist === 'liked-eps') renderPlaylist(); })();
      break;
    }
    case 'pl-play': case 'pl-shuffle': {
      const pl = getPlaylist(); if (!pl || !pl.tracks.length) break;
      const tracks = act === 'pl-shuffle' ? seededShuffle(pl.tracks, String(Date.now())) : pl.tracks;
      state.context = pl.name; setQueue(tracks, 0); break;
    }
    case 'pl-remove': {
      const pl = state.playlists.find((x) => x.id === state.openPlaylist); if (!pl) break;
      pl.tracks.splice(i, 1); savePlaylists(); renderPlaylist(); break;
    }
    case 'pl-rename': {
      const pl = state.playlists.find((x) => x.id === state.openPlaylist); if (!pl) break;
      openSheet('Rename playlist', `<div class="newpl"><input id="plName" class="field" style="margin:0;font:14px Montserrat,sans-serif" value="${esc(pl.name)}" maxlength="60"><button class="btn btn-solid" data-act="pl-rename-save">Save</button></div>`);
      break;
    }
    case 'pl-rename-save': {
      const pl = state.playlists.find((x) => x.id === state.openPlaylist); const name = $('#plName')?.value.trim();
      if (pl && name) { pl.name = name.slice(0, 60); savePlaylists(); closeSheet(); renderPlaylist(); }
      break;
    }
    case 'pl-delete': {
      if (!confirmInline(el, 'Tap again to delete this playlist')) break;
      state.playlists = state.playlists.filter((x) => x.id !== state.openPlaylist); savePlaylists();
      toast('Playlist deleted'); history.back(); break;
    }
    case 'genre-open': state.genreOpen = el.dataset.key; if (state.view === 'music' && location.hash === '#music/genre') renderGenre(); else location.hash = 'music/genre'; break;
    case 'video-play': playVideo(list?.[i]); break;
    case 'khutba-lang': state.khutbaLang = el.dataset.key; state.khutbaChannel = ''; save('khutbaLang', state.khutbaLang); renderKhutba(); break;
    case 'khutba-channel': state.khutbaChannel = el.dataset.key; renderKhutba(); break;
    case 'nasheed-channel': state.nasheedChannel = el.dataset.key; renderMusic(); break;
    case 'video-go': state.videoGroup = el.dataset.key; state.videoChannel = ''; go('videos'); break;
    case 'video-group': state.videoGroup = el.dataset.key; state.videoChannel = ''; renderVideos(); break;
    case 'video-channel': state.videoChannel = el.dataset.key; renderVideos(); break;
    case 'wx-locate': wxLocate(); break;
    case 'wx-city': wxCitySheet(); break;
    case 'wx-pick': { const r = lists.wxCities?.[i]; if (r) { save('wxPlace', { lat: +r.latitude.toFixed(2), lon: +r.longitude.toFixed(2), name: r.name }); closeSheet(); if (state.view === 'home') renderHome(); } break; }
    case 'wx-menu': openSheet('Weather', `<div class="sheet-opts"><button class="sheet-opt" data-act="wx-locate">${ICON.user}<span>Use my location</span></button><button class="sheet-opt" data-act="wx-city">${ICON.search}<span>Choose another city</span></button><button class="sheet-opt" data-act="wx-unit">${ICON.sparkle}<span>Show in ${wxUnit() === 'f' ? '°C' : '°F'}</span></button><button class="sheet-opt" data-act="wx-hide">${ICON.trash}<span>Remove weather</span></button></div>`); break;
    case 'wx-unit': save('wxUnit', wxUnit() === 'f' ? 'c' : 'f'); closeSheet(); if (state.view === 'home') renderHome(); break;
    case 'wx-hide': save('wxPlace', null); closeSheet(); if (state.view === 'home') renderHome(); break;
    case 'nasheed-shuffle': { const L = lists['g-nasheeds'] || []; if (L.length) setQueue(seededShuffle(L, String(Date.now())), 0); break; }
    case 'genre-shuffle': { const L = lists['g-' + state.genreOpen]; if (L?.length) setQueue(seededShuffle(L, String(Date.now())), 0); break; }
    case 'kahf': playKahf(); break;
    case 'dhikr': {
      const c = counts(); const id = el.dataset.id, n = +el.dataset.n;
      c[id] = (c[id] || 0) + 1; save('dhikrCounts', c);
      const v = Math.min(c[id], n);
      el.querySelector('.dhikr-count b').textContent = v;
      el.classList.remove('tap'); void el.offsetWidth; el.classList.add('tap');
      if (c[id] === n) { el.classList.add('done'); if (navigator.vibrate) navigator.vibrate(40); }
      break;
    }
    case 'dhikr-reset': {
      const c = counts(); Object.keys(c).forEach((k) => { if (k.startsWith(el.dataset.when + '-')) delete c[k]; }); save('dhikrCounts', c); renderAdhkar(el.dataset.when); break;
    }
    case 'mix-play': case 'mix-shuffle': state.context = 'Daily Mix'; if (lists.mix?.length) { setQueue(act === 'mix-shuffle' ? seededShuffle(lists.mix, String(Date.now())) : lists.mix, 0); } break;
    case 'search-try': { const inp = $('#allSearch'); if (inp) { inp.value = el.textContent; inp.dispatchEvent(new Event('input')); } break; }
    case 'check-update': navigator.serviceWorker?.getRegistration().then((r) => r?.update()).finally(() => { toast('Checking… the newest version loads in a moment'); setTimeout(() => location.reload(), 1500); }); break;
    case 'autoplay': state.autoplay = !state.autoplay; save('autoplay', state.autoplay); closeSheet(); if (state.view === 'settings') renderSettings(); toast(state.autoplay ? 'Autoplay on: the next episode starts by itself' : 'Autoplay off: stops after each episode'); break;
    case 'speed': {
      const steps = [1, 1.25, 1.5, 1.75, 2, 0.75];
      state.speed = steps[(steps.indexOf(state.speed) + 1) % steps.length]; save('speed', state.speed);
      if (current()?.kind === 'episode') { audio.playbackRate = state.speed; audio.defaultPlaybackRate = state.speed; }
      if (state.view === 'settings') renderSettings();
      if (el.classList.contains('sheet-opt')) { closeSheet(); toast(`Speed ${state.speed}×`); }
      if (state.view === 'now') { const b = $('.np-speed'); if (b) b.textContent = `${state.speed}×`; } else el.textContent = `Speed ${state.speed}×`;
      break;
    }
    case 'pod-back': if (location.hash === '#podcasts/show') history.back(); else { state.podShow = null; renderPodcasts(); } break;
    case 'am-connect': {
      const box = $('#amTok');
      if (box) save('amToken', box.value.trim());
      if (!amToken()) { toast('Paste your developer token first'); break; }
      setupAppleMusic(true);
      break;
    }
    case 'am-disconnect': disconnectAppleMusic().then(() => { toast('Apple Music disconnected'); renderSettings(); }); break;
    case 'files-clear':
      if (!confirmInline(el, 'Tap again to remove all saved music')) break;
      DB.clear().catch(() => {}); state.files.forEach((f) => URL.revokeObjectURL(f.src)); state.files = []; toast('Saved music removed'); renderSettings(); break;
    case 'music-files-remove': {
      if (!confirmInline(el, `Tap again to remove ${hiddenMusic().length} music files from Pulse Stream${gdOn() ? ' and its Google Drive folder' : ''}`)) break;
      removeMyFiles(hiddenMusic().map((f) => f.id)).then(() => { toast('Music files removed'); renderLibrary(); }); break;
    }
    case 'file-remove': {
      closeSheet();
      const id = el.dataset.id;
      removeMyFiles([id]).then(() => { toast('Removed'); renderLibrary(); }); break;
    }
    case 'dl-clear':
      if (!confirmInline(el, 'Tap again to delete all downloaded episodes')) break;
      Promise.all([...state.downloads.keys()].map(removeDownload)).then(() => { toast('Downloads deleted'); renderSettings(); }); break;
    case 'offsets-clear': state.offsets = {}; save('offsets', state.offsets); state.lyrics = { status: 'none', lines: [], plain: '', trackId: null }; toast('Lyric fixes reset'); renderSettings(); break;
    case 'resume': { const p = state.progress[el.dataset.id]; if (p) setQueue([p.track], 0); break; }
  }
});
// Full-screen lyrics, like tapping the Lyrics card in the big streaming apps.
function setLyricsFull(on) {
  const box = $('#npLyrics'); if (!box) return;
  box.classList.toggle('full', on);
  document.body.classList.toggle('lyrics-open', on);
  if (on) { history.pushState({ lyrics: 1 }, '', location.hash); state.lyricIdx = -2; syncLyrics(P.time()); }
  else if (history.state && history.state.lyrics) history.back();
}
window.addEventListener('popstate', () => { const box = $('#npLyrics'); if (box?.classList.contains('full') && !(history.state && history.state.lyrics)) { box.classList.remove('full'); document.body.classList.remove('lyrics-open'); } });
main.addEventListener('click', (e) => {
  // Tapping the small Lyrics card (not a button on it) opens it full screen.
  const card = e.target.closest('#npLyrics');
  if (card && !card.classList.contains('full') && !e.target.closest('button')) { setLyricsFull(true); return; }
  const line = e.target.closest('.ly.clickable');
  if (!line) return;
  const L = state.lyrics;
  if (L.guessed) {
    // In a preview, tapping a line tells the app "this is the line I hear right now".
    L.offset = +line.dataset.t - P.time();
    L.fixed = true;
    state.offsets[L.trackId] = L.offset; save('offsets', state.offsets);
    state.lyricIdx = -2; syncLyrics(P.time());
    $('#lyricsNote').textContent = 'Synced by you';
    toast('Lyrics synced. Saved for this song.');
  } else P.seek(+line.dataset.t);
});

function confirmInline(el, msg) {
  if (el.dataset.armed) return true;
  el.dataset.armed = '1'; toast(msg);
  setTimeout(() => delete el.dataset.armed, 3000);
  return false;
}

/* ---------- local files ---------- */
$('#fileInput').addEventListener('change', (e) => {
  const picked = [...e.target.files];
  const added = picked.map((f, n) => {
    const name = f.name.replace(/\.[^.]+$/, '');
    const parts = name.split(' - ');
    return {
      id: 'file-' + Date.now() + '-' + n, kind: 'file', src: URL.createObjectURL(f), art: '',
      artist: parts.length > 1 ? parts[0].trim() : 'My files', title: (parts.length > 1 ? parts.slice(1).join(' - ') : name).trim(),
      duration: 0, preview: false,
    };
  });
  e.target.value = '';
  if (!added.length) return;
  state.files.push(...added);
  const blobs = picked;
  Promise.all(added.map((t, n) => DB.put({ id: t.id, title: t.title, artist: t.artist, blob: blobs[n], fileName: blobs[n].name, added: Date.now() + n }))).then(
    () => recognizeFiles(added.map((t) => t.id)), () => toast('Couldn’t save to this device. It will play for this visit only.'));
  toast(`Added ${added.length} file${added.length > 1 ? 's' : ''} · sorting them…`);
  state.libTab = 'files';
  if (state.view === 'library') renderLibrary(); else go('library');
});

// Arrived from "Share → Pulse Stream"
{ const shared = new URLSearchParams(location.search).get('shared');
  if (shared !== null) { history.replaceState(null, '', location.pathname.replace(/index\.html$/, '') + location.hash); setTimeout(() => toast(+shared ? `Added ${shared} shared file${+shared === 1 ? '' : 's'} · sorting them…` : 'No audio files in what was shared'), 800); } }
/* ---------- start ---------- */
$('#brand').textContent = APP_NAME.toUpperCase();
readHash();
render();
updatePlayerUI();
loadSavedFiles();
loadDownloads();
updateBadges();
if (amToken()) setupAppleMusic(false);
// New episodes from followed shows: check shortly after opening, every 30 minutes,
// and whenever the app comes back to the front or the phone goes back online.
setTimeout(checkNewEpisodes, 2500);
setInterval(checkNewEpisodes, 30 * 60 * 1000);
let lastCheck = Date.now();
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - lastCheck > 10 * 60 * 1000) { lastCheck = Date.now(); checkNewEpisodes(); } });
addEventListener('online', () => { checkNewEpisodes(); toast('Back online'); });
addEventListener('offline', () => toast('You’re offline · your files and downloaded episodes still play'));
// Check the saved sign-in is still valid (the manager may have signed someone out or blocked them).
if (state.token) api('/me').then((d) => { state.me = d.user; save('me', d.user); }).catch(() => { if (!state.token && ['account', 'manager'].includes(state.view)) render(); });
// Google Drive: browsers only allow the Google sign-in window after a tap, so the first tap in a visit syncs.
if (load('gdrive', false)) document.addEventListener('pointerup', function first(e) {
  if (e.target.closest('[data-act^="gd-"]')) return;   // the Drive buttons start their own sync
  document.removeEventListener('pointerup', first, true);
  if (!GD.token && Date.now() - load('gdriveLast', 0) > 6 * 3600e3) gdriveSync(true);
  else if (GD.token) gdriveSoon();
}, true);
// Updates: check for a new version whenever the app comes back to the screen, and switch to it
// at a quiet moment (not in the middle of something playing).
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  const hadController = !!navigator.serviceWorker.controller;
  let updateReady = false;
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
    setInterval(() => reg.update().catch(() => {}), 30 * 60 * 1000);
  }).catch(() => {});
  const reloadIfQuiet = () => { if (updateReady && P.paused() && !$('#sheet')) location.reload(); };
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!hadController) return; updateReady = true; if (document.hidden) return; reloadIfQuiet(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(reloadIfQuiet, 1500); });
  audio.addEventListener('pause', () => setTimeout(reloadIfQuiet, 4000));
}
