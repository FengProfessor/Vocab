/**
 * Unit Test Suite for Vocab & Supabase Resilience Optimizations
 *
 * Usage:
 *   npx tsx tests/unit/vocab-supabase-resilience.test.ts
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_SERVICE_FETCH_TIMEOUT_MS,
  isMissingRpcError,
  isTransientDbError,
} from '@/lib/supabase-server';
import {
  cacheGet,
  cacheSet,
  invalidateUserClassroomScopeCache,
} from '@/lib/ttl-cache';

function testMissingRpcClassification() {
  assert.equal(DEFAULT_SERVICE_FETCH_TIMEOUT_MS, 12_000);

  assert.equal(isMissingRpcError({ code: 'PGRST202' }), true);
  assert.equal(isMissingRpcError({ code: '42883' }), true);
  assert.equal(
    isMissingRpcError({ message: 'Could not find the function public.get_new_words_list in the schema cache' }),
    true,
  );
  assert.equal(isMissingRpcError({ message: 'schema cache lookup failed' }), true);

  assert.equal(isMissingRpcError({ code: '57014', message: 'canceling statement due to statement timeout' }), false);
  assert.equal(isMissingRpcError({ code: 'PGRST003', message: 'Timed out acquiring connection from connection pool.' }), false);
  assert.equal(isMissingRpcError(new DOMException('timed out', 'TimeoutError')), false);
  assert.equal(isMissingRpcError(null), false);
  assert.equal(isMissingRpcError(undefined), false);
}

function testTransientDbClassification() {
  assert.equal(isTransientDbError({ code: '57014' }), true);
  assert.equal(isTransientDbError({ code: 'PGRST003' }), true);
  assert.equal(isTransientDbError({ code: '53300' }), true);
  assert.equal(isTransientDbError({ code: '57P03' }), true);
  assert.equal(isTransientDbError({ status: 504 }), true);
  assert.equal(isTransientDbError({ statusCode: 522 }), true);
  assert.equal(isTransientDbError(new DOMException('aborted', 'TimeoutError')), true);
  assert.equal(isTransientDbError({ name: 'AbortError' }), true);
  assert.equal(isTransientDbError(new Error('fetch failed')), true);
  assert.equal(isTransientDbError({ message: 'canceling statement due to statement timeout' }), true);

  assert.equal(isTransientDbError({ code: 'PGRST202', message: 'Could not find the function' }), false);
  assert.equal(isTransientDbError({ code: '23505', message: 'duplicate key value' }), false);
  assert.equal(isTransientDbError({ code: '42501', message: 'permission denied' }), false);
  assert.equal(isTransientDbError(null), false);
  assert.equal(isTransientDbError(undefined), false);
}

function testInvalidateUserClassroomScopeCache() {
  const targetUser = 'user-target-123';
  const otherUser = 'user-other-456';

  cacheSet(`user-cls-scope:${targetUser}`, { classroomIds: ['c1'], personalClassroomId: 'c1' }, 60_000);
  cacheSet(`student-enrollments:${targetUser}`, [{ classroom_id: 'c2' }], 60_000);
  cacheSet(`wsum:${targetUser}:all:0`, { total: 10 }, 60_000);
  cacheSet(`wsum:${targetUser}:c1:1`, { total: 5 }, 60_000);

  cacheSet(`user-cls-scope:${otherUser}`, { classroomIds: ['c9'], personalClassroomId: 'c9' }, 60_000);
  cacheSet(`student-enrollments:${otherUser}`, [{ classroom_id: 'c8' }], 60_000);
  cacheSet(`wsum:${otherUser}:all:0`, { total: 20 }, 60_000);

  invalidateUserClassroomScopeCache(targetUser);

  assert.equal(cacheGet(`user-cls-scope:${targetUser}`), undefined);
  assert.equal(cacheGet(`student-enrollments:${targetUser}`), undefined);
  assert.equal(cacheGet(`wsum:${targetUser}:all:0`), undefined);
  assert.equal(cacheGet(`wsum:${targetUser}:c1:1`), undefined);

  assert.deepEqual(cacheGet(`user-cls-scope:${otherUser}`), { classroomIds: ['c9'], personalClassroomId: 'c9' });
  assert.deepEqual(cacheGet(`student-enrollments:${otherUser}`), [{ classroom_id: 'c8' }]);
  assert.deepEqual(cacheGet(`wsum:${otherUser}:all:0`), { total: 20 });
}

function testMigrationAndRunner() {
  const root = process.cwd();
  const relMigration = 'supabase/migrations/20261218_vocab_perf_rpc_and_index_cleanup.sql';
  const sqlPath = path.join(root, relMigration);
  const runnerPath = path.join(root, 'scripts/apply-p0-migrations.mjs');

  const sql = fs.readFileSync(sqlPath, 'utf8');
  assert.equal(sql.includes('\r\n'), false, 'Migration SQL must use LF line endings');
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.get_new_words_list/i);
  assert.equal(
    /(?:CREATE(?:\s+OR\s+REPLACE)?\s+FUNCTION|DROP\s+FUNCTION|ALTER\s+FUNCTION)[^;]*get_due_words_list/i.test(sql),
    false,
    'Migration must not alter get_due_words_list from 20260927',
  );
  assert.equal(/CONCURRENTLY/i.test(sql), false, 'Migration must not use CONCURRENTLY inside transaction');
  assert.match(
    sql,
    /GRANT EXECUTE ON FUNCTION public\.get_new_words_list\(uuid, uuid, integer\) TO service_role;/i,
  );
  assert.equal(/TO\s+authenticated/i.test(sql), false, 'get_new_words_list must stay service_role only');
  assert.match(sql, /DROP INDEX IF EXISTS public\.idx_srs_progress_user_due;/i);
  assert.match(sql, /DROP INDEX IF EXISTS public\.idx_srs_progress_user_next_review;/i);

  const runner = fs.readFileSync(runnerPath, 'utf8');
  assert.equal(runner.includes(relMigration), true, 'New migration must be registered in apply-p0-migrations.mjs');
}

testMissingRpcClassification();
testTransientDbClassification();
testInvalidateUserClassroomScopeCache();
testMigrationAndRunner();

console.log('[vocab-supabase-resilience.test] ALL TESTS PASS');
