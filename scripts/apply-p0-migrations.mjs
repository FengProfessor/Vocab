/**
 * Apply P0 security/billing migrations to production Postgres.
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

function buildConnectionString() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  if (process.env.SUPABASE_DB_URL) return process.env.SUPABASE_DB_URL;

  const password = process.env.SUPABASE_DB_PASSWORD;
  if (!password) return null;

  const ref =
    process.env.SUPABASE_PROJECT_REF ||
    (process.env.NEXT_PUBLIC_SUPABASE_URL || '')
      .replace('https://', '')
      .split('.')[0];
  // Project LingoPro pooler is aws-1 (not aws-0). Override with SUPABASE_DB_POOLER_HOST.
  const region = process.env.SUPABASE_DB_REGION || 'ap-southeast-1';
  const user = `postgres.${ref}`;
  const host =
    process.env.SUPABASE_DB_POOLER_HOST ||
    `aws-1-${region}.pooler.supabase.com`;
  return `postgresql://${user}:${encodeURIComponent(password)}@${host}:6543/postgres`;
}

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
];

async function main() {
  const cs = buildConnectionString();
  if (!cs) {
    console.error('[ApplyMigrations] Missing DATABASE_URL or SUPABASE_DB_PASSWORD');
    console.error('  Set SUPABASE_DB_PASSWORD from Supabase Dashboard → Project Settings → Database');
    process.exit(2);
  }

  console.log('[ApplyMigrations] dryRun=', dryRun);
  const client = new pg.Client({
    connectionString: cs,
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 15_000,
  });

  await client.connect();
  console.log('[ApplyMigrations] connected');

  try {
    if (!dryRun) {
      await client.query('begin');
      try {
        // Transaction lock hoạt động cả với Supabase transaction pooler (port 6543).
        await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', ['lingopro-app-migrations']);
        await client.query(fs.readFileSync(
          path.join(root, 'supabase/migrations/20260924_migration_history.sql'),
          'utf8',
        ));
        await client.query('commit');
      } catch (err) {
        await client.query('rollback');
        throw err;
      }
    }
    const { rows: historyTable } = await client.query(
      "SELECT to_regclass('app_migrations.applied') AS name",
    );

    for (const rel of MIGRATIONS) {
      const full = path.join(root, rel);
      const sql = fs.readFileSync(full, 'utf8');
      // Checkout Windows có CRLF; checksum phải giống runner Linux dùng LF.
      const checksum = createHash('sha256').update(sql.replace(/\r\n/g, '\n')).digest('hex');
      if (dryRun) {
        const recorded = historyTable[0].name
          ? await client.query(
            'SELECT checksum FROM app_migrations.applied WHERE filename = $1',
            [rel],
          )
          : { rows: [] };
        if (recorded.rows.length > 0 && recorded.rows[0].checksum !== checksum) {
          throw new Error(`Migration checksum changed after apply: ${rel}`);
        }
        console.log(`[ApplyMigrations] ${recorded.rows.length > 0 ? 'APPLIED' : 'PENDING'} ${rel}`);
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
        console.log(`[ApplyMigrations] OK ${rel}`);
      } catch (err) {
        await client.query('rollback');
        console.error(`[ApplyMigrations] FAIL ${rel}:`, err.message);
        throw err;
      }
    }

    if (dryRun) return;

    // Post-apply probes
    const probes = [
      `select proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace
       where n.nspname='public' and proname in
       ('confirm_paid_order','claim_onboarding_xp','claim_teacher_role','award_xp','get_word_level_counts','get_due_words_list','get_new_words_list','get_word_summary','fn_resolve_referral_code')
       order by 1`,
      `select indexname from pg_indexes where schemaname='public' and indexname in
       ('idx_words_added_by_created','idx_srs_user_word','idx_words_classroom_word_lower','idx_words_classroom_created','idx_srs_user_next_review','idx_words_word_lower')
       order by 1`,
    ];
    for (const q of probes) {
      const { rows } = await client.query(q);
      console.log('[ApplyMigrations] probe results:', rows);
    }
  } finally {
    await client.end();
  }

  console.log('[ApplyMigrations] done');
}

main().catch((err) => {
  console.error('[ApplyMigrations] fatal:', err.message);
  process.exit(1);
});
