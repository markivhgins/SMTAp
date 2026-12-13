const {
  PRICING_INR,
  DEFAULT_RAZORPAY_KEY_ID,
  toDanMeetingType,
  sendJson,
  readJsonBody,
  callAppsScript,
  checkRateLimit
} = require('./_lib/config');

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    return sendJson(res, 200, { ok: true });
  }

  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Method not allowed' });
  }

  const rl = checkRateLimit(req, 'create_order', 15, 60000);
  if (!rl.allowed) {
    return sendJson(res, 429, { error: 'Too many booking attempts. Please wait a moment and try again.' });
  }

  try {
    const body = await readJsonBody(req);
    if (body.hp_website && String(body.hp_website).trim() !== '') {
      return sendJson(res, 400, { error: 'Blocked automated request.' });
    }
    const mode = body.mode === 'irl' ? 'irl' : body.mode === 'online' ? 'online' : null;
    if (!mode) {
      return sendJson(res, 400, { error: 'Invalid session mode. Expected "online" or "irl".' });
    }

    const amountInr = PRICING_INR[mode];
    const amountPaise = amountInr * 100;
    const keyId = process.env.RAZORPAY_KEY_ID || DEFAULT_RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    // 1. Direct Razorpay REST API if secret is configured in Vercel Env
    if (keyId && keySecret) {
      const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
      const receipt = `smc_${mode}_${Date.now()}`.slice(0, 40);

      const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          amount: amountPaise,
          currency: 'INR',
          receipt,
          notes: {
            mode,
            mentor: 'Raushan Kumar',
            source: 'startupmentor.club',
            founder_name: String(body.name || '').slice(0, 120),
            founder_email: String(body.email || '').slice(0, 120)
          }
        })
      });

      const rzpData = await rzpRes.json();
      if (!rzpRes.ok || !rzpData.id) {
        console.error('Razorpay order creation failed:', rzpData);
        return sendJson(res, 502, {
          error: rzpData.error?.description || 'Failed to create Razorpay order'
        });
      }

      return sendJson(res, 200, {
        demo: false,
        provider: 'razorpay_direct',
        orderId: rzpData.id,
        amount: rzpData.amount,
        amountInr,
        currency: rzpData.currency || 'INR',
        keyId,
        mode
      });
    }

    // 2. Delegate to Google Apps Script backend (DAN / startupmentor.club Web App)
    const gasRes = await callAppsScript({
      action: 'meeting_create_order',
      meetingType: toDanMeetingType(mode),
      hp_website: '',
      source: 'startupmentor.club'
    });

    if (gasRes && gasRes.success && gasRes.orderId && gasRes.keyId) {
      return sendJson(res, 200, {
        demo: false,
        provider: 'google_apps_script',
        bookingId: gasRes.bookingId || null,
        orderId: gasRes.orderId,
        amount: gasRes.amount || amountPaise,
        amountInr: gasRes.amountInr || amountInr,
        currency: gasRes.currency || 'INR',
        keyId: gasRes.keyId,
        mode
      });
    }

    // 3. Key-only fallback (matches DAN meeting.html resilience if GAS times out)
    return sendJson(res, 200, {
      demo: false,
      provider: 'key_only_fallback',
      orderId: null,
      amount: amountPaise,
      amountInr,
      currency: 'INR',
      keyId: DEFAULT_RAZORPAY_KEY_ID,
      mode
    });
  } catch (err) {
    console.error('create-order error:', err);
    return sendJson(res, 500, { error: err.message || 'Internal server error' });
  }
};
