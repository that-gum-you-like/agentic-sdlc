#!/usr/bin/env node
/**
 * Resolve credentials from a self-hosted VaultWarden via the `bw` CLI,
 * falling back to process.env / .env files.
 *
 * Usage (CLI):
 *   node agents/secrets.mjs get <NAME>
 *
 * Output:
 *   The credential value is written to stdout on success (exit 0).
 *   On failure (not found anywhere) exits 1 with a message on stderr.
 *
 * Values are NEVER logged or written to disk in plain view.
 * Warning messages name the source but never the value.
 *
 * Exported API:
 *   getCredential(name)  →  string|null
 *
 * Spec: CV-REQ-112 (openspec/changes/curriculum-v2-conformance/specs/decisions-2026-11-03.md)
 * Zero npm dependencies.
 */

import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// ---------------------------------------------------------------------------
// Injectable clock — lets tests advance time without sleep.
// ---------------------------------------------------------------------------
let _now = () => Date.now();

/** Override the clock for testing. Pass `() => <timestamp>` to control time. */
export function __setNow(fn) {
  _now = fn;
}

// ---------------------------------------------------------------------------
// Injectable execFile — lets tests stub `bw` without a real CLI.
// ---------------------------------------------------------------------------
let _execFile = (cmd, args, opts) => execFileSync(cmd, args, opts);

/** Override execFile for testing. */
export function __setExecFile(fn) {
  _execFile = fn;
}

// ---------------------------------------------------------------------------
// Session state (in-memory only — never written to disk)
// ---------------------------------------------------------------------------
let _sessionKey = null;
let _sessionExpiresAt = 0;

/** Return the session TTL in seconds. Read at runtime so env changes take effect. */
function ttlSeconds() {
  return parseInt(process.env.BW_SESSION_TTL || '3600', 10);
}

// ---------------------------------------------------------------------------
// env / .env resolution
// ---------------------------------------------------------------------------

/** Candidate .env file paths in priority order. */
function envFilePaths() {
  return [
    join(process.cwd(), '.env'),
    join(homedir(), '.hermes-drain', '.env'),
    join(homedir(), '.hermes', '.env'),
  ].filter(Boolean);
}

/** Escape a string for use in a regex literal. */
function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Resolve a value from process.env first, then from .env files.
 * Caches into process.env on success.
 * @param {string} name
 * @returns {string|null}
 */
function resolveFromEnv(name) {
  const fromEnv = process.env[name];
  if (fromEnv && fromEnv.trim()) return fromEnv.trim();

  for (const filePath of envFilePaths()) {
    try {
      if (!existsSync(filePath)) continue;
      const content = readFileSync(filePath, 'utf8');
      const m = content.match(new RegExp(`^${escapeRegex(name)}=(.+)$`, 'm'));
      if (!m) continue;
      const val = m[1].trim().replace(/^["']|["']$/g, '');
      if (!val) continue;
      // Cache for the rest of this run
      process.env[name] = val;
      return val;
    } catch {
      // unreadable file is not an error
      continue;
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// VaultWarden via `bw` CLI
// ---------------------------------------------------------------------------

/** Run `bw` with optional extra env; returns trimmed stdout or throws. */
function bw(args, extraEnv = {}) {
  const opts = {
    encoding: 'utf8',
    timeout: 15000,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, ...extraEnv },
  };
  return _execFile('bw', args, opts).trim();
}

/** Check whether the `bw` binary exists on PATH. */
function hasBw() {
  try {
    bw(['--version']);
    return true;
  } catch {
    return false;
  }
}

/**
 * `bw unlock` → session key, or null.
 * Requires BW_PASSPHRASE in the environment.
 */
function unlock() {
  if (!process.env.BW_PASSPHRASE) return null;
  try {
    return bw(['unlock', '--passwordenv', 'BW_PASSPHRASE', '--raw']) || null;
  } catch {
    return null;
  }
}

/**
 * Open a fresh VaultWarden session. `bw login --apikey` (BW_CLIENTID /
 * BW_CLIENTSECRET) only authenticates — it does not return a session key —
 * so a logged-out vault is logged in first and then unlocked.
 */
function refreshSession() {
  let key = unlock();
  if (!key && process.env.BW_CLIENTID && process.env.BW_CLIENTSECRET) {
    try { bw(['login', '--apikey']); } catch {
      // already logged in, or bad API key: unlock decides
    }
    key = unlock();
  }
  _sessionKey = key;
  _sessionExpiresAt = key ? _now() + (ttlSeconds() * 1000) : 0;
  return key;
}

/** Return the current session key, refreshing if expired or absent. */
function getSession() {
  if (_sessionKey && _now() < _sessionExpiresAt) return _sessionKey;
  return refreshSession();
}

/**
 * Fetch a credential from VaultWarden by item name. The session key travels
 * in BW_SESSION, never argv: command lines are readable by every local
 * process through `ps`.
 * @param {string} name
 * @returns {string|null}
 */
function getFromVault(name) {
  const session = getSession();
  if (!session) return null;
  try {
    return bw(['get', 'password', name], { BW_SESSION: session }) || null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Exported API
// ---------------------------------------------------------------------------

/**
 * Resolve a credential: try VaultWarden via `bw` CLI, fall back to env/.env.
 *
 * @param {string} name — credential name (e.g. "OPENROUTER_API_KEY")
 * @returns {string|null}
 */
export function getCredential(name) {
  if (!name || !name.trim()) return null;
  name = name.trim();

  // 1. Try VaultWarden via bw CLI
  if (hasBw()) {
    const val = getFromVault(name);
    if (val) {
      console.warn('[secrets] resolved from VaultWarden');
      // Value NEVER included in log output
      return val;
    }
    // VaultWarden was reachable but didn't have the item
    console.warn('[secrets] VaultWarden unavailable for ' + name + ', falling back to env');
  }

  // 2. Fall back to env / .env files
  const val = resolveFromEnv(name);
  if (val) {
    console.warn('[secrets] resolved ' + name + ' from environment');
    return val;
  }

  console.error('[secrets] ' + name + ' not found anywhere');
  return null;
}

// ---------------------------------------------------------------------------
// CLI entry point
// ---------------------------------------------------------------------------
function __isMainModule() {
  return process.argv[1] && resolve(process.argv[1]) === __filename;
}

if (__isMainModule()) {
  const args = process.argv.slice(2);
  if (args[0] !== 'get' || !args[1]) {
    console.error('Usage: node agents/secrets.mjs get <NAME>');
    process.exit(1);
  }

  const val = getCredential(args[1]);
  if (val) {
    process.stdout.write(val + '\n');
  } else {
    process.exit(1);
  }
}
