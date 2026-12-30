/**
 * Sarath's 50th Birthday Celebration (Saturday, Jan 9, 2027 — Bangalore)
 * Hosted by Sarath's wife Madhavi and family
 *
 * Pre-configured for your Google Drive folder:
 *   Root folder:     https://drive.google.com/drive/folders/1npIqZjHFwydhmniYwWSwLjz-z2vz0tKl
 *   RSVP Sheet:      https://docs.google.com/spreadsheets/d/1TuKXkJUJj3Y8Vj1vhe6UgCpfr7xBZDbO_8c4HBMUniI/edit
 *   Birthday Videos: https://drive.google.com/drive/folders/1_lFIdHpnujXi86KgrKI-RPqpcTnpQLCj
 *   Birthday Photos: https://drive.google.com/drive/folders/1guLCSM59bhNTMVSDeS6M3yWykJkA3SH8
 *
 * 2-Minute Activation:
 * 1. Open the RSVP Sheet link above -> Extensions -> Apps Script.
 * 2. Delete any starter code, paste this entire file, and click Save.
 * 3. Click Deploy -> New deployment -> Web app:
 *      - Execute as: Me
 *      - Who has access: Anyone
 * 4. Authorize Sheets, Drive, and Mail permissions, copy the /exec URL, and share it with Antigravity
 *    (or paste into `rsvpEndpoint` in config.js and redeploy Vercel).
 */

const SHEET_NAME = 'RSVPs';
const SUMMARY_SHEET_NAME = 'Summary';

// Pre-wired Google Drive Folder IDs created in your Drive
const VIDEO_FOLDER_ID = '1_lFIdHpnujXi86KgrKI-RPqpcTnpQLCj';
const PHOTO_FOLDER_ID = '1guLCSM59bhNTMVSDeS6M3yWykJkA3SH8';
const VIDEO_FOLDER_NAME = 'Birthday Videos';
const PHOTO_FOLDER_NAME = 'Birthday Photos';

// Host & Event settings (confirmed from official Nifty 50th invite card)
const HOST_DISPLAY_NAME = 'Madhavi & Family';
const HOST_NOTIFY_EMAILS = 'raju1410@gmail.com, vmadhavi1@gmail.com';
const EVITE_URL = 'https://sarath-50th-invite.vercel.app/';
const EVENT_TITLE = "Sarath's Nifty 50th Birthday Celebration";
const EVENT_DATE_LABEL = 'Saturday, 9 January 2027';
const EVENT_TIME_TEXT = '8:00 PM IST onwards';
const VENUE_TEXT = 'DND The Venue, Haralur Main Road, HSR Layout, Bengaluru 560102';
const VENUE_MAP_URL = 'https://maps.app.goo.gl/pd6pZgN2tQk3QjtB7';
const DRESS_CODE_TEXT = 'Casual Club Wear (Come dressed to party)';
const AGE_LIMIT_TEXT = '14+';

const HEADERS = [
  'Timestamp (IST)',
  'Attendance',
  'Full Name',
  'Email',
  'Phone / WhatsApp',
  'Adults',
  'Kids',
  'Total Guests',
  'Additional Guest Names',
  'Dietary Preference',
  'Allergies / Notes',
  'Bangalore Travel',
  'Travel / Hotel Note',
  'Birthday Toast / Message',
  'Video / Album Link',
  'Uploaded Videos (Drive)',
  'Uploaded Photos (Drive)',
  'Media Later?'
];

/**
 * Health check — visit your /exec URL in a browser to verify it is live.
 */
function doGet() {
  return jsonResponse({
    ok: true,
    service: "Sarath's Nifty 50th Birthday RSVP & Calendar Mailer",
    hostedBy: HOST_DISPLAY_NAME,
    eventDate: '2027-01-09',
    eventTime: EVENT_TIME_TEXT,
    venue: VENUE_TEXT,
    mapUrl: VENUE_MAP_URL,
    city: 'Bengaluru'
  });
}

