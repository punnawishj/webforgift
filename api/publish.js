import crypto from 'node:crypto';
import { env, sb, ready, isAdmin, readSettings, priceNow } from './_lib.js';

const text = (v, max) => String(v ?? '').slice(0, max);
const list = (v, n, max) => (Array.isArray(v) ? v : []).slice(0, n).map(x => text(x, max)).filter(Boolean);
const OCCASIONS = ['birthday', 'anniversary', 'proposal', 'valentine', 'sorry', 'father', 'mother', 'farewell', 'graduation', 'newyear', 'loykrathong', 'halloween', 'christmas', 'songkran', 'chinese'];
const FEATURES = ['lock', 'candles', 'countdown', 'calendar', 'elapsed', 'quiz', 'musicplayer', 'balloons', 'stamp', 'scratch', 'jigsaw', 'polaroid', 'tv', 'claw', 'blindbox', 'bottle', 'bouquet', 'maze', 'shooter', 'game', 'speedo', 'cards', 'hold', 'shirt', 'cap', 'fireworks', 'krathong', 'pumpkin', 'tree', 'splash', 'angpao', 'forgive', 'propose', 'museum', 'flashlight', 'graveyard', 'ouija', 'watergun', 'waterfight', 'garland', 'watering', 'spam', 'loy3d', 'fireworks3d', 'grad3d', 'firecracker'];
const IS3D = ['museum', 'waterfight', 'loy3d', 'fireworks3d', 'grad3d']; // เฉพาะแพ็กเกจ 3D (สร้างจากหลังบ้าน)
const date = v => /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '';
const video = v => /^[\w-]{11}$/.test(v) ? v : '';
const quiz = v => (Array.isArray(v) ? v : []).slice(0, 5)
  .map(q => ({ q: text(q?.q, 120), a: list(q?.a, 4, 60), c: parseInt(q?.c) }))
  .filter(q => q.q && q.a.length >= 3 && q.c >= 0 && q.c < q.a.length);
// แพ็กเกจเทมเพลต: 10 ไฟล์ วิดีโอ 2 คลิป ไม่มีเพลง ฉาก 3D และโทนสีเอง (หลังบ้านไม่จำกัด)
function clean(d = {}, admin = false) {
  let videos = 0;
  return {
    occasion: OCCASIONS.includes(d.occasion) ? d.occasion : 'birthday',
    features: FEATURES.filter(f => Array.isArray(d.features) && d.features.includes(f) && (admin || (!IS3D.includes(f) && f !== 'musicplayer'))),
    color: admin && /^#[0-9a-f]{6}$/i.test(d.color) ? d.color : '', pleas: list(d.pleas, 20, 40),
    to: text(d.to, 40), from: text(d.from, 40), title: text(d.title, 80),
    message: text(d.message, 1500),
    date: date(d.date), target: date(d.target), targetLabel: text(d.targetLabel, 60),
    youtube: admin ? video(d.youtube) : '', audio: admin && /^[0-9a-f-]{36}\.(mp3|m4a|aac|wav)$/.test(d.audio) ? d.audio : '', clip: video(d.clip),
    password: text(d.password, 20).replace(/\D/g, '').slice(0, 8), hint: text(d.hint, 80),
    age: Math.min(120, Math.max(0, parseInt(d.age) || 0)),
    words: list(d.words, 9, 20), cards: list(d.cards, 6, 80), notes: list(d.notes, 8, 200),
    flowers: list(d.flowers, 8, 120), prizes: list(d.prizes, 8, 80),
    speedMsg: text(d.speedMsg, 120), ask: text(d.ask, 80), quiz: quiz(d.quiz),
    photos: (Array.isArray(d.photos) ? d.photos : []).filter(p => /^[0-9a-f-]{36}\.(jpg|gif|mp4|webm|mov)$/.test(p?.path))
      .filter(p => admin || !/(mp4|webm|mov)$/.test(p.path) || ++videos <= 2)
      .slice(0, admin ? 100 : 10)
      .map(p => ({ path: p.path, caption: text(p.caption, 60) })),
  };
}

