// MyPersonal Music Player — Clean implementation
// Features per spec: play/pause/next/prev, seek/volume, time display, playlist (10-15),
// album art, recently played, favorites, search, voice search, autoplay next,
// shuffle, repeat, responsive UI, and a simple visitor counter (localStorage).

const $ = (q)=>document.querySelector(q);
const $$ = (q)=>document.querySelectorAll(q);

const audio = new Audio();
let library = [];
let filtered = [];
let index = 0;
let isPlaying = false;
let isShuffle = false;
let repeatMode = 0; // 0: off, 1: all, 2: one
const recentKey = 'mp_recent';
const favKey = 'mp_favorites';
const visitKey = 'mp_visits';

// Visitor counter
(function() {
  let n = parseInt(localStorage.getItem(visitKey) || '0', 10) + 1;
  localStorage.setItem(visitKey, String(n));
  const vc = $('#visitorCount');
  if (vc) vc.textContent = `Visits: ${n}`;
})();

async function loadLibrary() {
  const res = await fetch('songs.json');
  library = await res.json();
  // hydrate favorite from localStorage
  const favs = new Set(JSON.parse(localStorage.getItem(favKey) || '[]'));
  library.forEach(s => s.favorite = favs.has(s.id));
  filtered = [...library];
  renderLists();
  setCurrent(0);
}

function setCurrent(i) {
  if (filtered.length === 0) return;
  index = (i + filtered.length) % filtered.length;
  const song = filtered[index];
  audio.src = song.file;
  $('#cover').src = song.cover;
  $('#title').textContent = song.title;
  $('#artist').textContent = song.artist;
  $('#seek').value = 0;
  $('#currentTime').textContent = '0:00';
  $('#duration').textContent = '0:00';
  // update favorite state
  updateFavButton(song);
  // update active item
  highlightActive();
}

function highlightActive() {
  $$('.list li').forEach(li => li.classList.remove('active-row'));
  const currentId = filtered[index]?.id;
  const activeLi = document.querySelector(`[data-id="${currentId}"]`);
  if (activeLi) activeLi.classList.add('active-row');
}

function renderLists() {
  const playlist = $('#playlist');
  playlist.innerHTML = '';
  filtered.forEach((s, i) => {
    playlist.appendChild(songRow(s, i));
  });
  renderFavorites();
  renderRecent();
}

function songRow(s, i) {
  const li = document.createElement('li');
  li.dataset.id = s.id;
  li.innerHTML = `
    <img class="cover-sm" src="${s.cover}" alt="cover">
    <div>
      <div class="song-title">${s.title}</div>
      <div class="song-artist">${s.artist}</div>
    </div>
    <button class="play-btn" aria-label="Play ${s.title}"><img src="assets/icons/play.svg" alt=""></button>
  `;
  li.querySelector('.play-btn').addEventListener('click', () => {
    const newIndex = filtered.findIndex(x => x.id === s.id);
    setCurrent(newIndex);
    play();
  });
  return li;
}