/**
 * Handles RSVP POST from https://sarath-50th-invite.vercel.app/
 * 1. Saves uploaded videos/photos into your Google Drive subfolders.
 * 2. Appends RSVP row to Google Sheets and maintains live Summary formulas.
 * 3. Sends an automatic RSVP confirmation email to the guest with an attached
 *    .ics calendar reminder (7-day & 1-day alerts) + Add to Google Calendar link.
 * 4. Emails a clean summary notification to the host.
 */
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(25000);

    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse({ ok: false, error: 'Missing request payload.' });
    }

    const data = JSON.parse(e.postData.contents);

    // Site visit counter (atomic via ScriptProperties + mirrored into Summary sheet)
    if (data.action === 'trackVisit') {
      return handleTrackVisit(data);
    }

    // Direct Google Drive Resumable Upload initiator (supports large iPhone 4K videos up to 500 MB!)
    if (data.action === 'initDriveUpload') {
      return initDriveResumableUpload(data);
    }

    const fullName = String(data.fullName || '').trim();
    const email = String(data.email || '').trim();
    const phone = String(data.phone || '').trim();

    if (!fullName || (!email && !phone)) {
      return jsonResponse({
        ok: false,
        error: 'Full name and a phone number or email address are required.'
      });
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = getOrCreateRsvpSheet(ss);
    ensureSummarySheet(ss);

    const videoUrls = Array.isArray(data.directDriveVideos)
      ? data.directDriveVideos.filter(Boolean).map(String)
      : [];
    const photoUrls = Array.isArray(data.directDrivePhotos)
      ? data.directDrivePhotos.filter(Boolean).map(String)
      : [];

    if (Array.isArray(data.appsScriptFiles)) {
      data.appsScriptFiles.forEach((f) => {
        if (!f || !f.base64 || !f.name) return;
        const isPhoto = f.kind === 'photo';
        const url = saveFileToDrive(
          isPhoto ? PHOTO_FOLDER_ID : VIDEO_FOLDER_ID,
          isPhoto ? PHOTO_FOLDER_NAME : VIDEO_FOLDER_NAME,
          fullName,
          String(f.name),
          String(f.mime || 'application/octet-stream'),
          String(f.base64)
        );
        if (isPhoto) photoUrls.push(url);
        else videoUrls.push(url);
      });
    }

    if (data.videoFileBase64 && data.videoFileName) {
      videoUrls.push(
        saveFileToDrive(
          VIDEO_FOLDER_ID,
          VIDEO_FOLDER_NAME,
          fullName,
          String(data.videoFileName),
          String(data.videoFileMime || 'video/mp4'),
          String(data.videoFileBase64)
        )
      );
    }

    const timestampIST = Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyy-MM-dd HH:mm:ss');
    const isDeclining = String(data.attendance || '') === "Can't make it";
    const adults = isDeclining ? 0 : Math.max(1, Number(data.adults) || 1);
    const kids = isDeclining ? 0 : Math.max(0, Number(data.kids) || 0);
    const totalGuests = adults + kids;

    const safeSheetCell = (v) => (/^[+=\-@]/.test(v) ? `'${v}` : v);

    const row = [
      timestampIST,
      String(data.attendance || 'Yes, attending'),
      safeSheetCell(fullName),
      email,
      safeSheetCell(phone),
      adults,
      kids,
      totalGuests,
      isDeclining ? '' : String(data.guestNames || ''),
      isDeclining ? '' : String(data.dietary || ''),
      isDeclining ? '' : String(data.allergies || ''),
      isDeclining ? '' : String(data.travelFlags || ''),
      isDeclining ? '' : String(data.travelNote || ''),
      String(data.birthdayToast || ''),
      String(data.videoLink || ''),
      videoUrls.join('\n'),
      photoUrls.join('\n'),
      String(data.videoLater || '')
    ];

    sheet.appendRow(row);

    // 1. Send automatic guest confirmation email with attached .ics calendar reminder
    let guestEmailSent = false;
    if (email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      try {
        sendGuestConfirmationEmail(
          {
            ...data,
            fullName,
            email,
            phone,
            adults,
            kids,
            totalGuests,
            isDeclining
          },
          videoUrls.length,
          photoUrls.length
        );
        guestEmailSent = true;
      } catch (_) {
        // Never fail the RSVP save if mail quota is hit
      }
    }

    // 2. Notify hosts (raju1410@gmail.com & vmadhavi1@gmail.com)
    if (HOST_NOTIFY_EMAILS) {
      try {
        sendHostNotification(
          { ...data, fullName, email, phone, adults, kids },
          totalGuests,
          videoUrls,
          photoUrls,
          timestampIST
        );
      } catch (_) {}
    }

    return jsonResponse({
      ok: true,
      recordedAt: timestampIST,
      guestEmailSent,
      driveVideosSaved: videoUrls.length,
      drivePhotosSaved: photoUrls.length
    });
  } catch (err) {
    return jsonResponse({
      ok: false,
      error: err && err.message ? err.message : 'Unexpected server error.'
    });
  } finally {
    try {
      lock.releaseLock();
    } catch (_) {}
  }
}

