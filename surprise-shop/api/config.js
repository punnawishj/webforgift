import { env, ready, readSettings, PLANS, normalPrice, priceNow } from './_lib.js';
export default async function handler(req, res) {
  const s = await readSettings();
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({
    live: ready(),
    shopName: env.SHOP_NAME || 'webforgift',
    lineUrl: s.line || env.LINE_URL || null,
    instagram: s.instagram || null,
    tiktok: s.tiktok || null,
    promo: s.promo || null,
    price: priceNow(s, 'diy'),
    prices: Object.fromEntries(Object.keys(PLANS).map(k => [k, normalPrice(s, k)])),
    promptpayId: env.PROMPTPAY_ID || null,
    supabaseUrl: env.SUPABASE_URL || null,
  });
}
