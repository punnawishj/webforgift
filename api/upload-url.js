import crypto from 'node:crypto';
import { sb, ready } from './_lib.js';
export default async function handler(req, res) {
  if (req.method !== 'POST' || !ready()) return res.status(400).json({ error: 'ระบบยังไม่พร้อม' });
  const path = `${crypto.randomUUID()}.${({ 'image/gif': 'gif', 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov', 'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'audio/aac': 'aac', 'audio/wav': 'wav' })[req.body?.type] || 'jpg'}`;
  const r = await sb(`/storage/v1/object/upload/sign/surprise/${path}`, { method: 'POST', body: '{}' });
  if (!r.ok) return res.status(500).json({ error: 'เตรียมอัปโหลดรูปไม่สำเร็จ' });
  const { url } = await r.json();
  res.status(200).json({ path, url });
}