function getOrCreateRsvpSheet(ss) {
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    const firstSheet = ss.getSheets()[0];
    if (firstSheet && firstSheet.getLastRow() >= 1 && String(firstSheet.getRange(1, 1).getValue()) === 'Timestamp (IST)') {
      firstSheet.setName(SHEET_NAME);
      sheet = firstSheet;
    } else {
      sheet = ss.insertSheet(SHEET_NAME);
    }
  }

  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
  }

  const headerRange = sheet.getRange(1, 1, 1, HEADERS.length);
  headerRange.setFontWeight('bold');
  headerRange.setBackground('#1b1814');
  headerRange.setFontColor('#f0c66c');
  sheet.setFrozenRows(1);
  return sheet;
}

function ensureSummarySheet(ss) {
  let summary = ss.getSheetByName(SUMMARY_SHEET_NAME);
  if (summary) return summary;

  summary = ss.insertSheet(SUMMARY_SHEET_NAME);
  const rows = [
    ["Sarath's 50th Birthday (Hosted by Madhavi & Family) — Live Summary", ''],
    ['Metric', 'Count'],
    ['Total RSVP Submissions', `=COUNTA(${SHEET_NAME}!C2:C)`],
    ['Confirmed Attending (Responses)', `=COUNTIF(${SHEET_NAME}!B2:B, "Yes, attending")`],
    ['Maybe / Checking Plans (Responses)', `=COUNTIF(${SHEET_NAME}!B2:B, "Maybe")`],
    ['Celebrating from Afar (Responses)', `=COUNTIF(${SHEET_NAME}!B2:B, "Can't make it")`],
    ['Confirmed Adults', `=SUMIF(${SHEET_NAME}!B2:B, "Yes, attending", ${SHEET_NAME}!F2:F)`],
    ['Confirmed Kids', `=SUMIF(${SHEET_NAME}!B2:B, "Yes, attending", ${SHEET_NAME}!G2:G)`],
    ['Total Confirmed Headcount', `=SUMIF(${SHEET_NAME}!B2:B, "Yes, attending", ${SHEET_NAME}!H2:H)`],
    ['Vegetarian (Attending)', `=COUNTIFS(${SHEET_NAME}!B2:B, "Yes, attending", ${SHEET_NAME}!J2:J, "Vegetarian")`],
    ['Non-vegetarian (Attending)', `=COUNTIFS(${SHEET_NAME}!B2:B, "Yes, attending", ${SHEET_NAME}!J2:J, "Non-vegetarian")`],
    ['Mixed Group (Attending)', `=COUNTIFS(${SHEET_NAME}!B2:B, "Yes, attending", ${SHEET_NAME}!J2:J, "Mixed (Veg & Non-Veg)")`],
    ['Vegan / Jain (Attending)', `=COUNTIFS(${SHEET_NAME}!B2:B, "Yes, attending", ${SHEET_NAME}!J2:J, "Vegan / Jain")`],
    ['Need Hotel Recommendations', `=COUNTIF(${SHEET_NAME}!L2:L, "*Need hotel recommendations*")`],
    ['Video / Album Links Shared', `=COUNTA(${SHEET_NAME}!O2:O)`],
    ['Drive Videos Uploaded', `=COUNTA(${SHEET_NAME}!P2:P)`],
    ['Drive Photos Uploaded', `=COUNTA(${SHEET_NAME}!Q2:Q)`],
    ['Total Evite Visits', Number(PropertiesService.getScriptProperties().getProperty('SITE_VISITS') || 0)]
  ];

  summary.getRange(1, 1, rows.length, 2).setValues(rows);
  summary.getRange('A1:B1').setFontWeight('bold').setFontSize(13).setBackground('#1b1814').setFontColor('#f0c66c');
  summary.getRange('A2:B2').setFontWeight('bold').setBackground('#f3f4f6');
  summary.setColumnWidth(1, 360);
  summary.setColumnWidth(2, 120);
  return summary;
}

