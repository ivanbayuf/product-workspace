#!/usr/bin/env node
/**
 * Phase 1: Private local gem-app account verification CLI (Orca macOS + Hermes Ubuntu).
 * Records a salted SHA-256 fingerprint in a 0600 host state file without
 * ever printing or logging account identifiers.
 */

import readline from 'node:readline';
import { checkAccountVerification, recordAccountVerification } from '../src/account-verify.mjs';

const args = process.argv.slice(2);
if (args.includes('--host')) {
  console.error('Error: --host CLI override is not allowed; host profile is strictly bound to the runtime platform.');
  process.exit(2);
}

if (args.includes('--status')) {
  const status = checkAccountVerification();
  console.log(JSON.stringify(status, null, 2));
  process.exit(status.ok ? 0 : 1);
}

const ttlIdx = args.indexOf('--ttl-hours');
const ttlHours = ttlIdx >= 0 ? Number(args[ttlIdx + 1]) : 168;

async function readPrivateIdentifier() {
  if (process.env.GEM_ACCOUNT_VERIFY_INPUT) {
    return process.env.GEM_ACCOUNT_VERIFY_INPUT;
  }
  const rl = readline.createInterface({ input: process.stdin, output: process.stderr });
  return new Promise((resolve) => {
    rl.question('Confirm intended gem-app account identifier privately (never stored or printed): ', (ans) => {
      rl.close();
      resolve(ans);
    });
  });
}

const raw = await readPrivateIdentifier();
if (!raw || !raw.trim()) {
  console.error('Verification cancelled: empty input.');
  process.exit(1);
}

const res = recordAccountVerification({ rawIdentifier: raw, ttlHours });
console.log(
  JSON.stringify(
    {
      host: res.host,
      verified: res.verified,
      verifiedAt: res.verifiedAt,
      expiresAt: res.expiresAt,
      note: 'Stored salted fingerprint only (0600). Raw account identifier was not saved or printed.',
    },
    null,
    2,
  ),
);
