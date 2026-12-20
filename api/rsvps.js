/**
 * GET /api/rsvps
 * Host-only endpoint (protected by HOST_PIN env var via X-Host-Pin header).
 * Returns all RSVPs from Supabase Postgres plus 1-hour signed playback/download URLs
 * for every uploaded photo and birthday video in Supabase Storage.
 */
module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ ok: false, error: 'Method not allowed.' });
  }

  const supabaseUrl = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const bucket = (process.env.SUPABASE_STORAGE_BUCKET || 'tribute-media').trim();
  const hostPin = (process.env.HOST_PIN || '').trim();

  if (!supabaseUrl || !serviceKey) {
    return res.status(503).json({
      ok: false,
      error: 'Supabase is not connected yet. Set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, and HOST_PIN in Vercel.'
    });
  }

  if (!hostPin) {
    return res.status(503).json({
      ok: false,
      error: 'Set HOST_PIN in Vercel environment variables to unlock the Host Vault.'
    });
  }

  const suppliedPin = String(req.headers['x-host-pin'] || '').trim();
  if (suppliedPin !== hostPin) {
    return res.status(401).json({ ok: false, error: 'Incorrect host PIN.' });
  }

  try {
    const queryRes = await fetch(`${supabaseUrl}/rest/v1/rsvps?select=*&order=created_at.desc`, {
      headers: {
        Authorization: `Bearer ${serviceKey}`,
        apikey: serviceKey
      }
    });

    const rows = await queryRes.json();
    if (!queryRes.ok || !Array.isArray(rows)) {
      return res.status(502).json({
        ok: false,
        error: (rows && rows.message) || 'Could not load RSVPs from Supabase.'
      });
    }

    // Batch-sign all uploaded media paths for secure 1-hour host viewing & downloading
    const allPaths = [];
    rows.forEach((row) => {
      if (Array.isArray(row.uploaded_media)) {
        row.uploaded_media.forEach((m) => {
          if (m && m.path) allPaths.push(m.path);
        });
      }
    });

    const signedLookup = new Map();
    if (allPaths.length) {
      const signRes = await fetch(`${supabaseUrl}/storage/v1/object/sign/${encodeURIComponent(bucket)}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${serviceKey}`,
          apikey: serviceKey,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ expiresIn: 3600, paths: allPaths })
      });
      if (signRes.ok) {
        const signedItems = await signRes.json();
        if (Array.isArray(signedItems)) {
          signedItems.forEach((item) => {
            if (item && item.path && item.signedURL) {
              const full = item.signedURL.startsWith('http')
                ? item.signedURL
                : `${supabaseUrl}/storage/v1${item.signedURL.startsWith('/') ? '' : '/'}${item.signedURL}`;
              signedLookup.set(item.path, full);
            }
          });
        }
      }
    }

    const enriched = rows.map((row) => ({
      ...row,
      uploaded_media: Array.isArray(row.uploaded_media)
        ? row.uploaded_media.map((m) => ({
            ...m,
            signedUrl: signedLookup.get(m.path) || m.url || ''
          }))
        : []
    }));

    return res.status(200).json({ ok: true, rsvps: enriched });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err && err.message ? err.message : 'Unexpected host vault error.'
    });
  }
};
