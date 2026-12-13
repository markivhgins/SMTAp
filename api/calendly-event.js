const { sendJson, readJsonBody, callAppsScript, notifyBookingWebhook } = require('./_lib/config');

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
    const eventPayload = {
      mode: body.mode || 'online',
      paymentId: body.paymentId || '',
      orderId: body.orderId || '',
      eventUri: body.eventUri || '',
      inviteeUri: body.inviteeUri || ''
    };

    await Promise.all([
      notifyBookingWebhook('calendly_scheduled', eventPayload),
      callAppsScript({
        action: 'calendly_scheduled',
        source: 'startupmentor.club',
        ...eventPayload
      }).catch(() => null)
    ]);

    return sendJson(res, 200, { ok: true, recorded: true });
  } catch (err) {
    console.error('calendly-event error:', err);
    return sendJson(res, 500, { error: err.message || 'Failed to record event' });
  }
};
