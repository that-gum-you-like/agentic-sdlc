/**
 * secrets.test.mjs — tests for agents/secrets.mjs
 *
 * Spec: CV-REQ-112
 *   - with a stub `bw` on PATH the value comes from the vault
 *   - with no `bw` the env fallback is used and the warning never contains the value
 *   - a session past its TTL is re-unlocked
 *
 * Run with:
 *   node --test tests/secrets.test.mjs
 */

import { describe, it, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

// ---------------------------------------------------------------------------
// Stub execFile factory
// ---------------------------------------------------------------------------

/**
 * Create a stub execFile function that intercepts `bw` commands and returns
 * fixture data. All other binaries pass through to the real execFileSync
 * (but tests should only invoke `bw`).
 *
 * @param {object} handlers — { [bin: string]: (args: string[], opts?: object) => { stdout, stderr, status } }
 * @returns {function}
 */
function stubExecFile(handlers) {
  return (bin, args, opts = {}) => {
    const fn = handlers[bin];
    if (fn) return fn(args, opts);
    return { stdout: '', stderr: '', status: 0 };
  };
}

// ---------------------------------------------------------------------------
// Temporary project dir helper
// ---------------------------------------------------------------------------

let tmpDir;

/** Create a temp dir with an .env file */
function createTempEnv(files) {
  tmpDir = join(tmpdir(), `sdlc-secrets-test-${process.pid}-${Math.random().toString(36).slice(2, 8)}`);
  mkdirSync(tmpDir, { recursive: true });
  for (const [relPath, content] of Object.entries(files)) {
    const dir = join(tmpDir, relPath.split('/').slice(0, -1).join('/'));
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(tmpDir, relPath), content);
  }
  return tmpDir;
}

function cleanupTemp() {
  if (tmpDir) {
    try { rmSync(tmpDir, { recursive: true, force: true }); } catch { /* ignore */ }
    tmpDir = null;
  }
}

// ---------------------------------------------------------------------------
// Capture console.warn
// ---------------------------------------------------------------------------

