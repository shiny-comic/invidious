'use strict';

window.getQueue = getQueue;
window.saveQueue = saveQueue;
window.clearQueue = clearQueue;
window.addToQueue = addToQueue;
window.shuffleArray = shuffleArray;

const QUEUE_KEY = 'invidious_queue_v1';

// ---------- Core queue helpers ----------

function getQueue() {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    console.warn('Queue parse error', e);
    return [];
  }
}

function saveQueue(queue) {
  localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
  window.dispatchEvent(new CustomEvent('queue-updated'));
}

function addToQueue(video, position = 'end') {
  // video = { id, title, author, thumbnail, lengthSeconds }
  if (!video || !video.id) return;

  // filter out duplicate item
  const q = getQueue().filter(v => v.id !== video.id);

  if (position === 'next') {
    q.unshift(video);
  } else {
    q.push(video);
  }
  saveQueue(q);
}

function removeFromQueue(id) {
  saveQueue(getQueue().filter(v => v.id !== id));
}

function clearQueue() {
  saveQueue([]);
}

function shiftQueue() {
  const q = getQueue();
  if (q.length === 0) return null;
  const next = q.shift();
  saveQueue(q);
  return next;
}

function shuffleArray(array) {
  const a = [...array];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---------- Final robust injection ----------

function getVideoIdFromHref(href) {
  if (!href) return null;
  const m = href.match(/[?&]v=([a-zA-Z0-9_-]{11})/);
  return m ? m[1] : null;
}

function extractVideoInfo(card) {
  const link = card.querySelector('a[href*="/watch?v="]');
  if (!link) return null;

  const id = getVideoIdFromHref(link.getAttribute('href'));
  if (!id) return null;

  let title = '';
  const titleEl = card.querySelector('.video-card-row a p, .video-card-row p, p a');
  if (titleEl) title = titleEl.textContent.trim();

  let author = '';
  const authorEl = card.querySelector('.channel-name');
  if (authorEl) author = authorEl.textContent.trim();

  const img = card.querySelector('img.thumbnail, .thumbnail img');
  const thumbnail = img ? img.src : `/vi/${id}/mqdefault.jpg`;

  let lengthSeconds = '';
  const lengthEl = card.querySelector('.length');
  if (lengthEl) lengthSeconds = lengthEl.textContent.trim();

  return { id, title: title || id, author, thumbnail, lengthSeconds };
}

function createQueueButtons(video) {
  const wrapper = document.createElement('div');
  wrapper.className = 'queue-buttons';
  wrapper.style.zIndex = "99";

  const btnNext = document.createElement('button');
  btnNext.type = 'button';
  btnNext.className = 'pure-button pure-button-primary low-profile';
  btnNext.textContent = 'Play next';
  btnNext.addEventListener('click', e => {
    e.preventDefault();
    e.stopPropagation();
    addToQueue(video, 'next');
    btnNext.textContent = '✓ Next';
    setTimeout(() => btnNext.textContent = 'Play next', 1100);
  });

  const btnEnd = document.createElement('button');
  btnEnd.type = 'button';
  btnEnd.className = 'pure-button pure-button-secondary low-profile';
  btnEnd.textContent = 'Add to queue';
  btnEnd.addEventListener('click', e => {
    e.preventDefault();
    e.stopPropagation();
    addToQueue(video, 'end');
    btnEnd.textContent = '✓ Added';
    setTimeout(() => btnEnd.textContent = 'Add to queue', 1100);
  });

  wrapper.appendChild(btnNext);
  wrapper.appendChild(btnEnd);
  return wrapper;
}

function injectButtonsIntoThumbnails() {
  // Remove old buttons first
  document.querySelectorAll('.queue-buttons').forEach(el => el.remove());

  // Broader + more accurate selectors
  const cards = document.querySelectorAll(`
    /* Normal grid pages (search, channel, playlist, subscriptions...) */
    .pure-u-1.pure-u-md-1-4 > .h-box,
    .pure-u-1.pure-u-md-1-3 > .h-box,
    .pure-u-1.pure-u-md-1-2 > .h-box,

    /* Related videos on watch page */
    .pure-u-1.pure-u-lg-1-5 .pure-u-1,
    .pure-u-1.pure-u-lg-1-5 .h-box .pure-u-1,
    #related .pure-u-1,
    #related .h-box,

    /* Playlist page */
    .playlist-video
  `);

  cards.forEach(card => {
    if (card.querySelector('.queue-buttons')) return;
    if (card.closest('#player-container, #player, #invidious-queue-panel')) return;

    const thumbnail = card.querySelector('.thumbnail');
    if (!thumbnail) return;

    // Skip members-only videos
    if (thumbnail.hasAttribute('data-members-only')) return;

    // Ensure positioning context
    if (getComputedStyle(thumbnail).position === 'static') {
      thumbnail.style.position = 'relative';
    }

    const video = extractVideoInfo(card);
    if (!video) return;

    const buttons = createQueueButtons(video);
    thumbnail.appendChild(buttons);
  });
}

// ---------- Queue panel on watch page ----------

function renderQueuePanel() {
  let panel = document.getElementById('invidious-queue-panel');
  if (!panel) {
    panel = document.createElement('div');
    panel.id = 'invidious-queue-panel';
    panel.className = 'h-box';
    panel.style.cssText = 'margin-top:1em; border:1px solid #ccc; border-radius:4px; padding:0.8em;';

    // Prefer placing it near related videos or under the player
    const related = document.querySelector('#related, .related-videos, #contents > .pure-g:last-child');
    const playerContainer = document.getElementById('player-container');
    if (related) {
      related.parentNode.insertBefore(panel, related);
    } else if (playerContainer) {
      playerContainer.parentNode.insertBefore(panel, playerContainer.nextSibling);
    } else {
      document.body.appendChild(panel);
    }
  }

  const isCollapsed = localStorage.getItem('queue_panel_collapsed') === '1';

  const queue = getQueue();
  panel.innerHTML = `
    <div id="queue-panel-header" style="
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 0.6em 0.8em;
      background: rgba(0,0,0,0.05);
      cursor: pointer;
      user-select: none;
    ">
      <div style="font-weight: 600;">
        <span id="queue-toggle-icon" style="font-size:1.2em;">
          ${isCollapsed ? '▸' : '▾'}
        </span>
        Queue <span style="opacity:0.7; font-weight:400;">(${queue.length})</span>
      </div>
      <div style="display:flex; gap:8px; align-items:center;">
        <button id="shuffle-queue-btn" class="pure-button pure-button-secondary low-profile" style="font-size:0.8em;">
          Shuffle
        </button>
        <button id="clear-queue-btn" class="pure-button pure-button-secondary low-profile" style="font-size:0.8em;">
          Clear
        </button>
      </div>
    </div>

    <div id="queue-list" style="
      max-height: 260px;
      overflow-y: auto;
      padding: 0.6em 0.8em;
      display: ${isCollapsed ? 'none' : 'block'};
    "></div>
  `;

  const header = panel.querySelector('#queue-panel-header');
  const list = panel.querySelector('#queue-list');
  const icon = panel.querySelector('#queue-toggle-icon');

  header.addEventListener('click', (e) => {
    if (e.target.closest('button')) return;
    const collapsed = list.style.display === 'none';
    list.style.display = collapsed ? 'block' : 'none';
    icon.textContent = collapsed ? '▾' : '▸';
    localStorage.setItem('queue_panel_collapsed', collapsed ? '0' : '1');
  })

  // Shuffle & Clear buttons
  panel.querySelector('#shuffle-queue-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const q = getQueue();
    if (q.length < 2) return;
    saveQueue(shuffleArray(q));
  });

  panel.querySelector('#clear-queue-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (confirm('Clear the entire queue?')) clearQueue();
  });

  if (queue.length === 0) {
    list.innerHTML = '<p style="opacity:0.7;">Queue is empty. Use “Play next” or “Add to queue” on any video.</p>';
  } else {
    queue.forEach((v, idx) => {
      const item = document.createElement('div');
      item.style.cssText = 'display:flex; gap:10px; align-items:center; margin-bottom:8px; padding:6px; border-radius:3px; background:rgba(0,0,0,0.03);';
      item.innerHTML = `
        <a href="/watch?v=${v.id}"><img src="${v.thumbnail}" width="120" height="68" style="object-fit:cover; border-radius:3px; flex-shrink:0" loading="lazy"></a>
        <div style="flex:1; min-width:0;">
          <div style="font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
            <a href="/watch?v=${v.id}">${escapeHtml(v.title)}</a>
          </div>
          <div style="font-size:0.9em; opacity:0.8;">${escapeHtml(v.author)} ${v.lengthSeconds ? '• ' + v.lengthSeconds : ''}</div>
        </div>
        <button class="pure-button pure-button-secondary low-profile queue-remove" data-id="${v.id}">Remove</button>
      `;
      list.appendChild(item);
    });
  }

  panel.querySelectorAll('.queue-remove').forEach(btn => {
    btn.addEventListener('click', () => removeFromQueue(btn.dataset.id));
  });
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ---------- Auto-advance when video ends ----------

