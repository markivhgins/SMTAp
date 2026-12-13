const PRICING_INR = {
  online: 999,
  irl: 4999
};

const DEFAULT_RAZORPAY_KEY_ID = 'rzp_live_TLIG8z146259uX';

const DEFAULT_GOOGLE_APP_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbwV0Uh27PqNWefBQmnuMOvmHs_QHV8o5pCd8rKobeEK86NwhpQtyLYWuxYCb0b0kex7/exec';

const CALENDLY_URL =
  'https://calendly.com/delhiangelnetwork/meeting-with-mr-raushan-kumar-by-delhi-angel-network?hide_event_type_details=1&hide_gdpr_banner=1';

function getAppsScriptUrl() {
  return process.env.GOOGLE_APP_SCRIPT_URL || DEFAULT_GOOGLE_APP_SCRIPT_URL;
}

function toDanMeetingType(mode) {
  return mode === 'irl' ? 'inperson' : 'online';
}

function sendJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') {
    return req.body;
  }
  if (typeof req.body === 'string' && req.body.trim()) {
    return JSON.parse(req.body);
  }
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1024 * 64) {
        reject(new Error('Request body too large'));
      }
    });
    req.on('end', () => {
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (err) {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

async function callAppsScript(payload, timeoutMs = 8000) {
  const url = getAppsScriptUrl();
  if (!url) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    return await res.json();
  } catch (err) {
    clearTimeout(timer);
    console.error('Google Apps Script call failed:', err.message);
    return null;
  }
}

async function notifyBookingWebhook(eventType, data) {
  const url = process.env.BOOKING_WEBHOOK_URL;
  if (!url) return;
  try {
    await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        source: 'startupmentor.club',
        event: eventType,
        timestamp: new Date().toISOString(),
        ...data
      })
    });
  } catch (err) {
    console.error('Booking webhook notification failed:', err.message);
  }
}

const rateBuckets = new Map();

function checkRateLimit(req, action, maxHits = 20, windowMs = 60000) {
  const forwarded = req.headers?.['x-forwarded-for'] || '';
  const ip = String(forwarded).split(',')[0].trim() || req.socket?.remoteAddress || 'unknown';
  const key = `${action}:${ip}`;
  const now = Date.now();
  const entry = rateBuckets.get(key);

  if (!entry || now > entry.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true };
  }

  entry.count += 1;
  if (entry.count > maxHits) {
    return { allowed: false, retryAfterSec: Math.ceil((entry.resetAt - now) / 1000) };
  }
  return { allowed: true };
}

module.exports = {
  PRICING_INR,
  DEFAULT_RAZORPAY_KEY_ID,
  DEFAULT_GOOGLE_APP_SCRIPT_URL,
  CALENDLY_URL,
  getAppsScriptUrl,
  toDanMeetingType,
  sendJson,
  readJsonBody,
  callAppsScript,
  notifyBookingWebhook,
  checkRateLimit
};
