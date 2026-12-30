import { Game } from '../server/game.js';
import { driver } from './driver.js';
import { isEnd } from '../shared/design.js';

const count = Number(process.argv[2] || 6);
for (const n of [1, 2, 3, 4])
  for (const skill of [0, 1, 2]) {
    const stats = [];
    for (let i = 1; i <= count; i++) {
      const g = new Game();
      for (let j = 0; j < n; j++) g.add('P' + j, j);
      g.start(i * 332751, skill);
      let frame = 0,
        steps = 0;
      while (!isEnd(g.phase) && steps++ < 600 * 60) {
        if (g.phase === 'camp') {
          for (const p of g.players) g.select(p, p.choices[0], i % 2);
          g.nextStage();
        }
        if (frame % 6 === 0) {
          for (const p of g.players) p.u = driver(g, p, { greed: 590, slow: process.argv.includes('--slow') });
          g.events.length = 0;
        }
        g.step();
        frame++;
      }
      const metrics = {
        s: g.phase === 'win' ? 1 : 0,
        mins: Math.round(frame / 60),
        hits: g.players.reduce((s, p) => s + p.hits, 0),
        score: g.score,
        stage: g.stage,
        lit: g.total,
      };
      stats.push(metrics);
    }
    const avg = (f) => Math.round((stats.reduce((s, p) => s + f(p), 0) * 10) / count) / 10;
    console.log(
      n,
      skill,
      'win %',
      avg((d) => 100 * d.s),
      'seconds',
      avg((d) => d.mins),
      'hits',
      avg((d) => d.hits),
      'score',
      avg((d) => d.score),
      'stage',
      avg((d) => d.stage),
      'lights',
      avg((d) => d.lit),
    );
  }
