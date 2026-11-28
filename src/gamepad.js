const threshold = .16;
const deadZone = (value, zone = threshold) => Math.sign(value) * Math.max(0, Math.abs(value) - zone) / (1 - zone);
const buttonMap = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, back: 8, start: 9, ls: 10, rs: 11, up: 12, down: 13, left: 14, right: 15 };

export class GamepadInput {
  constructor() {
    this.values = {};
    this.index = null;
    this.direction = 0;
    this.nextMove = 0;
    this.available = Boolean(navigator.getGamepads);
  }

  poll(now, steeringDeadZone) {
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
    const values = {};
    for (const [name, index] of Object.entries(buttonMap)) {
      const button = pad?.buttons[index];
      values[name] = button?.value || Number(Boolean(button?.pressed));
      if (button?.pressed) held.add(name);
    }
    const x = deadZone(pad?.axes[0] || 0, steeringDeadZone);
    const y = deadZone(pad?.axes[1] || 0);
    const rx = deadZone(pad?.axes[2] || 0);
    const ry = deadZone(pad?.axes[3] || 0);
    for (const [axis, value] of Object.entries({ lx: x, ly: y, rx, ry })) {
      values[axis + '-'] = Math.max(0, -value);
      values[axis + '+'] = Math.max(0, value);
    }
    const old = pad?.index === this.index ? this.values : {};
    const pressed = name => values[name] > .55 && !(old[name] > .55);
    const captured = Object.keys(values).find(pressed);
    this.values = values;
    this.index = pad?.index ?? null;

    const direction = held.has('down') || held.has('right') ? 1 :
      held.has('up') || held.has('left') ? -1 :
      Math.abs(y) > .6 ? Math.sign(y) : Math.abs(x) > .7 ? Math.sign(x) : 0;
    let move = 0;
    if (direction !== this.direction || (direction && now >= this.nextMove)) {
      move = direction;
      this.nextMove = now + (direction === this.direction ? 145 : 310);
    }
    this.direction = direction;

    const horizontal = !held.has('up') && !held.has('down') &&
      (held.has('left') || held.has('right') || (Math.abs(y) <= .6 && Math.abs(x) > .7));
    return { connected: Boolean(pad), pressed, captured, move, horizontalMove: horizontal ? move : 0, values };
  }
}
