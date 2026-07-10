// Every gameplay-tuning number lives here. Balance the game in this file,
// not by hunting magic numbers through feature modules.

export const ARENA_SIZE = 60;
export const WALL_HEIGHT = 5;
export const EYE_HEIGHT = 1.7;

export const PLAYER = {
  MAX_HP: 100,
  SPEED: 9,
  TURN_SPEED: 2.6, // rad/s
  RADIUS: 0.6,
  FIRE_COOLDOWN: 0.28,
  BULLET_DAMAGE: 25,
};

// Baseline (threat level 1) enemy stats. Stats that scale with threat
// level are computed by difficultyFor below.
export const ENEMY = {
  MAX_HP: 100,
  SPEED: 5.5,
  RADIUS: 0.8,
  HIT_HEIGHT: 2.7,
  FIRE_COOLDOWN: 1.1,
  BULLET_DAMAGE: 12,
  PREFERRED_RANGE: 14,
  MAX_SHOOT_RANGE: 35,
  AIM_SPREAD: 0.07, // radians of inaccuracy
  RESPAWN_DELAY: 1.8,
};

// Threat level = kills + 1. Every kill makes the next bot faster, more
// accurate, harder-hitting, and tougher — each stat capped so the game
// stays winnable in principle.
export function difficultyFor(level) {
  const t = level - 1;
  return {
    level,
    speed: Math.min(ENEMY.SPEED + 0.45 * t, 9.5),
    fireCooldown: Math.max(0.4, ENEMY.FIRE_COOLDOWN * Math.pow(0.92, t)),
    bulletDamage: Math.min(ENEMY.BULLET_DAMAGE + 1.5 * t, 30),
    aimSpread: Math.max(0.02, ENEMY.AIM_SPREAD * Math.pow(0.9, t)),
    maxHp: Math.min(ENEMY.MAX_HP + 15 * t, 220),
  };
}

export const BULLET = {
  SPEED: 42,
  LIFETIME: 2.0,
};

export const MEDKIT = {
  HEAL: 35,
  RADIUS: 1.3, // pickup distance from player
};
