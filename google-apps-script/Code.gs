/**
 * startupmentor.club — Google Apps Script Backend
 * Handles Razorpay order creation, HMAC-SHA256 payment verification,
 * Google Sheet logging ("StartupMentor Bookings"), Admin email alerts,
 * Calendly scheduling event logging, and CacheService rate limiting.
 */

var MEETING_PRICES = {
  online: 999,
  inperson: 4999
};

var CALENDLY_URL =
  "https://calendly.com/delhiangelnetwork/meeting-with-mr-raushan-kumar-by-delhi-angel-network?hide_event_type_details=1&hide_gdpr_banner=1";

var RATE_LIMIT_EXEMPT_ACTIONS = {
  meeting_verify_payment: true
};

function getProp(key, fallback) {
  return PropertiesService.getScriptProperties().getProperty(key) || fallback || "";
}

function sanitizeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function clampPayloadStrings(data) {
  if (!data || typeof data !== "object") return;
  for (var key in data) {
    if (Object.prototype.hasOwnProperty.call(data, key) && typeof data[key] === "string") {
      if (data[key].length > 500) {
        data[key] = data[key].substring(0, 500);
      }
    }
  }
}

function enforceSafetyAndRateLimit(data) {
  if (!data || typeof data !== "object") {
    throw new Error("Invalid request payload.");
  }
  if (data.hp_website && String(data.hp_website).trim() !== "") {
    throw new Error("Blocked automated request.");
  }
  clampPayloadStrings(data);

  var action = String(data.action || "default").trim();
  if (RATE_LIMIT_EXEMPT_ACTIONS[action]) {
    return;
  }

  var cache = CacheService.getScriptCache();
  var bucket = "rl_" + action + "_" + Math.floor(Date.now() / 60000);
  var hits = Number(cache.get(bucket) || "0") + 1;
  cache.put(bucket, String(hits), 120);

  var maxPerMinute = action === "meeting_create_order" ? 30 : 40;
  if (hits > maxPerMinute) {
    throw new Error("Too many requests. Please wait a minute and try again.");
  }
}

function getMasterSpreadsheet() {
  var ssId = getProp("SPREADSHEET_ID", "");
  if (ssId) {
    return SpreadsheetApp.openById(ssId);
  }
  return SpreadsheetApp.getActiveSpreadsheet();
}

function appendToSheetSafe(sheetName, headers, rowData) {
  try {
    var ss = getMasterSpreadsheet();
    if (!ss) return;
    var sheet = ss.getSheetByName(sheetName);
    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
      sheet.appendRow(headers);
      sheet.getRange(1, 1, 1, headers.length)
        .setFontWeight("bold")
        .setBackground("#5B21E6")
        .setFontColor("#ffffff");
      try { sheet.setFrozenRows(1); } catch (e) {}
    }
    sheet.appendRow(rowData);
  } catch (err) {
    Logger.log("Spreadsheet append error: " + err);
  }
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return jsonOut({ ok: true, service: "startupmentor.club backend" });
}

function doOptions() {
  return jsonOut({ ok: true });
}

function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : "{}";
    if (raw.length > 32768) {
      return jsonOut({ success: false, error: "Payload too large." });
    }
    var data = JSON.parse(raw);

    enforceSafetyAndRateLimit(data);

    if (data.action === "meeting_create_order") {
      return handleMeetingCreateOrder(data);
    }
    if (data.action === "meeting_verify_payment") {
      return handleMeetingVerifyPayment(data);
    }
    if (data.action === "calendly_scheduled") {
      return handleCalendlyScheduled(data);
    }
    if (data.action === "contact_submit") {
      return handleContactSubmit(data);
    }

    return jsonOut({ success: false, error: "Unknown action: " + sanitizeHtml(data.action) });
  } catch (err) {
    return jsonOut({ success: false, error: err.toString() });
  }
}

function generateBookingId() {
  var props = PropertiesService.getScriptProperties();
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var count = Number(props.getProperty("COUNTER_SMC_MTG") || "100") + 1;
    props.setProperty("COUNTER_SMC_MTG", String(count));
    return "SMC-MTG-" + count;
  } finally {
    lock.releaseLock();
  }
}

function createRazorpayOrder(amountInPaise, receiptId) {
  var keyId = getProp("RAZORPAY_KEY_ID");
  var keySecret = getProp("RAZORPAY_KEY_SECRET");
  if (!keyId || !keySecret) {
    throw new Error("RAZORPAY_KEY_ID or RAZORPAY_KEY_SECRET is missing in Script Properties.");
  }

  var auth = Utilities.base64Encode(keyId + ":" + keySecret);
  var res = UrlFetchApp.fetch("https://api.razorpay.com/v1/orders", {
    method: "post",
    contentType: "application/json",
    headers: { Authorization: "Basic " + auth },
    payload: JSON.stringify({
      amount: amountInPaise,
      currency: "INR",
      receipt: receiptId,
      notes: { source: "startupmentor.club", mentor: "Raushan Kumar" }
    }),
    muteHttpExceptions: true
  });

  var code = res.getResponseCode();
  var body = JSON.parse(res.getContentText());
  if (code < 200 || code >= 300 || !body.id) {
    throw new Error("Razorpay order creation failed (" + code + "): " + res.getContentText());
  }
  return body.id;
}

