// Makes an Apple Music developer token for Pulse Stream.
//
// You need (from https://developer.apple.com/account, Apple Developer Program):
//   1. A MusicKit key: Certificates, Identifiers & Profiles > Keys > + > tick "Media Services (MusicKit...)".
//      Download the AuthKey_XXXXXXXXXX.p8 file (you can only download it once).
//   2. The Key ID (10 characters, shown with the key).
//   3. Your Team ID (10 characters, top right of the developer site / Membership page).
//
// Run (Node 18 or newer):
//   node make-apple-music-token.mjs AuthKey_XXXXXXXXXX.p8 KEY_ID TEAM_ID
//
// It prints a token that works for about 6 months (Apple's maximum). Paste it into
// Pulse Stream > Settings, or into APPLE_MUSIC_TOKEN at the top of app.js.
// Keep the .p8 file private. The token itself is meant to be used in web pages.
import { readFileSync } from 'node:fs';
import { createPrivateKey, sign } from 'node:crypto';

const [keyFile, keyId, teamId, days = '180'] = process.argv.slice(2);
if (!keyFile || !keyId || !teamId) {
  console.error('Usage: node make-apple-music-token.mjs AuthKey_XXXXXXXXXX.p8 KEY_ID TEAM_ID [days, max 180]');
  process.exit(1);
}
const b64url = (data) => Buffer.from(data).toString('base64url');
const now = Math.floor(Date.now() / 1000);
const life = Math.min(Number(days) || 180, 182) * 24 * 60 * 60;
const header = b64url(JSON.stringify({ alg: 'ES256', kid: keyId }));
const payload = b64url(JSON.stringify({ iss: teamId, iat: now, exp: now + life }));
const key = createPrivateKey(readFileSync(keyFile));
const signature = sign('sha256', Buffer.from(`${header}.${payload}`), { key, dsaEncoding: 'ieee-p1363' });
console.log(`${header}.${payload}.${b64url(signature)}`);
