export const width = 960;
export const height = 540;
export const size = 34;
export const tickMs = 1000 / 120;
export const snapshotTicks = 4;
export const speed = 235;
export const neutral = [0, 0];
export const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

export function move(cube, input) {
  const [x, y] = input;
  const distance = speed * tickMs / 1000 / Math.max(1, Math.hypot(x, y));
  const half = size / 2;
  cube.x = clamp(cube.x + x * distance, half, width - half);
  cube.y = clamp(cube.y + y * distance, half, height - half);
}

export function replay(cube, state, commands) {
  cube.x = state.x;
  cube.y = state.y;
  for (const { input } of commands) move(cube, input);
}
