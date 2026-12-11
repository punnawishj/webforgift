import crypto from 'node:crypto';
import { env, sb, same, adminReady, makeToken, isAdmin, PLANS, normalPrice } from './_lib.js';

const text = (v, max) => String(v ?? '').trim().slice(0, max);
// เก็บเฉพาะจำนวนเต็ม 1-100000 (ว่าง = ใช้ค่าเริ่มต้น / ไม่ลด)
const prices = v => Object.fromEntries(Object.keys(PLANS).map(k => [k, Number(v?.[k])]).filter(([, n]) => Number.isInteger(n) && n >= 1 && n <= 100000));
// คืน '' ถ้าว่าง, null ถ้าไม่ใช่ลิงก์ https
function link(v) {
  let s = text(v, 300);
  if (!s) return '';
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = 'https://' + s;
  try { const u = new URL(s); return u.protocol === 'https:' && u.hostname.includes('.') ? u.href : null; } catch { return null; }
}

export default async function handler(req, res) {
  const fail = (code, error) => res.status(code).json({ error });
  if (req.method !== 'POST') return fail(405, 'method not allowed');
  if (!adminReady()) return fail(400, 'ยังไม่ได้ตั้งค่า ADMIN_EMAIL, ADMIN_PASSWORD หรือ Supabase ใน Vercel');
  const { action, token, email, password, settings } = req.body || {};

  if (action === 'login') {
    // จำกัดการเดารหัส: ผิดได้ 5 ครั้งต่อ 15 นาทีต่อเครื่อง
    const ip = crypto.createHash('sha256').update(String(req.headers?.['x-forwarded-for'] || '').split(',')[0].trim()).digest('hex').slice(0, 32);
    const ins = await sb('/rest/v1/shop_login_attempts', { method: 'POST', body: JSON.stringify({ ip }) });
    const since = new Date(Date.now() - 15 * 60e3).toISOString();
    const r = ins.ok && await sb(`/rest/v1/shop_login_attempts?ip=eq.${ip}&created_at=gt.${since}&select=id&limit=6`);
    if (!r || !r.ok) return fail(500, 'ฐานข้อมูลยังไม่พร้อม กรุณารัน setup.sql อีกครั้ง');
    if ((await r.json()).length > 5) return fail(429, 'ลองผิดหลายครั้งเกินไป รอ 15 นาทีแล้วลองใหม่');
    const okEmail = same(String(email ?? '').trim().toLowerCase(), env.ADMIN_EMAIL.trim().toLowerCase());
    const okPass = same(password ?? '', env.ADMIN_PASSWORD);
    if (!okEmail || !okPass) return fail(401, 'อีเมลหรือรหัสผ่านไม่ถูกต้อง');
    await sb(`/rest/v1/shop_login_attempts?ip=eq.${ip}`, { method: 'DELETE' });
    return res.status(200).json({ token: makeToken() });
  }

  if (!isAdmin(token)) return fail(401, 'กรุณาเข้าสู่ระบบใหม่');
  if (action === 'check') return res.status(200).json({ ok: true });
  if (action === 'save') {
    const s = settings || {};
    const value = { prices: prices(s.prices), line: link(s.line), instagram: link(s.instagram), tiktok: link(s.tiktok),
      promo: { prices: prices(s.promo?.prices), on: !!s.promo?.on, title: text(s.promo?.title, 80), detail: text(s.promo?.detail, 200), end: /^\d{4}-\d{2}-\d{2}$/.test(s.promo?.end) ? s.promo.end : '' } };
    if ([value.line, value.instagram, value.tiktok].includes(null)) return fail(400, 'ลิงก์ไม่ถูกต้อง กรุณาวางลิงก์เต็มที่ขึ้นต้นด้วย https://');
    if (Object.entries(value.promo.prices).some(([k, n]) => n >= normalPrice(value, k))) return fail(400, 'ราคาโปรต้องต่ำกว่าราคาปกติ');
    const r = await sb('/rest/v1/shop_settings', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' }, body: JSON.stringify({ key: 'site', value }) });
    return r.ok ? res.status(200).json({ ok: true }) : fail(500, 'บันทึกไม่สำเร็จ กรุณารัน setup.sql อีกครั้ง');
  }
  fail(400, 'unknown action');
}
