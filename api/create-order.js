const { PRICING_INR, sendJson, readJsonBody } = require('./_lib/config');

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    return sendJson(res, 200, { ok: true });
  }

  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Method not allowed' });
  }

  try {
    const body = await readJsonBody(req);
    const mode = body.mode === 'irl' ? 'irl' : body.mode === 'online' ? 'online' : null;
    if (!mode) {
      return sendJson(res, 400, { error: 'Invalid session mode. Expected "online" or "irl".' });
    }

    const amountInr = PRICING_INR[mode];
    const amountPaise = amountInr * 100;
    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!keyId || !keySecret) {
      return sendJson(res, 200, {
        demo: true,
        orderId: `demo_order_${Date.now()}`,
        amount: amountPaise,
        amountInr,
        currency: 'INR',
        keyId: null,
        mode,
        message: 'Razorpay environment variables are not configured on this deployment.'
      });
    }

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
      orderId: rzpData.id,
      amount: rzpData.amount,
      amountInr,
      currency: rzpData.currency || 'INR',
      keyId,
      mode
    });
  } catch (err) {
    console.error('create-order error:', err);
    return sendJson(res, 500, { error: err.message || 'Internal server error' });
  }
};
