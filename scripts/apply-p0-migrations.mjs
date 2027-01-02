/**
 * Apply P0 security/billing/performance migrations to production Postgres.
 *
 * Requires one of:
 *   DATABASE_URL / SUPABASE_DB_URL
 *   SUPABASE_DB_PASSWORD (+ optional SUPABASE_PROJECT_REF, SUPABASE_DB_REGION)
 *
 * Usage:
 *   node scripts/apply-p0-migrations.mjs
 *   node scripts/apply-p0-migrations.mjs --dry-run
 */
import fs from 'fs';
import path from 'path';
import { createHash } from 'crypto';
import { fileURLToPath } from 'url';
import pg from 'pg';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const dryRun = process.argv.includes('--dry-run');

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  for (const line of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    if (!line || line.startsWith('#') || !line.includes('=')) continue;
    const i = line.indexOf('=');
    const k = line.slice(0, i).trim();
    const v = line.slice(i + 1).trim().replace(/^["']|["']$/g, '');
    if (!(k in process.env)) process.env[k] = v;
  }
}

loadEnvFile(path.join(root, '.env.local'));
loadEnvFile(path.join(root, '.env'));

function buildConnectionCandidates() {
  let primary = process.env.DATABASE_URL || process.env.SUPABASE_DB_URL || '';
  if (!primary) {
    const password = process.env.SUPABASE_DB_PASSWORD;
    if (!password) return [];

    const ref =
      process.env.SUPABASE_PROJECT_REF ||
      (process.env.NEXT_PUBLIC_SUPABASE_URL || '')
        .replace('https://', '')
        .split('.')[0];
    const region = process.env.SUPABASE_DB_REGION || 'ap-southeast-1';
    const user = `postgres.${ref}`;
    const host =
      process.env.SUPABASE_DB_POOLER_HOST ||
      `aws-1-${region}.pooler.supabase.com`;
    primary = `postgresql://${user}:${encodeURIComponent(password)}@${host}:5432/postgres`;
  }

  const candidates = [];
  // Prefer Session Pooler (:5432) for DDL migrations on Supavisor, with :6543 fallback
  if (primary.includes('.pooler.supabase.com:6543')) {
    candidates.push(primary.replace('.pooler.supabase.com:6543', '.pooler.supabase.com:5432'));
    candidates.push(primary);
  } else if (primary.includes('.pooler.supabase.com:5432')) {
    candidates.push(primary);
    candidates.push(primary.replace('.pooler.supabase.com:5432', '.pooler.supabase.com:6543'));
  } else {
    candidates.push(primary);
  }
  return candidates;
}

function isTransientPoolerError(err) {
  const msg = String(err?.message || '');
  return (
    /authentication did not complete within/i.test(msg) ||
    /Failed to connect to database/i.test(msg) ||
    /EAUTHQUERY|connection to database not available/i.test(msg) ||
    /Connection terminated/i.test(msg) ||
    /timeout expired/i.test(msg) ||
    /Circuit breaker/i.test(msg) ||
    /ETIMEDOUT|ECONNRESET|ECONNREFUSED|EAI_AGAIN/i.test(msg) ||
    err?.code === '57P01' ||
    err?.code === '08006' ||
    err?.code === '08001'
  );
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const MIGRATIONS = [
  'supabase/migrations/20260710_security_hardening.sql',
  'supabase/migrations/20260710_atomic_paid_order_confirmation.sql',
  'supabase/migrations/20260716_class_scale_db_perf.sql',
  'supabase/migrations/20260718_words_example_vi.sql',
  'supabase/migrations/20260806_perf_optimization_indexes.sql',
  'supabase/migrations/20260918_referral_system.sql',
  'supabase/migrations/20260918_words_save_perf_indexes.sql',
  'supabase/migrations/20260927_cross_classroom_due_words_and_tz.sql',
  'supabase/migrations/20261001_crm_performance_rpc.sql',
  'supabase/migrations/20261001_app_auth_session_active.sql',
  'supabase/migrations/20261005_fix_grammar_62_content.sql',
  'supabase/migrations/20261005_universal_student_activity_aggregation.sql',
  'supabase/migrations/20261007_standardize_grammar_pedagogy.sql',
  'supabase/migrations/20261015_optimize_crm_customer_stats_perf.sql',
  'supabase/migrations/20261015_reading_library_articles.sql',
  'supabase/migrations/20261202_feature_usage_events.sql',
  'supabase/migrations/20261218_vocab_perf_rpc_and_index_cleanup.sql',
  'supabase/migrations/20261219_teacher_dashboard_perf.sql',
  'supabase/migrations/20261221_words_status_and_perf_indexes.sql',
  'supabase/migrations/20261222_drop_redundant_indexes.sql',
  'supabase/migrations/20261223_arena_pvp_and_leaderboard.sql',
  'supabase/migrations/20270102_tracking_and_health_watchdog.sql',
  'supabase/migrations/20261231_user_toeic_study_progress.sql',
  'supabase/migrations/20270102_admin_dashboard_max_perf.sql',
];

async function runWithClient(cs) {
  const client = new pg.Client({
    connectionString: cs,
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 30_000,
  });

  await client.connect();
  console.log('[ApplyMigrations] connected');

  try {
    if (!dryRun) {
      await client.query('begin');
      try {
        await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', ['lingopro-app-migrations']);
        await client.query(
          fs.readFileSync(path.join(root, 'supabase/migrations/20260924_migration_history.sql'), 'utf8'),
        );
        await client.query('commit');
      } catch (err) {
        await client.query('rollback').catch(() => {});
        throw err;
      }
    }

    const { rows: historyTable } = await client.query(
      "SELECT to_regclass('app_migrations.applied') AS name",
    );

    const appliedMap = new Map();
    if (historyTable[0]?.name) {
      const { rows: allApplied } = await client.query(
        'SELECT filename, checksum FROM app_migrations.applied',
      );
      for (const row of allApplied) {
        appliedMap.set(row.filename, row.checksum);
      }
    }

    for (const rel of MIGRATIONS) {
      const full = path.join(root, rel);
      const sql = fs.readFileSync(full, 'utf8');
      const checksum = createHash('sha256').update(sql.replace(/\r\n/g, '\n')).digest('hex');
      const existingChecksum = appliedMap.get(rel);

      if (dryRun) {
        if (existingChecksum && existingChecksum !== checksum) {
          throw new Error(`Migration checksum changed after apply: ${rel}`);
        }
        console.log(`[ApplyMigrations] ${existingChecksum ? 'APPLIED' : 'PENDING'} ${rel}`);
        continue;
      }

      if (existingChecksum) {
        if (existingChecksum !== checksum) {
          throw new Error(`Migration checksum changed after apply: ${rel}`);
        }
        console.log(`[ApplyMigrations] SKIP already applied: ${rel}`);
        continue;
      }

      await client.query('begin');
      try {
        await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', ['lingopro-app-migrations']);
        const { rows } = await client.query(
          'SELECT checksum FROM app_migrations.applied WHERE filename = $1',
          [rel],
        );
        if (rows.length > 0) {
          if (rows[0].checksum !== checksum) {
            throw new Error(`Migration checksum changed after apply: ${rel}`);
          }
          await client.query('commit');
          appliedMap.set(rel, rows[0].checksum);
          console.log(`[ApplyMigrations] SKIP already applied: ${rel}`);
          continue;
        }
        console.log(`[ApplyMigrations] >>> ${rel} (${sql.length} bytes)`);
        await client.query(sql);
        await client.query(
          'INSERT INTO app_migrations.applied (filename, checksum) VALUES ($1, $2)',
          [rel, checksum],
        );
        await client.query('commit');
        appliedMap.set(rel, checksum);
        console.log(`[ApplyMigrations] OK ${rel}`);
      } catch (err) {
        await client.query('rollback').catch(() => {});
        console.error(`[ApplyMigrations] FAIL ${rel}:`, err.message);
        throw err;
      }
    }

    if (dryRun) return;

    const probes = [
      `select proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace
       where n.nspname='public' and proname in
       ('confirm_paid_order','claim_onboarding_xp','claim_teacher_role','award_xp','get_word_level_counts','get_due_words_list','get_new_words_list','get_word_summary','fn_resolve_referral_code','get_classroom_student_progress','get_classroom_assigned_progress_counts','get_students_latest_quizzes')
       order by 1`,
      `select indexname from pg_indexes where schemaname='public' and indexname in
       ('idx_words_added_by_created','idx_srs_user_word','idx_words_classroom_word_lower','idx_words_classroom_created','idx_words_classroom_pending','idx_user_toeic_history_user_answered','idx_srs_user_next_review','idx_words_word_lower','idx_enrollments_classroom_student','idx_quiz_results_classroom_user')
       order by 1`,
    ];
    for (const q of probes) {
      const { rows } = await client.query(q);
      console.log('[ApplyMigrations] probe results:', rows);
    }
  } finally {
    await client.end().catch(() => {});
  }
}

async function main() {
  const candidates = buildConnectionCandidates();
  if (candidates.length === 0) {
    console.error('[ApplyMigrations] Missing DATABASE_URL or SUPABASE_DB_PASSWORD');
    console.error('  Set SUPABASE_DB_PASSWORD from Supabase Dashboard → Project Settings → Database');
    process.exit(2);
  }

  console.log('[ApplyMigrations] dryRun=', dryRun);

  const maxAttempts = 4;
  let lastErr = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const cs = candidates[(attempt - 1) % candidates.length];
    const portLabel = cs.includes(':5432') ? 'session-pooler:5432' : cs.includes(':6543') ? 'tx-pooler:6543' : 'direct';
    try {
      if (attempt > 1) {
        console.log(`[ApplyMigrations] Retry attempt ${attempt}/${maxAttempts} via ${portLabel}...`);
      }
      await runWithClient(cs);
      console.log('[ApplyMigrations] done');
      return;
    } catch (err) {
      lastErr = err;
      if (!isTransientPoolerError(err) || attempt === maxAttempts) {
        throw err;
      }
      const delayMs = attempt * 2000;
      console.warn(
        `[ApplyMigrations] Transient DB pooler error on ${portLabel} (${err.message}); retrying in ${delayMs}ms...`,
      );
      await sleep(delayMs);
    }
  }

  throw lastErr;
}

main().catch((err) => {
  console.error('[ApplyMigrations] fatal:', err.message);
  process.exit(1);
});
