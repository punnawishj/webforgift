import crypto from 'node:crypto';
export const env = process.env;
export const price = () => Number(env.PRICE || 49);
export const ready = () => !!(env.SUPABASE_URL && env.SUPABASE_SERVICE_KEY && env.SLIPOK_BRANCH_ID && env.SLIPOK_API_KEY && env.PROMPTPAY_ID);

export function sb(path, opts = {}) {
  const key = env.SUPABASE_SERVICE_KEY;
  const headers = { apikey: key, 'Content-Type': 'application/json', ...opts.headers };
  if (key.startsWith('eyJ')) headers.Authorization = `Bearer ${key}`;
  return fetch(env.SUPABASE_URL.replace(/\/$/, '') + path, { ...opts, headers });
}

const digest = v => crypto.createHash('sha256').update(String(v)).digest();
export const same = (a, b) => crypto.timingSafeEqual(digest(a), digest(b));
export const adminReady = () => !!(env.ADMIN_EMAIL && env.ADMIN_PASSWORD && env.SUPABASE_URL && env.SUPABASE_SERVICE_KEY);
// โทเคนเซ็นด้วย HMAC อายุ 7 วัน เปลี่ยนรหัสผ่านแล้วโทเคนเก่าใช้ไม่ได้ทันที
const sign = exp => crypto.createHmac('sha256', digest(`${env.ADMIN_PASSWORD}|${env.SUPABASE_SERVICE_KEY}`)).update(exp).digest('base64url');
export const makeToken = () => { const exp = String(Date.now() + 7 * 864e5); return `${exp}.${sign(exp)}`; };
export function isAdmin(token) {
  if (!adminReady() || typeof token !== 'string') return false;
  const [exp, mac] = token.split('.');
  return !!mac && Number(exp) > Date.now() && same(mac, sign(exp));
}
export async function readSettings() {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_KEY) return {};
  try {
    const r = await sb('/rest/v1/shop_settings?key=eq.site&select=value');
    return (r.ok && (await r.json())[0]?.value) || {};
  } catch { return {}; }
}

// ราคา: หลังบ้านกำหนดได้ ถ้าไม่ได้ตั้งใช้ค่าเริ่มต้น (แพ็กเกจทำเองใช้ PRICE ใน Vercel)
export const PLANS = { diy: 49, color: 189, full: 329, d3: 449 };
export const normalPrice = (s, k) => s.prices?.[k] || (k === 'diy' ? price() : PLANS[k]);
export const promoLive = (p, at) => !!(p?.on && p.title && (!p.end || at <= Date.parse(p.end + 'T23:59:59+07:00')));
export function priceNow(s, k, at = Date.now()) {
  const normal = normalPrice(s, k), sale = s.promo?.prices?.[k];
  return promoLive(s.promo, at) && sale && sale < normal ? sale : normal;
}
