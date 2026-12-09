#!/usr/bin/env node
/**
 * Verifies the reproducible pinned `vendor/muse-client` installation on macOS (Orca)
 * and Ubuntu Linux (Hermes): Node version, pinned package versions, package-lock.json,
 * SHA-256 checksums for artifacts & patches, and clean ESM import.
 */
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const vendorRoot = path.resolve(__dirname, '../vendor/muse-client');

function assertNodeVersion() {
  const [maj, min] = process.versions.node.split('.').map(Number);
  if (maj < 22 || (maj === 22 && min < 18)) {
    throw new Error(`Node >= 22.18.0 required; found ${process.versions.node}`);
  }
}

async function sha256(filePath) {
  const buf = await fs.readFile(filePath);
  return crypto.createHash('sha256').update(buf).digest('hex');
}

export async function verifyPinnedInstall(root = vendorRoot) {
  assertNodeVersion();
  const manifest = JSON.parse(await fs.readFile(path.join(root, 'VENDOR_MANIFEST.json'), 'utf8'));
  const pkg = JSON.parse(await fs.readFile(path.join(root, 'package.json'), 'utf8'));
  const wsPkg = JSON.parse(await fs.readFile(path.join(root, 'node_modules/ws/package.json'), 'utf8'));

  if (pkg.name !== manifest.package || pkg.version !== manifest.version) {
    throw new Error(`Pinned muse-client mismatch: expected ${manifest.package}@${manifest.version}, got ${pkg.name}@${pkg.version}`);
  }
  if (wsPkg.version !== manifest.pinnedRuntimeDependencies?.ws) {
    throw new Error(`Pinned ws mismatch: expected ${manifest.pinnedRuntimeDependencies?.ws}, got ${wsPkg.version}`);
  }

  for (const patchEntry of manifest.patches) {
    const actual = await sha256(path.join(root, patchEntry.file));
    if (actual !== patchEntry.sha256) {
      throw new Error(`SHA-256 mismatch for ${patchEntry.file}`);
    }
  }
  for (const [rel, expected] of Object.entries(manifest.artifacts)) {
    const actual = await sha256(path.join(root, rel));
    if (actual !== expected) {
      throw new Error(`SHA-256 mismatch for ${rel}`);
    }
  }

  const indexMod = await import(pathToFileURL(path.join(root, 'dist/index.mjs')).href);
  const credMod = await import(pathToFileURL(path.join(root, 'dist/credentials.mjs')).href);
  if (typeof indexMod.MuseClient !== 'function' || typeof credMod.loadCredentials !== 'function') {
    throw new Error('Pinned vendor/muse-client failed export check');
  }

  return {
    ok: true,
    platform: process.platform,
    node: process.versions.node,
    package: `${pkg.name}@${pkg.version}`,
    ws: wsPkg.version,
    verifiedArtifacts: Object.keys(manifest.artifacts).length,
    verifiedPatches: manifest.patches.length,
  };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  verifyPinnedInstall()
    .then((res) => {
      console.log(JSON.stringify(res, null, 2));
      process.exit(0);
    })
    .catch((err) => {
      console.error(`[verify-pinned-install] ${err instanceof Error ? err.message : String(err)}`);
      process.exit(1);
    });
}
