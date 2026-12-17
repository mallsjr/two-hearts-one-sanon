/**
 * Google Apps Script backend for the Robenson & Merline RSVP form.
 *
 * Setup:
 * 1. Create a Google Sheet with two tabs named "Invitees" and "RSVPs".
 * 2. Invitees tab row 1 headers:
 *      Guest Name | Max Guests | Party Members
 *    - Guest Name: Primary guest name (e.g. "Jane Doe")
 *    - Max Guests: Total seats allowed for this invitation (e.g. 2)
 *    - Party Members (optional): Comma-separated names (e.g. "Jane Doe, John Doe").
 *      Any listed member can look up the invitation. Leave blank for an unnamed +1.
 * 3. RSVPs tab row 1 headers:
 *      Guest Key | Invited Guest | Submitted By | Email | Phone | Attending | All Attending | Attendee Count | Attendee Names | Notes | Updated At
 * 4. In Google Sheets, open Extensions -> Apps Script, paste this file,
 *    and replace SHARED_SECRET below with a long random string.
 * 5. Deploy -> New deployment -> Web app:
 *      - Execute as: Me
 *      - Who has access: Anyone
 * 6. Copy the Web App URL into RSVP_SHEET_URL and the secret into RSVP_SHEET_SECRET
 *    (locally in .dev.vars, and in Cloudflare Workers Settings -> Variables and Secrets).
 */

const INVITEES_SHEET_NAME = "Invitees";
const RSVPS_SHEET_NAME = "RSVPs";
const SHARED_SECRET = "REPLACE_WITH_YOUR_RANDOM_SECRET";

function doPost(e) {
  try {
    const payload = JSON.parse((e && e.postData && e.postData.contents) || "{}");

    if (!payload.secret || payload.secret !== SHARED_SECRET) {
      return jsonResponse({ ok: false, error: "Unauthorized" });
    }

    if (payload.action === "lookup") {
      return jsonResponse(handleLookup(payload.name || ""));
    }

    if (payload.action === "submit") {
      return jsonResponse(handleSubmit(payload));
    }

    return jsonResponse({ ok: false, error: "Unknown action" });
  } catch (err) {
    return jsonResponse({ ok: false, error: err && err.message ? err.message : "Server error" });
  }
}

