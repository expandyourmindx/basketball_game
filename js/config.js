/* =====================================================================
   CONFIG
   Every tunable parameter lives here for easy live tuning.
   ===================================================================== */
export const CONFIG = {
  throws: [
    { label: "1 / 3", make: 0.54, swish: 0.1, drift: 0, sweep: 1.2 },
    { label: "2 / 3", make: 0.35, swish: 0.07, drift: 0.15, sweep: 1.1 },
    { label: "3 / 3", make: 0.16, swish: 0.04, drift: 0.3, sweep: 1 },
  ],
  bonus: { label: "BONUS", make: 0.16, swish: 0.02, drift: 0.3, sweep: 0.75 },
  nearMissBand: 0.04, // Invisible band on each side of the green MAKE zone
  meterStartDelay: 0.6, // Seconds after ball reset before sweep starts
  tapMaxMovePx: 20, // Max pointer movement (px) to count as a tap instead of a flick
  scene: {
    hoopX: 0,
    hoopY: 3.05,
    hoopZ: -4.2,
    rimRadius: 0.24,
    ballRadius: 0.135,
    cameraPos: { x: 0, y: 1.95, z: 2.35 },
    ballRestOffset: { x: 0, y: -0.58, z: -1.45 },
  },
  fx: {
    sliceDuration: 0.3,
    sliceWidthMake: 6,
    sliceWidthSwish: 12,
    sliceWidthNearMiss: 3,
    sliceWidthMiss: 5,
    make: {
      color: 0x4ade80,
      duration: 0.42,
      rimEmissive: 0.9,
      glowScale: 1.35,
      glowOpacity: 0.52,
    },
    swish: {
      color: 0xc084fc,
      duration: 0.6,
      rimEmissive: 1.55,
      squareEmissive: 1.15,
      glowScale: 2.25,
      glowOpacity: 0.8,
      flashOpacity: 0.15,
      flashDuration: 0.25,
    },
    bonusSwish: {
      color: 0xc084fc,
      goldColor: 0xffd166,
      duration: 0.95,
      rimEmissive: 2.0,
      squareEmissive: 1.55,
      glowScale: 3.0,
      glowOpacity: 0.95,
      flashOpacity: 0.24,
      flashDuration: 0.42,
      sparkleCount: 18,
      sparkleDuration: 0.78,
    },
  },
};
