import { build } from 'esbuild';
// Test-only pilot. The only output is a command sampled on the render tick.
export async function installDriver(p) {
  const { outputFiles } = await build({
    entryPoints: ['scripts/driver.js'],
    bundle: true,
    format: 'iife',
    globalName: 'Autopilot',
    write: false,
  });
  await p.evaluate(outputFiles[0].text + '\nwindow.driver = Autopilot.driver; void 0;');
  await p.evaluate(() => {
    const read = game.input.sample.bind(game.input);
    let last = 0;
    game.input.sample = (t, ...args) => {
      const u = read(t, ...args),
        s = game.lastSample;
      if (!game.active || !s?.me || s.me.down || s.me.escaped) return u;
      const cmd = window.driver({ ...s, phase: game.mode, quota: game.meta.quota }, s.me, {
        greed: 590,
        slow: false,
      });
      if (cmd.a && t - last < 175) cmd.a = 0;
      if (s.me.pulse > 0.02) cmd.a &= ~1;
      if (s.me.boost > 0.02) cmd.a &= ~2;
      if (cmd.a) last = t;
      return cmd;
    };
  });
}
