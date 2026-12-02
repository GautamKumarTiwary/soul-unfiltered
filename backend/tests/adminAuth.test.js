import test from 'node:test';
import assert from 'node:assert/strict';
import { env } from '../src/config/env.js';
import {
  isAdminConfigured,
  signAdminToken,
  verifyAdminPassword,
  verifyAdminToken,
} from '../src/utils/adminAuth.js';

test('adminAuth signs and verifies admin session tokens and rejects tampering', () => {
  const prevPassword = env.adminPassword;
  const prevSecret = env.adminSessionSecret;

  env.adminPassword = 'TestAdminPassword#2026';
  env.adminSessionSecret = '0123456789abcdef0123456789abcdef';

  try {
    assert.equal(isAdminConfigured(), true);
    assert.equal(verifyAdminPassword('TestAdminPassword#2026'), true);
    assert.equal(verifyAdminPassword('wrong-password'), false);

    const { token, expiresAt } = signAdminToken();
    assert.ok(token.includes('.'));
    assert.ok(expiresAt > Date.now());

    const verified = verifyAdminToken(token);
    assert.equal(verified?.role, 'main_admin');

    // Tampered token must fail
    const tampered = `${token.slice(0, -2)}xx`;
    assert.equal(verifyAdminToken(tampered), null);
  } finally {
    env.adminPassword = prevPassword;
    env.adminSessionSecret = prevSecret;
  }
});
