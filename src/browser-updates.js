import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const updater = fileURLToPath(new URL('../scripts/auto-update.sh', import.meta.url));
const cooldown = 30;
const timeout = 600;
const statuses = new Set(['checking', 'busy', 'current', 'deploying', 'updated', 'failed']);

export class BrowserUpdates {
  constructor({ repo, file, host, port, build }) {
    this.repo = repo;
    this.file = file;
    this.host = host;
    this.port = port;
    this.build = build;
    this.enabled = Boolean(repo && file);
    this.started = 0;
    this.active = false;
  }

  async status() {
    if (!this.enabled) return { status: 'unavailable', build: this.build };
    const now = Math.floor(Date.now() / 1000);
    const line = await readFile(this.file, 'utf8').catch(() => '');
    const [when, phase, target] = line.trim().split('\t');
    const at = Number(when);
    let status = statuses.has(phase) ? phase : 'idle';
    if (this.failed) status = 'failed';
    else if (at < this.started) status = this.active ? 'checking' : 'failed';
    else if (status === 'deploying' && target === this.build) status = 'updated';
    else if (!this.active && ['checking', 'deploying'].includes(status) && now - at > timeout) status = 'failed';
    return { status, build: this.build, retryAfter: Math.max(0, cooldown - (now - Math.max(at || 0, this.started))) };
  }

  async start() {
    const current = await this.status();
    if (!this.enabled || this.active || current.retryAfter || ['checking', 'deploying'].includes(current.status)) return current;
    this.started = Math.floor(Date.now() / 1000);
    this.active = true;
    this.failed = false;
    const child = spawn('/bin/bash', [updater, this.host, String(this.port)], {
      cwd: this.repo, detached: true, stdio: 'ignore',
      env: { ...process.env, APEX_DEPLOY_REPO: this.repo, APEX_UPDATE_STATE: this.file },
    });
    child.on('error', () => { this.active = false; this.failed = true; });
    child.on('exit', code => { this.active = false; this.failed = code !== 0; });
    child.unref();
    return { status: 'checking', build: this.build, retryAfter: cooldown };
  }
}