function formatTime(sec) {
  if (!isFinite(sec)) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function play() {
  audio.play().then(()=>{
    isPlaying = true;
    $('#playPauseIcon').src = 'assets/icons/pause.svg';
    addRecent(filtered[index]);
  }).catch(console.error);
}

function pause() {
  audio.pause();
  isPlaying = false;
  $('#playPauseIcon').src = 'assets/icons/play.svg';
}

function next() {
  if (isShuffle) {
    index = Math.floor(Math.random() * filtered.length);
  } else {
    index = (index + 1) % filtered.length;
  }
  setCurrent(index);
  play();
}

function prev() {
  if (isShuffle) {
    index = Math.floor(Math.random() * filtered.length);
  } else {
    index = (index - 1 + filtered.length) % filtered.length;
  }
  setCurrent(index);
  play();
}

function toggleFav() {
  const id = filtered[index]?.id;
  if (!id) return;
  const favs = new Set(JSON.parse(localStorage.getItem(favKey) || '[]'));
  if (favs.has(id)) favs.delete(id); else favs.add(id);
  localStorage.setItem(favKey, JSON.stringify([...favs]));
  // reflect in library
  const found = library.find(x => x.id === id);
  if (found) found.favorite = favs.has(id);
  updateFavButton(found);
  renderFavorites();
}

function updateFavButton(song) {
  const btn = $('#favBtn');
  if (!btn) return;
  if (song?.favorite) {
    btn.classList.add('active');
  } else {
    btn.classList.remove('active');
  }
}

function renderFavorites() {
  const list = $('#favoritesList');
  list.innerHTML = '';
  const favs = new Set(JSON.parse(localStorage.getItem(favKey) || '[]'));
  library.filter(s => favs.has(s.id)).forEach(s => {
    const li = songRow(s);
    list.appendChild(li);
  });
}

function addRecent(song) {
  if (!song) return;
  const key = recentKey;
  let arr = JSON.parse(localStorage.getItem(key) || '[]');
  arr = arr.filter(x => x !== song.id);
  arr.unshift(song.id);
  if (arr.length > 20) arr.pop();
  localStorage.setItem(key, JSON.stringify(arr));
  renderRecent();
}

function renderRecent() {
  const list = $('#recentList');
  list.innerHTML = '';
  const ids = JSON.parse(localStorage.getItem(recentKey) || '[]');
  ids.map(id => library.find(s => s.id === id)).filter(Boolean).forEach(s => {
    const li = songRow(s);
    list.appendChild(li);
  });
}

// Search
$('#search').addEventListener('input', (e) => {
  const q = e.target.value.toLowerCase().trim();
  filtered = library.filter(s => s.title.toLowerCase().includes(q) || s.artist.toLowerCase().includes(q));
  renderLists();
  if (filtered.length) setCurrent(0);
});

// Voice search via Web Speech API (if available)
$('#voiceBtn').addEventListener('click', () => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { alert('Speech Recognition not supported on this browser.'); return; }
  const rec = new SR();
  rec.lang = 'en-US';
  rec.onresult = (e) => {
    const txt = e.results[0][0].transcript;
    $('#search').value = txt;
    const evt = new Event('input');
    $('#search').dispatchEvent(evt);
  };
  rec.start();
});

// Tabs
$$('.tab').forEach(btn => btn.addEventListener('click', () => {
  $$('.tab').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  const tab = btn.dataset.tab;
  $$('.list').forEach(ul => ul.classList.remove('active'));
  if (tab === 'playlist') $('#playlist').classList.add('active');
  if (tab === 'favorites') $('#favoritesList').classList.add('active');
  if (tab === 'recent') $('#recentList').classList.add('active');
}));

// Controls
$('#playPauseBtn').addEventListener('click', ()=> isPlaying ? pause() : play());
$('#nextBtn').addEventListener('click', next);
$('#prevBtn').addEventListener('click', prev);
$('#favBtn').addEventListener('click', toggleFav);
$('#shuffleBtn').addEventListener('click', ()=>{
  isShuffle = !isShuffle;
  $('#shuffleBtn').classList.toggle('active', isShuffle);
});
$('#repeatBtn').addEventListener('click', ()=>{
  repeatMode = (repeatMode + 1) % 3;
  const titles = ['Repeat: Off','Repeat: All','Repeat: One'];
  $('#repeatBtn').title = titles[repeatMode];
  $('#repeatBtn').classList.toggle('active', repeatMode > 0);
});

// Seek & Volume
$('#seek').addEventListener('input', (e)=>{
  if (!audio.duration) return;
  const pct = parseInt(e.target.value,10);
  audio.currentTime = (pct/100) * audio.duration;
});
$('#volume').addEventListener('input', (e)=> audio.volume = parseFloat(e.target.value));

// Audio events
audio.addEventListener('timeupdate', ()=>{
  if (!audio.duration) return;
  $('#currentTime').textContent = formatTime(audio.currentTime);
  $('#duration').textContent = formatTime(audio.duration);
  $('#seek').value = String(Math.floor((audio.currentTime / audio.duration) * 100));
});
audio.addEventListener('ended', ()=>{
  if (repeatMode === 2) { // repeat one
    audio.currentTime = 0; play(); return;
  }
  if (repeatMode === 1) { // repeat all
    next(); return;
  }
  // default autoplay next
  next();
});
audio.addEventListener('loadedmetadata', ()=>{
  $('#duration').textContent = formatTime(audio.duration);
});

// Keyboard shortcuts
document.addEventListener('keydown', (e)=>{
  if (e.code === 'Space') { e.preventDefault(); isPlaying ? pause() : play(); }
  if (e.code === 'ArrowRight') next();
  if (e.code === 'ArrowLeft') prev();
});

// Init
loadLibrary();
