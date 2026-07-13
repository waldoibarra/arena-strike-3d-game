// Every gameplay-tuning number lives here. Balance the game in this file,
// not by hunting magic numbers through feature modules.

export const ARENA_SIZE = 60;
export const WALL_HEIGHT = 5;
export const EYE_HEIGHT = 1.7;

// The campaign: clear all MAX_LEVEL waves to win. WAVE_SIZES[level-1]
// is how many bots spawn at that threat level.
export const MAX_LEVEL = 5;
export const WAVE_SIZES = [2, 3, 5, 8, 12];
export const MAX_ACTIVE_ENEMIES = 5;

// Seconds between clearing a level and the next wave spawning — gives the
// player a breather and a window to grab the dropped weapon. Collecting
// the weapon pickup during this gap skips the wait and starts the next
// wave immediately (see main.js's weaponCollected handling).
export const NEXT_LEVEL_COUNTDOWN = 10;

export const PLAYER = {
  MAX_HP: 100,
  MAX_SHIELD: 50,
  SPEED: 10,
  TURN_SPEED: 2.4, // rad/s
  RADIUS: 0.6,
  FIRE_COOLDOWN: 0.28,
  BULLET_DAMAGE: 25,
};

// Threat level 1 enemy stats. difficultyFor scales them up per level;
// nothing needs caps because the campaign ends at MAX_LEVEL.
export const ENEMY = {
  MAX_HP: 90,
  SPEED: 5.5,
  RADIUS: 0.8,
  HIT_HEIGHT: 2.7,
  FIRE_COOLDOWN: 1.2,
  BULLET_DAMAGE: 10,
  PREFERRED_RANGE: 14,
  MAX_SHOOT_RANGE: 35,
  AIM_SPREAD: 0.09, // radians of inaccuracy
  WAVE_DELAY: 3.0,  // seconds between clearing a wave and the next one
};

export function difficultyFor(level) {
  const t = level - 1;
  return {
    level,
    speed: ENEMY.SPEED + 0.7 * t,
    fireCooldown: ENEMY.FIRE_COOLDOWN * Math.pow(0.82, t),
    bulletDamage: ENEMY.BULLET_DAMAGE + 5 * t,
    aimSpread: ENEMY.AIM_SPREAD * Math.pow(0.82, t),
    maxHp: ENEMY.MAX_HP + 25 * t,
  };
}

// The final boss: a single huge, tanky enemy that spawns after the
// MAX_LEVEL wave is cleared. RADIUS/HIT_HEIGHT keep the same ratio to
// SCALE (in themes.js, the boss's visual look) as a normal enemy's
// ENEMY.RADIUS/HIT_HEIGHT do to its scale-1 mesh, so hits still land
// where the model looks like it should.
export const BOSS = {
  MAX_HP: 3000,
  RADIUS: 2.8,
  HIT_HEIGHT: 9.5,
  SPEED: 4.5,
  PREFERRED_RANGE: 20,
  MAX_SHOOT_RANGE: 45,
  FIRE_COOLDOWN: 1.4,   // seconds between bursts
  BURST_SHOTS: 3,
  BURST_GAP: 0.12,      // seconds between shots within a burst
  BULLET_DAMAGE: 14,    // per shot
  BULLET_SIZE: 0.24,
  AIM_SPREAD: 0.05,
  ADD_INTERVAL: 9.0,    // seconds between the boss summoning helper enemies
  ADD_COUNT: 2,
};

export function bossDifficulty() {
  return {
    level: MAX_LEVEL,
    speed: BOSS.SPEED,
    fireCooldown: BOSS.FIRE_COOLDOWN,
    bulletDamage: BOSS.BULLET_DAMAGE,
    bulletSize: BOSS.BULLET_SIZE,
    aimSpread: BOSS.AIM_SPREAD,
    maxHp: BOSS.MAX_HP,
    radius: BOSS.RADIUS,
    hitHeight: BOSS.HIT_HEIGHT,
    preferredRange: BOSS.PREFERRED_RANGE,
    maxShootRange: BOSS.MAX_SHOOT_RANGE,
    isBoss: true,
    burstShots: BOSS.BURST_SHOTS,
    burstGap: BOSS.BURST_GAP,
  };
}

// Minimum real mouse movement (pixels, per event) before hud.js's cursor
// auto-hide treats it as intentional. Several controllers (DualSense's
// touchpad in particular) are recognized by the OS as a pointing device,
// so a thumb merely resting near it generates a steady trickle of tiny
// mousemove jitter — without this floor that jitter keeps re-arming the
// hide timer forever and the cursor never appears to hide during
// controller play.
export const CURSOR_WAKE_PX = 4;

export const GAMEPAD = {
  DEADZONE: 0.15, // analog stick magnitude below this is treated as zero
  TURN_SENSITIVITY: 1.6, // multiplier applied to right-stick turn
};

// Optional mouse/trackpad look, engaged only under Pointer Lock (see
// input.js). Radians of yaw per pixel of raw movementX; additive to
// keyboard arrows and the gamepad right stick, which keep working as rates
// (* dt) — this is a displacement applied directly, no dt multiplication.
export const MOUSE = {
  SENSITIVITY: 0.0022,
};

// Aim aid: a live enemy within LOCK_RANGE whose angle from the camera's
// forward vector is within LOCK_ANGLE turns the crosshair red (visual cue).
// A wider cone (ASSIST_ANGLE) triggers gentle magnetism — the player's yaw
// is nudged toward the target each frame. ASSIST_STRENGTH is the fraction of
// the angular error corrected per second; keep it low so manual aim dominates.
export const AIM = {
  LOCK_ANGLE: 0.06,    // radians — red-crosshair visual cue
  LOCK_RANGE: 35,      // world units
  ASSIST_ANGLE: 0.12,  // radians — magnetism cone half-angle
  ASSIST_STRENGTH: 4.0, // fraction of error corrected per second
};

// Weapon tiers — one per campaign level. The player starts at tier 0
// (Pistol) and upgrades by collecting a weapon pickup after each level.
// Each tier has distinct damage, fire rate, bullet speed/size, color,
// and a dedicated fire sound preset.
export const WEAPONS = [
  { name: 'Pistol',        damage: 10, fireCooldown: 0.28, bulletSpeed: 42,  bulletSize: 0.08, color: 0x66ffcc, bulletColor: 0x66ffcc, fireSound: 'shoot0' },
  { name: 'Pulse Rifle',   damage: 15, fireCooldown: 0.22, bulletSpeed: 55,  bulletSize: 0.10, color: 0x44ccff, bulletColor: 0x44ccff, fireSound: 'shoot1' },
  { name: 'Plasma Cannon', damage: 20, fireCooldown: 0.18, bulletSpeed: 65,  bulletSize: 0.16, color: 0xcc66ff, bulletColor: 0xcc66ff, fireSound: 'shoot2' },
  { name: 'Rail Gun',      damage: 30, fireCooldown: 0.15, bulletSpeed: 80,  bulletSize: 0.06, color: 0xffcc44, bulletColor: 0xffcc44, fireSound: 'shoot3' },
  { name: 'Nova Blaster',  damage: 40, fireCooldown: 0.12, bulletSpeed: 100, bulletSize: 0.20, color: 0xff4444, bulletColor: 0xff4444, fireSound: 'shoot4' },
];

export const BULLET = {
  SPEED: 42,
  LIFETIME: 2.0,
};

export const MEDKIT = {
  HEAL: 35,
  RADIUS: 1.3, // pickup distance from player
};
