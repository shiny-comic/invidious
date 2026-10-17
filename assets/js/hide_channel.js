'use strict';

document.addEventListener('DOMContentLoaded', () => {
  document.body.addEventListener('submit', async (e) => {
    const form = e.target.closest('form.hide-channel-form');
    if (!form) return;

    e.preventDefault();

    const btn = form.querySelector('button');
    const icon = btn.querySelector('i');
    const ucid = form.dataset.ucid;

    btn.disabled = true;

    try {
      const formData = new FormData(form);

      const res = await fetch(form.action, {
        method: 'POST',
        body: formData,
        credentials: 'same-origin'
      });

      if (!res.ok) throw new Error('Request failed');

      const data = await res.json();

      // Toggle icon + title
      if (data.hidden) {
        icon.className = 'icon ion-md-undo';
        btn.title = 'Unhide this channel';
      } else {
        icon.className = 'icon ion-md-close-circle';
        btn.title = 'Hide this channel';
      }

      // Optional: hide the whole video card / related item when blocking
      if (data.hidden) {
        const card = form.closest('.h-box, .pure-u-1, .video-card, .playlist-video');
        if (card) {
          card.style.transition = 'opacity 0.25s';
          card.style.opacity = '0.35';
          // or completely remove:
          // card.remove();
        }
      } else {
        const card = form.closest('.h-box, .pure-u-1, .video-card, .playlist-video');
        if (card) {
          card.style.opacity = '1';
        }
      }

    } catch (err) {
      console.error(err);
      // fallback: let the form submit normally
      form.submit();
    } finally {
      btn.disabled = false;
    }
  });
});
