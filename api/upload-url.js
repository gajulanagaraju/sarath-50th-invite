/**
 * POST /api/upload-url
 * Creates a Supabase Storage Signed Upload URL so guest browsers stream large
 * birthday videos (up to 500 MB) and high-res photos straight to Supabase Storage,
 * completely bypassing Vercel's 4.5 MB serverless body limit.
 */
module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed.' });
  }

  const supabaseUrl = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const bucket = (process.env.SUPABASE_STORAGE_BUCKET || 'tribute-media').trim();
  const maxVideoMB = Number(process.env.MAX_VIDEO_MB || 500);

  if (!supabaseUrl || !serviceKey) {
    return res.status(503).json({
      ok: false,
      error: 'Supabase Storage is not configured yet. Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Vercel environment variables.'
    });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const guestName = String(body.guestName || 'guest').replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 40) || 'guest';
    const rawName = String(body.fileName || 'upload.bin');
    const safeName = rawName.replace(/[^a-zA-Z0-9._-]+/g, '_').slice(0, 90);
    const kind = body.kind === 'photo' ? 'photos' : 'videos';
    const fileSize = Number(body.fileSize || 0);
    const maxBytes = (kind === 'photos' ? 25 : maxVideoMB) * 1024 * 1024;

    if (fileSize > maxBytes) {
      return res.status(400).json({
        ok: false,
        error: `File exceeds the ${kind === 'photos' ? 25 : maxVideoMB} MB limit.`
      });
    }

    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const rand = Math.random().toString(36).slice(2, 8);
    const objectPath = `${kind}/${guestName}/${stamp}-${rand}-${safeName}`;
    const encodedPath = objectPath.split('/').map(encodeURIComponent).join('/');

    const signEndpoint = `${supabaseUrl}/storage/v1/object/upload/sign/${encodeURIComponent(bucket)}/${encodedPath}`;
    const upstream = await fetch(signEndpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${serviceKey}`,
        apikey: serviceKey,
        'Content-Type': 'application/json',
        'x-upsert': 'false'
      },
      body: JSON.stringify({})
    });

    const data = await upstream.json();
    if (!upstream.ok || !data || !data.url) {
      return res.status(502).json({
        ok: false,
        error: (data && (data.message || data.error)) || 'Failed to generate Supabase signed upload URL.'
      });
    }

    const signedUrl = data.url.startsWith('http')
      ? data.url
      : `${supabaseUrl}/storage/v1${data.url.startsWith('/') ? '' : '/'}${data.url}`;

    return res.status(200).json({
      ok: true,
      signedUrl,
      path: objectPath,
      bucket,
      publicUrl: `${supabaseUrl}/storage/v1/object/public/${encodeURIComponent(bucket)}/${encodedPath}`
    });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err && err.message ? err.message : 'Unexpected upload-url error.'
    });
  }
};
