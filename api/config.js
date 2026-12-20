module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const supabaseUrl = (process.env.SUPABASE_URL || '').trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const bucket = (process.env.SUPABASE_STORAGE_BUCKET || 'tribute-media').trim();
  const maxVideoMB = Number(process.env.MAX_VIDEO_MB || 500);
  const sharedFolderUrl = (process.env.SHARED_VIDEO_FOLDER_URL || '').trim();

  res.status(200).json({
    ok: true,
    supabaseConnected: Boolean(supabaseUrl && serviceKey),
    bucket,
    maxVideoMB,
    sharedFolderUrl
  });
};
