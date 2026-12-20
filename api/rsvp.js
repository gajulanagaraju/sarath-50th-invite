/**
 * POST /api/rsvp
 * Saves the guest RSVP and references to uploaded Supabase Storage photos & videos
 * into the Supabase Postgres `rsvps` table.
 */
module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed.' });
  }

  const supabaseUrl = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

  if (!supabaseUrl || !serviceKey) {
    return res.status(503).json({
      ok: false,
      error: 'Supabase backend is not configured yet. Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Vercel environment variables.'
    });
  }

  try {
    const data = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const fullName = String(data.fullName || '').trim();
    const email = String(data.email || '').trim();
    const phone = String(data.phone || '').trim();

    if (!fullName || (!email && !phone)) {
      return res.status(400).json({ ok: false, error: 'Full name and a phone number or email address are required.' });
    }

    const isDeclining = data.attendance === "Can't make it";
    const adults = isDeclining ? 0 : Math.max(1, Number(data.adults) || 1);
    const kids = isDeclining ? 0 : Math.max(0, Number(data.kids) || 0);

    const record = {
      attendance: String(data.attendance || 'Yes, attending'),
      full_name: fullName,
      email,
      phone: String(data.phone || '').trim(),
      adults,
      kids,
      total_guests: adults + kids,
      guest_names: isDeclining ? '' : String(data.guestNames || '').trim(),
      dietary: isDeclining ? '' : String(data.dietary || '').trim(),
      allergies: isDeclining ? '' : String(data.allergies || '').trim(),
      travel_flags: isDeclining ? '' : String(data.travelFlags || '').trim(),
      travel_note: isDeclining ? '' : String(data.travelNote || '').trim(),
      birthday_toast: String(data.birthdayToast || '').trim(),
      video_link: String(data.videoLink || '').trim(),
      video_later: Boolean(data.videoLater),
      uploaded_media: Array.isArray(data.uploadedMedia) ? data.uploadedMedia : [],
      user_agent: String(data.userAgent || req.headers['user-agent'] || '').slice(0, 300)
    };

    const insertRes = await fetch(`${supabaseUrl}/rest/v1/rsvps`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${serviceKey}`,
        apikey: serviceKey,
        'Content-Type': 'application/json',
        Prefer: 'return=representation'
      },
      body: JSON.stringify(record)
    });

    const bodyText = await insertRes.text();
    let parsed = null;
    try {
      parsed = JSON.parse(bodyText);
    } catch {
      parsed = bodyText;
    }

    if (!insertRes.ok) {
      return res.status(502).json({
        ok: false,
        error: (parsed && (parsed.message || parsed.hint || parsed.error)) || 'Failed to save RSVP to Supabase.'
      });
    }

    return res.status(200).json({
      ok: true,
      id: Array.isArray(parsed) && parsed[0] ? parsed[0].id : null,
      mediaCount: record.uploaded_media.length
    });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err && err.message ? err.message : 'Unexpected RSVP save error.'
    });
  }
};
