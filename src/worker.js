// Password-protects the whole site. This Worker runs before every request
// (pages, images, CSS, JS) because wrangler.jsonc sets run_worker_first, and
// only hands the request to the static files in public/ once the visitor has
// entered the password. The password lives in the SITE_PASSWORD secret, never
// in this repository.
//
// Visitors enter the password each visit: the unlock cookie is a session
// cookie (cleared when the browser closes) and is also refused by the server
// once it is older than SESSION_MAX_AGE_SECONDS.

const COOKIE_NAME = "rm_unlocked";
const UNLOCK_PATH = "/__unlock";
const RSVP_LOOKUP_PATH = "/api/rsvp/lookup";
const RSVP_SUBMIT_PATH = "/api/rsvp/submit";
const SESSION_MAX_AGE_SECONDS = 2 * 60 * 60;

export default {
  fetch(request, env) {
    return handleRequest(request, env);
  },
};

async function handleRequest(request, env) {
  const password = (env.SITE_PASSWORD || "").trim().toLowerCase();

  if (!password) {
    return new Response("This site is not available right now.", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }

  const url = new URL(request.url);

  if (url.pathname === UNLOCK_PATH && request.method === "POST") {
    return handleUnlock(request, password);
  }

  if (url.pathname === RSVP_LOOKUP_PATH || url.pathname === RSVP_SUBMIT_PATH) {
    if (request.method !== "POST") {
      return jsonResponse({ ok: false, error: "Method not allowed." }, 405);
    }

    if (!(await hasValidSession(request, password))) {
      return jsonResponse(
        {
          ok: false,
          error: "Your session expired. Please refresh the page and re-enter the site password.",
        },
        401,
      );
    }

    if (url.pathname === RSVP_LOOKUP_PATH) {
      return handleRsvpLookup(request, env);
    }

    return handleRsvpSubmit(request, env);
  }

  if (await hasValidSession(request, password)) {
    const response = await env.ASSETS.fetch(request);
    const privateResponse = new Response(response.body, response);
    privateResponse.headers.set("Cache-Control", "private, no-store");
    privateResponse.headers.set("X-Robots-Tag", "noindex, nofollow");
    return privateResponse;
  }

  const returnTo = url.pathname === UNLOCK_PATH ? "/" : url.pathname + url.search;
  return passwordPage({ returnTo, showError: false });
}

async function handleUnlock(request, password) {
  let submitted = "";
  let returnTo = "/";

  try {
    const form = await request.formData();
    submitted = String(form.get("password") || "").trim().toLowerCase();
    returnTo = safeReturnPath(String(form.get("returnTo") || "/"));
  } catch {
    // Treat an unreadable submission as a wrong password.
  }

  if (!timingSafeEqual(submitted, password)) {
    return passwordPage({ returnTo, showError: true });
  }

  const issuedAt = Math.floor(Date.now() / 1000);
  const token = `${issuedAt}.${await sign(String(issuedAt), password)}`;

  return new Response(null, {
    status: 303,
    headers: {
      Location: returnTo,
      "Set-Cookie": `${COOKIE_NAME}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax`,
      "Cache-Control": "no-store",
    },
  });
}

async function hasValidSession(request, password) {
  const token = readCookie(request.headers.get("Cookie") || "", COOKIE_NAME);
  if (!token) return false;

  const [issuedAtText, signature] = token.split(".");
  const issuedAt = Number(issuedAtText);
  if (!Number.isInteger(issuedAt) || !signature) return false;

  const age = Math.floor(Date.now() / 1000) - issuedAt;
  if (age < 0 || age > SESSION_MAX_AGE_SECONDS) return false;

  return timingSafeEqual(signature, await sign(issuedAtText, password));
}

async function sign(message, secret) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(message));
  return [...new Uint8Array(signature)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let i = 0; i < a.length; i += 1) {
    difference |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return difference === 0;
}

function readCookie(header, name) {
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return rest.join("=");
  }
  return "";
}

