const express = require('express');
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const app = express();
app.use(express.json({ limit: '20kb' }));
app.use(express.static(path.join(__dirname, 'public')));

function validPinterestUrl(value) {
  try {
    const u = new URL(value);
    return ['pinterest.com','www.pinterest.com','pin.it','www.pin.it','m.pinterest.com'].includes(u.hostname);
  } catch { return false; }
}
app.post('/api/download', async (req, res) => {
  const url = String(req.body?.url || '').trim();
  if (!validPinterestUrl(url)) return res.status(400).json({ error: 'حط رابط Pinterest صحيح.' });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pin-'));
  const output = path.join(dir, 'video.%(ext)s');
  const args = ['--no-playlist','--no-warnings','--restrict-filenames','-f','best[ext=mp4]/best','-o',output,'--print','after_move:filepath',url];
  const child = spawn('yt-dlp', args);
  let stdout = '', stderr = '';
  child.stdout.on('data', d => stdout += d.toString());
  child.stderr.on('data', d => stderr += d.toString());
  child.on('error', () => { fs.rmSync(dir,{recursive:true,force:true}); if (!res.headersSent) res.status(500).json({error:'تعذر تشغيل أداة التحميل على السيرفر.'}); });
  child.on('close', code => {
    if (code !== 0) {
  console.error('YT-DLP ERROR:', stderr);
  console.error('YT-DLP OUTPUT:', stdout);
  fs.rmSync(dir,{recursive:true,force:true});
  return res.status(422).json({error:'فشل التحميل. راجع سجل السيرفر لمعرفة السبب.'});
}
    const file = stdout.trim().split('\n').filter(Boolean).pop();
    if (!file || !fs.existsSync(file)) { fs.rmSync(dir,{recursive:true,force:true}); return res.status(422).json({error:'لم يتم العثور على ملف الفيديو.'}); }
    res.download(file, 'pinterest-video.mp4', err => fs.rmSync(dir,{recursive:true,force:true}));
  });
});
const port = process.env.PORT || 3000;
app.listen(port, '0.0.0.0', () => console.log(`Server listening on ${port}`));
