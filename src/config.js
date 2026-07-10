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

export const BULLET = {
  SPEED: 42,
  LIFETIME: 2.0,
};

export const KILL_HEAL = 30;
