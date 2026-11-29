import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const RULES_PATH = path.join(ROOT, '.conventions', 'rules.json');
const rulesDoc = JSON.parse(fs.readFileSync(RULES_PATH, 'utf8'));

function toPosix(p) {
  return p.split(path.sep).join('/');
}

function walkFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', '.next', '.git', '.agents', '.conventions'].includes(entry.name)) {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, out);
    } else {
      out.push(toPosix(path.relative(ROOT, full)));
    }
  }
  return out;
}

function getExceptions(ruleId) {
  const rule = (rulesDoc.rules || []).find((r) => r.id === ruleId);
  return new Set((rule?.exceptions || []).map((e) => e.path));
}

const allFiles = walkFiles(ROOT);
const codeExts = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs']);
const codeFiles = allFiles.filter((f) => codeExts.has(path.extname(f)));

test('known-places: all source files live in approved folders', () => {
  const allowedPrefixes = ['app/', 'components/', 'lib/', 'context/', 'tests/', 'scripts/'];
  const allowedRootFiles = new Set([
    'eslint.config.mjs',
    'next.config.ts',
    'next-env.d.ts',
    'postcss.config.mjs',
  ]);
  const violations = codeFiles.filter(
    (f) => !allowedPrefixes.some((p) => f.startsWith(p)) && !allowedRootFiles.has(f),
  );
  assert.equal(
    violations.length,
    0,
    violations.map((f) => `[known-places] ${f}: file is outside known places`).join('\n'),
  );
});

test('unit-shape: route units do not contain arbitrary helper subfolders', () => {
  const excepted = getExceptions('unit-shape');
  const violations = [];
  for (const f of codeFiles) {
    if (!f.startsWith('app/') || f.startsWith('app/api/')) continue;
    const parts = f.split('/');
    // e.g. app/main/zz_probe/helper.ts -> parts length >= 4
    if (parts.length >= 4) {
      const folder = parts.slice(0, 3).join('/') + '/';
      if (excepted.has(folder) || excepted.has(f)) continue;
      // Valid Next.js nested route has page.tsx or route.ts in that subfolder
      const dirAbs = path.join(ROOT, parts[0], parts[1], parts[2]);
      const hasRouteEntry =
        fs.existsSync(path.join(dirAbs, 'page.tsx')) ||
        fs.existsSync(path.join(dirAbs, 'route.ts'));
      if (!hasRouteEntry) {
        violations.push(`[unit-shape] ${f}: unexpected nested folder inside route unit`);
      }
    }
  }
  assert.equal(violations.length, 0, violations.join('\n'));
});

test('layer-boundaries: lib/ and components/ respect dependency direction', () => {
  const excepted = getExceptions('layer-boundaries');
  const violations = [];
  const importRe = /(?:from\s+['"]|import\s*\(\s*['"]|import\s+['"])([^'"]+)['"]/g;

  for (const f of codeFiles) {
    if ((!f.startsWith('lib/') && !f.startsWith('components/')) || excepted.has(f)) continue;
    const content = fs.readFileSync(path.join(ROOT, f), 'utf8');
    for (const match of content.matchAll(importRe)) {
      const target = match[1];
      const resolved = target.startsWith('@/')
        ? target.slice(2)
        : target.startsWith('.')
          ? toPosix(path.normalize(path.join(path.dirname(f), target)))
          : null;
      if (!resolved) continue;

      if (f.startsWith('lib/')) {
        if (
          resolved.startsWith('app/') ||
          resolved.startsWith('components/') ||
          resolved.startsWith('context/')
        ) {
          violations.push(`[layer-boundaries] ${f}: lib/ cannot import ${target}`);
        }
      } else if (f.startsWith('components/')) {
        if (resolved.startsWith('app/')) {
          violations.push(`[layer-boundaries] ${f}: components/ cannot import ${target}`);
        }
      }
    }
  }
  assert.equal(violations.length, 0, violations.join('\n'));
});

test('data-access-boundary: app/ routes use lib/ instead of importing supabaseClient directly', () => {
  const excepted = getExceptions('data-access-boundary');
  const violations = [];
  for (const f of codeFiles) {
    if (!f.startsWith('app/') || excepted.has(f)) continue;
    const content = fs.readFileSync(path.join(ROOT, f), 'utf8');
    if (/supabaseClient/.test(content)) {
      violations.push(
        `[data-access-boundary] ${f}: direct supabaseClient import; move queries to lib/`,
      );
    }
  }
  assert.equal(violations.length, 0, violations.join('\n'));
});

test('max-file-lines: source files stay at or under 400 lines', () => {
  const excepted = getExceptions('max-file-lines');
  const violations = [];
  for (const f of codeFiles) {
    if (!['app/', 'components/', 'lib/', 'context/'].some((p) => f.startsWith(p))) continue;
    if (excepted.has(f)) continue;
    const lines = fs.readFileSync(path.join(ROOT, f), 'utf8').split(/\r?\n/).length;
    if (lines > 400) {
      violations.push(`[max-file-lines] ${f}: ${lines} lines exceeds 400-line limit`);
    }
  }
  assert.equal(violations.length, 0, violations.join('\n'));
});

test('migrations-location: new SQL files belong in supabase/migrations/', () => {
  const excepted = getExceptions('migrations-location');
  const violations = [];
  for (const f of allFiles) {
    if (!f.startsWith('supabase/') || !f.endsWith('.sql')) continue;
    if (f.startsWith('supabase/migrations/') || excepted.has(f)) continue;
    violations.push(
      `[migrations-location] ${f}: place new SQL migrations in supabase/migrations/`,
    );
  }
  assert.equal(violations.length, 0, violations.join('\n'));
});
