const shapes = {
  wakes: 'M2 9Q6 5 11 9T22 9M2 14Q6 10 11 14T22 14M2 19Q6 15 11 19T22 19M17 2v5M14.5 4.5h5',
  sound: 'M3 9h4l5-4v14l-5-4H3z M16 9q3 3 0 6 M19 6q6 6 0 12',
  quiet: 'M3 9h4l5-4v14l-5-4H3z M16 10l5 5m0-5-5 5',
  full: 'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6',
  shrink: 'M10 4v6H4m16 0h-6V4m0 16v-6h6M4 14h6v6',
  settings:
    'M9.8 3.1l.6-1h3.2l.8 2.4 2 .8 2.2-1 2.1 2.4-1 2.1.9 1.9 2 .7v2.8l-2.2.7-.9 1.8.8 2.2-2.1 1.8-2.1-.9-1.9.8-.9 2H10l-.6-2-2-.9-2.1.8-2.1-1.9.9-2.1-.9-2-2.1-.8v-2.9l2.2-.8.9-1.9-.9-2.1 2.2-2 2.2 1 1.8-.8z M15.7 12a3.7 3.7 0 1 1-7.4 0 3.7 3.7 0 1 1 7.4 0',
  back: 'M20 12H4 M11 5l-7 7 7 7',
  close: 'M5 5l14 14m-14 0L19 5',
  play: 'M7 4.5q0-1.1 1-0.6l12 7.2q1.5.9 0 1.8L8 20q-1 .6-1-.5z',
  code: 'M7 3L4 21M17 3l-3 18M2 9h20M2 15h20',
  crew: 'M15.5 8a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 1 1 7.5 0 M5 20v-1a6.8 5 0 0 1 13.6 0v1z M18 6q5 3 1 6m1 2q3 1 2 5M5 6q-5 3-1 6m-1 2q-3 1-2 5',
  book: 'M12 6Q6 3 2 5v14q4-2 10 1 6-3 10-1V5q-5-2-10 1v14 M5 9l4 1 M15 10l4-1M5 13l4 1',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9 9a3 3 0 1 1 4.4 2.7Q12 12 12 14M12 17v.15',
  star: 'M12 1Q14 10 22.5 12 14 14 12 23 10 14 1.5 12 10 10 12 1Z',
  arrow: 'M4 12h16M14 6l6 6-6 6',
  next: 'M9 5l7 7-7 7',
  check: 'M4 12l5 5L20 6',
  copy: 'M9 8h11v13H9z M15 5V3H4v13h2',
  qr: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h2v2h-2zM20 14v4h-3v3h-3m7 0h-.2',
  edit: 'M3 21l5-1 13-13-4-4L4 16z M14.5 5.5l4 4',
  chart: 'M2 21V17M8 21V13m6 8V8m6 13V3',
  menu: 'M4 6h16M4 12h16M4 18h16',
  pause: 'M8 5v14M16 5v14',
  leave: 'M14 5V3H4v18h10v-2 M9 12h13M17 7l5 5-5 5',
  pulse: 'M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M7 7q-5 5 0 10M17 7q5 5 0 10M5 4q-8 8 0 16M19 4q8 8 0 16',
  range: 'M21 12a9 9 0 1 1-9-9 M12 12l7-7M15 4l5-.5-.5 5 M12 7a5 5 0 1 0 5 5',
  chain: 'M12 6l2-2q3-3 6 0t0 6l-3 3q-3 3-6 0 M12 18l-2 2q-3 3-6 0t0-6l3-3q3-3 6 0',
  heart: 'M12 21C9 19 2 14 2 9A5.2 5.2 0 0 1 12 7A5.2 5.2 0 0 1 22 9C22 14 15 19 12 21Z',
  fin: 'M3 20Q5 6 20 3C14 14 23 21 3 20M3 20q5-6 11-9',
  stars:
    'M8 3Q9 11 15 12 9 13 8 21 7 13 1 12 7 11 8 3ZM18 2Q19 7 22 8 19 9 18 14 17 9 14 8 17 7 18 2ZM18 17v5M15.5 19.5h5',
  bell: 'M4 17h16Q18 14 18 10a6 6 0 0 0-12 0Q6 14 4 17M10 20q2 3 4 0M12 2v2',
  boost: 'M4 5l8 7-8 7M12 5l8 7-8 7',
  compass: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M7 17l3-7 7-3-3 7z',
  home: 'M2 11l10-9 10 9M5 9v12h5v-6h4v6h5V9',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6v6l4 2',
  shell: 'M12 22L2 12C-1 3 12 2 12 5 12 2 25 3 22 12ZM12 21V5M12 21L6 5M12 21l6-16',
  crown: 'M3 6l5 5 4-8 4 8 5-5-2 11H5zM5 21h14',
  pin: 'M19 9q0 5-7 13Q5 14 5 9a7 7 0 1 1 14 0M14 9a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  lock: 'M5 10h14v11H5z M8 10V7a4 4 0 1 1 8 0v3M12 14v3',
};
export function icon(name, size = 22, fill = false) {
  return (
    '<svg aria-hidden="true" class="icon" width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 24 24" fill="' +
    (fill ? 'currentColor' : 'none') +
    '" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    shapes[name] +
    '"/></svg>'
  );
}
