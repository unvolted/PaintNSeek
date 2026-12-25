/** Movement tuning. Metres, seconds. Speeds are horizontal unless noted. */
export const MOVE = {
  radius: 0.45,
  halfHeight: 0.45, // capsule cylinder half height; total height 1.8
  runSpeed: 9,
  groundAccel: 75,
  groundFriction: 60,
  /** How quickly speed above run speed fades while running (not sliding). */
  overspeedBleed: 13,
  airAccel: 42,
  gravityRise: 27,
  gravityFall: 38,
  maxFall: 48,
  jumpSpeed: 11.4,
  /** Upward speed kept when the jump key is released early. */
  jumpCut: 0.45,
  /** Share of upward ramp speed added to a jump. */
  rampJumpCarry: 0.55,
  coyote: 0.12,
  jumpBuffer: 0.14,
  slideMinStart: 4,
  slideEndSpeed: 2.2,
  slideBoost: 4.5,
  slideBoostCooldown: 0.9,
  slideFriction: 2.6,
  /** Multiplier on gravity along the slope while sliding. */
  slideSlopeGain: 1.55,
  slideTurn: 2.7, // rad/s at reference speed
  slideTurnRef: 12,
  slideJumpBonus: 1.2,
  softCap: 34,
  softCapDrag: 1.4,
  maxClimbDeg: 52,
  snap: 0.38,
  /** Upward speed above which the player may leave the ground at a crest. */
  crestLaunch: 5,
  step: 0.45,
  waterSpeed: 0.55,
  /** Sliding faster than this skims over water. */
  skimSpeed: 10.5,
  glideFall: 3.2,
};

export const CAMERA = {
  distance: 7.4,
  height: 1.55,
  minPitch: -0.95,
  maxPitch: 1.25,
  startPitch: 0.32,
  probe: 0.28,
  pullIn: 40, // approach rates per second
  pushOut: 5,
  fov: 68,
  fovSpeedGain: 0.7, // degrees per m/s above run speed
  fovMaxGain: 16,
  sensitivity: 0.0023,
};