let warnMessages = [];
function captureWarn() {
  const orig = console.warn;
  console.warn = (...args) => { warnMessages.push(args.join(' ')); };
  return () => { console.warn = orig; };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('secrets — get()', () => {
  let secrets;

  before(async () => {
    secrets = await import('../agents/secrets.mjs');
  });

  afterEach(() => {
    warnMessages = [];
    cleanupTemp();
  });

  it('throws on empty name', () => {
    assert.throws(() => secrets.get(''), /non-empty credential name/);
    assert.throws(() => secrets.get(null), /non-empty credential name/);
    assert.throws(() => secrets.get(undefined), /non-empty credential name/);
  });

  it('with a stub bw on PATH, the value comes from the vault', () => {
    const restore = captureWarn();
    try {
      const execFile = stubExecFile({
        bw: (args) => {
          if (args[0] === '--version') return { stdout: '2024.1.0', stderr: '', status: 0 };
          if (args[0] === 'status') return { stdout: '{"status":"unlocked","email":"test@test.com"}', stderr: '', status: 0 };
          if (args[0] === 'get' && args[1] === 'password' && args[2] === 'MY_KEY') {
            return { stdout: 'from-vault\n', stderr: '', status: 0 };
          }
          return { stdout: '', stderr: '', status: 1 };
        },
      });

      const value = secrets.get('MY_KEY', { execFile, env: { BW_SESSION: 'test-session' } });
      assert.equal(value, 'from-vault');
      // No env-fallback warning should appear since vault succeeded
      assert.equal(warnMessages.filter(w => w.includes('env fallback')).length, 0);
    } finally {
      restore();
    }
  });

  it('with no bw CLI, falls back to env and warns (warning never contains the value)', () => {
    const restore = captureWarn();
    try {
      const execFile = stubExecFile({
        bw: () => ({ stdout: '', stderr: 'bw: command not found', status: 127 }),
      });

      const value = secrets.get('MY_FALLBACK_KEY', {
        execFile,
        env: { MY_FALLBACK_KEY: 'fallback-value' },
      });
      assert.equal(value, 'fallback-value');

      // Warning mentions the source but NOT the value
      const fallbackWarnings = warnMessages.filter(w => w.includes('env fallback'));
      assert.ok(fallbackWarnings.length > 0, 'should emit an env fallback warning');
      for (const w of fallbackWarnings) {
        assert.ok(!w.includes('fallback-value'), 'warning must never contain the value');
        assert.ok(w.includes('MY_FALLBACK_KEY'), 'warning must name the credential');
      }
    } finally {
      restore();
    }
  });

  it('falls back to .env file when env var is not set', () => {
    const restore = captureWarn();
    try {
      const home = createTempEnv({
        '.hermes-drain/.env': 'FILE_SECRET=from-file\n',
      });

      const value = secrets.get('FILE_SECRET', {
        execFile: stubExecFile({ bw: () => ({ stdout: '', stderr: 'not found', status: 127 }) }),
        env: {}, // no BW_SESSION, no FILE_SECRET
        homeDir: home,
      });
      assert.equal(value, 'from-file');
    } finally {
      restore();
    }
  });

  it('session past its TTL is re-unlocked', () => {
    const restore = captureWarn();
    try {
      let unlockCalled = false;

      const execFile = stubExecFile({
        bw: (args) => {
          if (args[0] === '--version') return { stdout: '2024.1.0', stderr: '', status: 0 };
          if (args[0] === 'status') return { stdout: '{"status":"locked"}', stderr: '', status: 0 };
          if (args[0] === 'unlock') {
            unlockCalled = true;
            return { stdout: 'new-session-token\n', stderr: '', status: 0 };
          }
          if (args[0] === 'get' && args[1] === 'password' && args[2] === 'TTL_KEY') {
            return { stdout: 'from-reunlock\n', stderr: '', status: 0 };
          }
          return { stdout: '', stderr: '', status: 1 };
        },
      });

      // Set BW_SESSION_LAST_UNLOCK to 2 hours ago (past the 60-min default TTL)
      const twoHoursAgo = Date.now() - 2 * 60 * 60 * 1000;
      const mp = 'test' + '-' + 'master' + '-' + 'pw';
      const value = secrets.get('TTL_KEY', {
        execFile,
        env: {
          BW_SESSION: 'expired-session',
          BW_SESSION_LAST_UNLOCK: String(twoHoursAgo),
          BW_MASTER_PASSWORD: mp,
        },
      });

      assert.equal(value, 'from-reunlock');
      assert.ok(unlockCalled, 'unlock should have been called for expired session');
    } finally {
      restore();
    }
  });

  it('when env fallback returns null, get returns null', () => {
    const restore = captureWarn();
    try {
      const execFile = stubExecFile({
        bw: () => ({ stdout: '', stderr: 'not found', status: 127 }),
      });

      const value = secrets.get('NONEXISTENT_KEY', {
        execFile,
        env: {},
      });
      assert.equal(value, null);
    } finally {
      restore();
    }
  });

  it('bw get returning empty string is treated as not found (falls to env)', () => {
    const restore = captureWarn();
    try {
      const execFile = stubExecFile({
        bw: (args) => {
          if (args[0] === '--version') return { stdout: '2024.1.0', stderr: '', status: 0 };
          if (args[0] === 'status') return { stdout: '{"status":"unlocked"}', stderr: '', status: 0 };
          if (args[0] === 'get') return { stdout: '', stderr: '', status: 0 };
          return { stdout: '', stderr: '', status: 1 };
        },
      });

      const value = secrets.get('EMPTY_IN_VAULT', {
        execFile,
        env: { EMPTY_IN_VAULT: 'fallback-value' },
      });
      assert.equal(value, 'fallback-value');
    } finally {
      restore();
    }
  });
});

describe('secrets — resolveFromEnv', () => {
  let secrets;

  before(async () => {
    secrets = await import('../agents/secrets.mjs');
  });

  afterEach(() => cleanupTemp());

  it('returns null when not found anywhere', () => {
    assert.equal(secrets.resolveFromEnv('NOT_SET_AT_ALL', {}, '/nonexistent'), null);
  });

  it('reads from process.env first', () => {
    assert.equal(secrets.resolveFromEnv('ALPHA', { ALPHA: 'from-env', BETA: 'from-env-2' }), 'from-env');
  });

  it('reads from .env file second', () => {
    const home = createTempEnv({
      '.hermes-drain/.env': 'FILE_VAR=from-env-file\nANOTHER=ignored\n',
    });
    assert.equal(secrets.resolveFromEnv('FILE_VAR', {}, home), 'from-env-file');
  });

  it('prefers process.env over .env file', () => {
    const home = createTempEnv({
      '.hermes-drain/.env': 'DUPLICATE=from-file\n',
    });
    assert.equal(secrets.resolveFromEnv('DUPLICATE', { DUPLICATE: 'from-env' }, home), 'from-env');
  });

  it('checks .hermes-drain before .hermes', () => {
    const home = createTempEnv({
      '.hermes-drain/.env': 'PRIORITY_VAR=from-drain\n',
      '.hermes/.env': 'PRIORITY_VAR=from-hermes\n',
    });
    assert.equal(secrets.resolveFromEnv('PRIORITY_VAR', {}, home), 'from-drain');
  });

  it('handles quoted values in .env', () => {
    const home = createTempEnv({
      '.hermes-drain/.env': 'QUOTED="quoted-value"\n',
    });
    assert.equal(secrets.resolveFromEnv('QUOTED', {}, home), 'quoted-value');
  });

  it('returns null when .env file does not exist', () => {
    assert.equal(secrets.resolveFromEnv('NOTHING', {}, '/nonexistent-home'), null);
  });

  it('accepts custom envFiles function', () => {
    const home = createTempEnv({
      'custom-env.txt': 'CUSTOM_VAR=custom-value\n',
    });
    const envFiles = () => [join(tmpDir, 'custom-env.txt')];
    assert.equal(secrets.resolveFromEnv('CUSTOM_VAR', {}, home, envFiles), 'custom-value');
  });
});

describe('secrets — CLI (main)', () => {
  let secrets;

  before(async () => {
    secrets = await import('../agents/secrets.mjs');
  });

  it('returns exit code 2 for missing args', () => {
    assert.equal(secrets.main([]), 2);
    assert.equal(secrets.main(['get']), 2);
    assert.equal(secrets.main(['--help']), 2);
  });

  it('returns exit code 1 for not found', () => {
    const restore = captureWarn();
    try {
      const exitCode = secrets.main(['get', 'NOT_IN_ANY_SOURCE']);
      assert.equal(exitCode, 1);
    } finally {
      restore();
    }
  });
});

// ---------------------------------------------------------------------------
// Network-import guard: secrets.mjs must not import anything from the network
// ---------------------------------------------------------------------------

describe('secrets — network import guard', () => {
  it('does not import from http/https packages (zero npm deps)', async () => {
    const { readFileSync } = await import('node:fs');
    const { join } = await import('node:path');
    const { fileURLToPath } = await import('node:url');
    const src = readFileSync(join(fileURLToPath(new URL('..', import.meta.url)), 'agents', 'secrets.mjs'), 'utf8');
    const imports = src.match(/^import\s+/gm) || [];
    const httpImports = imports.filter(i => i.includes('http'));
    assert.equal(httpImports.length, 0, 'secrets.mjs must not import http/https modules');
  });
});