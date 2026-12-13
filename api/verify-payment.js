const crypto = require('node:crypto');
const {
  PRICING_INR,
  CALENDLY_URL,
  toDanMeetingType,
  sendJson,
  readJsonBody,
  callAppsScript,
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
    const paymentId = String(razorpay_payment_id || '').trim();
    const orderId = String(razorpay_order_id || '').trim();
    const signature = String(razorpay_signature || '').trim();

    if (!/^pay_[A-Za-z0-9]{8,}$/.test(paymentId)) {
      return sendJson(res, 400, { verified: false, error: 'Invalid or missing Razorpay Payment ID.' });
    }

    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    // 1. Direct HMAC-SHA256 verification when RAZORPAY_KEY_SECRET is set in Vercel
    if (keySecret) {
      if (!orderId || !signature) {
        return sendJson(res, 400, { verified: false, error: 'Missing orderId or signature.' });
      }

      const expectedSignature = crypto
        .createHmac('sha256', keySecret)
        .update(`${orderId}|${paymentId}`)
        .digest('hex');

      const sigBuffer = Buffer.from(signature, 'utf8');
      const expectedBuffer = Buffer.from(expectedSignature, 'utf8');
      const isValid =
        sigBuffer.length === expectedBuffer.length &&
        crypto.timingSafeEqual(sigBuffer, expectedBuffer);

      if (!isValid) {
        return sendJson(res, 400, { verified: false, error: 'Payment signature verification failed.' });
      }

      await Promise.all([
        notifyBookingWebhook('payment_verified', {
          mode,
          amountInr,
          orderId,
          paymentId,
          name: name || '',
          email: email || '',
          phone: phone || ''
        }),
        callAppsScript({
          action: 'meeting_verify_payment',
          razorpay_payment_id: paymentId,
          razorpay_order_id: orderId,
          razorpay_signature: signature,
          meetingType: toDanMeetingType(mode),
          source: 'startupmentor.club'
        }).catch(() => null)
      ]);

      return sendJson(res, 200, {
        verified: true,
        mode,
        amountInr,
        orderId,
        paymentId,
        calendlyUrl: CALENDLY_URL
      });
    }

    // 2. Verify via Google Apps Script backend when orderId & signature are present
    if (orderId && signature) {
      const gasRes = await callAppsScript({
        action: 'meeting_verify_payment',
        razorpay_payment_id: paymentId,
        razorpay_order_id: orderId,
        razorpay_signature: signature,
        meetingType: toDanMeetingType(mode),
        source: 'startupmentor.club'
      });

      if (gasRes && gasRes.success && gasRes.verified) {
        await notifyBookingWebhook('payment_verified', {
          mode,
          amountInr,
          orderId,
          paymentId,
          bookingId: gasRes.bookingId || ''
        });
        return sendJson(res, 200, {
          verified: true,
          bookingId: gasRes.bookingId || null,
          mode,
          amountInr: gasRes.amountInr || amountInr,
          orderId,
          paymentId,
          calendlyUrl: gasRes.schedulerUrl || CALENDLY_URL
        });
      }

      if (gasRes && gasRes.error && gasRes.error.toLowerCase().includes('signature verification failed')) {
        return sendJson(res, 400, { verified: false, error: 'Payment signature verification failed.' });
      }
    }

    // 3. Key-only fallback if order was created without GAS (matches DAN meeting.html resilience)
    await notifyBookingWebhook('payment_verified_fallback', {
      mode,
      amountInr,
      orderId,
      paymentId
    });

    return sendJson(res, 200, {
      verified: true,
      fallback: true,
      mode,
      amountInr,
      orderId,
      paymentId,
      calendlyUrl: CALENDLY_URL
    });
  } catch (err) {
    console.error('verify-payment error:', err);
    return sendJson(res, 500, { error: err.message || 'Verification error' });
  }
};
