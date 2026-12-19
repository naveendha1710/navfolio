interface Env {
  SHEETS_WEBHOOK_URL?: string; // Google Apps Script Web App URL for logging leads
  CONTACT_TO_EMAIL?: string;
  TURNSTILE_SECRET_KEY?: string;
  WEBHOOK_SECRET?: string;
}

interface ContactEventContext {
  request: Request;
  env: Env;
  waitUntil?: (promise: Promise<unknown>) => void;
}

const ALLOWED_ORIGINS = new Set([
  'https://navfolio.pages.dev',
  'http://localhost:5173',
  'http://localhost:8788',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:8788',
]);

const PREVIEW_ORIGIN_REGEX = /^https:\/\/[a-z0-9-]{1,63}\.navfolio\.pages\.dev$/;
const STRICT_EMAIL_REGEX =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

const IP_COOLDOWN_SECONDS = 60;
const EMAIL_COOLDOWN_SECONDS = 600;
const MAX_EMAIL_LENGTH = 254;

function isAllowedOrigin(origin: string | null): origin is string {
  if (!origin) return false;
  return ALLOWED_ORIGINS.has(origin) || PREVIEW_ORIGIN_REGEX.test(origin);
}

function buildCorsHeaders(origin: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    Vary: 'Origin',
  };
  if (isAllowedOrigin(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }
  return headers;
}

function jsonResponse(
  payload: Record<string, unknown>,
  status: number,
  corsHeaders: Record<string, string>
): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  });
}

function validateSingleEmail(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_EMAIL_LENGTH) return null;
  if (/[\s,;<>\\"'`]/.test(trimmed)) return null;
  const [localPart] = trimmed.split('@');
  if (!localPart || localPart.length > 64 || localPart.includes('..')) return null;
  if (!STRICT_EMAIL_REGEX.test(trimmed)) return null;
  return trimmed;
}

async function sha256Hex(value: string): Promise<string> {
  const data = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

function getDefaultCache(): Cache | undefined {
  if (typeof caches === 'undefined') return undefined;
  return (caches as unknown as { default?: Cache }).default;
}

async function isRateLimited(ipKey: string, emailKey: string): Promise<boolean> {
  const cache = getDefaultCache();
  if (!cache) return false;
  const [ipHit, emailHit] = await Promise.all([
    cache.match(ipKey),
    cache.match(emailKey),
  ]);
  return Boolean(ipHit || emailHit);
}

async function recordRateLimit(ipKey: string, emailKey: string): Promise<void> {
  const cache = getDefaultCache();
  if (!cache) return;
  await Promise.all([
    cache.put(
      ipKey,
      new Response('1', {
        headers: { 'Cache-Control': `public, max-age=${IP_COOLDOWN_SECONDS}` },
      })
    ),
    cache.put(
      emailKey,
      new Response('1', {
        headers: { 'Cache-Control': `public, max-age=${EMAIL_COOLDOWN_SECONDS}` },
      })
    ),
  ]);
}

async function verifyTurnstile(
  secretKey: string,
  token: string,
  remoteIp: string
): Promise<boolean> {
  try {
    const form = new URLSearchParams({
      secret: secretKey,
      response: token,
    });
    if (remoteIp && remoteIp !== 'unknown') {
      form.set('remoteip', remoteIp);
    }
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
    });
    if (!res.ok) return false;
    const data = (await res.json().catch(() => null)) as { success?: boolean } | null;
    return data?.success === true;
  } catch {
    return false;
  }
}

export const onRequestOptions = async (context: ContactEventContext) => {
  const origin = context.request.headers.get('Origin');
  if (!isAllowedOrigin(origin)) {
    return new Response(null, { status: 403 });
  }
  return new Response(null, {
    status: 204,
    headers: buildCorsHeaders(origin),
  });
};