function handleLookup(rawName) {
  const query = normalizeName(rawName);
  if (!query) {
    return { ok: true, found: false };
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const inviteesSheet = ss.getSheetByName(INVITEES_SHEET_NAME);
  if (!inviteesSheet) {
    throw new Error('Missing "' + INVITEES_SHEET_NAME + '" sheet tab.');
  }

  const invitee = findInvitee(inviteesSheet, query);
  if (!invitee) {
    return { ok: true, found: false };
  }

  const rsvpsSheet = ss.getSheetByName(RSVPS_SHEET_NAME);
  const existingRsvp = rsvpsSheet ? findExistingRsvp(rsvpsSheet, invitee.key) : null;

  return {
    ok: true,
    found: true,
    guest: {
      key: invitee.key,
      guestName: invitee.guestName,
      maxGuests: invitee.maxGuests,
      partyMembers: invitee.partyMembers,
      existingRsvp: existingRsvp,
    },
  };
}

function handleSubmit(payload) {
  const guestKey = String(payload.guestKey || "").trim();
  if (!guestKey) {
    return { ok: false, error: "Missing guest identifier." };
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const inviteesSheet = ss.getSheetByName(INVITEES_SHEET_NAME);
  const rsvpsSheet = ss.getSheetByName(RSVPS_SHEET_NAME);

  if (!inviteesSheet || !rsvpsSheet) {
    throw new Error('Missing "' + INVITEES_SHEET_NAME + '" or "' + RSVPS_SHEET_NAME + '" sheet tab.');
  }

  const invitee = findInviteeByKey(inviteesSheet, guestKey);
  if (!invitee) {
    return { ok: false, error: "Invitation not found on guest list." };
  }

  const attending = Boolean(payload.attending);
  const requestedNames = Array.isArray(payload.attendeeNames)
    ? payload.attendeeNames.map(function (n) { return String(n || "").trim(); }).filter(Boolean)
    : [];

  if (attending) {
    if (requestedNames.length < 1) {
      return { ok: false, error: "Please enter at least one attending guest name." };
    }
    if (requestedNames.length > invitee.maxGuests) {
      return {
        ok: false,
        error: "This invitation is limited to " + invitee.maxGuests + " guest(s).",
      };
    }
  }

  const allAttendingValue = !attending
    ? "No"
    : invitee.maxGuests <= 1
      ? "Yes"
      : payload.allAttending
        ? "Yes"
        : "No";

  const rowValues = [
    invitee.key,
    invitee.guestName,
    String(payload.submittedName || "").trim(),
    String(payload.email || "").trim(),
    String(payload.phone || "").trim(),
    attending ? "Yes" : "No",
    allAttendingValue,
    attending ? requestedNames.length : 0,
    attending ? requestedNames.join(", ") : "",
    String(payload.notes || "").trim(),
    new Date().toISOString(),
  ];

  const existingRowIndex = findExistingRsvpRowIndex(rsvpsSheet, invitee.key);
  const updated = existingRowIndex !== -1;

  if (updated) {
    rsvpsSheet.getRange(existingRowIndex, 1, 1, rowValues.length).setValues([rowValues]);
  } else {
    rsvpsSheet.appendRow(rowValues);
  }

  return {
    ok: true,
    updated: updated,
    guestName: invitee.guestName,
    attendeeCount: attending ? requestedNames.length : 0,
  };
}

function findInvitee(sheet, normalizedQuery) {
  const rows = sheet.getDataRange().getValues();
  for (var i = 1; i < rows.length; i += 1) {
    const parsed = parseInviteeRow(rows[i]);
    if (!parsed) continue;

    if (normalizeName(parsed.guestName) === normalizedQuery) {
      return parsed;
    }

    for (var j = 0; j < parsed.partyMembers.length; j += 1) {
      if (normalizeName(parsed.partyMembers[j]) === normalizedQuery) {
        return parsed;
      }
    }
  }
  return null;
}

function findInviteeByKey(sheet, guestKey) {
  const rows = sheet.getDataRange().getValues();
  for (var i = 1; i < rows.length; i += 1) {
    const parsed = parseInviteeRow(rows[i]);
    if (parsed && parsed.key === guestKey) {
      return parsed;
    }
  }
  return null;
}

function parseInviteeRow(row) {
  const guestName = String(row[0] || "").trim();
  if (!guestName) return null;

  const rawMax = Number(row[1]);
  const maxGuests = Number.isInteger(rawMax) && rawMax >= 1 ? rawMax : 1;

  const rawMembers = String(row[2] || "").trim();
  const partyMembers = rawMembers
    ? rawMembers.split(",").map(function (name) { return name.trim(); }).filter(Boolean)
    : [];

  return {
    key: normalizeName(guestName),
    guestName: guestName,
    maxGuests: maxGuests,
    partyMembers: partyMembers,
  };
}

function findExistingRsvpRowIndex(sheet, guestKey) {
  const rows = sheet.getDataRange().getValues();
  for (var i = 1; i < rows.length; i += 1) {
    if (String(rows[i][0] || "").trim() === guestKey) {
      return i + 1;
    }
  }
  return -1;
}

function findExistingRsvp(sheet, guestKey) {
  const rowIndex = findExistingRsvpRowIndex(sheet, guestKey);
  if (rowIndex === -1) return null;

  const row = sheet.getRange(rowIndex, 1, 1, 11).getValues()[0];
  const attendeeNamesRaw = String(row[8] || "").trim();

  return {
    submittedName: String(row[2] || "").trim(),
    email: String(row[3] || "").trim(),
    phone: String(row[4] || "").trim(),
    attending: String(row[5] || "").trim().toLowerCase() === "yes",
    allAttending: String(row[6] || "").trim().toLowerCase() === "yes",
    attendeeCount: Number(row[7]) || 0,
    attendeeNames: attendeeNamesRaw
      ? attendeeNamesRaw.split(",").map(function (name) { return name.trim(); }).filter(Boolean)
      : [],
    notes: String(row[9] || "").trim(),
    updatedAt: String(row[10] || "").trim(),
  };
}

function normalizeName(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function jsonResponse(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}