function handleTrackVisit(data) {
  const props = PropertiesService.getScriptProperties();
  let visits = Number(props.getProperty('SITE_VISITS') || 0);
  if (data.increment !== false) {
    visits += 1;
    props.setProperty('SITE_VISITS', String(visits));
    try {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      const summary = ss.getSheetByName(SUMMARY_SHEET_NAME);
      if (summary) {
        const lastRow = summary.getLastRow();
        const labels = summary.getRange(1, 1, lastRow, 1).getValues();
        let foundRow = -1;
        for (let i = 0; i < labels.length; i++) {
          if (String(labels[i][0]) === 'Total Evite Visits') {
            foundRow = i + 1;
            break;
          }
        }
        if (foundRow > 0) {
          summary.getRange(foundRow, 2).setValue(visits);
        } else {
          summary.appendRow(['Total Evite Visits', visits]);
        }
      }
    } catch (_) {
      // Never block visit count response if sheet is temporarily unavailable
    }
  }
  return jsonResponse({ ok: true, visits });
}

function initDriveResumableUpload(data) {
  const isPhoto = data.kind === 'photo';
  const folder = getTargetFolder(
    isPhoto ? PHOTO_FOLDER_ID : VIDEO_FOLDER_ID,
    isPhoto ? PHOTO_FOLDER_NAME : VIDEO_FOLDER_NAME
  );
  const safeGuest = String(data.guestName || 'Guest').replace(/[^a-zA-Z0-9 _-]/g, '').trim() || 'Guest';
  const safeFile = String(data.fileName || (isPhoto ? 'photo.jpg' : 'video.mov')).replace(/[^a-zA-Z0-9._-]/g, '_');
  const stamp = Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyyMMdd-HHmm');
  const finalName = `${safeGuest} - ${stamp} - ${safeFile}`;
  const mimeType = String(data.mimeType || (isPhoto ? 'image/jpeg' : 'video/mp4'));
  const origin = String(data.origin || 'https://sarath-50th-invite.vercel.app').replace(/\/+$/, '');

  const headers = {
    Authorization: 'Bearer ' + ScriptApp.getOAuthToken(),
    Origin: origin,
    'X-Upload-Content-Type': mimeType
  };
  if (data.fileSize) {
    headers['X-Upload-Content-Length'] = String(data.fileSize);
  }

  const resp = UrlFetchApp.fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable',
    {
      method: 'post',
      contentType: 'application/json; charset=UTF-8',
      headers,
      payload: JSON.stringify({
        name: finalName,
        parents: [folder.getId()]
      }),
      muteHttpExceptions: true
    }
  );

  const code = resp.getResponseCode();
  const respHeaders = resp.getAllHeaders();
  const uploadUrl = respHeaders.Location || respHeaders.location || '';

  if (code < 200 || code >= 300 || !uploadUrl) {
    return jsonResponse({
      ok: false,
      error: `Could not start Google Drive upload session (HTTP ${code}).`
    });
  }

  return jsonResponse({
    ok: true,
    uploadUrl,
    fileName: finalName,
    folderUrl: `https://drive.google.com/drive/folders/${folder.getId()}`
  });
}

function getTargetFolder(folderId, fallbackName) {
  if (folderId) {
    try {
      return DriveApp.getFolderById(folderId);
    } catch (_) {
      // Fallback to lookup/create by name if folder ID was moved/removed
    }
  }
  const folders = DriveApp.getFoldersByName(fallbackName);
  return folders.hasNext() ? folders.next() : DriveApp.createFolder(fallbackName);
}

