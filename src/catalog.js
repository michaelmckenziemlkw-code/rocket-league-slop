export const cars = [
  { name: 'Vortex RS', type: 'СПОРТКАР', paint: 0xf05d31, power: 340, mass: 1280, drive: 'RWD', loadFront: .53, wheelbase: 2.57, width: 1.86, height: 1.18, length: 4.28, center: .49, rearGrip: 1.07, tire: .325, gears: [67, 108, 152, 198, 250, 295] },
  { name: 'Kestrel GT', type: 'ГРАН-ТУРИЗМО', paint: 0x6394b2, power: 465, mass: 1620, drive: 'AWD', loadFront: .55, wheelbase: 2.76, width: 1.98, height: 1.32, length: 4.62, center: .56, tire: .35, gears: [73, 119, 161, 212, 262, 310] },
  { name: 'Monarch R', type: 'ТРЕКОВЫЙ', paint: 0xc7bc9a, power: 285, mass: 1040, drive: 'RWD', loadFront: .46, wheelbase: 2.4, width: 1.79, height: 1.1, length: 3.96, center: .44, rearGrip: 1.08, tire: .314, gears: [63, 97, 138, 186, 232, 280] },
  { name: 'Rivet SX', type: 'РАЛЛИЙНЫЙ ХЭТЧБЕК', body: 'hatch', paint: 0x56b79b, power: 245, mass: 1160, drive: 'FWD', loadFront: .61, wheelbase: 2.48, width: 1.77, height: 1.43, length: 3.83, center: .52, tire: .33, gears: [58, 93, 132, 177, 229] },
  { name: 'Dustjack R', type: 'СПОРТИВНЫЙ БАГГИ', body: 'buggy', paint: 0xe0aa48, power: 320, mass: 995, drive: 'AWD', loadFront: .44, wheelbase: 2.54, width: 1.93, height: 1.46, length: 3.64, center: .57, tire: .39, track: 1.83, gears: [62, 99, 138, 185, 238] },
  { name: 'Apex F1', type: 'ФОРМУЛА-1', body: 'formula', paint: 0xc92d42, accent: 0xf3c65a, power: 985, mass: 798, drive: 'RWD', loadFront: .46, wheelbase: 3.59, width: 2, height: 1.03, length: 5.38, center: .31, tire: .36, track: 1.72, aero: 2.15, drag: .55, launch: 13, steerLock: .44, steerResponse: 7.4, rearGrip: 1.17,
    brakes: { forcePerMass: 26, frontBias: .57 }, gears: [95, 132, 172, 213, 253, 289, 321, 355] },
  { name: 'Apex F4', type: 'ФОРМУЛА-4', body: 'formula', paint: 0x526fc1, accent: 0xe1e7ed, power: 180, mass: 570, drive: 'RWD', loadFront: .47, wheelbase: 2.75, width: 1.75, height: .99, length: 4.53, center: .34, tire: .295, track: 1.50, aero: .55, drag: .44, launch: 11, steerLock: .49, steerResponse: 7.4, rearGrip: 1.12,
    brakes: { forcePerMass: 17, frontBias: .60 }, gears: [65, 94, 123, 151, 180, 230] },
];

export const compounds = [
  { name: 'Спорт', mu: 1.04, stiffness: 1, detail: 'Дорожные спортивные', tread: true },
  { name: 'Слики', mu: 1.29, stiffness: 1.17, detail: 'Для сухого асфальта', tread: false },
];

