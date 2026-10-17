'use strict';

// ---------- Helpers ----------

function formatDuration(seconds) {
  if (!seconds && seconds !== 0) return '';
  seconds = parseInt(seconds, 10);
  if (isNaN(seconds) || seconds < 0) return '';

  const h = Math.floor(seconds / 3600);
  seconds -= h * 3600;
  const m = Math.floor(seconds / 60);
  seconds -= m * 60;
  const s = seconds.toString().padStart(2, '0');
  const hmm = h > 0 ? `${h}:${m.toString().padStart(2, '0')}` : `${m}`;
  return `${hmm}:${s}`;
}

async function fetchFullPlaylist(plid) {
  const videos = [];
  let page = 1;
  const maxPages = 40;

  while (page <= maxPages) {
    const res = await fetch(`/api/v1/playlists/${encodeURIComponent(plid)}?page=${page}`);
    if (!res.ok) break;

    const data = await res.json();
    if (!data.videos || data.videos.length === 0) break;

    data.videos.forEach(v => {
      videos.push({
        id: v.videoId,
        title: v.title || v.videoId,
        author: v.author || '',
        thumbnail: `/vi/${v.videoId}/mqdefault.jpg`,
        lengthSeconds: formatDuration(v.lengthSeconds) || ''
      });
    });

    if (data.videos.length < 100) break;
    page++;
  }
  return videos;
}

// ---------- Playlist page UI ----------

function addPlaylistButtons(plid) {
  if (document.getElementById('playlist-queue-controls')) return;

  const container = document.createElement('div');
  container.id = 'playlist-queue-controls';
  container.style.cssText = 'margin: 1em 0; display: flex; gap: 8px; flex-wrap: wrap;';

  const btnAdd = document.createElement('button');
  btnAdd.className = 'pure-button pure-button-primary';
  btnAdd.textContent = 'Add all to queue';

  const btnShuffleAdd = document.createElement('button');
  btnShuffleAdd.className = 'pure-button pure-button-primary';
  btnShuffleAdd.textContent = 'Shuffle & add to queue';

  const btnReplace = document.createElement('button');
  btnReplace.className = 'pure-button pure-button-secondary';
  btnReplace.textContent = 'Replace queue';

  const btnShuffleReplace = document.createElement('button');
  btnShuffleReplace.className = 'pure-button pure-button-secondary';
  btnShuffleReplace.textContent = 'Shuffle & replace queue';

  const status = document.createElement('span');
  status.style.cssText = 'align-self: center; font-size: 0.9em; opacity: 0.85;';

  async function loadAndAct(mode) {
    // mode: 'add' | 'shuffle-add' | 'replace' | 'shuffle-replace'
    const buttons = [btnAdd, btnShuffleAdd, btnReplace, btnShuffleReplace];
    buttons.forEach(b => b.disabled = true);
    status.textContent = 'Fetching playlist…';

    try {
      let videos = await fetchFullPlaylist(plid);
      if (videos.length === 0) {
        status.textContent = 'Failed to load playlist';
        return;
      }

      if (mode.includes('shuffle')) {
        videos = shuffleArray(videos);
      }

      if (mode.includes('replace')) {
        // depends on your queue.js – assuming you have clearQueue() and a way to bulk add
        if (typeof clearQueue === 'function') clearQueue();
      }

      // Bulk add to queue
      if (typeof addToQueue === 'function') {
        videos.forEach(v => addToQueue(v, 'end'));
      } else {
        // fallback if addToQueue is not global
        console.warn('addToQueue not found');
      }

      if (typeof updatePlayQueueButton === 'function') updatePlayQueueButton();

      status.textContent = `${mode.includes('shuffle') ? 'Shuffled & ' : ''}added ${videos.length} videos`;
    } catch (err) {
      console.error(err);
      status.textContent = 'Error';
    } finally {
      buttons.forEach(b => b.disabled = false);
    }
  }

  btnAdd.onclick = () => loadAndAct('add');
  btnShuffleAdd.onclick = () => loadAndAct('shuffle-add');
  btnReplace.onclick = () => loadAndAct('replace');
  btnShuffleReplace.onclick = () => loadAndAct('shuffle-replace');

  container.append(btnAdd, btnShuffleAdd, btnReplace, btnShuffleReplace, status);

  // Insert near the top of the playlist page
  const header = document.querySelector('h3') || document.querySelector('.h-box');
  if (header) header.after(container);
  else document.body.prepend(container);
}

// ---------- Init ----------

function initShuffle() {
  const urlParams = new URLSearchParams(location.search);
  const plid = urlParams.get('list');

  // Playlist page
  if (location.pathname === '/playlist' && plid) {
    addPlaylistButtons(plid);
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initShuffle);
} else {
  initShuffle();
}
