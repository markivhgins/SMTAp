const crypto = require('node:crypto');
const {
  PRICING_INR,
  CALENDLY_URL,
  sendJson,
  readJsonBody,
  notifyBookingWebhook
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

  try {
    const body = await readJsonBody(req);
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      mode: rawMode,
      name,
      email,
      phone
    } = body;

    const mode = rawMode === 'irl' ? 'irl' : 'online';
    const amountInr = PRICING_INR[mode];
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!keySecret) {
      return sendJson(res, 503, { error: 'Payment verification secret is not configured on the server.' });
    }

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return sendJson(res, 400, { error: 'Missing Razorpay verification fields.' });
    }

    const expectedSignature = crypto
      .createHmac('sha256', keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    const sigBuffer = Buffer.from(String(razorpay_signature), 'utf8');
    const expectedBuffer = Buffer.from(expectedSignature, 'utf8');
    const isValid =
      sigBuffer.length === expectedBuffer.length &&
      crypto.timingSafeEqual(sigBuffer, expectedBuffer);

    if (!isValid) {
      return sendJson(res, 400, { verified: false, error: 'Invalid payment signature.' });
    }

    await notifyBookingWebhook('payment_verified', {
      mode,
      amountInr,
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      name: name || '',
      email: email || '',
      phone: phone || ''
    });

    return sendJson(res, 200, {
      verified: true,
      mode,
      amountInr,
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      calendlyUrl: CALENDLY_URL
    });
  } catch (err) {
    console.error('verify-payment error:', err);
    return sendJson(res, 500, { error: err.message || 'Verification error' });
  }
};
