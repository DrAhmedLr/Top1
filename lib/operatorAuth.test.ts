import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ADMIN_SESSION_COOKIE,
  ADMIN_SESSION_TTL_SECONDS,
  buildAdminSessionCookie,
  isOperatorUser,
} from './operatorAuth';

test('isOperatorUser grants access to role=operator or TOP1_OPERATOR_EMAILS allowlist', () => {
  assert.equal(isOperatorUser({ role: 'operator', email: 'any@top1.fit' }, ''), true);
  assert.equal(
    isOperatorUser({ role: 'user', email: 'Ops@Top1.Fit' }, 'admin@top1.fit, ops@top1.fit '),
    true
  );
  assert.equal(
    isOperatorUser({ role: 'user', email: 'athlete@top1.fit' }, 'admin@top1.fit'),
    false
  );
  assert.equal(isOperatorUser({ role: null, email: 'athlete@top1.fit' }, undefined), false);
});

test('buildAdminSessionCookie sets HttpOnly, SameSite=Lax, Path=/ and Secure when requested', () => {
  const active = buildAdminSessionCookie('tok_123', true);
  assert.match(active, new RegExp(`^${ADMIN_SESSION_COOKIE}=tok_123;`));
  assert.match(active, /HttpOnly/);
  assert.match(active, /SameSite=Lax/);
  assert.match(active, /Path=\//);
  assert.match(active, new RegExp(`Max-Age=${ADMIN_SESSION_TTL_SECONDS}`));
  assert.match(active, /; Secure$/);

  const cleared = buildAdminSessionCookie(null, false);
  assert.match(cleared, new RegExp(`^${ADMIN_SESSION_COOKIE}=;`));
  assert.match(cleared, /Max-Age=0/);
  assert.doesNotMatch(cleared, /Secure/);
});