function verifyRazorpaySignature(orderId, paymentId, signature, secret) {
  var mac = Utilities.computeHmacSha256Signature(orderId + "|" + paymentId, secret);
  var expected = mac.map(function (b) {
    var hex = (b < 0 ? b + 256 : b).toString(16);
    return hex.length === 1 ? "0" + hex : hex;
  }).join("");
  return expected.toLowerCase() === String(signature).toLowerCase();
}

function handleMeetingCreateOrder(data) {
  var meetingType = (data.meetingType || "online").toString().toLowerCase().trim();
  if (!MEETING_PRICES.hasOwnProperty(meetingType)) {
    throw new Error("Invalid meetingType: " + sanitizeHtml(meetingType));
  }

  var amountInr = MEETING_PRICES[meetingType];
  var amountInPaise = amountInr * 100;
  var bookingId = generateBookingId();
  var orderId = createRazorpayOrder(amountInPaise, bookingId);
  var submittedOn = Utilities.formatDate(new Date(), "GMT+5:30", "yyyy-MM-dd HH:mm:ss 'IST'");

  PropertiesService.getScriptProperties().setProperty("order_" + orderId, JSON.stringify({
    bookingId: bookingId,
    meetingType: meetingType,
    amountInr: amountInr,
    orderId: orderId,
    submittedOn: submittedOn
  }));

  return jsonOut({
    success: true,
    bookingId: bookingId,
    orderId: orderId,
    amount: amountInPaise,
    amountInr: amountInr,
    currency: "INR",
    keyId: getProp("RAZORPAY_KEY_ID"),
    meetingType: meetingType
  });
}

function handleMeetingVerifyPayment(data) {
  var paymentId = String(data.razorpay_payment_id || "").trim();
  var orderId = String(data.razorpay_order_id || "").trim();
  var signature = String(data.razorpay_signature || "").trim();
  var secret = getProp("RAZORPAY_KEY_SECRET");

  if (!/^pay_[A-Za-z0-9]{8,}$/.test(paymentId) || !orderId || !signature) {
    throw new Error("Missing or invalid Razorpay payment verification parameters.");
  }
  if (!verifyRazorpaySignature(orderId, paymentId, signature, secret)) {
    throw new Error("Payment signature verification failed.");
  }

  var props = PropertiesService.getScriptProperties();
  var replayKey = "verified_" + paymentId;
  var alreadyVerified = props.getProperty(replayKey);
  if (alreadyVerified) {
    var existing = JSON.parse(alreadyVerified);
    return jsonOut({
      success: true,
      verified: true,
      duplicate: true,
      bookingId: existing.bookingId,
      meetingType: existing.meetingType,
      amountInr: existing.amountInr,
      paymentId: paymentId,
      schedulerUrl: CALENDLY_URL
    });
  }

  var cacheKey = "order_" + orderId;
  var cached = props.getProperty(cacheKey);
  var details = cached ? JSON.parse(cached) : {
    bookingId: "SMC-MTG-VERIFIED",
    meetingType: (data.meetingType || "online").toString().toLowerCase().trim(),
    amountInr: data.meetingType === "inperson" ? 4999 : 999,
    submittedOn: Utilities.formatDate(new Date(), "GMT+5:30", "yyyy-MM-dd HH:mm:ss 'IST'")
  };

  var modeLabel = details.meetingType === "inperson"
    ? "In-Person Meeting (Delhi NCR)"
    : "Online Meeting (Video Call)";

  appendToSheetSafe(
    "StartupMentor Bookings",
    ["Submitted On", "Booking ID", "Meeting Mode", "Amount (₹)", "Payment ID", "Order ID", "Status"],
    [details.submittedOn, details.bookingId, modeLabel, details.amountInr, paymentId, orderId, "Paid & Verified"]
  );

  var adminEmail = getProp("ADMIN_EMAIL", "contactdelhiangelnetwork@gmail.com");
  if (adminEmail) {
    try {
      MailApp.sendEmail({
        to: adminEmail,
        subject: "[startupmentor.club] New Paid 1:1 Session (" + modeLabel + ") | ₹" + details.amountInr,
        htmlBody:
          "<h3>New Verified 1:1 Mentorship Booking</h3>" +
          "<p><strong>Booking ID:</strong> " + sanitizeHtml(details.bookingId) + "</p>" +
          "<p><strong>Mode:</strong> " + sanitizeHtml(modeLabel) + "</p>" +
          "<p><strong>Amount:</strong> ₹" + details.amountInr + "</p>" +
          "<p><strong>Payment ID:</strong> " + sanitizeHtml(paymentId) + "</p>" +
          "<p><strong>Order ID:</strong> " + sanitizeHtml(orderId) + "</p>" +
          "<p><strong>Time:</strong> " + sanitizeHtml(details.submittedOn) + "</p>"
      });
    } catch (mailErr) {
      Logger.log("Email error (non-blocking): " + mailErr);
    }
  }

  props.setProperty(replayKey, JSON.stringify({
    bookingId: details.bookingId,
    meetingType: details.meetingType,
    amountInr: details.amountInr
  }));

  if (cached) {
    props.deleteProperty(cacheKey);
  }

  return jsonOut({
    success: true,
    verified: true,
    bookingId: details.bookingId,
    meetingType: details.meetingType,
    amountInr: details.amountInr,
    paymentId: paymentId,
    schedulerUrl: CALENDLY_URL
  });
}