export const onRequestPost = async (context: ContactEventContext) => {
  const { request, env } = context;
  const origin = request.headers.get('Origin');
  const corsHeaders = buildCorsHeaders(origin);

  if (!isAllowedOrigin(origin)) {
    return jsonResponse({ success: false, error: 'Forbidden origin.' }, 403, corsHeaders);
  }

  let rawEmail: unknown = '';
  let gotcha: unknown = '';
  let turnstileToken: unknown = '';

  try {
    const contentType = request.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return jsonResponse({ success: false, error: 'Invalid request payload.' }, 400, corsHeaders);
      }
      rawEmail = body.email;
      gotcha = body._gotcha;
      turnstileToken = body.turnstileToken;
    } else if (
      contentType.includes('application/x-www-form-urlencoded') ||
      contentType.includes('multipart/form-data')
    ) {
      const formData = await request.formData();
      rawEmail = formData.get('email') ?? '';
      gotcha = formData.get('_gotcha') ?? '';
      turnstileToken = formData.get('turnstileToken') ?? '';
    } else {
      return jsonResponse({ success: false, error: 'Unsupported content type.' }, 415, corsHeaders);
    }
  } catch {
    return jsonResponse({ success: false, error: 'Invalid request payload.' }, 400, corsHeaders);
  }

  // Silently discard honeypot triggers without calling external webhooks
  if (typeof gotcha === 'string' && gotcha.trim().length > 0) {
    return jsonResponse(
      { success: true, message: 'Thank you! Your message has been received.' },
      200,
      corsHeaders
    );
  }

  const trimmedEmail = validateSingleEmail(rawEmail);
  if (!trimmedEmail) {
    return jsonResponse(
      { success: false, error: 'Please enter a valid email address.' },
      400,
      corsHeaders
    );
  }

  const clientIp =
    request.headers.get('CF-Connecting-IP') ||
    request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
    'unknown';

  const [ipHash, emailHash] = await Promise.all([
    sha256Hex(clientIp),
    sha256Hex(trimmedEmail.toLowerCase()),
  ]);
  const ipCacheKey = `https://rate-limit.internal/ip/${ipHash}`;
  const emailCacheKey = `https://rate-limit.internal/email/${emailHash}`;

  if (await isRateLimited(ipCacheKey, emailCacheKey)) {
    return jsonResponse(
      { success: false, error: 'Too many requests. Please wait a minute before trying again.' },
      429,
      corsHeaders
    );
  }

  if (env.TURNSTILE_SECRET_KEY) {
    const token = typeof turnstileToken === 'string' ? turnstileToken.trim() : '';
    if (!token || !(await verifyTurnstile(env.TURNSTILE_SECRET_KEY, token, clientIp))) {
      return jsonResponse(
        { success: false, error: 'Security verification failed. Please refresh and try again.' },
        403,
        corsHeaders
      );
    }
  }

  await recordRateLimit(ipCacheKey, emailCacheKey);

  const sheetsWebhookUrl = env.SHEETS_WEBHOOK_URL;
  if (sheetsWebhookUrl) {
    try {
      await logToSheets(sheetsWebhookUrl, trimmedEmail, env.WEBHOOK_SECRET);
    } catch (sheetErr: unknown) {
      const msg = sheetErr instanceof Error ? sheetErr.message : String(sheetErr);
      console.warn('[Sheets Log Warning]', msg);
    }
  }

  return jsonResponse(
    {
      success: true,
      message: 'Thank you! Your message has been received.',
    },
    200,
    corsHeaders
  );
};

/**
 * Sends a GET request with hardcoded metadata and the validated email to the Google Apps Script webhook.
 */
async function logToSheets(
  webhookUrl: string,
  email: string,
  webhookSecret?: string
): Promise<void> {
  const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19) + ' UTC';

  const params = new URLSearchParams({
    timestamp,
    email,
    mailSent: 'Yes',
    mailContent: 'Portfolio Lead Submission',
    mailLink: `mailto:${email}`,
  });

  if (webhookSecret) {
    params.set('secret', webhookSecret);
  }

  const cleanWebhookUrl = webhookUrl.trim();
  const targetUrl = cleanWebhookUrl.includes('?')
    ? `${cleanWebhookUrl}&${params.toString()}`
    : `${cleanWebhookUrl}?${params.toString()}`;

  try {
    const res = await fetch(targetUrl, {
      method: 'GET',
      redirect: 'follow',
    });

    if (res.status >= 200 && res.status < 300) {
      console.log('[Sheets Logging Success] Successfully logged lead to Google Sheets');
    } else {
      const bodyText = await res.text().catch(() => '');
      console.error(`[Sheets Logging Failed] HTTP Status ${res.status}: ${bodyText}`);
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('[Sheets Logging Exception] Failed to send request to Google Apps Script:', msg);
  }
}
