#!/usr/bin/env node
/**
 * LingoPro Self-Healing Watchdog (runs every 2 min as user `ubuntu` via cron + flock).
 * - Monitors local app health, public Cloudflare Tunnel health, Upstash Redis & Supabase latency,
 *   lingopro.service RAM/restarts, host memory/disk/load, and recent journalctl error spikes.
 * - Auto-restarts lingopro.service or cloudflared.service within strict cooldowns (never loops).
 * - Differentiates local crash vs VN-to-international upstream congestion (alerts without false restarts).
 *
 * Usage:
 *   node deploy/watchdog/lingopro-watchdog.mjs
 *   node deploy/watchdog/lingopro-watchdog.mjs --status
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const HOME = os.homedir();
const STATE_DIR = process.env.WATCHDOG_STATE_DIR || path.join(HOME, '.local', 'state', 'lingopro-watchdog');
const CONFIG_FILE = process.env.WATCHDOG_CONFIG_FILE || path.join(HOME, '.config', 'lingopro', 'watchdog.env');
const APP_ENV_FILE = process.env.WATCHDOG_APP_ENV_FILE || path.join(HOME, 'Vocab', '.env.local');
const STATUS_FILE = path.join(STATE_DIR, 'status.json');
const STATE_FILE = path.join(STATE_DIR, 'state.json');
const METRICS_FILE = path.join(STATE_DIR, 'metrics.jsonl');
const LOG_FILE = path.join(STATE_DIR, 'watchdog.log');

function parseEnvFile(filePath, target) {
  if (!fs.existsSync(filePath)) return;
  for (const rawLine of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#') || !line.includes('=')) continue;
    const eqIdx = line.indexOf('=');
    const key = line.slice(0, eqIdx).trim().replace(/^export\s+/, '');
    let val = line.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (key) target[key] = val;
  }
}

function loadConfig() {
  const cfg = {};
  parseEnvFile(path.join(path.dirname(APP_ENV_FILE), '.env.production'), cfg);
  parseEnvFile(APP_ENV_FILE, cfg);
  parseEnvFile(CONFIG_FILE, cfg);
  return {
    localUrl: cfg.WATCHDOG_LOCAL_URL || 'http://127.0.0.1:3000/api/health',
    publicUrl: cfg.WATCHDOG_PUBLIC_URL || 'https://lingopro.online/api/health',
    upstashUrl: (cfg.UPSTASH_REDIS_REST_URL || '').replace(/\/$/, ''),
    upstashToken: cfg.UPSTASH_REDIS_REST_TOKEN || '',
    supabaseUrl: (cfg.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, ''),
    supabaseAnonKey: cfg.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
    telegramToken: cfg.ALERT_TELEGRAM_BOT_TOKEN || cfg.TELEGRAM_BOT_TOKEN || '',
    telegramChatId: cfg.ALERT_TELEGRAM_CHAT_ID || cfg.ADMIN_TELEGRAM_CHAT_ID || '',
    memMbThreshold: Number(cfg.WATCHDOG_MEM_MB_THRESHOLD || 1800),
    upstreamMsThreshold: Number(cfg.WATCHDOG_UPSTREAM_MS_THRESHOLD || 1500),
    diskPctThreshold: Number(cfg.WATCHDOG_DISK_PCT_THRESHOLD || 85),
    memAvailMbThreshold: Number(cfg.WATCHDOG_MEM_AVAIL_MB_THRESHOLD || 500),
  };
}

function readJsonSafe(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

function writeJsonSecure(filePath, data) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + '\n', { mode: 0o600 });
}

function appendLineBounded(filePath, line, maxTrigger, keepLines) {
  fs.appendFileSync(filePath, line + '\n', { mode: 0o600 });
  const lines = fs.readFileSync(filePath, 'utf8').split('\n').filter(Boolean);
  if (lines.length > maxTrigger) {
    fs.writeFileSync(filePath, lines.slice(-keepLines).join('\n') + '\n', { mode: 0o600 });
  }
}

function printStatusAndExit() {
  const status = readJsonSafe(STATUS_FILE, null);
  if (!status) {
    console.log('Watchdog chua co du lieu. Hay chay `node ~/lingopro-watchdog/lingopro-watchdog.mjs` truoc.');
    process.exit(0);
  }
  let maxRedis24h = 0;
  let maxSupa24h = 0;
  let samples24h = 0;
  let fail24h = 0;
  if (fs.existsSync(METRICS_FILE)) {
    const cutoff = Date.now() - 24 * 60 * 60_000;
    for (const raw of fs.readFileSync(METRICS_FILE, 'utf8').split('\n')) {
      if (!raw) continue;
      try {
        const m = JSON.parse(raw);
        const ts = new Date(m.ts).getTime();
        if (ts >= cutoff) {
          samples24h += 1;
          if (typeof m.redisMs === 'number' && m.redisMs > maxRedis24h) maxRedis24h = m.redisMs;
          if (typeof m.supabaseMs === 'number' && m.supabaseMs > maxSupa24h) maxSupa24h = m.supabaseMs;
          if (!m.localOk || !m.publicOk) fail24h += 1;
        }
      } catch {
        // ignore malformed metric line
      }
    }
  }

  console.log('=== LINGOPRO WATCHDOG STATUS ===');
  console.log(`Cap nhat:   ${status.ts}`);
  console.log(`Trang thai: ${status.overall}`);
  console.log(`Service:    active=${status.service?.active} pid=${status.service?.mainPid} restarts=${status.service?.nRestarts} appRAM=${status.service?.appMemMB ?? '?'} MB`);
  console.log(`Probes:     local=${status.localOk ? 'OK' : 'FAIL'} (${status.localMs}ms) | public=${status.publicOk ? 'OK' : 'FAIL'} (${status.publicMs}ms)`);
  console.log(`Upstream:   Upstash=${status.redisOk ? 'OK' : 'FAIL'} (${status.redisMs}ms) | Supabase=${status.supabaseOk ? 'OK' : 'FAIL'} (${status.supabaseMs}ms)`);
  const driftText = typeof status.clockDriftSec === 'number' ? ` | clockDrift=${status.clockDriftSec}s` : '';
  console.log(`Host:       memAvail=${status.system?.memAvailMB ?? '?'} MB | disk=${status.system?.diskPct ?? '?'}% | load1m=${status.system?.load1m ?? '?'}${driftText}`);
  console.log(`5m errors:  ${JSON.stringify(status.journalErrors || {})}`);
  console.log(`24h stats:  samples=${samples24h} downSamples=${fail24h} maxRedis=${maxRedis24h}ms maxSupabase=${maxSupa24h}ms`);
  if (Array.isArray(status.recentActions) && status.recentActions.length > 0) {
    console.log('Auto-heal gan day:', status.recentActions.join(' | '));
  }
  process.exit(0);
}

if (process.argv.includes('--status')) {
  printStatusAndExit();
}

async function probeUrl(url, init = {}, timeoutMs = 4000, acceptStatus = (s) => s >= 200 && s < 300) {
  const t0 = Date.now();
  try {
    const res = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs), cache: 'no-store' });
    const bodyText = await res.text().catch(() => '');
    return {
      ok: acceptStatus(res.status),
      status: res.status,
      ms: Date.now() - t0,
      dateHeader: res.headers.get('date') || null,
      bodyText,
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      ms: Date.now() - t0,
      error: err instanceof Error ? err.name : 'FetchError',
    };
  }
}

function getServiceStatus() {
  try {
    const out = execFileSync(
      'systemctl',
      ['show', 'lingopro.service', '-p', 'ActiveState,SubState,MainPID,MemoryCurrent,NRestarts'],
      { encoding: 'utf8', timeout: 3000 },
    );
    const kv = {};
    for (const line of out.split('\n')) {
      const idx = line.indexOf('=');
      if (idx > 0) kv[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
    }
    const memBytes = Number(kv.MemoryCurrent);
    return {
      active: kv.ActiveState === 'active' && kv.SubState === 'running',
      activeState: kv.ActiveState || 'unknown',
      subState: kv.SubState || 'unknown',
      mainPid: Number(kv.MainPID) || 0,
      appMemMB: Number.isFinite(memBytes) && memBytes > 0 ? Math.round(memBytes / 1048576) : null,
      nRestarts: Number(kv.NRestarts) || 0,
    };
  } catch {
    return { active: false, activeState: 'unknown', subState: 'unknown', mainPid: 0, appMemMB: null, nRestarts: 0 };
  }
}

function getSystemMetrics() {
  let memAvailMB = null;
  let memTotalMB = null;
  try {
    const meminfo = fs.readFileSync('/proc/meminfo', 'utf8');
    const totalMatch = meminfo.match(/^MemTotal:\s+(\d+)\s+kB/m);
    const availMatch = meminfo.match(/^MemAvailable:\s+(\d+)\s+kB/m);
    if (totalMatch) memTotalMB = Math.round(Number(totalMatch[1]) / 1024);
    if (availMatch) memAvailMB = Math.round(Number(availMatch[1]) / 1024);
  } catch {
    // ignore
  }

  let load1m = null;
  try {
    load1m = Number(fs.readFileSync('/proc/loadavg', 'utf8').trim().split(/\s+/)[0]);
  } catch {
    // ignore
  }

  let diskPct = null;
  try {
    const dfOut = execFileSync('df', ['-P', '/'], { encoding: 'utf8', timeout: 3000 });
    const lines = dfOut.trim().split('\n');
    if (lines.length >= 2) {
      const parts = lines[1].trim().split(/\s+/);
      const pct = parseInt((parts[4] || '').replace('%', ''), 10);
      if (Number.isFinite(pct)) diskPct = pct;
    }
  } catch {
    // ignore
  }

  return { memTotalMB, memAvailMB, load1m, diskPct };
}

function getRecentJournalErrors() {
  const counts = {
    timeout: 0,
    storeUnavailable: 0,
    providerAuthError: 0,
    api500: 0,
    fcmError: 0,
    translateFail: 0,
  };
  try {
    const out = execFileSync(
      'journalctl',
      ['-u', 'lingopro.service', '--since', '5 minutes ago', '--no-pager', '-o', 'cat'],
      { encoding: 'utf8', timeout: 4000, maxBuffer: 2 * 1024 * 1024 },
    );
    for (const line of out.split('\n')) {
      if (!line) continue;
      if (line.includes('Error [TimeoutError]')) counts.timeout += 1;
      if (line.includes('store_unavailable')) counts.storeUnavailable += 1;
      if (line.includes('provider_auth_error')) counts.providerAuthError += 1;
      if (line.includes('[API Error] Status 500')) counts.api500 += 1;
      if (line.includes('[FCM] Multicast error') || line.includes('[FCM] Firebase error')) counts.fcmError += 1;
      if (line.includes('All translation fallbacks failed')) counts.translateFail += 1;
    }
  } catch {
    // non-fatal if journalctl unavailable
  }
  return counts;
}

async function sendTelegram(cfg, text) {
  if (!cfg.telegramToken || !cfg.telegramChatId) return false;
  try {
    const res = await fetch(`https://api.telegram.org/bot${cfg.telegramToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: cfg.telegramChatId,
        text,
        disable_web_page_preview: true,
      }),
      signal: AbortSignal.timeout(8000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  fs.mkdirSync(STATE_DIR, { recursive: true, mode: 0o700 });
  const cfg = loadConfig();
  const now = Date.now();
  const tsIso = new Date(now).toISOString();

  const state = readJsonSafe(STATE_FILE, {
    consecutiveLocalFail: 0,
    consecutivePublicFail: 0,
    consecutiveHighMem: 0,
    lastAppRestartAt: 0,
    lastTunnelRestartAt: 0,
    lastAlertAt: {},
    lastHeartbeatAt: 0,
    degradedActive: false,
    recentActions: [],
  });
  if (!state.lastAlertAt || typeof state.lastAlertAt !== 'object') state.lastAlertAt = {};
  if (!Array.isArray(state.recentActions)) state.recentActions = [];

  const service = getServiceStatus();
  const system = getSystemMetrics();
  const journalErrors = getRecentJournalErrors();

  const localProbe = await probeUrl(cfg.localUrl, {}, 4000, (s) => s === 200);
  let localOk = localProbe.ok;
  if (localOk) {
    try {
      const parsed = JSON.parse(localProbe.bodyText || '{}');
      localOk = parsed.status === 'ok';
    } catch {
      localOk = false;
    }
  }

  const publicProbe = await probeUrl(cfg.publicUrl, {}, 6000, (s) => s === 200);
  const publicOk = publicProbe.ok;
  let clockDriftSec = null;
  if (publicProbe.ok && publicProbe.dateHeader) {
    const remoteMs = Date.parse(publicProbe.dateHeader);
    if (Number.isFinite(remoteMs)) {
      clockDriftSec = Math.round(Math.abs(Date.now() - remoteMs) / 1000);
    }
  }

  const redisProbe = cfg.upstashUrl && cfg.upstashToken
    ? await probeUrl(
        cfg.upstashUrl,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${cfg.upstashToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(['PING']),
        },
        4000,
        (s) => s === 200,
      )
    : { ok: true, ms: 0, status: 0 };

  const supabaseProbe = cfg.supabaseUrl
    ? await probeUrl(
        `${cfg.supabaseUrl}/auth/v1/health`,
        cfg.supabaseAnonKey ? { headers: { apikey: cfg.supabaseAnonKey } } : {},
        4000,
        (s) => s >= 200 && s < 500,
      )
    : { ok: true, ms: 0, status: 0 };

  state.consecutiveLocalFail = localOk && service.active ? 0 : state.consecutiveLocalFail + 1;
  state.consecutivePublicFail = publicOk ? 0 : state.consecutivePublicFail + 1;
  state.consecutiveHighMem =
    service.appMemMB !== null && service.appMemMB >= cfg.memMbThreshold ? state.consecutiveHighMem + 1 : 0;

  const alerts = [];
  const actionsTaken = [];
  const canAlert = (key, cooldownMs) => now - (state.lastAlertAt[key] || 0) >= cooldownMs;
  const markAlert = (key, msg) => {
    state.lastAlertAt[key] = now;
    alerts.push(msg);
  };

  // Rule A: Local app down or hung
  if ((!service.active || state.consecutiveLocalFail >= 3) && now - state.lastAppRestartAt >= 15 * 60_000) {
    let recovered = false;
    try {
      execFileSync('sudo', ['-n', '/bin/systemctl', 'restart', 'lingopro.service'], { timeout: 20_000 });
      state.lastAppRestartAt = now;
      await sleep(8000);
      const recheck = await probeUrl(cfg.localUrl, {}, 4000, (s) => s === 200);
      recovered = recheck.ok;
    } catch {
      recovered = false;
    }
    const actionMsg = `${tsIso} CRITICAL: Auto-restarted lingopro.service (recovered=${recovered})`;
    actionsTaken.push(actionMsg);
    state.degradedActive = true;
    markAlert(
      'app-restart',
      `[LingoPro Watchdog] CRITICAL: lingopro.service ngung phan hoi (localFail=${state.consecutiveLocalFail}, active=${service.active}). Da tu dong restart -> recovered=${recovered}.`,
    );
  }

  // Rule B: High RAM leak guard
  if (state.consecutiveHighMem >= 3 && now - state.lastAppRestartAt >= 60 * 60_000) {
    let recovered = false;
    try {
      execFileSync('sudo', ['-n', '/bin/systemctl', 'restart', 'lingopro.service'], { timeout: 20_000 });
      state.lastAppRestartAt = now;
      state.consecutiveHighMem = 0;
      await sleep(8000);
      recovered = (await probeUrl(cfg.localUrl, {}, 4000, (s) => s === 200)).ok;
    } catch {
      recovered = false;
    }
    const actionMsg = `${tsIso} WARN: High RAM (${service.appMemMB}MB) auto-restart (recovered=${recovered})`;
    actionsTaken.push(actionMsg);
    markAlert(
      'high-mem-restart',
      `[LingoPro Watchdog] WARN: RAM app dat ${service.appMemMB} MB (>=${cfg.memMbThreshold} MB). Da tu dong restart -> recovered=${recovered}.`,
    );
  }

  // Rule C: Cloudflare Tunnel dead while local app is healthy
  if (localOk && state.consecutivePublicFail >= 3 && now - state.lastTunnelRestartAt >= 15 * 60_000) {
    let recovered = false;
    try {
      execFileSync('sudo', ['-n', '/bin/systemctl', 'restart', 'cloudflared.service'], { timeout: 20_000 });
      state.lastTunnelRestartAt = now;
      await sleep(6000);
      recovered = (await probeUrl(cfg.publicUrl, {}, 6000, (s) => s === 200)).ok;
    } catch {
      recovered = false;
    }
    const actionMsg = `${tsIso} CRITICAL: Auto-restarted cloudflared.service (recovered=${recovered})`;
    actionsTaken.push(actionMsg);
    state.degradedActive = true;
    markAlert(
      'tunnel-restart',
      `[LingoPro Watchdog] CRITICAL: App local van song nhung https://lingopro.online mat ket noi (fail=${state.consecutivePublicFail}). Da restart cloudflared -> recovered=${recovered}.`,
    );
  }

  // Rule D: Upstream VN -> International lag (do NOT restart local app)
  const upstreamDegraded =
    localOk &&
    (!redisProbe.ok ||
      !supabaseProbe.ok ||
      redisProbe.ms >= cfg.upstreamMsThreshold ||
      supabaseProbe.ms >= cfg.upstreamMsThreshold ||
      journalErrors.storeUnavailable >= 3);
  if (upstreamDegraded) {
    state.degradedActive = true;
    if (canAlert('upstream-lag', 30 * 60_000)) {
      markAlert(
        'upstream-lag',
        `[LingoPro Watchdog] WARN: Mang quoc te / Upstash / Supabase cham hoac timeout (Redis=${redisProbe.ms}ms ok=${redisProbe.ok}, Supabase=${supabaseProbe.ms}ms ok=${supabaseProbe.ok}, 5m store_unavailable=${journalErrors.storeUnavailable}). App van binh thuong — KHONG restart.`,
      );
    }
  }

  // Rule E: Disk / Host RAM pressure
  const hostPressured =
    (system.diskPct !== null && system.diskPct >= cfg.diskPctThreshold) ||
    (system.memAvailMB !== null && system.memAvailMB <= cfg.memAvailMbThreshold);
  if (hostPressured) {
    state.degradedActive = true;
    if (canAlert('host-pressure', 60 * 60_000)) {
      markAlert(
        'host-pressure',
        `[LingoPro Watchdog] WARN: Tai nguyen VPS cang (Disk=${system.diskPct}%, MemAvail=${system.memAvailMB}MB, Load=${system.load1m}).`,
      );
    }
  }

  // Rule E2: Clock drift guard (e.g. if VPS UDP/123 NTP is blocked)
  const clockDrifted = clockDriftSec !== null && clockDriftSec > 15;
  if (clockDrifted) {
    state.degradedActive = true;
    if (canAlert('clock-drift', 60 * 60_000)) {
      markAlert(
        'clock-drift',
        `[LingoPro Watchdog] WARN: Dong ho VPS lech ${clockDriftSec}s so voi HTTPS Date header (UDP NTP co the bi chan). Hay chay optimize-server.sh de bat HTTPS timesync fallback.`,
      );
    }
  }

  // Rule F: Recovery notice
  const allHealthy =
    localOk &&
    service.active &&
    publicOk &&
    redisProbe.ok &&
    supabaseProbe.ok &&
    redisProbe.ms < cfg.upstreamMsThreshold &&
    supabaseProbe.ms < cfg.upstreamMsThreshold &&
    journalErrors.storeUnavailable < 3 &&
    !hostPressured &&
    !clockDrifted;

  if (allHealthy && state.degradedActive) {
    state.degradedActive = false;
    alerts.push(
      `[LingoPro Watchdog] OK: He thong da phuc hoi binh thuong (local=${localProbe.ms}ms, public=${publicProbe.ms}ms, Redis=${redisProbe.ms}ms, Supabase=${supabaseProbe.ms}ms).`,
    );
  }

  for (const act of actionsTaken) {
    state.recentActions.unshift(act);
  }
  state.recentActions = state.recentActions.slice(0, 10);

  for (const msg of alerts) {
    await sendTelegram(cfg, msg);
    appendLineBounded(LOG_FILE, `${tsIso} ${msg}`, 600, 500);
  }

  if (alerts.length === 0 && now - (state.lastHeartbeatAt || 0) >= 60 * 60_000) {
    state.lastHeartbeatAt = now;
    appendLineBounded(
      LOG_FILE,
      `${tsIso} HEARTBEAT overall=${allHealthy ? 'HEALTHY' : 'DEGRADED'} local=${localProbe.ms}ms public=${publicProbe.ms}ms redis=${redisProbe.ms}ms supa=${supabaseProbe.ms}ms mem=${service.appMemMB}MB`,
      600,
      500,
    );
  }

  const overall = !localOk || !service.active || !publicOk ? 'CRITICAL' : allHealthy ? 'HEALTHY' : 'DEGRADED';

  const statusPayload = {
    ts: tsIso,
    overall,
    localOk,
    localMs: localProbe.ms,
    publicOk,
    publicMs: publicProbe.ms,
    clockDriftSec,
    redisOk: redisProbe.ok,
    redisMs: redisProbe.ms,
    supabaseOk: supabaseProbe.ok,
    supabaseMs: supabaseProbe.ms,
    service,
    system,
    journalErrors,
    recentActions: state.recentActions,
  };

  writeJsonSecure(STATUS_FILE, statusPayload);
  writeJsonSecure(STATE_FILE, state);
  appendLineBounded(
    METRICS_FILE,
    JSON.stringify({
      ts: tsIso,
      overall,
      localOk,
      localMs: localProbe.ms,
      publicOk,
      publicMs: publicProbe.ms,
      clockDriftSec,
      redisOk: redisProbe.ok,
      redisMs: redisProbe.ms,
      supabaseOk: supabaseProbe.ok,
      supabaseMs: supabaseProbe.ms,
      appMemMB: service.appMemMB,
      memAvailMB: system.memAvailMB,
      diskPct: system.diskPct,
      load1m: system.load1m,
      storeUnavail5m: journalErrors.storeUnavailable,
    }),
    2200,
    2000,
  );
}

main().catch((err) => {
  try {
    fs.mkdirSync(STATE_DIR, { recursive: true, mode: 0o700 });
    appendLineBounded(
      LOG_FILE,
      `${new Date().toISOString()} WATCHDOG_FATAL ${err instanceof Error ? err.message : String(err)}`,
      600,
      500,
    );
  } catch {
    // ignore
  }
  process.exit(1);
});
