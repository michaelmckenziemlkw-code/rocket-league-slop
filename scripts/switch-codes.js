// Run once on a private machine. Only the verifier belongs in a release.
import { createHash, randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';
const [address, privateFile, publicFile] = process.argv.slice(2);
if (!address || !privateFile || !publicFile) throw Error('Expected host:port private-file verifier-file');
const codes = Array.from({length: 32}, () => randomBytes(16).toString('hex'));
const hashes = codes.map(code => createHash('sha256').update(code).digest('hex'));
writeFileSync(privateFile, codes.join('\n') + '\n', {flag:'wx', mode:0o600});
writeFileSync(publicFile, JSON.stringify({address, hashes}, null, 2) + '\n', {flag:'wx'});