// Only allow redirects back to a path on this site.
function safeReturnPath(path) {
  if (!path.startsWith("/") || path.startsWith("//") || path.startsWith("/\\")) return "/";
  if (path.startsWith(UNLOCK_PATH)) return "/";
  return path;
}

function escapeHtml(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function handleRsvpLookup(request, env) {
  const body = await readJsonBody(request);
  if (!body) {
    return jsonResponse({ ok: false, error: "Invalid request body." }, 400);
  }

  const name = String(body.name || "").trim();
  const email = String(body.email || "").trim();
  const phone = String(body.phone || "").trim();

  if (!name) {
    return jsonResponse({ ok: false, error: "Please enter your full name." }, 400);
  }
  if (!isValidEmail(email)) {
    return jsonResponse({ ok: false, error: "Please enter a valid email address." }, 400);
  }
  if (!isValidPhone(phone)) {
    return jsonResponse({ ok: false, error: "Please enter a valid phone number." }, 400);
  }

  const result = await callSheetBackend(env, {
    action: "lookup",
    name,
  });

  if (!result.ok) {
    return jsonResponse({ ok: false, error: result.error }, result.status);
  }

  return jsonResponse(result.data, 200);
}

async function handleRsvpSubmit(request, env) {
  const body = await readJsonBody(request);
  if (!body) {
    return jsonResponse({ ok: false, error: "Invalid request body." }, 400);
  }

  const guestKey = String(body.guestKey || "").trim();
  const submittedName = String(body.submittedName || "").trim();
  const email = String(body.email || "").trim();
  const phone = String(body.phone || "").trim();
  const attending = Boolean(body.attending);
  const allAttending = Boolean(body.allAttending);
  const notes = String(body.notes || "").trim().slice(0, 1000);
  const attendeeNames = Array.isArray(body.attendeeNames)
    ? body.attendeeNames.map((entry) => String(entry || "").trim()).filter(Boolean).slice(0, 20)
    : [];

  if (!guestKey || !submittedName) {
    return jsonResponse({ ok: false, error: "Please look up your invitation first." }, 400);
  }
  if (!isValidEmail(email)) {
    return jsonResponse({ ok: false, error: "Please enter a valid email address." }, 400);
  }
  if (!isValidPhone(phone)) {
    return jsonResponse({ ok: false, error: "Please enter a valid phone number." }, 400);
  }
  if (attending && attendeeNames.length === 0) {
    return jsonResponse(
      { ok: false, error: "Please list the name of at least one attending guest." },
      400,
    );
  }

  const result = await callSheetBackend(env, {
    action: "submit",
    guestKey,
    submittedName,
    email,
    phone,
    attending,
    allAttending,
    attendeeNames: attending ? attendeeNames : [],
    notes,
  });

  if (!result.ok) {
    return jsonResponse({ ok: false, error: result.error }, result.status);
  }

  if (!result.data.ok) {
    return jsonResponse({ ok: false, error: result.data.error || "Unable to save RSVP." }, 400);
  }

  return jsonResponse(result.data, 200);
}

async function callSheetBackend(env, payload) {
  const sheetUrl = (env.RSVP_SHEET_URL || "").trim();
  const sheetSecret = (env.RSVP_SHEET_SECRET || "").trim();

  if (!sheetUrl || !sheetSecret) {
    return {
      ok: false,
      status: 503,
      error: "RSVP service is not configured yet. Please try again later.",
    };
  }

  try {
    const response = await fetch(sheetUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ ...payload, secret: sheetSecret }),
      redirect: "follow",
    });

    const text = await response.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      return {
        ok: false,
        status: 502,
        error: "Unable to read response from the RSVP sheet. Check the Apps Script deployment.",
      };
    }

    if (!response.ok) {
      return {
        ok: false,
        status: 502,
        error: data.error || "The RSVP sheet returned an error.",
      };
    }

    if (data && data.ok === false && data.error === "Unauthorized") {
      return {
        ok: false,
        status: 502,
        error: "RSVP sheet authorization failed.",
      };
    }

    return { ok: true, status: 200, data };
  } catch {
    return {
      ok: false,
      status: 502,
      error: "Could not reach the RSVP sheet right now. Please try again in a moment.",
    };
  }
}

