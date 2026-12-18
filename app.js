/* Pulse Stream — music, lyrics, online library and podcasts.
   Plain JavaScript, no build step. Online data:
   - Songs & podcasts: Apple iTunes Search API (30-second song previews, full podcast episodes)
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
  prev: '<svg viewBox="0 0 24 24" class="fill"><path d="M18 5v14L8 12z"/><rect x="5" y="5" width="2.5" height="14" rx="1"/></svg>',
  next: '<svg viewBox="0 0 24 24" class="fill"><path d="M6 5v14l10-7z"/><rect x="16.5" y="5" width="2.5" height="14" rx="1"/></svg>',
  heart: '<svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-9-9a4.8 4.8 0 0 1 9-3 4.8 4.8 0 0 1 9 3c-2 4.6-9 9-9 9z"/></svg>',
  search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
  shuffle: '<svg viewBox="0 0 24 24"><path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/></svg>',
  repeat: '<svg viewBox="0 0 24 24"><path d="M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3"/></svg>',
  down: '<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  chev: '<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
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
];
// Religious categories search many terms at once and keep only shows Apple files under religion,
// or whose name clearly matches, so the list is as complete as Apple's catalog allows.
const ISLAM_WORDS = /islam|muslim|quran|qur'an|koran|hadith|seerah|sirah|sunnah|tafsir|tafseer|khutbah|khutba|dawah|da'wah|ramadan|salah|deen|iman|imaan|allah|prophet|sheikh|shaykh|ustadh|ustaz|masjid|mosque|fiqh|aqeedah|aqidah|dua|dhikr|القرآن|إسلام|اسلام|حديث|تفسير|سيرة/i;
const RELIGION_GENRE = /religion|spirituality|islam|christian|judaism|buddhism|hinduism|bible|theology/i;
const POD_CATS = [
  { label: 'Top', term: 'podcast' },
  { label: 'Islamic', terms: ['islam', 'islamic', 'muslim', 'islamic lectures', 'islamic reminders', 'hadith', 'seerah', 'sunnah', 'dawah', 'khutbah', 'islamic history', 'fiqh', 'aqeedah', 'ramadan', 'muslim central', 'yaqeen', 'mufti menk', 'nouman ali khan', 'omar suleiman', 'islam amharic', 'إسلام', 'محاضرات إسلامية', 'خطبة'],
    keep: (s) => ISLAM_WORDS.test(s.title + ' ' + s.author) || /islam/i.test(s.genres.join(' ')) },
  { label: 'Muslim Central', terms: ['muslim central', 'muslimcentral', 'muslim central quran', 'muslim central lectures', 'muslim central kids', 'islam', 'islamic lectures', 'quran', 'seerah', 'tafsir', 'hadith', 'khutbah', 'mufti menk', 'omar suleiman', 'yasir qadhi', 'nouman ali khan', 'bilal assad', 'hamza yusuf', 'abdul nasir jangda', 'tim humble', 'navaid aziz', 'mohammed hoblos', 'ali hammuda', 'muhammad alshareef'],
    keep: (s) => /muslim ?central/i.test(s.author) },
  { label: 'Quran', terms: ['quran', 'quran recitation', 'quran tafsir', 'tafsir', 'quran translation', 'koran', 'القرآن الكريم', 'تلاوة', 'تفسير القرآن', 'quran amharic', 'quran oromo'],
    keep: (s) => /quran|qur'an|koran|tafsir|tafseer|tilawa|recit|surah|القرآن|قرآن|تفسير|تلاوة/i.test(s.title + ' ' + s.author) },
  { label: 'Religion', terms: ['religion', 'spirituality', 'faith', 'islam', 'christianity', 'bible', 'sermon', 'theology', 'judaism', 'prayer', 'religious history', 'comparative religion'],
    keep: (s) => RELIGION_GENRE.test(s.genres.join(' ')) || ISLAM_WORDS.test(s.title) },
  { label: 'Stories', term: 'stories' }, { label: 'Learning', term: 'education' },
  { label: 'Music', term: 'music podcast' }, { label: 'Business', term: 'business' },
];
const CARD_COLORS = ['var(--green)', 'var(--orange)', 'var(--purple)', 'var(--red)', 'var(--pink)', 'var(--grey)'];

/* ---------- state ---------- */
const state = {
  view: 'home', libTab: 'browse', libQuery: '', podCat: 1, podQuery: '', podShow: null, podScroll: 0,
  queue: [], index: -1, shuffle: load('shuffle', false), repeat: load('repeat', 'off'),
  liked: load('liked', []), progress: load('progress', {}), files: [],
  lyrics: { status: 'none', lines: [], plain: '', trackId: null }, lyricIdx: -1,
  offsets: load('offsets', {}),
};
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
async function searchPodcasts(term, limit = 15) {
  const url = `https://itunes.apple.com/search?${new URLSearchParams({ term, media: 'podcast', entity: 'podcast', limit })}`;
  const d = await getJSON(url);
  return (d.results || []).map((r) => ({ id: r.collectionId, title: r.collectionName || '', author: r.artistName || '', art: r.artworkUrl600 || big(r.artworkUrl100), genre: r.primaryGenreName, genres: r.genres || [r.primaryGenreName || ''], episodes: r.trackCount || 0 }));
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
  return [...seen.values()].sort((a, b) => b.score - a.score);
}
async function podcastEpisodes(show) {
  const url = `https://itunes.apple.com/lookup?${new URLSearchParams({ id: show.id, entity: 'podcastEpisode', limit: 200 })}`;
  const d = await getJSON(url);
  return (d.results || []).filter((r) => r.wrapperType === 'podcastEpisode' && r.episodeUrl).map((r) => ({
    id: 'ep-' + r.trackId, kind: 'episode', title: r.trackName, artist: show.title, art: r.artworkUrl600 || show.art,
    src: r.episodeUrl, duration: (r.trackTimeMillis || 0) / 1000, preview: false,
    date: r.releaseDate, description: r.description || r.shortDescription || '',
  })).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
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
    audio.src = t.src;
    const saved = t.kind === 'episode' && state.progress[t.id];
    audio.addEventListener('loadedmetadata', function once() {
      audio.removeEventListener('loadedmetadata', once);
      if (saved && saved.t > 5 && saved.t < (audio.duration || saved.d) - 10) audio.currentTime = saved.t;
    });
    audio.play().catch(() => toast('Tap play to start'));
  }
  state.lyrics = { status: 'none', lines: [], plain: '', trackId: null };
  state.lyricIdx = -1;
  updatePlayerUI();
  setMediaSession(t);
  if (state.view === 'now') renderNow(); else refreshPlayingMarks();
}
function toggle() {
  if (!current()) { setQueue([DEMO], 0); return; }
  if (P.paused()) Promise.resolve(P.play()).catch(() => {}); else P.pause();
}
function next(auto = false) {
  if (!state.queue.length) return;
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

function isLiked(t) { return !!t && state.liked.some((x) => x.id === t.id); }
function toggleLike(t) {
  if (!t) return;
  if (t.kind === 'file') { toast('Files from your device can’t be saved to Liked'); return; }
  if (isLiked(t)) state.liked = state.liked.filter((x) => x.id !== t.id);
  else state.liked.unshift({ ...t, lrc: undefined });
  save('liked', state.liked);
  toast(isLiked(t) ? 'Added to Liked songs' : 'Removed from Liked songs');
  updatePlayerUI();
  $$('[data-like-id]').forEach((b) => b.classList.toggle('on', state.liked.some((x) => x.id === b.dataset.likeId)));
}

function setMediaSession(t) {
  if (!('mediaSession' in navigator)) return;
  navigator.mediaSession.metadata = new MediaMetadata({ title: t.title, artist: t.artist, album: t.album || APP_NAME, artwork: t.art ? [{ src: t.art, sizes: '600x600', type: 'image/jpeg' }] : [] });
  navigator.mediaSession.setActionHandler('play', () => P.play());
  navigator.mediaSession.setActionHandler('pause', () => P.pause());
  navigator.mediaSession.setActionHandler('previoustrack', prev);
  navigator.mediaSession.setActionHandler('nexttrack', () => next());
}

function setRange(el, frac) { if (!el) return; el.value = Math.round(frac * 1000); el.style.setProperty('--p', (frac * 100).toFixed(2) + '%'); }

function updatePlayerUI() {
  const t = current();
  const bar = $('#player');
  bar.hidden = !t;
  if (!t) return;
  $('#pArt').src = t.art || 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  $('#pTitle').textContent = t.title;
  $('#pArtist').textContent = t.artist;
  const playing = !P.paused();
  $('#pPlay').innerHTML = playing ? ICON.pause : ICON.play;
  $('#pPlay').setAttribute('aria-label', playing ? 'Pause' : 'Play');
  const np = $('#nowPlay');
  if (np) { np.innerHTML = playing ? ICON.pause : ICON.play; np.setAttribute('aria-label', playing ? 'Pause' : 'Play'); }
  const like = $('#nowLike');
  if (like) like.classList.toggle('on', isLiked(t));
  document.title = playing ? `${t.title} · ${APP_NAME}` : APP_NAME;
}
function updateTime() {
  const d = P.duration(), c = P.time();
  const frac = d ? c / d : 0;
  setRange($('#pSeek'), frac); setRange($('#nowSeek'), frac);
  $('#pMini').style.width = (frac * 100) + '%';
  $('#pCur').textContent = fmt(c); $('#pDur').textContent = fmt(d);
  const nc = $('#nowCur'), nd = $('#nowDur');
  if (nc) nc.textContent = fmt(c);
  if (nd) nd.textContent = fmt(d);
  syncLyrics(c);
  const t = current();
  if (t && t.kind === 'episode' && d && Math.floor(c) % 5 === 0) {
    state.progress[t.id] = { t: c, d, at: Date.now(), track: { ...t, description: '' } };
    save('progress', state.progress);
  }
}

audio.addEventListener('play', updatePlayerUI);
audio.addEventListener('pause', updatePlayerUI);
audio.addEventListener('timeupdate', updateTime);
audio.addEventListener('loadedmetadata', updateTime);
audio.addEventListener('ended', () => {
  const t = current();
  if (t && t.kind === 'episode') { delete state.progress[t.id]; save('progress', state.progress); }
  next(true);
});
audio.addEventListener('error', () => {
  if (!audio.getAttribute('src')) return;
  const t = current();
  if (t && t.kind === 'episode') { toast('This episode’s website didn’t let it play here. Tap the title to open it.'); state.failed = t.id; updatePlayerUI(); return; }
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
  if (t.kind === 'episode') { state.lyrics = { status: 'episode', lines: [], plain: t.description, trackId: t.id }; renderLyrics(); return; }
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
function renderLyrics() {
  const box = $('#lyricsLines'), note = $('#lyricsNote');
  if (!box) return;
  const L = state.lyrics;
  state.lyricIdx = -1;
  const notes = { loading: 'Loading…', synced: 'Synced', plain: 'Lyrics', episode: 'Episode notes', missing: '', error: '' };
  note.textContent = L.guessed ? (L.fixed ? 'Synced by you' : 'Auto-synced · tap the line you hear') : (notes[L.status] ?? '');
  if (L.status === 'loading') box.innerHTML = '<div class="ly past">Finding lyrics…</div>';
  else if (L.status === 'synced') box.innerHTML = L.lines.map(([t, w], i) => `<div class="ly clickable" data-ly="${i}" data-t="${t}">${esc(w)}</div>`).join('');
  else if (L.status === 'plain' || L.status === 'episode') box.innerHTML = `<div class="ly plain">${esc(stripHTML(L.plain) || 'No notes for this episode.')}</div>`;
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
const DB = {
  open() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('pulse-stream', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('files', { keyPath: 'id' });
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  },
  async run(mode, fn) {
    const db = await DB.open();
    return new Promise((res, rej) => {
      const tx = db.transaction('files', mode);
      const req = fn(tx.objectStore('files'));
      tx.oncomplete = () => res(req && req.result);
      tx.onerror = () => rej(tx.error);
      tx.onabort = () => rej(tx.error);
    });
  },
  all: () => DB.run('readonly', (st) => st.getAll()),
  put: (rec) => DB.run('readwrite', (st) => st.put(rec)),
  del: (id) => DB.run('readwrite', (st) => st.delete(id)),
  clear: () => DB.run('readwrite', (st) => st.clear()),
};
const fileTrack = (r) => ({ id: r.id, kind: 'file', title: r.title, artist: r.artist, art: '', duration: 0, preview: false, src: URL.createObjectURL(r.blob) });
async function loadSavedFiles() {
  try {
    const recs = await DB.all();
    recs.sort((a, b) => (a.added || 0) - (b.added || 0));
    state.files = recs.map(fileTrack);
    if (state.view === 'library' && state.libTab === 'files') renderLibrary();
  } catch { /* storage not available (private window) — files work for this visit only */ }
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
  const like = t.kind === 'song' ? `<button class="icon-btn heart ${isLiked(t) ? 'on' : ''}" data-act="like" data-list="${list}" data-i="${i}" data-like-id="${esc(t.id)}" aria-label="Like ${esc(t.title)}">${ICON.heart}</button>` : '';
  return `<div class="item ${playing ? 'playing' : ''}" data-track-id="${esc(t.id)}">
    <button class="item" style="min-height:0;padding:0;flex:1;min-width:0;width:auto" data-act="play" data-list="${list}" data-i="${i}">
      ${img(t.art)}
      <span class="item-text"><span class="item-title" style="display:block">${esc(t.title)}</span><span class="item-sub" style="display:block">${esc(sub)}</span></span>
    </button>${like}${opts.extra || ''}</div>`;
}
function skeletonList(n) { return Array.from({ length: n }, () => '<div class="skeleton" style="height:56px;margin:6px 0"></div>').join(''); }
function errorBox(msg) { return `<div class="empty">${esc(msg)}<br><button class="btn btn-solid" style="margin-top:10px" data-act="demo">${ICON.play} Play the built-in demo</button></div>`; }
function refreshPlayingMarks() { const id = current()?.id; $$('[data-track-id]').forEach((el) => el.classList.toggle('playing', el.dataset.trackId === id)); }

/* ---------- views ---------- */
function go(view, extra = {}) {
  Object.assign(state, extra);
  if (location.hash !== '#' + view) location.hash = view; else render();
}
// The address keeps sub-pages too (#podcasts/show), so the phone's back button
// returns to the podcast list or search you came from instead of leaving Podcasts.
function readHash() {
  const [view, sub] = location.hash.slice(1).split('/');
  state.view = view || 'home';
  if (state.view === 'podcasts' && sub !== 'show') state.podShow = null;
  if (state.view === 'podcasts' && sub === 'show' && !state.podShow) { history.replaceState(null, '', '#podcasts'); }
}
window.addEventListener('hashchange', () => { readHash(); render(); });
const scrollPos = () => Math.max(main.scrollTop, window.scrollY);
function restoreScroll(y) { if (!y) return; requestAnimationFrame(() => { main.scrollTop = y; window.scrollTo(0, y); }); }

function render() {
  const v = ['home', 'library', 'podcasts', 'now', 'settings'].includes(state.view) ? state.view : 'home';
  state.view = v;
  $$('[data-view]').forEach((b) => b.classList.toggle('active', b.dataset.view === v && !b.dataset.tab));
  main.scrollTop = 0; window.scrollTo(0, 0);
  ({ home: renderHome, library: renderLibrary, podcasts: renderPodcasts, now: renderNow, settings: renderSettings })[v]();
}

async function renderHome() {
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  main.innerHTML = `
    <div class="header"><div style="font-size:13px;font-weight:600;letter-spacing:4px">${greet.toUpperCase()}</div>
      <span style="display:flex;gap:8px"><button class="round" data-act="goto" data-view="library" aria-label="Search">${ICON.search}</button>
      <button class="round" data-act="goto" data-view="settings" aria-label="Settings">${ICON.gear}</button></span></div>
    <div class="hero" id="hero"><div class="hero-body"><div class="hero-label">FEATURED</div><h1 class="hero-title">${APP_NAME}</h1></div></div>
    <h2 class="eyebrow">Made for you</h2>
    <div class="cards" id="cards">${GENRES.map(() => '<div class="skeleton" style="height:176px"></div>').join('')}</div>
    <h2 class="eyebrow">Popular songs</h2>
    <div class="row" id="popular">${Array.from({ length: 5 }, () => '<div class="skeleton" style="width:132px;height:180px;flex-shrink:0"></div>').join('')}</div>`;

  try {
    const popular = await searchSongs('top hits', 20);
    if (state.view !== 'home') return;
    lists.popular = popular;
    const f = popular[0];
    $('#hero').innerHTML = `${f.art ? `<img src="${esc(f.art)}" alt="">` : ''}<div class="hero-body">
      <div class="hero-label">FEATURED</div><h1 class="hero-title">${esc(f.title)}</h1>
      <div style="font-size:12px;letter-spacing:3px">${esc(f.artist.toUpperCase())}</div>
      <button class="btn" data-act="play" data-list="popular" data-i="0">Listen ${ICON.play}</button></div>`;
    $('#popular').innerHTML = popular.map((t, i) => `<button class="tile" style="background:${CARD_COLORS[i % CARD_COLORS.length]}" data-act="play" data-list="popular" data-i="${i}">
      ${img(t.art)}<div class="tile-body"><div class="tile-title">${esc(t.title)}</div><div class="tile-sub">${esc(t.artist)}</div></div></button>`).join('');
  } catch {
    if (state.view !== 'home') return;
    lists.demo = [DEMO];
    $('#hero').innerHTML = `<div class="hero-body"><div class="hero-label">BUILT-IN DEMO</div><h1 class="hero-title">${esc(DEMO.title)}</h1>
      <button class="btn" data-act="play" data-list="demo" data-i="0">Listen ${ICON.play}</button></div>`;
    $('#popular').outerHTML = errorBox('Couldn’t reach the online library. Check your internet connection.');
  }

  const cards = await Promise.all(GENRES.map(async (g) => {
    try { lists['g-' + g.key] = await searchSongs(g.term, 25); } catch { lists['g-' + g.key] = []; }
    return g;
  }));
  if (state.view !== 'home') return;
  $('#cards').innerHTML = cards.map((g) => {
    const L = lists['g-' + g.key];
    const first = L[0];
    return `<button class="card" style="background:${g.color}" data-act="play" data-list="g-${g.key}" data-i="0" ${L.length ? '' : 'disabled'}>
      ${img(first?.art, 'card-photo art')}
      <span class="card-body"><span><span class="card-title" style="display:block">${esc(g.label)}</span>
      <span class="card-sub" style="display:block">${L.length ? esc(L.slice(0, 3).map((t) => t.artist).join(', ')) : 'Offline'}</span></span>
      <span class="card-play">${ICON.play}</span></span></button>`;
  }).join('');
}

async function renderLibrary() {
  const tabs = [['browse', 'Browse'], ['saved', 'Liked songs'], ['files', 'My files']];
  main.innerHTML = `
    <div class="header"><h1 class="h-wide">Library</h1>
      <button class="round" data-act="add-files" aria-label="Add music files from this device">${ICON.plus}</button></div>
    <div class="chips" role="tablist">${tabs.map(([k, l]) => `<button class="chip ${state.libTab === k ? 'active' : ''}" role="tab" aria-selected="${state.libTab === k}" data-act="lib-tab" data-tab="${k}">${l}</button>`).join('')}</div>
    <div id="libBody"></div>`;
  const body = $('#libBody');

  if (state.libTab === 'saved') {
    lists.liked = state.liked;
    body.innerHTML = `<h2 class="eyebrow">Liked songs · ${state.liked.length}</h2>` +
      (state.liked.length ? `<div class="list">${state.liked.map((t, i) => itemRow(t, 'liked', i)).join('')}</div>`
        : '<div class="empty">Tap the heart on any song to save it here. Liked songs stay on this device.</div>');
    return;
  }
  if (state.libTab === 'files') {
    lists.files = [DEMO, ...state.files];
    body.innerHTML = `<h2 class="eyebrow">My files</h2>
      <div class="list">${lists.files.map((t, i) => itemRow(t, 'files', i, t.kind === 'file' ? { extra: `<button class="icon-btn" data-act="file-remove" data-id="${esc(t.id)}" aria-label="Remove ${esc(t.title)}">${ICON.trash}</button>` } : {})).join('')}</div>
      <button class="btn btn-solid" style="margin-top:14px" data-act="add-files">${ICON.plus} Add music from this device</button>
      <div class="empty">Files you add play in full with synced lyrics when LRCLIB has them. Name files “Artist - Title.mp3” for the best lyrics match. They’re saved on this device, so they’re here next time too.</div>`;
    return;
  }

  body.innerHTML = `
    <label class="search">${ICON.search}<input id="libSearch" type="search" placeholder="Search songs or artists" value="${esc(state.libQuery)}" aria-label="Search the online catalog"></label>
    <div id="results"></div>
    <h2 class="eyebrow">Browse genres</h2>
    <div class="genres">${GENRES.map((g) => `<button class="genre" style="background:${g.color}" data-act="genre" data-key="${g.key}"><span>${esc(g.label.toUpperCase())}</span>${img(lists['g-' + g.key]?.[0]?.art)}</button>`).join('')}</div>`;
  const input = $('#libSearch');
  const run = debounce(async (q) => {
    state.libQuery = q;
    const box = $('#results');
    if (!box) return;
    if (!q.trim()) { box.innerHTML = ''; return; }
    box.innerHTML = `<h2 class="eyebrow">Results</h2>${skeletonList(4)}`;
    try {
      const res = await searchSongs(q, 30);
      if (state.libQuery !== q || !$('#results')) return;
      lists.search = res;
      box.innerHTML = `<h2 class="eyebrow">Results</h2>` + (res.length ? `<div class="list">${res.map((t, i) => itemRow(t, 'search', i)).join('')}</div>` : '<div class="empty">No songs found. Try another spelling.</div>');
    } catch { box.innerHTML = errorBox('Search needs an internet connection.'); }
  }, 350);
  input.addEventListener('input', (e) => run(e.target.value));
  if (state.libQuery) run(state.libQuery);
}

async function renderPodcasts() {
  if (state.podShow) return renderShow(state.podShow);
  const inProgress = Object.entries(state.progress).sort((a, b) => b[1].at - a[1].at)[0];
  main.innerHTML = `
    <div class="header"><h1 class="h-wide">Podcasts</h1></div>
    <label class="search">${ICON.search}<input id="podSearch" type="search" placeholder="Search podcasts" value="${esc(state.podQuery)}" aria-label="Search podcasts"></label>
    <div class="chips">${POD_CATS.map((c, i) => `<button class="chip ${!state.podQuery && state.podCat === i ? 'active' : ''}" data-act="pod-cat" data-i="${i}">${c.label}</button>`).join('')}</div>
    ${inProgress ? `<h2 class="eyebrow">Continue listening</h2>
      <button class="continue" data-act="resume" data-id="${esc(inProgress[0])}">
        ${img(inProgress[1].track.art)}
        <span class="item-text"><span class="item-title" style="display:block">${esc(inProgress[1].track.title)}</span>
        <span style="display:block;font-size:12px">${esc(inProgress[1].track.artist)} · ${fmt(inProgress[1].d - inProgress[1].t)} left</span>
        <span class="bar" style="display:block"><span style="display:block;height:3px;border-radius:2px;background:#fff;width:${Math.round(inProgress[1].t / inProgress[1].d * 100)}%"></span></span></span>
        <span class="card-play">${ICON.play}</span></button>` : ''}
    <div id="podList">${skeletonList(6)}</div>`;
  const scrollBack = state.podScroll; state.podScroll = 0;
  const load = async (q) => {
    const box = $('#podList');
    box.innerHTML = skeletonList(6);
    const cat = POD_CATS[state.podCat];
    try {
      const shows = q ? await searchPodcasts(q, 50) : (cat.terms ? await searchPodcastsMany(cat.terms, cat.keep) : await searchPodcasts(cat.term, 30));
      if (!$('#podList') || q !== state.podQuery.trim()) return;
      lists.shows = shows;
      if (!shows.length) { box.innerHTML = '<div class="empty">No podcasts found.</div>'; return; }
      const f = shows[0];
      box.innerHTML = `
        <div class="hero" style="height:200px;margin-top:20px">${f.art ? `<img src="${esc(f.art)}" alt="">` : ''}
          <div class="hero-body" style="align-items:flex-start;text-align:left;flex-direction:row;justify-content:space-between;align-items:flex-end">
            <div style="min-width:0"><div class="hero-label">FEATURED SHOW</div>
            <div style="font-size:22px;font-weight:800;text-transform:uppercase;line-height:1.05;margin-top:4px">${esc(f.title)}</div>
            <div style="font-size:12px;margin-top:4px">${esc(f.author)}</div></div>
            <button class="ctrl-big" style="width:52px;height:52px;flex-shrink:0" data-act="show" data-i="0" aria-label="Open ${esc(f.title)}">${ICON.chev}</button></div></div>
        <h2 class="eyebrow">${q ? 'Results' : esc(cat.label)} · ${shows.length} shows</h2>
        <div class="list">${shows.map((s, i) => `<button class="item" data-act="show" data-i="${i}">${img(s.art)}
          <span class="item-text"><span class="item-title" style="display:block">${esc(s.title)}</span><span class="item-sub" style="display:block">${esc(s.author)}${s.genre ? ' · ' + esc(s.genre) : ''}</span></span>${ICON.chev}</button>`).join('')}</div>`;
      restoreScroll(scrollBack);
    } catch { if ($('#podList')) box.innerHTML = errorBox('Podcasts need an internet connection.'); }
  };
  load(state.podQuery.trim());
  $('#podSearch').addEventListener('input', debounce((e) => {
    state.podQuery = e.target.value;
    $$('.chips .chip').forEach((c, i) => c.classList.toggle('active', !state.podQuery.trim() && i === state.podCat));
    load(state.podQuery.trim());
  }, 400));
}

async function renderShow(show) {
  main.innerHTML = `
    <div class="header"><button class="round" data-act="pod-back" aria-label="Back to podcasts">${ICON.back}</button><div style="font-size:11px;font-weight:600;letter-spacing:4px">PODCAST</div><span style="width:44px"></span></div>
    <div class="show-head">${img(show.art)}<div style="min-width:0"><div class="show-title">${esc(show.title)}</div><div class="item-sub" style="margin-top:6px">${esc(show.author)}</div></div></div>
    <h2 class="eyebrow">Episodes</h2><div id="eps">${skeletonList(6)}</div>`;
  try {
    const eps = await podcastEpisodes(show);
    if (!$('#eps')) return;
    lists.eps = eps;
    $('#eps').innerHTML = eps.length ? `<div class="list">${eps.map((t, i) => itemRow(t, 'eps', i)).join('')}</div>` : '<div class="empty">No playable episodes found for this show.</div>';
  } catch { if ($('#eps')) $('#eps').innerHTML = errorBox('Episodes need an internet connection.'); }
}

function renderNow() {
  const t = current();
  if (!t) {
    lists.demo = [DEMO];
    main.innerHTML = `<div class="header"><h1 class="h-wide">Now playing</h1></div>
      <div class="empty" style="margin-top:20px">Nothing is playing yet. Pick a song from Home or the Library, or try the built-in demo, which has synced lyrics.</div>
      <button class="btn btn-solid" data-act="play" data-list="demo" data-i="0">${ICON.play} Play demo</button>`;
    return;
  }
  const playing = !P.paused();
  main.innerHTML = `
    <div class="now">
      <div class="now-photo">${t.art ? `<img src="${esc(t.art)}" alt="">` : ''}
        <div class="now-top"><button class="round" data-act="back" aria-label="Go back">${ICON.down}</button>
          <div class="label">NOW PLAYING</div><span style="width:44px"></span></div></div>
      <div class="now-body">
        <div style="display:flex;align-items:flex-end;justify-content:space-between;gap:12px">
          <div style="min-width:0"><h1 class="now-title">${esc(t.title)}</h1><div class="now-artist">${esc(t.artist)}</div></div>
          ${t.kind === 'song' ? `<button class="like ${isLiked(t) ? 'on' : ''}" id="nowLike" data-act="like-current" aria-label="Like">${ICON.heart}</button>` : ''}
        </div>
        <input type="range" class="now-seek" id="nowSeek" min="0" max="1000" value="0" aria-label="Seek">
        <div class="now-times"><span id="nowCur">0:00</span><span>${isPreview(t) ? '30-sec preview' : (usesApple(t) ? 'Apple Music' : '')}</span><span id="nowDur">0:00</span></div>
        <div class="now-controls">
          <button class="icon-btn toggle ${state.shuffle ? 'on' : ''}" data-act="shuffle" aria-label="Shuffle" aria-pressed="${state.shuffle}">${ICON.shuffle}</button>
          <button class="ctrl" data-act="prev" aria-label="Previous">${ICON.prev}</button>
          <button class="ctrl-big" id="nowPlay" data-act="toggle" aria-label="${playing ? 'Pause' : 'Play'}">${playing ? ICON.pause : ICON.play}</button>
          <button class="ctrl" data-act="next" aria-label="Next">${ICON.next}</button>
          <button class="icon-btn toggle ${state.repeat !== 'off' ? 'on' : ''}" data-act="repeat" aria-label="Repeat: ${state.repeat}" style="position:relative">${ICON.repeat}${state.repeat === 'one' ? '<span style="position:absolute;font-size:9px;font-weight:800;bottom:6px;right:8px">1</span>' : ''}</button>
        </div>
        <section class="lyrics" aria-label="${t.kind === 'episode' ? 'Episode notes' : 'Lyrics'}">
          <div class="lyrics-head"><h2>${t.kind === 'episode' ? 'NOTES' : 'LYRICS'}</h2><span id="lyricsNote"></span></div>
          <div class="lyrics-lines" id="lyricsLines"></div>
        </section>
      </div>
    </div>`;
  $('#nowSeek').addEventListener('input', (e) => seekTo(e.target.value / 1000));
  updateTime();
  if (state.lyrics.trackId === t.id) renderLyrics(); else loadLyrics(t);
}

function refreshSettings() { if (state.view === 'settings') renderSettings(); }
function renderSettings() {
  const label = { off: 'Not connected', connecting: 'Connecting…', ready: 'Token saved · sign in to finish', connected: 'Connected · songs play in full', error: 'Problem: ' + AM.error }[AM.status];
  const color = { connected: 'var(--green)', error: 'var(--red)', connecting: 'var(--grey)', ready: 'var(--orange)', off: 'var(--chip)' }[AM.status];
  const fixedCount = Object.keys(state.offsets).length;
  main.innerHTML = `
    <div class="header"><h1 class="h-wide">Settings</h1></div>
    <h2 class="eyebrow">Apple Music · full songs</h2>
    <div class="panel">
      <span class="pill" style="background:${color}">${esc(label)}</span>
      <p class="empty">Without this, online songs are 30-second previews. With it, every song plays in full and the lyrics follow along exactly. Each listener needs an Apple Music subscription. The app owner needs a developer token (see “Full songs” in the README).</p>
      ${AM.status === 'connected'
        ? '<button class="btn btn-solid" data-act="am-disconnect">Disconnect Apple Music</button>'
        : `${APPLE_MUSIC_TOKEN ? '' : `<label class="field-label" for="amTok">Developer token</label>
          <textarea id="amTok" class="field" rows="3" placeholder="eyJhbGciOiJFUzI1NiIs…" spellcheck="false">${esc(load('amToken', ''))}</textarea>`}
          <button class="btn btn-solid" data-act="am-connect" ${AM.status === 'connecting' ? 'disabled' : ''}>Connect Apple Music</button>`}
    </div>
    <h2 class="eyebrow">My files</h2>
    <div class="panel">
      <p class="empty" style="padding-top:0">${state.files.length} song${state.files.length === 1 ? '' : 's'} saved on this device.</p>
      <span style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-solid" data-act="add-files">${ICON.plus} Add music</button>
      ${state.files.length ? '<button class="btn" data-act="files-clear">Remove all</button>' : ''}</span>
    </div>
    <h2 class="eyebrow">Lyrics</h2>
    <div class="panel">
      <p class="empty" style="padding-top:0">On 30-second previews the app guesses where the clip starts. If it’s off, tap the line you hear and the app remembers it. You’ve fixed ${fixedCount} song${fixedCount === 1 ? '' : 's'}.</p>
      ${fixedCount ? '<button class="btn" data-act="offsets-clear">Reset my fixes</button>' : ''}
    </div>`;
}

/* ---------- clicks (one delegated handler) ---------- */
document.addEventListener('click', (e) => {
  const nav = e.target.closest('[data-view]');
  if (nav && !nav.dataset.act) {
    if (nav.dataset.tab) state.libTab = nav.dataset.tab;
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
    case 'play': if (list) { setQueue(list, i); if (window.innerWidth < 960 && el.closest('.hero')) go('now'); } break;
    case 'like': if (list) toggleLike(list[i]); break;
    case 'like-current': toggleLike(current()); break;
    case 'toggle': toggle(); break;
    case 'prev': prev(); break;
    case 'next': next(); break;
    case 'shuffle': state.shuffle = !state.shuffle; save('shuffle', state.shuffle); el.classList.toggle('on', state.shuffle); el.setAttribute('aria-pressed', state.shuffle); toast(state.shuffle ? 'Shuffle on' : 'Shuffle off'); break;
    case 'repeat': state.repeat = { off: 'all', all: 'one', one: 'off' }[state.repeat]; save('repeat', state.repeat); renderNow(); toast('Repeat: ' + state.repeat); break;
    case 'back': history.length > 1 ? history.back() : go('home'); break;
    case 'goto': go(el.dataset.view); break;
    case 'demo': setQueue([DEMO], 0); break;
    case 'lib-tab': state.libTab = el.dataset.tab; renderLibrary(); break;
    case 'add-files': $('#fileInput').click(); break;
    case 'genre': {
      const g = GENRES.find((x) => x.key === el.dataset.key);
      const L = lists['g-' + g.key];
      if (L && L.length) setQueue(L, 0);
      else searchSongs(g.term).then((r) => { lists['g-' + g.key] = r; setQueue(r, 0); }).catch(() => toast('Genres need an internet connection'));
      break;
    }
    case 'pod-cat': state.podCat = i; state.podQuery = ''; renderPodcasts(); break;
    case 'show': state.podScroll = scrollPos(); state.podShow = lists.shows[i]; location.hash = 'podcasts/show'; break;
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
    case 'file-remove': {
      const id = el.dataset.id;
      DB.del(id).catch(() => {});
      state.files = state.files.filter((f) => f.id !== id);
      toast('Removed'); renderLibrary(); break;
    }
    case 'offsets-clear': state.offsets = {}; save('offsets', state.offsets); state.lyrics = { status: 'none', lines: [], plain: '', trackId: null }; toast('Lyric fixes reset'); renderSettings(); break;
    case 'resume': { const p = state.progress[el.dataset.id]; if (p) setQueue([p.track], 0); break; }
  }
});
main.addEventListener('click', (e) => {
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
  added.forEach((t, n) => DB.put({ id: t.id, title: t.title, artist: t.artist, blob: blobs[n], added: Date.now() + n }).catch(() => toast('Couldn’t save to this device. It will play for this visit only.')));
  toast(`Added ${added.length} file${added.length > 1 ? 's' : ''}`);
  state.libTab = 'files';
  if (state.view === 'library') renderLibrary(); else go('library');
});

/* ---------- start ---------- */
$('#brand').textContent = APP_NAME.toUpperCase();
readHash();
render();
updatePlayerUI();
loadSavedFiles();
if (amToken()) setupAppleMusic(false);
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
