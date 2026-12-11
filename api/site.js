import { env, sb, ready } from './_lib.js';
// เช็กรหัสผ่านฝั่งเซิร์ฟเวอร์ เนื้อหาจะไม่ถูกส่งออกไปจนกว่ารหัสจะถูก
export default async function handler(req, res) {
  const { id = '', password } = req.body || {};
  if (req.method !== 'POST' || !ready() || !/^[\w-]{3,40}$/.test(id)) return res.status(404).json({ error: 'not found' });
  const r = await sb(`/rest/v1/surprise_sites?id=eq.${id}&select=data`);
  const [row] = r.ok ? await r.json() : [];
  if (!row) return res.status(404).json({ error: 'not found' });
  const { password: secret, ...data } = row.data;
  if (data.features.includes('lock')) {
    if (password === undefined) return res.status(200).json({ locked: true, occasion: data.occasion, hint: data.hint });
    if (String(password) !== secret) return res.status(401).json({ error: 'wrong password' });
  }
  const base = `${env.SUPABASE_URL.replace(/\/$/, '')}/storage/v1/object/public/surprise/`;
  res.status(200).json({ ...data, audioUrl: data.audio ? base + data.audio : '', photos: data.photos.map(p => ({ url: base + p.path, caption: p.caption })) });
}
