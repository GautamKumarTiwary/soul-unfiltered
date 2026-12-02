import crypto from 'node:crypto';
import { env } from '../config/env.js';

const TOKEN_TTL_MS = 4 * 60 * 60 * 1000; // 4 hours

function getSigningSecret() {
  if (env.adminSessionSecret && env.adminSessionSecret.length >= 16) {
    return env.adminSessionSecret;
  }
  if (env.adminPassword) {
    return crypto.createHash('sha256').update(`soul_admin_session:${env.adminPassword}`).digest('hex');
  }
  return '';
}

export function isAdminConfigured() {
  return Boolean(env.adminPassword && env.adminPassword.length >= 4);
}

export function verifyAdminPassword(candidate) {
  if (!isAdminConfigured() || typeof candidate !== 'string' || !candidate) {
    return false;
  }
  const a = crypto.createHash('sha256').update(candidate).digest();
  const b = crypto.createHash('sha256').update(env.adminPassword).digest();
  return crypto.timingSafeEqual(a, b);
}

export function signAdminToken() {
  const secret = getSigningSecret();
  if (!secret) {
    throw new Error('Admin session secret is not configured.');
  }

  const now = Date.now();
  const payload = {
    role: 'main_admin',
    iat: now,
    exp: now + TOKEN_TTL_MS,
    jti: crypto.randomUUID(),
  };

  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', secret)
    .update(encodedPayload)
    .digest('base64url');

  return {
    token: `${encodedPayload}.${sig}`,
    expiresAt: payload.exp,
  };
}

export function verifyAdminToken(token) {
  const secret = getSigningSecret();
  if (!secret || typeof token !== 'string') return null;

  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(encodedPayload)
    .digest('base64url');

  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8'));
    if (payload?.role !== 'main_admin') return null;
    if (typeof payload.exp !== 'number' || Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}