export default async function handler(req, res) {
  const fail = (code, error) => res.status(code).json({ error });
  if (req.method !== 'POST' || !ready()) return fail(400, 'ระบบยังไม่พร้อม');
  const { data, slip, adminToken, amount, slug } = req.body || {};
  const admin = isAdmin(adminToken);
  if (adminToken !== undefined && !admin) return fail(401, 'กรุณาเข้าสู่ระบบใหม่');
  const site = clean(data, admin);
  if (!site.to || !site.message) return fail(400, 'กรุณากรอกชื่อผู้รับและข้อความ');
  if (site.features.includes('lock') && !site.password) return fail(400, 'กรุณาตั้งรหัสผ่าน');
  if (admin) {
    // ตั้งชื่อลิงก์เองได้เฉพาะหลังบ้าน
    if (slug && !/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(slug)) return fail(400, 'ชื่อลิงก์ไม่ถูกต้อง');
    const id = slug || crypto.randomBytes(9).toString('base64url');
    const ins = await sb('/rest/v1/surprise_sites', { method: 'POST', body: JSON.stringify({ id, data: site, trans_ref: `shop-${id}`, amount: 0 }) });
    if (ins.status === 409) return fail(409, 'ชื่อลิงก์นี้ถูกใช้แล้ว กรุณาตั้งชื่ออื่น');
    return ins.ok ? res.status(200).json({ id, audio: !!site.audio, photos: site.photos.length }) : fail(500, 'บันทึกเว็บไม่สำเร็จ');
  }
  if (typeof slip !== 'string' || !slip) return fail(400, 'กรุณาแนบสลิป');

  // เช็กฐานข้อมูลก่อน เพื่อไม่ให้สลิปถูกใช้ไปแล้วแต่บันทึกเว็บไม่ได้
  const ping = await sb('/rest/v1/surprise_sites?select=id&limit=1');
  if (!ping.ok) return fail(500, 'ฐานข้อมูลขัดข้อง ยังไม่ได้ตรวจสลิป กรุณาลองใหม่');

  // ยอดที่ต้องจ่ายคิดจากฝั่งเซิร์ฟเวอร์ ผ่อนผัน 30 นาทีกรณีโปรหมดเวลาระหว่างที่ลูกค้ากำลังโอน
  const settings = await readSettings();
  const now = priceNow(settings, 'diy'), allowed = [now, priceNow(settings, 'diy', Date.now() - 30 * 60e3)];
  const due = amount === undefined ? now : Number(amount);
  if (!allowed.includes(due)) return fail(409, 'ราคามีการเปลี่ยนแปลง ยังไม่ได้ตรวจสลิป กรุณาติดต่อร้านทางไลน์พร้อมสลิป');

  const form = new FormData();
  form.append('files', new Blob([Buffer.from(slip, 'base64')], { type: 'image/jpeg' }), 'slip.jpg');
  form.append('amount', String(due));
  form.append('log', 'true'); // ให้ SlipOK กันสลิปซ้ำและเช็กบัญชีผู้รับ
  // รับได้ทั้งเลขสาขา หรือเผลอวาง API URL ทั้งเส้นมา
  const branch = String(env.SLIPOK_BRANCH_ID).trim().replace(/\/+$/, '').split('/').pop();
  let r, out;
  try {
    r = await fetch(`https://api.slipok.com/api/line/apikey/${branch}`, {
      method: 'POST', headers: { 'x-authorization': String(env.SLIPOK_API_KEY).trim() }, body: form,
    });
    out = await r.json().catch(() => ({}));
  } catch (e) {
    console.error('slipok unreachable', e?.message);
    return fail(502, 'ติดต่อระบบตรวจสลิปไม่ได้ กรุณาลองใหม่ในอีกสักครู่');
  }
  const slipData = out.data;
  if (!r.ok || !slipData?.success || !slipData.transRef) {
    console.error('slipok rejected', r.status, out.code, out.message); // ดูได้ใน Vercel > Logs
    const shop = 'ระบบตรวจสลิปของร้านขัดข้อง กรุณาติดต่อร้านทางไลน์พร้อมสลิป';
    const msg = {
      1001: shop, 1002: shop, 1003: shop, 1004: shop,
      1005: 'ไฟล์ที่แนบไม่ใช่รูปภาพ', 1006: 'รูปสลิปไม่ถูกต้อง', 1007: 'ไม่พบ QR ในรูป กรุณาแนบรูปสลิปที่เห็น QR ชัดเจน', 1008: 'QR ในรูปไม่ใช่ QR ของสลิปโอนเงิน',
      1009: out.message, 1010: out.message, 1011: 'QR ในสลิปหมดอายุหรือไม่พบรายการโอน',
      1012: 'สลิปนี้เคยใช้แล้ว หากยังไม่ได้ลิงก์ กรุณาติดต่อร้านทางไลน์', 1013: 'ยอดโอนในสลิปไม่ตรงกับราคา', 1014: 'บัญชีผู้รับในสลิปไม่ใช่บัญชีร้าน',
    }[out.code] || 'ตรวจสลิปไม่ผ่าน กรุณาลองใหม่หรือติดต่อร้านทางไลน์';
    return fail(402, `${msg} (รหัส ${out.code || 'HTTP ' + r.status})`);
  }
  if (Number(slipData.amount) !== due) return fail(402, 'ยอดโอนในสลิปไม่ตรงกับราคา');

  const id = crypto.randomBytes(9).toString('base64url');
  const ins = await sb('/rest/v1/surprise_sites', {
    method: 'POST',
    body: JSON.stringify({ id, data: site, trans_ref: slipData.transRef, amount: slipData.amount }),
  });
  if (ins.status === 409) return fail(409, 'สลิปนี้เคยใช้สร้างเว็บแล้ว');
  if (!ins.ok) return fail(500, 'บันทึกเว็บไม่สำเร็จ กรุณาติดต่อร้านทางไลน์พร้อมสลิป');
  res.status(200).json({ id });
}
