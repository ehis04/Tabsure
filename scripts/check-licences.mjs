#!/usr/bin/env node
// Fails when a production dependency carries a copyleft or unknown licence.
// Allowed: MIT, ISC, Apache-2.0, BSD-2/3-Clause, MPL-2.0 (unmodified deps only),
// 0BSD, Unlicense, Zlib, CC0-1.0, Python-2.0, and dual licences with an allowed
// side. Anything containing GPL or AGPL, or anything unrecognised, fails.
// Run from the repo root:
//   pnpm licenses list --prod --json -r > licences.json
//   node scripts/check-licences.mjs licences.json
import { readFileSync } from 'node:fs';

const ALLOWED = [
  /^MIT($| )/i,
  /^ISC$/i,
  /^Apache(-2\.0| License 2\.0)/i,
  /^BSD-[23]-Clause$/i,
  /^MPL-2\.0$/i,
  /^0BSD$/i,
  /^Unlicense$/i,
  /^Zlib$/i,
  /^CC0-1\.0$/i,
  /^Python-2\.0$/i,
];

const file = process.argv[2];
if (!file) {
  console.error('usage: node scripts/check-licences.mjs <pnpm-licenses-json>');
  process.exit(2);
}

function isAllowed(licence) {
  return ALLOWED.some((re) => re.test(licence.trim()));
}

// pnpm licenses list --json maps licence name -> package list; the recursive
// form lists objects ({ name, versions, ... }), the flat form strings.
// A dual licence passes when any OR-side is allowed; conjunctive (AND) forms
// fail unless the whole licence string itself matches.
const raw = JSON.parse(readFileSync(file, 'utf8'));
const failures = [];
for (const [licence, packages] of Object.entries(raw)) {
  const cleaned = licence.trim();
  if (isAllowed(cleaned) && !/GPL/i.test(cleaned)) continue;
  const sides = cleaned
    .replace(/[()]/g, '')
    .split(/\s+or\s+/i)
    .map((s) => s.trim());
  if (sides.length > 1 && sides.some((s) => isAllowed(s))) continue;
  const names = (Array.isArray(packages) ? packages : [])
    .map((p) => (typeof p === 'string' ? p : p?.name ?? 'unknown package'))
    .join(', ');
  failures.push(`${cleaned}: ${names}`);
}

if (failures.length > 0) {
  console.error('✖ licence check failed for production dependencies:');
  for (const f of failures) console.error(`  ${f}`);
  console.error('Only permissive licences are allowed in production deps.');
  console.error('Copyleft (GPL/AGPL/LGPL) needs a maintainer decision first.');
  process.exit(1);
}

console.log('licence check passed');
