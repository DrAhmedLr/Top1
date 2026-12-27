import test from 'node:test';
import assert from 'node:assert/strict';
import { appShellContentSecurityPolicy, contentSecurityPolicy } from './securityHeaders';

test('production CSP allows nonce-bearing scripts without unsafe script execution or supabase', () => {
  const csp = contentSecurityPolicy('test-nonce');
  assert.match(csp, /script-src 'self' 'nonce-test-nonce' 'strict-dynamic'/);
  assert.doesNotMatch(csp, /unsafe-eval/);
  assert.doesNotMatch(csp, /supabase\.co/);
  assert.match(csp, /object-src 'none'/);
  assert.throws(() => contentSecurityPolicy("bad'nonce"));
});

test('app-shell CSP validates nonce without unsafe-eval, wasm-unsafe-eval, or legacy supabase connect-src', () => {
  const csp = appShellContentSecurityPolicy('shell-nonce-1');
  assert.match(csp, /script-src 'self' 'nonce-shell-nonce-1' 'strict-dynamic'/);
  assert.doesNotMatch(csp, /unsafe-eval/);
  assert.doesNotMatch(csp, /supabase\.co/);
  assert.match(csp, /worker-src 'self' blob:/);
  assert.match(csp, /frame-ancestors 'none'/);
  assert.throws(() => appShellContentSecurityPolicy('bad;nonce'));
});