async function readJsonBody(request) {
  try {
    const parsed = await request.json();
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidPhone(phone) {
  return phone.replace(/\D/g, "").length >= 7;
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}

function passwordPage({ returnTo, showError }) {
  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="theme-color" content="#1d302f">
    <meta name="robots" content="noindex, nofollow">
    <title>Welcome — R &amp; M</title>
    <style>
      :root {
        color-scheme: dark;
        --ink: #eee9db;
        --muted: #bac3b7;
        --paper: #1d302f;
        --card: #263c3a;
        --accent: #ddc88e;
        --error: #f0b4a4;
        --serif: "Iowan Old Style", "Baskerville", "Palatino Linotype", "Book Antiqua", Georgia, serif;
        --sans: "Avenir Next", Avenir, "Segoe UI", sans-serif;
      }
      * { box-sizing: border-box; }
      body {
        display: grid;
        min-height: 100vh;
        margin: 0;
        padding: 24px;
        place-items: center;
        background: var(--paper);
        color: var(--ink);
        font-family: var(--sans);
        -webkit-font-smoothing: antialiased;
      }
      main {
        width: 100%;
        max-width: 420px;
        padding: 48px 36px;
        border: 1px solid rgba(221, 200, 142, 0.24);
        background: var(--card);
        text-align: center;
      }
      .mark {
        margin: 0 0 28px;
        color: var(--accent);
        font-family: var(--serif);
        font-size: 15px;
        letter-spacing: 0.12em;
      }
      .eyebrow {
        margin: 0 0 14px;
        color: var(--muted);
        font-size: 12px;
        letter-spacing: 0.18em;
        text-transform: uppercase;
      }
      h1 {
        margin: 0 0 16px;
        font-family: var(--serif);
        font-size: clamp(34px, 9vw, 44px);
        font-weight: 400;
        letter-spacing: -0.03em;
        line-height: 1.1;
      }
      h1 span { color: var(--accent); font-style: italic; }
      p.copy {
        margin: 0 0 28px;
        color: var(--muted);
        line-height: 1.6;
      }
      label {
        display: block;
        margin-bottom: 8px;
        color: var(--muted);
        font-size: 13px;
        text-align: left;
      }
      input {
        width: 100%;
        padding: 14px 16px;
        border: 1px solid rgba(238, 233, 219, 0.25);
        border-radius: 0;
        background: var(--paper);
        color: var(--ink);
        font: inherit;
        font-size: 16px;
      }
      input:focus-visible,
      button:focus-visible {
        outline: 2px solid var(--accent);
        outline-offset: 2px;
      }
      button {
        width: 100%;
        margin-top: 16px;
        padding: 14px 16px;
        border: 0;
        background: var(--accent);
        color: var(--paper);
        cursor: pointer;
        font: inherit;
        font-weight: 600;
        letter-spacing: 0.06em;
      }
      .error {
        margin: 12px 0 0;
        color: var(--error);
        font-size: 14px;
        text-align: left;
      }
    </style>
  </head>
  <body>
    <main>
      <p class="mark" aria-hidden="true">R &amp; M</p>
      <p class="eyebrow">Welcome</p>
      <h1>Robenson <span>&amp;</span> Merline</h1>
      <p class="copy">Please enter the password from your invitation to continue.</p>
      <form method="post" action="${UNLOCK_PATH}">
        <input type="hidden" name="returnTo" value="${escapeHtml(returnTo)}">
        <label for="password">Password</label>
        <input
          id="password"
          name="password"
          type="password"
          autocomplete="current-password"
          autocapitalize="none"
          autocorrect="off"
          spellcheck="false"
          required
          autofocus
          ${showError ? 'aria-invalid="true" aria-describedby="password-error"' : ""}
        >
        ${showError ? '<p class="error" id="password-error" role="alert">That password didn\'t match. Please check your invitation and try again.</p>' : ""}
        <button type="submit">Enter</button>
      </form>
    </main>
  </body>
</html>`;

  return new Response(html, {
    status: 401,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