function setupAutoAdvance() {
  // Only on watch pages
  if (!window.video_data || !window.player) return;

  // Remove any previous listener we may have added
  player.off('ended', queueEndedHandler);
  player.on('ended', queueEndedHandler);
}

function queueEndedHandler() {
  const next = shiftQueue();
  if (!next) return; // fall back to normal continue / related behaviour

  const url = new URL(location.origin + '/watch?v=' + next.id);

  // Preserve current playback preferences (same logic as watch.js)
  if (video_data.params.autoplay || video_data.params.continue_autoplay)
    url.searchParams.set('autoplay', '1');
  if (video_data.params.listen !== video_data.preferences.listen)
    url.searchParams.set('listen', video_data.params.listen);
  if (video_data.params.speed !== video_data.preferences.speed)
    url.searchParams.set('speed', video_data.params.speed);
  if (video_data.params.local !== video_data.preferences.local)
    url.searchParams.set('local', video_data.params.local);

  // Optional: keep continue=1 so related videos still work after queue empties
  url.searchParams.set('continue', '1');

  location.assign(url.pathname + url.search);
}

// ---------- Navbar "Play Queue" button ----------

function updatePlayQueueButton() {
  const queue = (typeof getQueue === 'function') ? getQueue() : [];
  let wrapper = document.getElementById('play-queue-wrapper');

  if (!wrapper) {
    wrapper = document.createElement('div');
    wrapper.id = 'play-queue-wrapper';
    wrapper.className = 'pure-u-1-4';
    wrapper.style.cssText = 'text-align: center;';

    // Create the button once
    const btn = document.createElement('a');
    btn.id = 'play-queue-btn';
    btn.className = 'pure-menu-heading';
    btn.title = 'Play queue';
    btn.style.cssText = `
      display: inline-flex;
      align-items: center;
      height: 100%;
      opacity: 0.9;
    `;
    btn.innerHTML = `
      <i class="icon ion-md-play"></i>
      <span id="play-queue-count" style="font-size: 0.85em;"></span>
    `;

    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const q = getQueue();
      if (q.length === 0) return;

      const first = q[0];

      if (typeof removeFromQueue === 'function') {
        removeFromQueue(first.id);
      } else {
        const newQueue = q.slice(1);
        saveQueue(newQueue);
      }

      const url = new URL(location.origin + '/watch');
      url.searchParams.set('v', first.id);
      // Optional: autoplay
      url.searchParams.set('autoplay', '1');
      location.href = url.pathname + url.search;
    });

    wrapper.appendChild(btn);

    // Insert it as the leftmost icon in the user-field area
    const userField = document.querySelector('.user-field');
    if (userField) userField.insertBefore(wrapper, userField.firstChild);
  }

  // Update visibility + count
  const btn = document.getElementById('play-queue-btn');
  const countEl = document.getElementById('play-queue-count');
  if (queue.length > 0) {
    if (wrapper) wrapper.style.display = '';
    if (btn) {
      btn.style.display = 'inline-flex';
      btn.style.opacity = '1';

      const next = queue[0];
      if (next && next.title && next.author) {
        btn.title = `Title: ${next.title}\nAuthor: ${next.author}`;
      } else {
        btn.title = `Play queue (${queue.length} videos)`;
      }
    }
    if (countEl) countEl.textContent = queue.length > 99 ? '99+' : queue.length;
  } else {
    if (wrapper) wrapper.style.display = 'none';
    if (btn) btn.style.display = 'none';
  }
}

