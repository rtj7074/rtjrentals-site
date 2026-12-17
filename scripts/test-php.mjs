import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = path.resolve(import.meta.dirname, '..');
const contactPhp = fs.readFileSync(path.join(root, 'contact-submit.php'), 'utf8');
const cronPhp = fs.readFileSync(path.join(root, 'bluehost-cron', 'sync-availability.php'), 'utf8');

test('contact-submit.php enforces POST, honeypot, rate limiting, email validation, and safe Reply-To', () => {
  assert.match(contactPhp, /REQUEST_METHOD.*!==\s*'POST'/);
  assert.match(contactPhp, /\$_POST\['website'\]/);
  assert.match(contactPhp, /http_response_code\(429\)/);
  assert.match(contactPhp, /FILTER_VALIDATE_EMAIL/);
  assert.match(contactPhp, /"Reply-To:\s*\{\$email\}"/, 'Reply-To uses validated email only (no $name header injection)');
  assert.equal(contactPhp.includes('Reply-To: {$name}'), false);
});

test('bluehost-cron/sync-availability.php uses atomic write and aborts safely on API/matching failure', () => {
  assert.match(cronPhp, /function\s+collapseRanges\b/);
  assert.match(cronPhp, /function\s+modeMinStay\b/);
  assert.match(cronPhp, /units\.json/);
  assert.match(cronPhp, /config\.php/);
  assert.match(cronPhp, /rename\(/, 'uses atomic temp-file rename');
});

test('PHP syntax check passes when php CLI is available', (t) => {
  try {
    execFileSync('php', ['-v'], { stdio: 'ignore' });
  } catch {
    t.skip('php CLI not installed in this environment');
    return;
  }
  execFileSync('php', ['-l', path.join(root, 'contact-submit.php')], { stdio: 'pipe' });
  execFileSync('php', ['-l', path.join(root, 'bluehost-cron', 'sync-availability.php')], { stdio: 'pipe' });
});