function handleCalendlyScheduled(data) {
  var loggedOn = Utilities.formatDate(new Date(), "GMT+5:30", "yyyy-MM-dd HH:mm:ss 'IST'");
  appendToSheetSafe(
    "StartupMentor Calendly Events",
    ["Logged On", "Mode", "Payment ID", "Order ID", "Calendly Event URI", "Invitee URI"],
    [
      loggedOn,
      String(data.mode || "online").substring(0, 30),
      String(data.paymentId || "").substring(0, 80),
      String(data.orderId || "").substring(0, 80),
      String(data.eventUri || "").substring(0, 300),
      String(data.inviteeUri || "").substring(0, 300)
    ]
  );
  return jsonOut({ success: true, recorded: true });
}

function handleContactSubmit(data) {
  var name = String(data.name || "").trim();
  var email = String(data.email || "").trim();
  var topic = String(data.topic || "General Support").trim();
  var message = String(data.message || "").trim();

  if (!name || !email || !message) {
    throw new Error("Please fill in your name, email, and message.");
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Please enter a valid email address.");
  }

  var submittedOn = Utilities.formatDate(new Date(), "GMT+5:30", "yyyy-MM-dd HH:mm:ss 'IST'");
  var inquiryId = "SMC-INQ-" + Math.floor(100000 + Math.random() * 900000);

  appendToSheetSafe(
    "StartupMentor Contacts",
    ["Submitted On", "Inquiry ID", "Name", "Email", "Topic", "Message", "Status"],
    [submittedOn, inquiryId, name, email, topic, message, "New"]
  );

  var adminEmail = getProp("ADMIN_EMAIL", "contactdelhiangelnetwork@gmail.com");
  if (adminEmail) {
    try {
      MailApp.sendEmail({
        to: adminEmail,
        replyTo: email,
        subject: "[Startup Mentor Club] New Inquiry (" + topic + ") — " + name,
        htmlBody:
          "<h3>New Contact Form Inquiry</h3>" +
          "<p><strong>Inquiry ID:</strong> " + sanitizeHtml(inquiryId) + "</p>" +
          "<p><strong>Name:</strong> " + sanitizeHtml(name) + "</p>" +
          "<p><strong>Email:</strong> " + sanitizeHtml(email) + "</p>" +
          "<p><strong>Topic:</strong> " + sanitizeHtml(topic) + "</p>" +
          "<p><strong>Message:</strong><br>" + sanitizeHtml(message).replace(/\n/g, "<br>") + "</p>" +
          "<p><strong>Submitted On:</strong> " + sanitizeHtml(submittedOn) + "</p>"
      });
    } catch (mailErr) {
      Logger.log("Contact admin email error: " + mailErr);
    }
  }

  try {
    MailApp.sendEmail({
      to: email,
      replyTo: "Info@startupmentor.club",
      subject: "We received your message — Startup Mentor Club (" + inquiryId + ")",
      htmlBody:
        "<p>Hi " + sanitizeHtml(name) + ",</p>" +
        "<p>Thank you for contacting <strong>Startup Mentor Club</strong> regarding <strong>" + sanitizeHtml(topic) + "</strong>.</p>" +
        "<p>Your inquiry ID is <strong>" + sanitizeHtml(inquiryId) + "</strong>. Our team will get back to you within 1 business day.</p>" +
        "<p>Warm regards,<br><strong>Startup Mentor Club</strong><br>Operated by PUNPUN Services LLP.<br>Info@startupmentor.club</p>"
    });
  } catch (userMailErr) {
    Logger.log("Contact user confirmation email error: " + userMailErr);
  }

  return jsonOut({
    success: true,
    inquiryId: inquiryId
  });
}