function saveFileToDrive(folderId, fallbackName, guestName, originalName, mimeType, base64Data) {
  const folder = getTargetFolder(folderId, fallbackName);
  const safeGuest = guestName.replace(/[^a-zA-Z0-9 _-]/g, '').trim() || 'Guest';
  const safeFile = originalName.replace(/[^a-zA-Z0-9._-]/g, '_');
  const stamp = Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyyMMdd-HHmm');
  const finalName = `${safeGuest} - ${stamp} - ${safeFile}`;

  const bytes = Utilities.base64Decode(base64Data);
  const blob = Utilities.newBlob(bytes, mimeType, finalName);
  return folder.createFile(blob).getUrl();
}

/**
 * Generates RFC 5545 .ics calendar reminder with 7-day & 1-day VALARM alerts.
 */
function buildReminderIcs(guestName) {
  const safeLoc = VENUE_TEXT.replace(/,/g, '\\,');
  const desc = [
    '50 Years. 50 Reasons to Celebrate. One Epic Night!',
    `Hosted with love by ${HOST_DISPLAY_NAME}.`,
    `Timing: ${EVENT_TIME_TEXT}`,
    `Dress code: ${DRESS_CODE_TEXT}`,
    `Age limit: ${AGE_LIMIT_TEXT}`,
    `Google Maps: ${VENUE_MAP_URL}`,
    `Evite & updates: ${EVITE_URL}`
  ].join('\\n');

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Sarath 50th Birthday Evite//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    'UID:sarath-50th-20270109-bangalore@madhavi-family',
    `DTSTAMP:${Utilities.formatDate(new Date(), 'UTC', "yyyyMMdd'T'HHmmss'Z'")}`,
    'DTSTART:20270109T143000Z',
    'DTEND:20270109T183000Z',
    `SUMMARY:${EVENT_TITLE}`,
    `LOCATION:${safeLoc}`,
    `DESCRIPTION:${desc}`,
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
  ];

  return Utilities.newBlob(lines.join('\r\n'), 'text/calendar; charset=utf-8; method=PUBLISH', 'Sarath-50th-Birthday-Bangalore.ics');
}

