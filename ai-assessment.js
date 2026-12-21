// Shared AI calls for FallGuard+; uses the existing Firebase configuration.
const SDK = 'https://www.gstatic.com/firebasejs/13.5.1/firebase-ai.js';
const MODELS = ['gemini-3.5-flash-lite', 'gemini-3.8-flash'];
let sdkReady;
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
function initialize() {
  if (!sdkReady) sdkReady = Promise.all([import('./firebase.js'), import(SDK)])
    .then(([{app}, {getAI, getGenerativeModel, GoogleAIBackend}]) => ({
      ai: getAI(app, {backend: new GoogleAIBackend()}), getGenerativeModel
    })).catch(err => { sdkReady = undefined; throw err; });
  return sdkReady;
}
const describe = err => String(err?.message || err);
function retryable(err) {
  return /\b(429|500|502|503|504|404)\b|OVERLOADED|RESOURCE_EXHAUSTED|UNAVAILABLE|MODEL_NOT_FOUND/i.test(describe(err))
    && !/timeout|timed out|abort/i.test(describe(err));
}
export function friendlyError(err) {
  const m = describe(err);
  if (/app.?check|recaptcha|\b401\b|\b403\b|permission.denied/i.test(m))
    return 'ระบบยืนยันความปลอดภัยของ Firebase ยังไม่ผ่าน กรุณาแจ้งผู้ดูแลแอป (App Check)';
  if (/timeout|timed out|abort|หมดเวลา/i.test(m))
    return 'ระบบใช้เวลานานเกินกำหนด กรุณาลองใหม่ภายหลัง';
  if (retryable(err)) return 'AI กำลังใช้งานหนาแน่นหรือโควตาไม่พอ กรุณาลองใหม่ภายหลัง';
  if (/ภาพ|คลิป|วิดีโอ/.test(m) && !/Firebase/i.test(m)) return m;
  return 'วิเคราะห์ไม่สำเร็จ กรุณาตรวจสอบอินเทอร์เน็ต หรือลองใช้ไฟล์อื่น';
}
export function imagePart(source, maxSize = 1024, quality = 0.78) {
  const w = source.videoWidth || source.naturalWidth || source.width;
  const h = source.videoHeight || source.naturalHeight || source.height;
  if (!w || !h) throw new Error('ไม่สามารถอ่านภาพได้ กรุณาเลือกไฟล์ใหม่');
  const scale = Math.min(1, maxSize / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  canvas.getContext('2d').drawImage(source, 0, 0, canvas.width, canvas.height);
  const data = canvas.toDataURL('image/jpeg', quality).split(',')[1];
  if (!data) throw new Error('ไม่สามารถเตรียมภาพได้ กรุณาเลือกไฟล์ใหม่');
  return {inlineData:{mimeType:'image/jpeg', data}};
}
export async function analyzeParts(parts, onStatus = () => {}) {
  // Total wait is bounded; if a preflight hangs, do not start another API request.
  const start = performance.now();
  let expired = false, timer;
  const controller = new AbortController();
  const update = value => { if (!expired) onStatus(value); };
  const work = (async () => {
    update('กำลังเชื่อมต่อระบบ AI และตรวจสอบการเชื่อมต่อ…');
    const {ai, getGenerativeModel} = await initialize();
    for (let attempt = 0; attempt < MODELS.length; attempt++) {
      if (expired) throw new Error('หมดเวลา');
      if (attempt) {
        update('โมเดลหลักไม่พร้อม กำลังลองโมเดลสำรอง…');
        await delay(1200);
      }
      if (expired) throw new Error('หมดเวลา');
      const remaining = Math.floor(55000 - (performance.now() - start));
      if (remaining < 3000) throw new Error('หมดเวลา');
      update(attempt ? 'กำลังวิเคราะห์ด้วยโมเดลสำรอง…' : 'กำลังวิเคราะห์ด้วย AI…');
      try {
        const model = getGenerativeModel(ai, {
          model: MODELS[attempt],
          generationConfig:{maxOutputTokens:1024}
        }, {timeout: Math.min(35000, remaining)});
        const response = await model.generateContent(parts, {signal:controller.signal});
        const answer = response.response.text().trim();
        if (!answer) throw new Error('AI ไม่ส่งผลวิเคราะห์ภาพกลับมา');
        return answer;
      } catch(err) {
        if (expired || attempt === MODELS.length - 1 || !retryable(err)) throw err;
      }
    }
  })();
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => {
      expired = true;
      controller.abort();
      const e = new Error('หมดเวลา');
      e.pendingRequest = true;
      reject(e);
    }, 55000);
  });
  try { return await Promise.race([work, deadline]); }
  finally { clearTimeout(timer); }
}
