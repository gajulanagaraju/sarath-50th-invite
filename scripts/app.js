/**
 * Sarath's 50th Birthday Evite — Interactive & Cloud Media Upload Logic
 * Supports:
 * 1. Direct browser-to-Supabase Storage signed uploads (large videos up to 500 MB + up to 10 photos)
 *    with real-time XMLHttpRequest progress bars, bypassing Vercel's 4.5 MB function payload cap.
 * 2. Fallback Google Apps Script Web App submission (photos + clips up to 15 MB to Google Drive).
 * 3. Local validated preview mode when no cloud backend is configured yet.
 */
(() => {
  const cfg = window.INVITE_CONFIG || {};
  const MAX_PHOTO_COUNT = Number(cfg.maxPhotoCount) || 10;
  const MAX_PHOTO_MB = Number(cfg.maxPhotoMB) || 25;
  const MAX_SUPABASE_VIDEO_MB = Number(cfg.maxSupabaseVideoMB) || 500;
  const MAX_DRIVE_RESUMABLE_MB = Number(cfg.maxDriveResumableVideoMB) || 500;
  const MAX_GAS_MB = Number(cfg.maxAppsScriptFileMB) || 30;

  const backendState = {
    mode: 'preview', // 'supabase' | 'apps-script' | 'preview'
    maxVideoMB: MAX_SUPABASE_VIDEO_MB,
    sharedFolderUrl: (cfg.sharedVideoFolderUrl || '').trim()
  };

  /* 1. Detect live Vercel + Supabase API backend (/api/config) or Apps Script fallback */
  async function initBackendStatus() {
    const titleEl = document.getElementById('backendStatusTitle');
    const textEl = document.getElementById('backendStatusText');
    const cardEl = document.getElementById('backendStatus');
    const folderBtn = document.getElementById('sharedFolderBtn');

    try {
      const res = await fetch('/api/config', { headers: { Accept: 'application/json' } });
      if (res.ok) {
        const remote = await res.json();
        if (remote && remote.supabaseConnected) {
          backendState.mode = 'supabase';
          backendState.maxVideoMB = Number(remote.maxVideoMB) || MAX_SUPABASE_VIDEO_MB;
          if (remote.sharedFolderUrl) backendState.sharedFolderUrl = remote.sharedFolderUrl;
        }
      }
    } catch {
      // Static local server without /api routes; fall through to config.js
    }

    if (backendState.mode !== 'supabase' && cfg.rsvpEndpoint && cfg.rsvpEndpoint.trim()) {
      backendState.mode = 'apps-script';
      backendState.maxVideoMB = MAX_DRIVE_RESUMABLE_MB;
    }

    if (folderBtn && backendState.sharedFolderUrl) {
      folderBtn.href = backendState.sharedFolderUrl;
      folderBtn.hidden = false;
    }

    if (titleEl && textEl && cardEl) {
      if (backendState.mode === 'supabase') {
        cardEl.hidden = false;
        cardEl.classList.add('is-connected');
        titleEl.textContent = 'Cloud tribute vault connected';
        textEl.textContent = `Direct uploads active (videos up to ${backendState.maxVideoMB}\u00A0MB and up to ${MAX_PHOTO_COUNT} photos).`;
      } else if (backendState.mode === 'apps-script') {
        cardEl.hidden = false;
        cardEl.classList.add('is-connected');
        titleEl.textContent = 'Google Sheets and Drive connected';
        textEl.textContent = `RSVPs save to Google Sheets; birthday videos (up to ${MAX_DRIVE_RESUMABLE_MB}\u00A0MB) and photos save directly to Google Drive.`;
      } else {
        cardEl.hidden = true;
      }
    }
  }

  /* 2. Hydrate Venue & Timing from config.js */
  function hydrateConfig() {
    const form = document.getElementById('rsvp-form');
    if (form && cfg.rsvpEndpoint) {
      form.dataset.endpoint = cfg.rsvpEndpoint.trim();
    }

    if (cfg.venueName && cfg.venueName.trim()) {
      const venueName = cfg.venueName.trim();
      const venueAddress = (cfg.venueAddress || '').trim();

      document.querySelectorAll('[data-fill="venue"]').forEach((el) => {
        el.textContent = venueName;
        el.classList.add('is-resolved');
      });

      document.querySelectorAll('[data-venue-short]').forEach((el) => {
        el.textContent = `Saturday, 9 January 2027, 8:00 PM at ${venueName}, HSR Layout`;
      });

      const venueNote = document.querySelector('[data-venue-note]');
      if (venueNote && venueAddress) {
        venueNote.textContent = `${venueAddress}.`;
      }
    }

    if (cfg.eventTime && cfg.eventTime.trim()) {
      document.querySelectorAll('[data-fill="time"]').forEach((el) => {
        el.textContent = cfg.eventTime.trim();
        el.classList.add('is-resolved');
      });
    }
  }

  /* 3. Live 4-Unit Countdown to Jan 9, 2027 (IST) */
  function initCountdown() {
    const daysEl = document.getElementById('cd-days');
    const hoursEl = document.getElementById('cd-hours');
    const minsEl = document.getElementById('cd-mins');
    const secsEl = document.getElementById('cd-secs');
    if (!daysEl || !hoursEl || !minsEl || !secsEl) return;

    const target = new Date('2027-01-09T20:00:00+05:30').getTime();
    const pad = (n) => String(Math.max(0, n)).padStart(2, '0');

    function render() {
      const diff = Math.max(0, target - Date.now());
      daysEl.textContent = String(Math.floor(diff / (1000 * 60 * 60 * 24)));
      hoursEl.textContent = pad(Math.floor((diff / (1000 * 60 * 60)) % 24));
      minsEl.textContent = pad(Math.floor((diff / (1000 * 60)) % 60));
      secsEl.textContent = pad(Math.floor((diff / 1000) % 60));
    }

    render();
    setInterval(render, 1000);
  }

  /* 4. Interactive "Cheers to 50" Confetti Button */
  function initCelebrateButton() {
    const btn = document.getElementById('celebrateBtn');
    const feedback = document.getElementById('toastFeedback');
    if (!btn) return;

    const toasts = [
      'Here’s to fifty unforgettable years of Sarath.',
      'Cheers to Bangalore, cinema, and golden memories.',
      'To the next fifty years of friendship and adventure.'
    ];
    let count = 0;

    btn.addEventListener('click', () => {
      const rect = btn.getBoundingClientRect();
      if (typeof window.launchCelebrationConfetti === 'function') {
        window.launchCelebrationConfetti(rect.left + rect.width / 2, rect.top);
      }
      if (feedback) {
        feedback.textContent = toasts[count % toasts.length];
      }
      count += 1;
    });
  }

  /* 4b. Share Evite Link (Web Share API + Clipboard fallback) */
  function initShareButton() {
    const btn = document.getElementById('shareInviteBtn');
    const status = document.getElementById('shareStatus');
    if (!btn) return;

    btn.addEventListener('click', async () => {
      const shareData = {
        title: "Sarath’s Nifty 50th Birthday Celebration, 9 January 2027",
        text: "You’re invited to Sarath’s Nifty 50th Birthday Celebration on Saturday, 9 January 2027 from 8:00 PM at DND The Venue, HSR Layout, Bengaluru. RSVP and upload a tribute video or photo:",
        url: window.location.href.split('#')[0]
      };

      if (navigator.share) {
        try {
          await navigator.share(shareData);
          if (status) status.textContent = 'Shared evite link.';
          return;
        } catch {
          // User cancelled native share sheet; fall through cleanly
        }
      }

      if (navigator.clipboard && navigator.clipboard.writeText) {
        try {
          await navigator.clipboard.writeText(shareData.url);
          if (status) status.textContent = 'Evite link copied. Paste it straight into WhatsApp.';
          return;
        } catch {
          // ignore
        }
      }
      if (status) status.textContent = `Copy this link to share: ${shareData.url}`;
    });
  }

  /* 5. Save the Date (.ics download) */
  function buildICSContent() {
    const title = (cfg.eventTitle || "Sarath's Nifty 50th Birthday Celebration").replace(/,/g, '\\,');
    const location = cfg.venueName
      ? `${cfg.venueName}${cfg.venueAddress ? ', ' + cfg.venueAddress : ''}`
      : 'DND The Venue, Haralur Main Road, HSR Layout, Bengaluru 560102';

    const descriptionParts = [
      '50 Years. 50 Reasons to Celebrate. One Epic Night!',
      `Hosted with love by ${cfg.hostedBy || 'Madhavi and family'}.`,
      `Timing: ${cfg.eventTime || '8:00 PM IST onwards'}`,
      `Dress code: ${cfg.dressCode || 'Casual Club Wear (Come dressed to party)'}`,
      `Age limit: ${cfg.ageLimit || '14+'}`,
      `Google Maps: ${cfg.venueMapUrl || 'https://maps.app.goo.gl/pd6pZgN2tQk3QjtB7'}`,
      'Evite & updates: https://sarath-50th-invite.vercel.app/'
    ].filter(Boolean);

    return [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Sarath 50th Evite//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      'UID:sarath-50th-20270109-bangalore@madhavi-family',
      'DTSTAMP:20261230T120000Z',
      'DTSTART:20270109T143000Z',
      'DTEND:20270109T183000Z',
      `SUMMARY:${title}`,
      `LOCATION:${location.replace(/,/g, '\\,')}`,
      `DESCRIPTION:${descriptionParts.join('\\n')}`,
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      "DESCRIPTION:One week until Sarath's Nifty 50th Birthday Celebration at DND The Venue, Bengaluru (8:00 PM onwards)!",
      'TRIGGER:-P7D',
      'END:VALARM',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      "DESCRIPTION:Tomorrow! Sarath's Nifty 50th Birthday Celebration at DND The Venue, HSR Layout, Bengaluru (8:00 PM onwards)",
      'TRIGGER:-P1D',
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR'
    ].join('\r\n');
  }

  function downloadICS() {
    const blob = new Blob([buildICSContent()], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sarath-50th-birthday-bangalore.ics';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  window.buildSarathInviteICS = buildICSContent;
  document.querySelectorAll('[data-save-date]').forEach((btn) => btn.addEventListener('click', downloadICS));

  /* 6. Gentle Scroll Reveals */
  function initReveals() {
    const els = document.querySelectorAll('[data-reveal]');
    if (!els.length) return;
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      els.forEach((el) => el.classList.add('is-in'));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            io.unobserve(entry.target);
          }
        });
      },
      { rootMargin: '0px 0px -8% 0px' }
    );
    els.forEach((el) => io.observe(el));
  }

  /* 7. Helpers for file size, base64, and XHR progress upload */
  function formatSize(bytes) {
    if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)}\u00A0MB`;
    return `${Math.max(1, Math.round(bytes / 1024))}\u00A0KB`;
  }

  function readFileAsBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const str = String(reader.result || '');
        const idx = str.indexOf(',');
        resolve(idx >= 0 ? str.slice(idx + 1) : str);
      };
      reader.onerror = () => reject(new Error(`Could not read ${file.name}.`));
      reader.readAsDataURL(file);
    });
  }

  function putFileWithProgress(signedUrl, file, onProgress) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('PUT', signedUrl, true);
      xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable && typeof onProgress === 'function') {
          onProgress(ev.loaded, ev.total);
        }
      };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          let parsed = null;
          try {
            parsed = JSON.parse(xhr.responseText || 'null');
          } catch {
            parsed = null;
          }
          resolve(parsed);
        } else {
          reject(new Error(`Cloud storage upload failed (HTTP ${xhr.status}).`));
        }
      };
      xhr.onerror = () => reject(new Error('Network error during file upload.'));
      xhr.send(file);
    });
  }

  /* 8. RSVP Form + Multi-Photo & Large Video Queue */
  function initRsvpForm() {
    const form = document.getElementById('rsvp-form');
    if (!form) return;

    const attendingFields = document.getElementById('attending-fields');
    const adultsInput = document.getElementById('adults');
    const kidsInput = document.getElementById('kids');
    const guestNamesWrap = document.getElementById('guest-names-wrap');
    const recordVideoInput = document.getElementById('recordVideoFile');
    const videoFileInput = document.getElementById('videoFile');
    const photoFilesInput = document.getElementById('photoFiles');
    const mediaDropzone = document.getElementById('mediaDropzone');
    const mediaQueueEl = document.getElementById('mediaQueue');
    const mediaHelpEl = document.getElementById('media-help');
    const clearMediaBtn = document.getElementById('clearMediaBtn');
    const uploadProgress = document.getElementById('uploadProgress');
    const uploadProgressBar = document.getElementById('uploadProgressBar');
    const uploadProgressFill = document.getElementById('uploadProgressFill');
    const uploadProgressLabel = document.getElementById('uploadProgressLabel');
    const submitBtn = document.getElementById('submitBtn');
    const submitBtnText = document.getElementById('submitBtnText');
    const formStatus = document.getElementById('formStatus');
    const downloadPreviewBtn = document.getElementById('downloadPreviewBtn');
    const receipt = document.getElementById('rsvpReceipt');
    const receiptLead = document.getElementById('receiptLead');
    const receiptSummary = document.getElementById('receiptSummary');
    const newRsvpBtn = document.getElementById('newRsvpBtn');

    // Queued files: [{ id, file, kind: 'video'|'photo', previewUrl }]
    let mediaQueue = [];
    let nextMediaId = 1;
    let lastPayload = null;

    function getAttendance() {
      const checked = form.querySelector('input[name="attendance"]:checked');
      return checked ? checked.value : 'Yes, attending';
    }

    function syncConditionalFields() {
      const att = getAttendance();
      const isDeclining = att === "Can't make it";
      attendingFields.hidden = isDeclining;

      const totalGuests = (parseInt(adultsInput.value, 10) || 1) + (parseInt(kidsInput.value, 10) || 0);
      guestNamesWrap.hidden = isDeclining || totalGuests <= 1;

      form.querySelectorAll('[data-step]').forEach((btn) => {
        const target = document.getElementById(btn.dataset.step);
        const delta = parseInt(btn.dataset.delta, 10);
        const val = parseInt(target.value, 10) || 0;
        const min = parseInt(target.min, 10);
        const max = parseInt(target.max, 10);
        btn.disabled = (delta < 0 && val <= min) || (delta > 0 && val >= max);
      });
    }

    form.querySelectorAll('input[name="attendance"]').forEach((r) => r.addEventListener('change', syncConditionalFields));

    form.querySelectorAll('[data-step]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = document.getElementById(btn.dataset.step);
        const delta = parseInt(btn.dataset.delta, 10);
        const min = parseInt(target.min, 10);
        const max = parseInt(target.max, 10);
        const current = parseInt(target.value, 10) || min;
        target.value = String(Math.min(max, Math.max(min, current + delta)));
        syncConditionalFields();
      });
    });

    [adultsInput, kidsInput].forEach((input) => {
      input.addEventListener('input', syncConditionalFields);
      input.addEventListener('blur', () => {
        const min = parseInt(input.min, 10);
        const max = parseInt(input.max, 10);
        const val = parseInt(input.value, 10);
        input.value = String(Number.isNaN(val) ? min : Math.min(max, Math.max(min, val)));
        syncConditionalFields();
      });
    });

    /* Media Queue Management (Videos + Multiple Photos) */
    function setMediaMessage(msg, isError = false) {
      mediaHelpEl.textContent = msg;
      mediaHelpEl.classList.toggle('is-error', isError);
    }

    function renderMediaQueue() {
      mediaQueueEl.innerHTML = '';
      if (!mediaQueue.length) {
        mediaQueueEl.hidden = true;
        clearMediaBtn.hidden = true;
        return;
      }

      mediaQueueEl.hidden = false;
      clearMediaBtn.hidden = false;

      mediaQueue.forEach((item) => {
        const li = document.createElement('li');
        li.className = 'media-tile';

        const thumb = document.createElement('div');
        thumb.className = 'media-tile__thumb';
        if (item.kind === 'photo') {
          const img = document.createElement('img');
          img.src = item.previewUrl;
          img.alt = item.file.name;
          thumb.appendChild(img);
        } else {
          const vid = document.createElement('video');
          vid.src = item.previewUrl;
          vid.muted = true;
          vid.playsInline = true;
          vid.preload = 'metadata';
          thumb.appendChild(vid);
        }

        const info = document.createElement('div');
        info.className = 'media-tile__info';
        const nameSpan = document.createElement('span');
        nameSpan.className = 'media-tile__name';
        nameSpan.textContent = item.file.name;
        const metaSpan = document.createElement('span');
        metaSpan.className = 'media-tile__meta';
        metaSpan.textContent = `${item.kind === 'video' ? 'Video' : 'Photo'}, ${formatSize(item.file.size)}`;
        info.append(nameSpan, metaSpan);

        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'media-tile__remove';
        removeBtn.textContent = 'Remove';
        removeBtn.addEventListener('click', () => {
          URL.revokeObjectURL(item.previewUrl);
          mediaQueue = mediaQueue.filter((q) => q.id !== item.id);
          renderMediaQueue();
          if (!mediaQueue.length) {
            setMediaMessage('Drag and drop files here, or tap above. Large videos and full-resolution photos upload directly to cloud storage.');
          }
        });

        li.append(thumb, info, removeBtn);
        mediaQueueEl.appendChild(li);
      });
    }

    function addFilesToQueue(fileList) {
      const files = Array.from(fileList || []);
      if (!files.length) return;

      const maxVideoLimitMB = backendState.maxVideoMB;
      const errors = [];

      for (const file of files) {
        const isVideo = file.type.startsWith('video/') || /\.(mp4|mov|m4v|webm|avi)$/i.test(file.name);
        const isPhoto = file.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name);

        if (!isVideo && !isPhoto) {
          errors.push(`${file.name} is not a supported video or photo file.`);
          continue;
        }

        if (isVideo) {
          const maxBytes = maxVideoLimitMB * 1024 * 1024;
          if (file.size > maxBytes) {
            errors.push(`${file.name} (${formatSize(file.size)}) exceeds the ${maxVideoLimitMB}\u00A0MB limit. Paste a Drive or iCloud link below instead.`);
            continue;
          }
          // Replace existing video or allow multiple videos up to 2
          const videoCount = mediaQueue.filter((m) => m.kind === 'video').length;
          if (videoCount >= 2) {
            errors.push('Up to 2 video clips can be queued per RSVP.');
            continue;
          }
          mediaQueue.push({
            id: nextMediaId++,
            file,
            kind: 'video',
            previewUrl: URL.createObjectURL(file)
          });
        } else {
          const photoCount = mediaQueue.filter((m) => m.kind === 'photo').length;
          if (photoCount >= MAX_PHOTO_COUNT) {
            errors.push(`Up to ${MAX_PHOTO_COUNT} photos can be uploaded per RSVP.`);
            continue;
          }
          const maxBytes = MAX_PHOTO_MB * 1024 * 1024;
          if (file.size > maxBytes) {
            errors.push(`${file.name} exceeds ${MAX_PHOTO_MB}\u00A0MB.`);
            continue;
          }
          mediaQueue.push({
            id: nextMediaId++,
            file,
            kind: 'photo',
            previewUrl: URL.createObjectURL(file)
          });
        }
      }

      renderMediaQueue();

      if (errors.length) {
        setMediaMessage(errors[0], true);
      } else {
        const vCount = mediaQueue.filter((m) => m.kind === 'video').length;
        const pCount = mediaQueue.filter((m) => m.kind === 'photo').length;
        const parts = [];
        if (vCount) parts.push(`${vCount} video${vCount > 1 ? 's' : ''}`);
        if (pCount) parts.push(`${pCount} photo${pCount > 1 ? 's' : ''}`);
        setMediaMessage(`Ready to upload ${parts.join(' and ')} with your RSVP.`);
      }
    }

    function clearAllMedia() {
      mediaQueue.forEach((m) => URL.revokeObjectURL(m.previewUrl));
      mediaQueue = [];
      if (recordVideoInput) recordVideoInput.value = '';
      videoFileInput.value = '';
      photoFilesInput.value = '';
      renderMediaQueue();
      setMediaMessage('On iPhone or Android, tap “Record birthday video” to open your front camera right away, or pick any video from your library (supports HD & 4K phone videos).');
    }

    if (recordVideoInput) {
      recordVideoInput.addEventListener('change', () => {
        addFilesToQueue(recordVideoInput.files);
        recordVideoInput.value = '';
      });
    }

    videoFileInput.addEventListener('change', () => {
      addFilesToQueue(videoFileInput.files);
      videoFileInput.value = '';
    });

    photoFilesInput.addEventListener('change', () => {
      addFilesToQueue(photoFilesInput.files);
      photoFilesInput.value = '';
    });

    clearMediaBtn.addEventListener('click', clearAllMedia);

    if (mediaDropzone) {
      ['dragenter', 'dragover'].forEach((evName) => {
        mediaDropzone.addEventListener(evName, (ev) => {
          ev.preventDefault();
          mediaDropzone.classList.add('is-dragover');
        });
      });
      ['dragleave', 'drop'].forEach((evName) => {
        mediaDropzone.addEventListener(evName, (ev) => {
          ev.preventDefault();
          mediaDropzone.classList.remove('is-dragover');
        });
      });
      mediaDropzone.addEventListener('drop', (ev) => {
        if (ev.dataTransfer && ev.dataTransfer.files) {
          addFilesToQueue(ev.dataTransfer.files);
        }
      });
    }

    /* Field Validation — allow either WhatsApp/Phone OR Email so every guest can RSVP fast */
    const defaultHints = {
      fullName: '',
      phone: 'Include your country code (+1, +44, +91).',
      email: 'Receives automatic RSVP confirmation and calendar reminder.',
      videoLink: 'Optional link to a shared album or cloud video.'
    };

    function validateField(field) {
      const id = field.id;
      const help = document.getElementById(`${id}-help`);
      let error = '';
      const val = field.value.trim();
      const phoneVal = document.getElementById('phone').value.trim();
      const emailVal = document.getElementById('email').value.trim();

      if (id === 'fullName' && !val) {
        error = 'Please enter your name so we know who is replying.';
      } else if (id === 'phone') {
        if (!phoneVal && !emailVal) {
          error = 'Enter a WhatsApp/phone number or an email address for your RSVP confirmation.';
        } else if (val && val.replace(/\D/g, '').length < 7) {
          error = 'That phone number looks too short. Include at least 7 digits.';
        }
      } else if (id === 'email') {
        if (!phoneVal && !emailVal) {
          error = 'Enter either a phone number or an email address.';
        } else if (val && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
          error = 'That email address looks incomplete. Write it as name@example.com.';
        }
      } else if (id === 'videoLink' && val) {
        try {
          const parsed = new URL(val);
          if (!/^https?:$/.test(parsed.protocol)) {
            error = 'Please start the link with https://.';
          }
        } catch {
          error = 'Please paste a full web link starting with https://.';
        }
      }

      if (error) {
        field.setAttribute('aria-invalid', 'true');
        if (help) {
          field.setAttribute('aria-describedby', help.id);
          help.textContent = error;
          help.classList.add('is-error');
        }
        return false;
      }

      field.removeAttribute('aria-invalid');
      if (help) {
        help.textContent = defaultHints[id] || '';
        help.classList.remove('is-error');
      }
      return true;
    }

    ['fullName', 'phone', 'email', 'videoLink'].forEach((id) => {
      const field = document.getElementById(id);
      if (!field) return;
      let touched = false;
      field.addEventListener('blur', () => {
        touched = true;
        validateField(field);
        if (id === 'phone' || id === 'email') {
          const other = document.getElementById(id === 'phone' ? 'email' : 'phone');
          if (other && other.getAttribute('aria-invalid') === 'true') validateField(other);
        }
      });
      field.addEventListener('input', () => {
        if (touched) validateField(field);
        if (id === 'phone' || id === 'email') {
          const other = document.getElementById(id === 'phone' ? 'email' : 'phone');
          if (other && other.getAttribute('aria-invalid') === 'true') validateField(other);
        }
      });
    });

    function setStatus(type, message) {
      formStatus.className = `form-status is-visible is-${type}`;
      formStatus.textContent = message;
    }

    function setProgress(pct, label) {
      uploadProgress.hidden = false;
      const clamped = Math.max(0, Math.min(100, Math.round(pct)));
      uploadProgressBar.setAttribute('aria-valuenow', String(clamped));
      uploadProgressFill.style.transform = `scaleX(${clamped / 100})`;
      uploadProgressLabel.textContent = label || `Uploading media… ${clamped}%`;
    }

    function hideProgress() {
      uploadProgress.hidden = true;
      uploadProgressFill.style.transform = 'scaleX(0)';
    }

    function setBusy(busy, label) {
      submitBtn.disabled = busy;
      submitBtn.setAttribute('aria-busy', String(busy));
      const existingSpinner = submitBtn.querySelector('.spinner');
      if (busy) {
        if (!existingSpinner) {
          const sp = document.createElement('span');
          sp.className = 'spinner';
          sp.setAttribute('aria-hidden', 'true');
          submitBtn.prepend(sp);
        }
        submitBtnText.textContent = label || 'Sending RSVP…';
      } else {
        if (existingSpinner) existingSpinner.remove();
        submitBtnText.textContent = 'Send my RSVP';
      }
    }

    function renderReceipt(payload) {
      const contactDisplay = [payload.phone, payload.email].filter(Boolean).join(', ');
      const rows = [
        ['Guest', payload.fullName],
        ['Response', payload.attendance],
        ['Contact', contactDisplay]
      ];

      if (payload.attendance !== "Can't make it") {
        rows.push([
          'Party size',
          `${payload.adults} adult${payload.adults === 1 ? '' : 's'}${payload.kids > 0 ? `, ${payload.kids} teen${payload.kids === 1 ? '' : 's'} (14+)` : ''}`
        ]);
        rows.push(['Food preference', payload.allergies ? `${payload.dietary} (${payload.allergies})` : payload.dietary]);
        if (payload.travelFlags || payload.travelNote) {
          rows.push(['Bangalore travel', [payload.travelFlags, payload.travelNote].filter(Boolean).join(', ')]);
        }
      }

      if (payload.birthdayToast) {
        rows.push(['Birthday toast', payload.birthdayToast]);
      }

      const uploadedList = payload.uploadedMedia || [];
      const mediaBits = [];
      const vids = uploadedList.filter((m) => m.kind === 'video').length;
      const pics = uploadedList.filter((m) => m.kind === 'photo').length;
      if (vids) mediaBits.push(`${vids} video${vids > 1 ? 's' : ''} uploaded`);
      if (pics) mediaBits.push(`${pics} photo${pics > 1 ? 's' : ''} uploaded`);
      if (payload.videoLink) mediaBits.push('Cloud link attached');
      if (payload.videoLater) mediaBits.push('Will upload before Jan 2027');
      if (mediaBits.length) {
        rows.push(['Tribute media', mediaBits.join(', ')]);
      }

      receiptSummary.innerHTML = '';
      rows.forEach(([label, value]) => {
        const row = document.createElement('div');
        const dt = document.createElement('dt');
        const dd = document.createElement('dd');
        dt.textContent = label;
        dd.textContent = value;
        row.append(dt, dd);
        receiptSummary.append(row);
      });

      receiptLead.textContent =
        payload.attendance === "Can't make it"
          ? 'Thank you from Madhavi and family for celebrating Sarath from afar. Your message and tribute media are saved.'
          : payload.email
            ? 'Thank you from Madhavi and family! Your RSVP for DND The Venue, HSR Layout (8:00 PM onwards) is saved, and a confirmation email with a calendar reminder is on its way.'
            : 'Thank you from Madhavi and family! Your RSVP for DND The Venue, HSR Layout (8:00 PM onwards) is saved. Tap below to add Saturday, 9 January 2027 to your calendar with automatic reminders.';

      form.hidden = true;
      receipt.hidden = false;
      if (typeof window.launchCelebrationConfetti === 'function') {
        window.launchCelebrationConfetti();
      }
      receipt.focus();
    }

    if (newRsvpBtn) {
      newRsvpBtn.addEventListener('click', () => {
        form.reset();
        clearAllMedia();
        hideProgress();
        syncConditionalFields();
        formStatus.className = 'form-status';
        formStatus.textContent = '';
        downloadPreviewBtn.hidden = true;
        receipt.hidden = true;
        form.hidden = false;
        document.getElementById('fullName').focus();
      });
    }

    if (downloadPreviewBtn) {
      downloadPreviewBtn.addEventListener('click', () => {
        if (!lastPayload) return;
        const cleanCopy = { ...lastPayload };
        if (cleanCopy.appsScriptFiles) {
          cleanCopy.appsScriptFiles = cleanCopy.appsScriptFiles.map((f) => ({
            name: f.name,
            kind: f.kind,
            mime: f.mime,
            size: f.size,
            base64: '[omitted in preview JSON]'
          }));
        }
        const blob = new Blob([JSON.stringify(cleanCopy, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `rsvp-preview-${(cleanCopy.fullName || 'guest').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      });
    }

    /* Upload all queued files straight to Supabase Storage via /api/upload-url signed URLs */
    async function uploadMediaToSupabase(guestName) {
      if (!mediaQueue.length) return [];

      const totalBytes = mediaQueue.reduce((sum, item) => sum + item.file.size, 0) || 1;
      let completedBytes = 0;
      const uploaded = [];

      for (let i = 0; i < mediaQueue.length; i += 1) {
        const item = mediaQueue[i];
        const file = item.file;
        setProgress(
          (completedBytes / totalBytes) * 100,
          `Preparing ${item.kind} ${i + 1} of ${mediaQueue.length}: ${file.name}…`
        );

        const signRes = await fetch('/api/upload-url', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            guestName,
            fileName: file.name,
            contentType: file.type || (item.kind === 'video' ? 'video/mp4' : 'image/jpeg'),
            fileSize: file.size,
            kind: item.kind
          })
        });

        const signData = await signRes.json();
        if (!signRes.ok || !signData.ok || !signData.signedUrl) {
          throw new Error(signData.error || `Could not create upload slot for ${file.name}.`);
        }

        await putFileWithProgress(signData.signedUrl, file, (loaded) => {
          const pct = ((completedBytes + loaded) / totalBytes) * 100;
          setProgress(pct, `Uploading ${file.name} (${Math.round(pct)}%)…`);
        });

        completedBytes += file.size;
        uploaded.push({
          kind: item.kind,
          name: file.name,
          mime: file.type || (item.kind === 'video' ? 'video/mp4' : 'image/jpeg'),
          size: file.size,
          path: signData.path,
          url: signData.publicUrl || signData.path
        });
      }

      setProgress(100, 'Uploads complete. Saving RSVP…');
      return uploaded;
    }

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      formStatus.className = 'form-status';
      formStatus.textContent = '';

      const fieldsToCheck = ['fullName', 'phone', 'email', 'videoLink'].map((id) => document.getElementById(id));
      let firstInvalid = null;

      fieldsToCheck.forEach((field) => {
        const ok = validateField(field);
        if (!ok && !firstInvalid) firstInvalid = field;
      });

      if (firstInvalid) {
        firstInvalid.focus();
        setStatus('error', 'Please fix the highlighted field before sending your RSVP.');
        return;
      }

      const attendance = getAttendance();
      const isDeclining = attendance === "Can't make it";
      const adults = isDeclining ? 0 : Math.max(1, parseInt(adultsInput.value, 10) || 1);
      const kids = isDeclining ? 0 : Math.max(0, parseInt(kidsInput.value, 10) || 0);
      const dietaryChecked = form.querySelector('input[name="dietary"]:checked');
      const travelFlags = Array.from(form.querySelectorAll('input[name="travelFlags"]:checked'))
        .map((cb) => cb.value)
        .join(', ');

      const payload = {
        submittedAt: new Date().toISOString(),
        attendance,
        fullName: document.getElementById('fullName').value.trim(),
        email: document.getElementById('email').value.trim(),
        phone: document.getElementById('phone').value.trim(),
        adults,
        kids,
        totalGuests: adults + kids,
        guestNames: isDeclining ? '' : document.getElementById('guestNames').value.trim(),
        dietary: isDeclining ? '' : (dietaryChecked ? dietaryChecked.value : 'Vegetarian'),
        allergies: isDeclining ? '' : document.getElementById('allergies').value.trim(),
        travelFlags: isDeclining ? '' : travelFlags,
        travelNote: isDeclining ? '' : document.getElementById('travelNote').value.trim(),
        birthdayToast: document.getElementById('birthdayToast').value.trim(),
        videoLink: document.getElementById('videoLink').value.trim(),
        videoLater: document.getElementById('videoLater').checked ? 'Yes' : '',
        uploadedMedia: mediaQueue.map((m) => ({
          kind: m.kind,
          name: m.file.name,
          mime: m.file.type,
          size: m.file.size
        })),
        userAgent: navigator.userAgent
      };

      lastPayload = payload;

      // Mode 1: Vercel + Supabase Storage & Postgres (Direct large video & multi-photo upload!)
      if (backendState.mode === 'supabase') {
        try {
          setBusy(true, mediaQueue.length ? 'Uploading videos & photos…' : 'Sending RSVP…');
          const uploadedMedia = await uploadMediaToSupabase(payload.fullName);
          payload.uploadedMedia = uploadedMedia;

          const res = await fetch('/api/rsvp', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });

          const data = await res.json();
          if (!res.ok || !data.ok) {
            throw new Error(data.error || `Server error (${res.status}).`);
          }

          hideProgress();
          renderReceipt(payload);
        } catch (err) {
          hideProgress();
          setStatus('error', `Upload or RSVP did not go through (${err.message || 'network error'}). Please try again.`);
        } finally {
          setBusy(false);
        }
        return;
      }

      // Mode 2: Google Apps Script + Direct Google Drive Resumable Upload (supports up to 500 MB iPhone videos!)
      const gasEndpoint = (form.dataset.endpoint || cfg.rsvpEndpoint || '').trim();
      if (gasEndpoint) {
        try {
          setBusy(true, mediaQueue.length ? 'Uploading videos & photos to Drive…' : 'Sending RSVP…');

          const directDriveVideos = [];
          const directDrivePhotos = [];
          let usedDirectDrive = false;

          if (mediaQueue.length) {
            // Try direct Google Drive resumable upload first (handles 500 MB 4K iPhone .mov/.mp4 with live progress!)
            const totalBytes = mediaQueue.reduce((s, m) => s + m.file.size, 0) || 1;
            let completedBytes = 0;

            try {
              for (let i = 0; i < mediaQueue.length; i += 1) {
                const item = mediaQueue[i];
                const file = item.file;
                const mime = file.type || (item.kind === 'video' ? 'video/mp4' : 'image/jpeg');
                setProgress(
                  (completedBytes / totalBytes) * 100,
                  `Starting upload ${i + 1} of ${mediaQueue.length}: ${file.name}…`
                );

                const initRes = await fetch(gasEndpoint, {
                  method: 'POST',
                  headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                  body: JSON.stringify({
                    action: 'initDriveUpload',
                    guestName: payload.fullName,
                    fileName: file.name,
                    mimeType: mime,
                    fileSize: file.size,
                    kind: item.kind,
                    origin: window.location.origin
                  })
                });

                const initData = await initRes.json();
                if (!initRes.ok || !initData || !initData.ok || !initData.uploadUrl) {
                  throw new Error('DIRECT_DRIVE_UNAVAILABLE');
                }

                const uploadedObj = await putFileWithProgress(initData.uploadUrl, file, (loaded) => {
                  const pct = ((completedBytes + loaded) / totalBytes) * 100;
                  setProgress(pct, `Uploading ${file.name} (${Math.round(pct)}%)…`);
                });

                const driveUrl = uploadedObj && uploadedObj.id
                  ? `https://drive.google.com/file/d/${uploadedObj.id}/view`
                  : (initData.folderUrl || '');

                if (item.kind === 'photo') directDrivePhotos.push(driveUrl);
                else directDriveVideos.push(driveUrl);

                completedBytes += file.size;
              }
              usedDirectDrive = true;
              setProgress(100, 'Uploads complete. Saving RSVP…');
            } catch (directErr) {
              // Graceful fallback to base64 upload for files up to MAX_GAS_MB (30 MB) if Apps Script v3 isn't deployed yet
              directDriveVideos.length = 0;
              directDrivePhotos.length = 0;
              usedDirectDrive = false;

              if (totalBytes > MAX_GAS_MB * 1024 * 1024) {
                throw new Error(
                  `File size (${formatSize(totalBytes)}) requires the updated Apps Script direct-Drive upload (up to ${MAX_DRIVE_RESUMABLE_MB}\u00A0MB), or paste an iCloud/Drive link below.`
                );
              }

              const encodedFiles = [];
              for (let i = 0; i < mediaQueue.length; i += 1) {
                const item = mediaQueue[i];
                setProgress(((i + 0.5) / mediaQueue.length) * 100, `Uploading ${item.file.name}…`);
                encodedFiles.push({
                  kind: item.kind,
                  name: item.file.name,
                  mime: item.file.type || (item.kind === 'video' ? 'video/mp4' : 'image/jpeg'),
                  size: item.file.size,
                  base64: await readFileAsBase64(item.file)
                });
              }
              payload.appsScriptFiles = encodedFiles;
            }
          }

          if (usedDirectDrive) {
            payload.directDriveVideos = directDriveVideos;
            payload.directDrivePhotos = directDrivePhotos;
          }

          const sheetSafePhone = payload.phone && /^[+=\-@]/.test(payload.phone)
            ? payload.phone.replace(/^\+(\d{1,3})\s*/, '(+$1) ')
            : payload.phone;

          const res = await fetch(gasEndpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({ ...payload, phone: sheetSafePhone })
          });
          if (!res.ok) throw new Error(`Server responded with status ${res.status}`);

          let result = { ok: true };
          try {
            result = await res.json();
          } catch {
            // Apps Script text/opaque fallback
          }
          if (result && result.ok === false) {
            throw new Error(result.error || 'Apps Script rejected this submission.');
          }

          hideProgress();
          renderReceipt(payload);
        } catch (err) {
          hideProgress();
          setStatus('error', `That did not go through (${err.message || 'network error'}). Please try again.`);
        } finally {
          setBusy(false);
        }
        return;
      }

      // Mode 3: Unconfigured preview mode (honest notice + downloadable test payload)
      downloadPreviewBtn.hidden = false;
      setStatus(
        'info',
        'Preview mode: nothing was sent online yet. Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in your Vercel Environment Variables (or paste your Google Apps Script URL in config.js) to capture live RSVPs, photos, and large videos.'
      );
    });

    syncConditionalFields();
  }

  /* Sticky Mobile Bottom RSVP Dock — shows after hero, hides inside #rsvp */
  function initMobileDock() {
    const dock = document.getElementById('mobileRsvpDock');
    const hero = document.getElementById('top');
    const rsvp = document.getElementById('rsvp');
    if (!dock || !hero || !rsvp || !('IntersectionObserver' in window)) return;

    let heroVisible = true;
    let rsvpVisible = false;
    const sync = () => {
      const show = !heroVisible && !rsvpVisible;
      dock.classList.toggle('is-visible', show);
      dock.setAttribute('aria-hidden', String(!show));
    };

    const ioHero = new IntersectionObserver(([e]) => { heroVisible = e.isIntersecting; sync(); }, { threshold: 0.15 });
    const ioRsvp = new IntersectionObserver(([e]) => { rsvpVisible = e.isIntersecting; sync(); }, { threshold: 0.08 });
    ioHero.observe(hero);
    ioRsvp.observe(rsvp);
  }

  /* Persistent Site Visit Counter (tracked via Google Apps Script, deduplicated per browser session) */
  async function initVisitCounter() {
    const wrap = document.getElementById('visitCounter');
    const numEl = document.getElementById('visitCountNum');
    const labelEl = document.getElementById('visitCountLabel');
    const endpoint = (cfg.rsvpEndpoint || '').trim();
    if (!wrap || !numEl || !labelEl || !endpoint) return;

    const sessionKey = 'sarath50_visit_counted';
    let alreadyCounted = false;
    try {
      alreadyCounted = sessionStorage.getItem(sessionKey) === '1';
    } catch {
      alreadyCounted = false;
    }

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'trackVisit',
          increment: !alreadyCounted
        })
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data && data.ok && typeof data.visits === 'number') {
        try {
          sessionStorage.setItem(sessionKey, '1');
        } catch {
          // ignore private mode storage restrictions
        }
        numEl.textContent = data.visits.toLocaleString();
        labelEl.textContent = data.visits === 1 ? 'evite visit' : 'evite visits';
        wrap.hidden = false;
      }
    } catch {
      // Quietly stay hidden if offline or older Apps Script version is deployed
    }
  }

  /* Photo Carousel (auto-rotates when visible, pauses on hover/focus/reduced-motion, supports swipe & keyboard) */
  function initPhotoCarousel() {
    const root = document.getElementById('photoCarousel');
    const stage = document.getElementById('carouselStage');
    const prevBtn = document.getElementById('carouselPrev');
    const nextBtn = document.getElementById('carouselNext');
    const toggleBtn = document.getElementById('carouselToggle');
    const countEl = document.getElementById('carouselCount');
    if (!root || !stage) return;

    const slides = Array.from(root.querySelectorAll('.carousel__slide'));
    const dots = Array.from(root.querySelectorAll('.carousel__dot'));
    if (slides.length < 2) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let current = 0;
    let userPaused = reducedMotion.matches;
    let hovered = false;
    let focused = false;
    let inView = false;
    let timer = null;

    function show(index) {
      current = (index + slides.length) % slides.length;
      slides.forEach((s, i) => s.classList.toggle('is-active', i === current));
      dots.forEach((d, i) => {
        const active = i === current;
        d.classList.toggle('is-active', active);
        d.setAttribute('aria-selected', String(active));
      });
      if (countEl) countEl.textContent = `${current + 1} / ${slides.length}`;
    }

    function syncTimer() {
      const shouldRun = inView && !userPaused && !hovered && !focused && !reducedMotion.matches;
      if (toggleBtn) {
        toggleBtn.textContent = userPaused ? 'Play' : 'Pause';
        toggleBtn.setAttribute('aria-pressed', String(userPaused));
      }
      if (shouldRun && !timer) {
        timer = setInterval(() => show(current + 1), 4500);
      } else if (!shouldRun && timer) {
        clearInterval(timer);
        timer = null;
      }
    }

    if (prevBtn) prevBtn.addEventListener('click', () => show(current - 1));
    if (nextBtn) nextBtn.addEventListener('click', () => show(current + 1));
    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => {
        userPaused = !userPaused;
        syncTimer();
      });
    }

    dots.forEach((dot, i) => {
      dot.addEventListener('click', () => show(i));
    });

    root.addEventListener('pointerenter', () => { hovered = true; syncTimer(); });
    root.addEventListener('pointerleave', () => { hovered = false; syncTimer(); });
    root.addEventListener('focusin', () => { focused = true; syncTimer(); });
    root.addEventListener('focusout', () => { focused = false; syncTimer(); });
    root.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); show(current + 1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); show(current - 1); }
    });

    // Touch swipe on mobile phones
    let touchStartX = null;
    stage.addEventListener('touchstart', (e) => {
      if (e.touches && e.touches.length === 1) touchStartX = e.touches[0].clientX;
    }, { passive: true });
    stage.addEventListener('touchend', (e) => {
      if (touchStartX === null || !e.changedTouches || !e.changedTouches.length) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      touchStartX = null;
      if (Math.abs(dx) > 40) {
        show(dx < 0 ? current + 1 : current - 1);
      }
    }, { passive: true });

    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(([entry]) => {
        inView = entry.isIntersecting;
        syncTimer();
      }, { threshold: 0.2 });
      io.observe(root);
    } else {
      inView = true;
      syncTimer();
    }

    show(0);
    syncTimer();
  }

  hydrateConfig();
  initBackendStatus();
  initCountdown();
  initCelebrateButton();
  initShareButton();
  initPhotoCarousel();
  initReveals();
  initMobileDock();
  initRsvpForm();
  initVisitCounter();
})();