// ---------- Init ----------

function initQueue() {
  // Run once after the page has mostly loaded
  setTimeout(injectButtonsIntoThumbnails, 400);

  // Very light observer – only react to real content additions, not our own buttons
  let timer = null;
  const observer = new MutationObserver((mutations) => {
    // Ignore mutations that only involve .queue-buttons
    const relevant = mutations.some(m => {
      return Array.from(m.addedNodes).some(node => {
        return node.nodeType === 1 && !node.classList?.contains('queue-buttons');
      });
    });

    if (!relevant) return;

    clearTimeout(timer);
    timer = setTimeout(injectButtonsIntoThumbnails, 200);
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true
  });

  // Watch page
  if (location.pathname.startsWith('/watch')) {
    // remove video now playing from queue
    if (window.video_data?.id) {
      const currentId = video_data.id;
      const q = getQueue();
      if (q.some(v => v.id === currentId)) removeFromQueue(currentId);
    }

    renderQueuePanel();
    window.addEventListener('queue-updated', renderQueuePanel);

    const tryHook = () => {
      if (window.player) {
        setupAutoAdvance();
      } else {
        setTimeout(tryHook, 300);
      }
    };
    tryHook();
  }

  // Initial update
  updatePlayQueueButton();

  // Keep it updated whenever the queue changes
  window.addEventListener('queue-updated', updatePlayQueueButton);

  // Also update on storage events (cross-tab)
  window.addEventListener('storage', (e) => {
    if (e.key === QUEUE_KEY) {
      window.dispatchEvent(new CustomEvent('queue-updated'));
      updatePlayQueueButton();
    }
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initQueue);
} else {
  initQueue();
}