function buildGoogleCalendarUrl() {
  const details = encodeURIComponent(
    `50 Years. 50 Reasons to Celebrate. One Epic Night! Hosted with love by ${HOST_DISPLAY_NAME}. Timing: ${EVENT_TIME_TEXT}. Dress code: ${DRESS_CODE_TEXT}. Age limit: ${AGE_LIMIT_TEXT}. Google Maps: ${VENUE_MAP_URL} | Evite: ${EVITE_URL}`
  );
  const text = encodeURIComponent(EVENT_TITLE);
  const location = encodeURIComponent(VENUE_TEXT);
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${text}&dates=20270109T143000Z/20270109T183000Z&location=${location}&details=${details}`;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function sendGuestConfirmationEmail(data, videoCount, photoCount) {
  const firstName = data.fullName.split(/\s+/)[0] || data.fullName;
  const gcalUrl = buildGoogleCalendarUrl();

  let subject;
  let greetingLine;
  if (data.isDeclining) {
    subject = `Thank you for your birthday wish for Sarath’s 50th!`;
    greetingLine = `We will truly miss celebrating with you in Bengaluru, and we’re so grateful you took a moment to send love for Sarath’s 50th.`;
  } else if (data.attendance === 'Maybe') {
    subject = `Save the date: Sarath’s Nifty 50th Birthday, Jan 9, 2027 (Bengaluru)`;
    greetingLine = `Thank you for letting us know! We’ve pencilled you in for DND The Venue, HSR Layout (8:00 PM onwards) and attached a calendar reminder so Saturday, 9 January 2027 stays handy whenever your plans firm up.`;
  } else {
    subject = `You’re on the list! Sarath’s Nifty 50th Birthday, Jan 9, 2027 (Bengaluru)`;
    greetingLine = `We are thrilled you’ll be joining us at DND The Venue, HSR Layout, Bengaluru (8:00 PM onwards) to celebrate Sarath turning fifty! We’ve attached a calendar invite with reminders and included the Google Maps link below. See you on the dance floor!`;
  }

  const summaryRows = [
    ['Response', data.attendance],
    ['Date', EVENT_DATE_LABEL],
    ['Time', EVENT_TIME_TEXT],
    ['Venue', VENUE_TEXT],
    ['Dress code', DRESS_CODE_TEXT],
    ['Age limit', AGE_LIMIT_TEXT]
  ];
  if (!data.isDeclining) {
    summaryRows.push([
      'Party size',
      `${data.adults} adult${data.adults === 1 ? '' : 's'}${data.kids > 0 ? `, ${data.kids} teen${data.kids === 1 ? '' : 's'} (14+)` : ''}`
    ]);
    if (data.dietary) {
      summaryRows.push(['Food preference', data.allergies ? `${data.dietary} (${data.allergies})` : data.dietary]);
    }
  }
  const mediaBits = [];
  if (videoCount) mediaBits.push(`${videoCount} video${videoCount > 1 ? 's' : ''} saved`);
  if (photoCount) mediaBits.push(`${photoCount} photo${photoCount > 1 ? 's' : ''} saved`);
  if (data.videoLink) mediaBits.push('Cloud link saved');
  if (mediaBits.length) summaryRows.push(['Tribute media', mediaBits.join(', ')]);

  const rowsHtml = summaryRows
    .map(
      ([k, v]) =>
        `<tr><td style="padding:8px 0;color:#b8a995;font-size:14px;width:130px;border-bottom:1px solid #2e2922;">${escapeHtml(k)}</td><td style="padding:8px 0;color:#f5eee2;font-size:14px;border-bottom:1px solid #2e2922;">${escapeHtml(v)}</td></tr>`
    )
    .join('');

  const htmlBody = `
  <div style="background:#13100d;padding:28px 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#f5eee2;">
    <div style="max-width:560px;margin:0 auto;background:#1c1713;border:1px solid #4a3a22;border-radius:16px;padding:32px 26px;">
      <p style="margin:0 0 8px;color:#e4b962;font-size:13px;letter-spacing:0.04em;">SARATH’S 50TH BIRTHDAY CELEBRATION</p>
      <h1 style="margin:0 0 16px;font-family:Georgia,serif;font-weight:400;font-size:30px;line-height:1.15;color:#f9eed7;">Dear ${escapeHtml(firstName)},</h1>
      <p style="margin:0 0 22px;color:#dfd4c4;font-size:15px;line-height:1.6;">${escapeHtml(greetingLine)}</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:24px;">${rowsHtml}</table>
      ${
        data.isDeclining
          ? ''
          : `<div style="margin:0 0 22px;">
               <a href="${gcalUrl}" style="display:inline-block;background:#e4b962;color:#17120c;text-decoration:none;font-weight:600;font-size:14px;padding:12px 22px;border-radius:999px;margin:0 10px 10px 0;">Add to Google Calendar</a>
               <a href="${VENUE_MAP_URL}" style="display:inline-block;background:transparent;color:#e4b962;border:1px solid #e4b962;text-decoration:none;font-weight:600;font-size:14px;padding:11px 22px;border-radius:999px;margin:0 0 10px 0;">Open Google Maps</a>
             </div>
             <p style="margin:0 0 18px;color:#b8a995;font-size:13px;line-height:1.5;">A calendar reminder file (<strong>Sarath-50th-Birthday-Bangalore.ics</strong>) with 7-day and 1-day alerts is also attached to this email.</p>`
      }
      <p style="margin:0 0 18px;color:#dfd4c4;font-size:14px;line-height:1.6;">Want to update your RSVP or upload a surprise birthday video or photo later? Revisit the evite anytime at <a href="${EVITE_URL}" style="color:#e4b962;">${EVITE_URL}</a>.</p>
      <p style="margin:24px 0 0;color:#f9eed7;font-size:15px;line-height:1.6;">With love,<br><strong>${escapeHtml(HOST_DISPLAY_NAME)}</strong></p>
    </div>
  </div>`;

  const plainBody = [
    `Dear ${firstName},`,
    '',
    greetingLine,
    '',
    ...summaryRows.map(([k, v]) => `${k}: ${v}`),
    '',
    data.isDeclining ? '' : `Google Maps directions: ${VENUE_MAP_URL}`,
    data.isDeclining ? '' : `Add to Google Calendar: ${gcalUrl}`,
    data.isDeclining ? '' : '(Calendar reminder file Sarath-50th-Birthday-Bangalore.ics is attached with 7-day and 1-day alerts.)',
    '',
    `Evite & tribute uploads: ${EVITE_URL}`,
    '',
    'With love,',
    HOST_DISPLAY_NAME
  ]
    .filter((line) => line !== null)
    .join('\n');

  const mailOptions = {
    to: data.email,
    subject,
    name: HOST_DISPLAY_NAME,
    body: plainBody,
    htmlBody
  };

  if (!data.isDeclining) {
    mailOptions.attachments = [buildReminderIcs(data.fullName)];
  }

  MailApp.sendEmail(mailOptions);
}

function sendHostNotification(data, totalGuests, videoUrls, photoUrls, timestampIST) {
  const mediaTags = [];
  if (videoUrls.length) mediaTags.push(`${videoUrls.length} Video${videoUrls.length > 1 ? 's' : ''}`);
  if (photoUrls.length) mediaTags.push(`${photoUrls.length} Photo${photoUrls.length > 1 ? 's' : ''}`);
  if (data.videoLink) mediaTags.push('Media Link');
  const tagText = mediaTags.length ? ` [${mediaTags.join(' + ')}]` : '';

  const subject = `[Sarath 50th RSVP]${tagText} ${data.fullName} — ${data.attendance}`;
  const sheetUrl = 'https://docs.google.com/spreadsheets/d/1TuKXkJUJj3Y8Vj1vhe6UgCpfr7xBZDbO_8c4HBMUniI/edit';
  const videosFolderUrl = `https://drive.google.com/drive/folders/${VIDEO_FOLDER_ID}`;
  const photosFolderUrl = `https://drive.google.com/drive/folders/${PHOTO_FOLDER_ID}`;

  const lines = [
    `New RSVP / Tribute received at ${timestampIST} IST`,
    '',
    `Name: ${data.fullName}`,
    `Attendance: ${data.attendance}`,
    `Phone / WhatsApp: ${data.phone || '-'}`,
    `Email: ${data.email || '-'}`,
    `Party Size: ${totalGuests} (${data.adults || 0} adults, ${data.kids || 0} kids)`,
    `Additional Guests: ${data.guestNames || '-'}`,
    `Dietary: ${data.dietary || '-'} ${data.allergies ? '(' + data.allergies + ')' : ''}`,
    `Travel: ${data.travelFlags || '-'} ${data.travelNote ? '(' + data.travelNote + ')' : ''}`,
    '',
    `Birthday Toast: ${data.birthdayToast || '-'}`,
    `Video / Album Link: ${data.videoLink || '-'}`,
    `Uploaded Videos (${videoUrls.length}): ${videoUrls.join('\n') || '-'}`,
    `Uploaded Photos (${photoUrls.length}): ${photoUrls.join('\n') || '-'}`,
    `Media Later?: ${data.videoLater || 'No'}`,
    '',
    `RSVP Sheet: ${sheetUrl}`,
    `Birthday Videos Folder: ${videosFolderUrl}`,
    `Birthday Photos Folder: ${photosFolderUrl}`
  ];

  const videoLinksHtml = videoUrls.length
    ? videoUrls.map((u, i) => `<a href="${escapeHtml(u)}" style="color:#e4b962;">Watch Video ${i + 1}</a>`).join(' &nbsp;|&nbsp; ')
    : 'None';
  const photoLinksHtml = photoUrls.length
    ? photoUrls.map((u, i) => `<a href="${escapeHtml(u)}" style="color:#e4b962;">View Photo ${i + 1}</a>`).join(' &nbsp;|&nbsp; ')
    : 'None';

  const htmlBody = `
  <div style="background:#13100d;padding:24px 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#f5eee2;">
    <div style="max-width:580px;margin:0 auto;background:#1c1713;border:1px solid #4a3a22;border-radius:14px;padding:26px 24px;">
      <p style="margin:0 0 6px;color:#e4b962;font-size:12px;letter-spacing:0.05em;">SARATH’S 50TH — NEW RSVP ALERT</p>
      <h2 style="margin:0 0 14px;font-family:Georgia,serif;font-weight:400;font-size:24px;color:#f9eed7;">${escapeHtml(data.fullName)} — ${escapeHtml(data.attendance)}</h2>
      <p style="margin:0 0 18px;color:#b8a995;font-size:13px;">Received ${escapeHtml(timestampIST)} IST</p>
      <table style="width:100%;border-collapse:collapse;font-size:14px;margin-bottom:20px;">
        <tr><td style="padding:7px 0;color:#b8a995;width:140px;border-bottom:1px solid #2e2922;">Phone / WhatsApp</td><td style="padding:7px 0;color:#f5eee2;border-bottom:1px solid #2e2922;">${escapeHtml(data.phone || '-')}</td></tr>
        <tr><td style="padding:7px 0;color:#b8a995;border-bottom:1px solid #2e2922;">Email</td><td style="padding:7px 0;color:#f5eee2;border-bottom:1px solid #2e2922;">${escapeHtml(data.email || '-')}</td></tr>
        <tr><td style="padding:7px 0;color:#b8a995;border-bottom:1px solid #2e2922;">Party Size</td><td style="padding:7px 0;color:#f5eee2;border-bottom:1px solid #2e2922;">${totalGuests} (${data.adults || 0} adults, ${data.kids || 0} kids)${data.guestNames ? ' — ' + escapeHtml(data.guestNames) : ''}</td></tr>
        <tr><td style="padding:7px 0;color:#b8a995;border-bottom:1px solid #2e2922;">Dietary</td><td style="padding:7px 0;color:#f5eee2;border-bottom:1px solid #2e2922;">${escapeHtml(data.dietary || '-')}${data.allergies ? ' (' + escapeHtml(data.allergies) + ')' : ''}</td></tr>
        <tr><td style="padding:7px 0;color:#b8a995;border-bottom:1px solid #2e2922;">Travel</td><td style="padding:7px 0;color:#f5eee2;border-bottom:1px solid #2e2922;">${escapeHtml(data.travelFlags || '-')}${data.travelNote ? ' — ' + escapeHtml(data.travelNote) : ''}</td></tr>
        <tr><td style="padding:7px 0;color:#b8a995;border-bottom:1px solid #2e2922;">Birthday Toast</td><td style="padding:7px 0;color:#f5eee2;border-bottom:1px solid #2e2922;">${escapeHtml(data.birthdayToast || '-')}</td></tr>
        <tr><td style="padding:7px 0;color:#b8a995;border-bottom:1px solid #2e2922;">Uploaded Videos</td><td style="padding:7px 0;color:#f5eee2;border-bottom:1px solid #2e2922;">${videoLinksHtml}</td></tr>
        <tr><td style="padding:7px 0;color:#b8a995;border-bottom:1px solid #2e2922;">Uploaded Photos</td><td style="padding:7px 0;color:#f5eee2;border-bottom:1px solid #2e2922;">${photoLinksHtml}</td></tr>
        <tr><td style="padding:7px 0;color:#b8a995;">External Link</td><td style="padding:7px 0;color:#f5eee2;">${data.videoLink ? `<a href="${escapeHtml(data.videoLink)}" style="color:#e4b962;">${escapeHtml(data.videoLink)}</a>` : '-'}</td></tr>
      </table>
      <div style="font-size:13px;">
        <a href="${sheetUrl}" style="display:inline-block;background:#e4b962;color:#17120c;text-decoration:none;font-weight:600;padding:10px 18px;border-radius:999px;margin-right:8px;">Open RSVP Sheet</a>
        <a href="${videosFolderUrl}" style="color:#e4b962;margin-right:12px;">Videos Folder</a>
        <a href="${photosFolderUrl}" style="color:#e4b962;">Photos Folder</a>
      </div>
    </div>
  </div>`;

  MailApp.sendEmail({
    to: HOST_NOTIFY_EMAILS,
    subject,
    name: HOST_DISPLAY_NAME,
    body: lines.join('\n'),
    htmlBody
  });
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
