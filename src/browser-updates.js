import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const updater = fileURLToPath(new URL('../scripts/auto-update.sh', import.meta.url));
const companion = fileURLToPath(new URL('../scripts/sync-genesis.sh', import.meta.url));
const cooldown = 30;
const timeout = 600;
const statuses = new Set(['checking', 'busy', 'current', 'deploying', 'updated', 'failed']);

export class BrowserUpdates {
  constructor({ repo, file, host, port, build, channel = 'main' }) {
    this.repo = repo;
    this.file = file;
    this.host = host;
    this.port = port;
    this.build = build;
    this.channel = channel;
    this.enabled = Boolean(repo && file);
    this.started = 0;
    this.active = false;
  }

  // Only the companion page on the configured host gets cross-origin access.
  // Never pass a request-supplied branch, host or argument to the installer.
  acceptsGenesis(request) {
    const { host, origin } = request.headers;
    return this.enabled && this.channel === 'apex-next' && this.port === 3100 &&
      host === this.host + ':3100' && origin === 'http://' + this.host + ':3102' &&
      ['GET', 'POST'].includes(request.method) &&
      !request.headers['transfer-encoding'] && !Number(request.headers['content-length']);
  }

  async companionUpdate(start) {
    const current = await this.status();
    if (this.syncing) return { status: 'checking' };
    if (!start) return this.syncError ? { status:'failed' } : current.genesis;
    if (this.active || ['checking','deploying'].includes(current.status)) return { status:'busy' };
    const wait = cooldown - Math.floor((Date.now() - (this.syncStart || 0)) / 1000);
    if (wait > 0) return { status: 'cooldown', retryAfter: wait };
    this.syncStart = Date.now();
    this.syncing = true;
    this.syncError = false;
    const job = spawn('/bin/bash', [companion, this.repo, this.host, String(this.port)], {
      cwd: this.repo, stdio: 'ignore',
      env: { ...process.env, APEX_CHANNEL: this.channel, APEX_UPDATE_STATE: this.file },
    });
    job.once('error', () => { this.syncError = true; });
    job.once('close', code => {
      this.syncError = code !== 0;
      this.syncing = false;
    });
    return { status: 'checking' };
  }

  async genesisStatus() {
    if (!this.enabled || this.channel !== 'apex-next' || this.port !== 3100) return null;
    const line = await readFile(this.file + '.genesis', 'utf8').catch(() => '');
    const [when, phase, revision] = line.trim().split('\t');
    if (!phase) return null;
    const active = phase === 'fetch' || phase === 'install';
    const expired = active && Date.now() / 1000 - Number(when) > timeout;
    return {
      status: expired ? 'timeout' : phase,
      revision: /^[a-f0-9]{40}$/.test(revision) ? revision : null,
    };
  }

  async status() {
    if (!this.enabled) return { status: 'unavailable', build: this.build };
    const now = Math.floor(Date.now() / 1000);
    const genesis = await this.genesisStatus();
    const line = await readFile(this.file, 'utf8').catch(() => '');
    const [when, phase, target] = line.trim().split('\t');
    const at = Number(when);
    let status = statuses.has(phase) ? phase : 'idle';
    if (this.failed) status = 'failed';
    else if (at < this.started) status = this.active ? 'checking' : 'failed';
    else if (status === 'deploying' && target === this.build) {
      status = ['fetch','install'].includes(genesis?.status) ? 'deploying' : 'updated';
    }
    else if (!this.active && ['checking', 'deploying'].includes(status) && now - at > timeout) status = 'failed';
    return { status, genesis, channel: this.channel, build: this.build, retryAfter: Math.max(0, cooldown - (now - Math.max(at || 0, this.started))) };
  }

  async authorize(code) {
    if (!/^[a-f0-9]{32}$/.test(code)) return false;
    const verifier = await readFile(this.file + '.codes', 'utf8').catch(error => {
      if (error.code !== 'ENOENT') throw error;
      return readFile(new URL('../scripts/switch-verifier.json', import.meta.url), 'utf8');
    });
    const { address, hashes } = JSON.parse(verifier);
    const digest = createHash('sha256').update(code).digest('hex');
    if (address !== this.host + ':' + this.port || !hashes.includes(digest)) return false;
    // Exclusive create makes redemption atomic even across restarts.
    return writeFile(this.file + '.used-' + digest, '', { flag:'wx', mode:0o600 }).then(() => true, () => false);
  }

  async start(target = this.channel, code = '') {
    if (!['main','apex-next'].includes(target)) return null;
    const current = await this.status();
    if (!this.enabled) return current;
    if (this.active || this.syncing || ['checking','deploying'].includes(current.status)) return {...current, status:'busy'};
    if (current.retryAfter) return {...current, status:'cooldown'};
    this.active = true;
    if (target !== this.channel && !await this.authorize(code).catch(() => false)) {
      this.active = false;
      return null;
    }
    this.started = Math.floor(Date.now() / 1000);
    this.failed = false;
    const child = spawn('/bin/bash', [updater, this.host, String(this.port)], {
      cwd: this.repo, detached: true, stdio: 'ignore',
      env: { ...process.env, APEX_CHANNEL: target, APEX_DEPLOY_REPO: this.repo, APEX_UPDATE_STATE: this.file },
    });
    child.on('error', () => { this.active = false; this.failed = true; });
    child.on('exit', code => { this.active = false; this.failed = code !== 0; });
    child.unref();
    return { status: 'checking', build: this.build, retryAfter: cooldown };
  }
}
