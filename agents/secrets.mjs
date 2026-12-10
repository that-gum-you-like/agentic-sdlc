#!/usr/bin/env node
/**
 * agents/secrets.mjs — resolve a credential from VaultWarden via `bw` CLI,
 * falling back to env/.env resolution.
 *
 * Usage:
 *   node agents/secrets.mjs get <NAME>
 *
 * Exports:
 *   get(name, opts)        — resolve a credential (vault → env → .env)
 *   resolveFromEnv(name)   — env-only resolution (for callers that skip the vault)
 *   DEFAULT_TTL_MS         — default session TTL (60 min)
 *   defaultEnvFiles(home)  — .env file paths checked for fallback
 *
 * Spec: CV-REQ-112 (openspec/changes/curriculum-v2-conformance/specs/decisions-2026-11-03.md)
 * Values are never logged or written to disk. Warnings name the source, never the value.
 * Zero npm dependencies.
 */

import { existsSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';

const __filename = fileURLToPath(import.meta.url);

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** Default session TTL (60 minutes). A session older than this is re-unlocked. */
export const DEFAULT_TTL_MS = 60 * 60 * 1000;

/**
 * Default .env file paths checked for fallback resolution.
 * @param {string} home
 * @returns {string[]}
 */
export function defaultEnvFiles(home) {
  return [
    join(home, '.hermes-drain', '.env'),
    join(home, '.hermes', '.env'),
  ];
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** @param {string} str */
function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// ---------------------------------------------------------------------------
// Default execFile wrapper
// ---------------------------------------------------------------------------

/**
 * Wrapper around execFileSync that never throws.
 * Returns { stdout, stderr, status } on both success and failure.
 *
 * @param {string} bin
 * @param {string[]} args
 * @param {object} [spawnOpts]
 * @returns {{ stdout: string, stderr: string, status: number }}
 */
function defaultExecFile(bin, args, spawnOpts = {}) {
  try {
    const stdout = execFileSync(bin, args, {
      encoding: 'utf8',
      ...spawnOpts,
    });
    return { stdout, stderr: '', status: 0 };
  } catch (err) {
    return {
      stdout: (err.stdout && err.stdout.toString()) || '',
      stderr: (err.stderr && err.stderr.toString()) || '',
      status: err.status !== undefined && err.status !== null ? err.status : 1,
    };
  }
}

// ---------------------------------------------------------------------------
// Env / .env resolution (fallback)
// ---------------------------------------------------------------------------

/**
 * Resolve a credential from env/.env only (skip the vault).
 *
 * @param {string} name
 * @param {object} [env]
 * @param {string} [home]
 * @param {function} [envFiles]
 * @returns {string|null}
 */
export function resolveFromEnv(name, env = process.env, home = homedir(), envFiles) {
  // 1. Check process.env directly
  const fromEnv = env[name];
  if (fromEnv && typeof fromEnv === 'string' && fromEnv.trim()) {
    return fromEnv.trim();
  }

  // 2. Check .env files
  const files = typeof envFiles === 'function' ? envFiles(home) : defaultEnvFiles(home);
  const re = new RegExp(`^${escapeRegex(name)}=(.+)$`, 'm');

  for (const filePath of files) {
    try {
      if (!existsSync(filePath)) continue;
      const content = readFileSync(filePath, 'utf8');
      const m = content.match(re);
      if (!m) continue;
      const value = m[1].trim().replace(/^["']|["']$/g, '');
      if (!value) continue;
      return value;
    } catch {
      continue; // unreadable file = not configured, not an error
    }
  }

  return null;
}

// ---------------------------------------------------------------------------
// VaultWarden (bw CLI)
// ---------------------------------------------------------------------------

/**
 * Try to fetch a credential from VaultWarden via the `bw` CLI.
 *
 * @param {string} name
 * @param {object} env
 * @param {function} execFn
 * @param {number} ttlMs
 * @param {string} home
 * @param {boolean} [shouldCacheSession] — if true, cache session in process.env
 * @returns {string|null}
 */
function tryBwGet(name, env, execFn, ttlMs, home, shouldCacheSession) {
  // Check bw is on PATH
  const versionResult = execFn('bw', ['--version']);
  if (versionResult.status !== 0) {
    console.warn(`[secrets] bw CLI not found — falling back to env for ${name}`);
    return null;
  }

  // Get or refresh session
  const session = resolveBwSession(env, execFn, ttlMs, home, shouldCacheSession);
  if (!session) {
    console.warn(`[secrets] no bw session available — falling back to env for ${name}`);
    return null;
  }

  // Fetch the credential
  const result = execFn('bw', ['get', 'password', name, '--session', session]);
  const value = (result.stdout || '').trim();
  if (value) return value;

  return null;
}

/**
 * Resolve an active bw session, unlocking if necessary.
 *
 * @param {object} env
 * @param {function} execFn
 * @param {number} ttlMs
 * @param {string} home
 * @param {boolean} [shouldCacheSession]
 * @returns {string|null}
 */
function resolveBwSession(env, execFn, ttlMs, home, shouldCacheSession) {
  let currentSession = env.BW_SESSION || '';

  // Try loading session from file (BW_SESSION_FILE)
  if (!currentSession && env.BW_SESSION_FILE) {
    try {
      currentSession = readFileSync(env.BW_SESSION_FILE, 'utf8').trim();
    } catch {
      // ignore — file may not exist yet
    }
  }

  // Check if the existing session is still valid
  if (currentSession) {
    const statusResult = execFn('bw', ['status', '--session', currentSession]);
    try {
      const parsed = JSON.parse(statusResult.stdout || '{}');
      if (parsed.status === 'unlocked' && isSessionFresh(env, ttlMs)) {
        return currentSession;
      }
    } catch {
      // Unparseable status output — treat as expired, re-unlock below
    }
  }

  // Session is missing, expired, or locked — need to unlock
  const masterPassword = env.BW_MASTER_PASSWORD;
  if (!masterPassword) {
    return null;
  }

  try {
    // `bw unlock --raw` outputs the session key to stdout
    const unlockResult = execFn('bw', ['unlock', '--raw'], { input: masterPassword + '\n' });
    const newSession = (unlockResult.stdout || '').trim();
    if (newSession) {
      // Cache the session so subsequent calls in the same process reuse it
      if (shouldCacheSession) {
        process.env.BW_SESSION = newSession;
      }
      return newSession;
    }
  } catch {
    // Unlock failed — fall through
  }

  return null;
}

/**
 * Heuristic freshness check: if we have a last-unlock timestamp in env, verify
 * it's within the TTL window. Without a timestamp, assume fresh (let `bw status`
 * be the authority).
 *
 * @param {object} env
 * @param {number} ttlMs
 * @returns {boolean}
 */
function isSessionFresh(env, ttlMs) {
  const ts = env.BW_SESSION_LAST_UNLOCK;
  if (!ts) return true; // no timestamp — defer to bw status
  const elapsed = Date.now() - Number(ts);
  return elapsed < ttlMs;
}

// ---------------------------------------------------------------------------
// Core
// ---------------------------------------------------------------------------

/**
 * Resolve a credential by name.
 *
 * Tries VaultWarden via `bw` CLI first. Falls back to env var resolution
 * (process.env, then .env files under ~/.hermes/ or ~/.hermes-drain/).
 *
 * @param {string} name — credential name (e.g. "OPENROUTER_API_KEY")
 * @param {object} [opts]
 * @param {function} [opts.execFile] — alternative execFile(bin, args, opts) → { stdout: string, stderr?: string, status?: number }
 *   The default wrapper catches errors from execFileSync and returns a result object instead of throwing.
 * @param {object} [opts.env] — alternative process.env (for tests)
 * @param {number} [opts.ttlMs] — session TTL in ms (default 60 min)
 * @param {string} [opts.homeDir] — home directory for .env files
 * @param {function} [opts.envFiles] — function(home) → string[] of .env file paths
 * @returns {string|null} the credential value, or null if not found anywhere
 */
export function get(name, opts = {}) {
  if (!name || typeof name !== 'string') {
    throw new Error('secrets.get requires a non-empty credential name');
  }

  const env = opts.env || process.env;
  const execFn = opts.execFile || defaultExecFile;
  const ttlMs = opts.ttlMs ?? DEFAULT_TTL_MS;
  const home = opts.homeDir || homedir();
  const shouldCacheSession = !opts.env; // cache only when using real process.env

  // 1. Try VaultWarden via bw CLI
  try {
    const value = tryBwGet(name, env, execFn, ttlMs, home, shouldCacheSession);
    if (value !== null) return value;
  } catch {
    // Fall through to env fallback
  }

  // 2. Fallback: env resolution (process.env then .env files)
  const fallback = resolveFromEnv(name, env, home, opts.envFiles);
  if (fallback !== null) {
    console.warn(`[secrets] using ${name} from env fallback`);
  }
  return fallback;
}

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

/**
 * CLI entry point.
 *
 * @param {string[]} argv
 * @returns {number} exit code
 */
export function main(argv) {
  if (argv.length < 2 || argv[0] !== 'get') {
    console.error('usage: secrets.mjs get <NAME>');
    console.error('');
    console.error('Resolve a credential from VaultWarden via bw CLI, falling back to env/.env.');
    return 2;
  }

  const name = argv[1];
  const value = get(name);
  if (value === null) {
    console.error(`[secrets] ${name} not found — checked vault, env, and .env files`);
    return 1;
  }

  // Print the value to stdout for shell consumption.
  // Callers pipe this into env or a file — the value itself is never logged.
  process.stdout.write(value + '\n');
  return 0;
}

const __isMainModule = process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1]);
if (__isMainModule) {
  process.exit(main(process.argv.slice(2)));
}