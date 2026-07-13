// One theme per threat level: the world and the bots start friendly and
// turn hostile together. THEMES[level - 1] drives the scene lighting,
// arena materials, and the enemy's appearance.
//
// enemy style knobs:
//   round  — spherical head (cute) vs angular cone helmet (hostile)
//   eyes   — 1 (friendly cyclops) or 2 (predator stare)
//   horns / spikes / core — menace accessories, added level by level
//   glow   — color of the light the bot casts on the floor
//   scale  — overall size multiplier

export const THEMES = [
  {
    name: 'Meadow',
    sky: 0x9ed9f7, fogNear: 55, fogFar: 115,
    hemiSky: 0xcfeaff, hemiGround: 0x4a7a55, hemiIntensity: 0.9,
    sun: 0xfff4d6, sunIntensity: 1.7,
    floorBase: '#3f8f5f', floorLine: '#5fb883',
    wall: 0x8fb3d9, obstacle: 0xd9c08c,
    enemy: {
      body: 0x8fd9ab, accent: 0x5a9a74, round: true, eyes: 1, eyeColor: 0x2b8ff0,
      horns: false, spikes: false, core: false, glow: 0x9fffcf, barrels: 1, scale: 1,
      weaponColor: 0x5a9a74,
    },
  },
  {
    name: 'Dusk',
    sky: 0xe8a76a, fogNear: 48, fogFar: 105,
    hemiSky: 0xffd9a8, hemiGround: 0x5a4a3a, hemiIntensity: 0.75,
    sun: 0xffc078, sunIntensity: 1.4,
    floorBase: '#7a6a3f', floorLine: '#9c8a54',
    wall: 0xa87f5f, obstacle: 0xc0a070,
    enemy: {
      body: 0xe0b050, accent: 0x8a6a30, round: true, eyes: 1, eyeColor: 0xff8a2b,
      horns: false, spikes: false, core: false, glow: 0xffc060, barrels: 1, scale: 1,
      weaponColor: 0x8a6a30,
    },
  },
  {
    name: 'Storm',
    sky: 0x4a5568, fogNear: 40, fogFar: 92,
    hemiSky: 0x8a9ab0, hemiGround: 0x2a3038, hemiIntensity: 0.6,
    sun: 0xb8c4d8, sunIntensity: 1.1,
    floorBase: '#2e3a4a', floorLine: '#46566a',
    wall: 0x54606e, obstacle: 0x6a7684,
    enemy: {
      body: 0x7a6090, accent: 0x453055, round: false, eyes: 2, eyeColor: 0xffb02b,
      horns: true, spikes: false, core: false, glow: 0xc090ff, barrels: 1, scale: 1.05,
      weaponColor: 0x453055,
    },
  },
  {
    name: 'Ember',
    sky: 0x2e1216, fogNear: 32, fogFar: 80,
    hemiSky: 0x8a4a3a, hemiGround: 0x1a0d0d, hemiIntensity: 0.55,
    sun: 0xff8a5c, sunIntensity: 1.0,
    floorBase: '#3a1a14', floorLine: '#5c2e1e',
    wall: 0x4a2020, obstacle: 0x6a3428,
    enemy: {
      body: 0x3a2a30, accent: 0x1a1216, round: false, eyes: 2, eyeColor: 0xff4a1a,
      horns: true, spikes: true, core: false, glow: 0xff6a30, barrels: 2, scale: 1.1,
      weaponColor: 0x1a1216,
    },
  },
  {
    name: 'Inferno',
    sky: 0x120507, fogNear: 26, fogFar: 68,
    hemiSky: 0x6a1a14, hemiGround: 0x0d0508, hemiIntensity: 0.5,
    sun: 0xff3a2a, sunIntensity: 0.9,
    floorBase: '#26060a', floorLine: '#571016',
    wall: 0x3a0d12, obstacle: 0x571a1f,
    enemy: {
      body: 0x14141c, accent: 0x0a0a0e, round: false, eyes: 2, eyeColor: 0xff2a1a,
      horns: true, spikes: true, core: true, glow: 0xff2200, barrels: 2, scale: 1.15,
      weaponColor: 0x0a0a0e,
    },
    // The final boss: same silhouette language as the Inferno grunt
    // (angular, horned, spiked, cored) but huge and a deeper red glow.
    boss: {
      body: 0x0a0a0e, accent: 0x2a0508, round: false, eyes: 2, eyeColor: 0xff0000,
      horns: true, spikes: true, core: true, glow: 0xff1100, barrels: 3, scale: 3.5,
      weaponColor: 0x2a0508,
    },
  },
];
