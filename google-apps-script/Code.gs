/**
 * startupmentor.club — Google Apps Script Backend
 * Handles Razorpay order creation, HMAC-SHA256 payment verification,
 * Google Sheet logging ("StartupMentor Bookings"), Admin email alerts,
 * and Calendly scheduling event logging.
 */

var MEETING_PRICES = {
  online: 999,
  inperson: 4999
};

var CALENDLY_URL =
  "https://calendly.com/delhiangelnetwork/meeting-with-mr-raushan-kumar-by-delhi-angel-network?hide_event_type_details=1&hide_gdpr_banner=1";

function getProp(key, fallback) {
  return PropertiesService.getScriptProperties().getProperty(key) || fallback || "";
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
    var data = JSON.parse(raw);

    if (data.hp_website) {
      return jsonOut({ success: false, error: "Blocked" });
    }

    if (data.action === "meeting_create_order") {
      return handleMeetingCreateOrder(data);
    }
    if (data.action === "meeting_verify_payment") {
      return handleMeetingVerifyPayment(data);
    }
    if (data.action === "calendly_scheduled") {
      return handleCalendlyScheduled(data);
    }

    return jsonOut({ success: false, error: "Unknown action: " + data.action });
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
    throw new Error("Invalid meetingType: " + meetingType);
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

  if (!paymentId || !orderId || !signature) {
    throw new Error("Missing Razorpay payment verification parameters.");
  }
  if (!verifyRazorpaySignature(orderId, paymentId, signature, secret)) {
    throw new Error("Payment signature verification failed.");
  }

  var cacheKey = "order_" + orderId;
  var cached = PropertiesService.getScriptProperties().getProperty(cacheKey);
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
          "<p><strong>Booking ID:</strong> " + details.bookingId + "</p>" +
          "<p><strong>Mode:</strong> " + modeLabel + "</p>" +
          "<p><strong>Amount:</strong> ₹" + details.amountInr + "</p>" +
          "<p><strong>Payment ID:</strong> " + paymentId + "</p>" +
          "<p><strong>Order ID:</strong> " + orderId + "</p>" +
          "<p><strong>Time:</strong> " + details.submittedOn + "</p>"
      });
    } catch (mailErr) {
      Logger.log("Email error (non-blocking): " + mailErr);
    }
  }

  if (cached) {
    PropertiesService.getScriptProperties().deleteProperty(cacheKey);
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
      data.mode || "online",
      data.paymentId || "",
      data.orderId || "",
      data.eventUri || "",
      data.inviteeUri || ""
    ]
  );
  return jsonOut({ success: true, recorded: true });
}
