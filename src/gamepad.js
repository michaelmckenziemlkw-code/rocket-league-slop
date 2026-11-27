const threshold = .16;
const deadZone = value => Math.sign(value) * Math.max(0, Math.abs(value) - threshold) / (1 - threshold);
const buttonMap = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, back: 8, start: 9, rs: 11, up: 12, down: 13, left: 14, right: 15 };

export class GamepadInput {
  constructor() {
    this.buttons = new Set();
    this.index = null;
    this.direction = 0;
    this.nextMove = 0;
    this.available = Boolean(navigator.getGamepads);
  }

  poll(now) {
    let available = [];
    if (this.available) {
      try {
        available = Array.from(navigator.getGamepads());
      } catch {
        // Embedding policies can disable the Gamepad API while leaving the method present.
        this.available = false;
      }
    }
    const pad = available[this.index] ?? available.find(item => item?.mapping === 'standard');
    const held = new Set();
    for (const [name, index] of Object.entries(buttonMap)) {
      if (pad?.buttons[index]?.pressed) held.add(name);
    }

    const previous = pad?.index === this.index ? this.buttons : new Set();
    const pressed = name => held.has(name) && !previous.has(name);
    this.buttons = held;
    this.index = pad?.index ?? null;

    const x = deadZone(pad?.axes[0] || 0);
    const y = deadZone(pad?.axes[1] || 0);
    const direction = held.has('down') || held.has('right') ? 1 :
      held.has('up') || held.has('left') ? -1 :
      Math.abs(y) > .6 ? Math.sign(y) : Math.abs(x) > .7 ? Math.sign(x) : 0;
    let move = 0;
    if (direction !== this.direction || (direction && now >= this.nextMove)) {
      move = direction;
      this.nextMove = now + (direction === this.direction ? 145 : 310);
    }
    this.direction = direction;

    return {
      connected: Boolean(pad), pressed, move,
      steer: x, lookX: deadZone(pad?.axes[2] || 0), lookY: deadZone(pad?.axes[3] || 0),
      gas: pad?.buttons[buttonMap.rt]?.value ?? 0,
      brake: pad?.buttons[buttonMap.lt]?.value ?? 0,
      handbrake: held.has('a'),
    };
  }
}
