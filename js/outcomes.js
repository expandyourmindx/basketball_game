/* =====================================================================
   OUTCOMES AND ANIMATIONS
   Parameterized arcs (1.2s - 1.6s) with ball spin, net jiggle,
   subtle camera shake, and feature-detected haptics.
   ===================================================================== */
import { CONFIG } from "./config.js";
import { baseBallPos, getSceneRefs } from "./scene.js";
import { playSound } from "./audio.js";
import { triggerMadeShotFx } from "./fx.js";

export const shotAnim = {
  active: false,
  elapsed: 0,
  duration: 1.4,
  outcome: null,
  variant: 0,
  isBonus: false,
  netTriggered: false,
  impactSoundTriggered: false,
  bounceSoundTriggered: false,
  feedbackTriggered: false,
  doneHoldTimer: 0,
  spinSpeed: { x: -11, y: 0, z: 0 },
};

const netJiggle = {
  amplitude: 0,
  time: 0,
  swishSnap: false,
};

const camShake = {
  intensity: 0,
  duration: 0,
  elapsed: 0,
};

function triggerHaptic(pattern) {
  try {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(pattern);
    }
  } catch (err) {
    // Ignore unsupported haptic errors
  }
}

function triggerNetJiggle(amplitude, isSwish) {
  netJiggle.amplitude = amplitude;
  netJiggle.time = 0;
  netJiggle.swishSnap = !!isSwish;
}

function triggerCameraShake(intensity, duration) {
  camShake.intensity = intensity;
  camShake.duration = duration;
  camShake.elapsed = 0;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

// Smooth quadratic Bezier arc helper
function evalArc(p0, p1, p2, t) {
  const inv = 1 - t;
  return {
    x: inv * inv * p0.x + 2 * inv * t * p1.x + t * t * p2.x,
    y: inv * inv * p0.y + 2 * inv * t * p1.y + t * t * p2.y,
    z: inv * inv * p0.z + 2 * inv * t * p1.z + t * t * p2.z,
  };
}

export function startShotAnimation(outcome, isBonus) {
  shotAnim.active = true;
  shotAnim.elapsed = 0;
  shotAnim.outcome = outcome;
  shotAnim.isBonus = !!isBonus;
  shotAnim.netTriggered = false;
  shotAnim.impactSoundTriggered = false;
  shotAnim.bounceSoundTriggered = false;
  shotAnim.feedbackTriggered = false;
  shotAnim.doneHoldTimer = 0;

  // Pick a sub-variant for variety on MAKE and MISS
  if (outcome === "make") {
    shotAnim.variant = Math.floor(Math.random() * 3); // 0: rattle, 1: backboard, 2: roll
    shotAnim.duration = shotAnim.variant === 2 ? 1.55 : 1.45;
    shotAnim.spinSpeed = { x: -12, y: (Math.random() - 0.5) * 2.5, z: (Math.random() - 0.5) * 1.5 };
  } else if (outcome === "swish") {
    shotAnim.variant = 0;
    shotAnim.duration = 1.25;
    shotAnim.spinSpeed = { x: -14, y: 0.4, z: 0 };
  } else if (outcome === "nearMissEarly" || outcome === "nearMissLate") {
    shotAnim.variant = 0;
    shotAnim.duration = 1.4;
    shotAnim.spinSpeed = { x: -10.5, y: outcome === "nearMissEarly" ? -1.8 : 1.8, z: 0.8 };
  } else {
    shotAnim.variant = Math.floor(Math.random() * 2); // 0: brick/backboard, 1: airball/long
    shotAnim.duration = 1.38;
    shotAnim.spinSpeed = { x: -9.5, y: outcome === "missEarly" ? -2.2 : 2.2, z: 1.2 };
  }
}

function getShotPosition(u) {
  const start = { x: baseBallPos.x, y: baseBallPos.y, z: baseBallPos.z };
  const hoop = { x: CONFIG.scene.hoopX, y: CONFIG.scene.hoopY, z: CONFIG.scene.hoopZ };
  const rimR = CONFIG.scene.rimRadius;
  const boardZ = hoop.z - 0.24;

  // SWISH: Clean high arc straight through the hoop and drop
  if (shotAnim.outcome === "swish") {
    if (u < 0.62) {
      const t = u / 0.62;
      return evalArc(
        start,
        { x: hoop.x, y: hoop.y + 1.85, z: (start.z + hoop.z) * 0.48 },
        { x: hoop.x, y: hoop.y + 0.05, z: hoop.z },
        t
      );
    } else {
      const t = (u - 0.62) / 0.38;
      return {
        x: hoop.x + Math.sin(t * Math.PI) * 0.015,
        y: lerp(hoop.y + 0.05, 0.14, t * t),
        z: lerp(hoop.z, hoop.z + 0.16, t),
      };
    }
  }

  // MAKE: 0 = rattle in, 1 = off backboard & in, 2 = roll around rim & drop
  if (shotAnim.outcome === "make") {
    if (shotAnim.variant === 0) {
      // Rattle-in on rim
      if (u < 0.56) {
        return evalArc(
          start,
          { x: hoop.x + 0.04, y: hoop.y + 1.9, z: (start.z + hoop.z) * 0.46 },
          { x: hoop.x + rimR * 0.72, y: hoop.y + 0.1, z: hoop.z - rimR * 0.35 },
          u / 0.56
        );
      } else if (u < 0.74) {
        const t = (u - 0.56) / 0.18;
        return {
          x: lerp(hoop.x + rimR * 0.72, hoop.x - rimR * 0.45, t),
          y: hoop.y + 0.1 + Math.sin(t * Math.PI) * 0.24,
          z: lerp(hoop.z - rimR * 0.35, hoop.z + rimR * 0.2, t),
        };
      } else {
        const t = (u - 0.74) / 0.26;
        return {
          x: lerp(hoop.x - rimR * 0.45, hoop.x, Math.min(1, t * 2.2)),
          y: lerp(hoop.y + 0.1, 0.14, t * t),
          z: lerp(hoop.z + rimR * 0.2, hoop.z + 0.12, t),
        };
      }
    } else if (shotAnim.variant === 1) {
      // Off the backboard and in
      if (u < 0.54) {
        return evalArc(
          start,
          { x: hoop.x, y: hoop.y + 1.95, z: (start.z + boardZ) * 0.46 },
          { x: hoop.x + 0.06, y: hoop.y + 0.44, z: boardZ },
          u / 0.54
        );
      } else if (u < 0.70) {
        const t = (u - 0.54) / 0.16;
        return {
          x: lerp(hoop.x + 0.06, hoop.x, t),
          y: lerp(hoop.y + 0.44, hoop.y + 0.06, t * t),
          z: lerp(boardZ, hoop.z, t),
        };
      } else {
        const t = (u - 0.70) / 0.30;
        return {
          x: hoop.x,
          y: lerp(hoop.y + 0.06, 0.14, t * t),
          z: lerp(hoop.z, hoop.z + 0.25, t),
        };
      }
    } else {
      // Rolls around the rim and drops
      if (u < 0.52) {
        return evalArc(
          start,
          { x: hoop.x, y: hoop.y + 1.88, z: (start.z + hoop.z) * 0.47 },
          { x: hoop.x - rimR * 0.85, y: hoop.y + 0.12, z: hoop.z },
          u / 0.52
        );
      } else if (u < 0.80) {
        const t = (u - 0.52) / 0.28;
        const angle = Math.PI + t * Math.PI * 1.45;
        const radius = rimR * (0.85 - t * 0.55);
        return {
          x: hoop.x + Math.cos(angle) * radius,
          y: hoop.y + 0.12 - t * 0.08 + Math.sin(t * Math.PI * 2) * 0.03,
          z: hoop.z + Math.sin(angle) * radius,
        };
      } else {
        const t = (u - 0.80) / 0.20;
        return {
          x: lerp(hoop.x + 0.04, hoop.x, t),
          y: lerp(hoop.y + 0.04, 0.14, t * t),
          z: lerp(hoop.z, hoop.z + 0.12, t),
        };
      }
    }
  }

  // NEAR MISS: Early = front rim out, Late = back rim out
  if (shotAnim.outcome === "nearMissEarly") {
    const hit = { x: hoop.x + 0.04, y: hoop.y + 0.08, z: hoop.z + rimR + 0.06 };
    if (u < 0.58) {
      return evalArc(
        start,
        { x: hoop.x, y: hoop.y + 1.65, z: (start.z + hit.z) * 0.48 },
        hit,
        u / 0.58
      );
    } else {
      const t = (u - 0.58) / 0.42;
      return evalArc(
        hit,
        { x: hoop.x + 0.35, y: hoop.y + 0.95, z: hit.z + 1.05 },
        { x: hoop.x + 0.65, y: 0.14, z: hit.z + 2.35 },
        t
      );
    }
  }
  if (shotAnim.outcome === "nearMissLate") {
    const hit = { x: hoop.x - 0.04, y: hoop.y + 0.1, z: hoop.z - rimR - 0.02 };
    if (u < 0.58) {
      return evalArc(
        start,
        { x: hoop.x, y: hoop.y + 2.0, z: (start.z + hit.z) * 0.46 },
        hit,
        u / 0.58
      );
    } else {
      const t = (u - 0.58) / 0.42;
      return evalArc(
        hit,
        { x: hoop.x - 0.55, y: hoop.y + 1.05, z: hit.z + 0.85 },
        { x: hoop.x - 1.15, y: 0.14, z: hit.z + 2.1 },
        t
      );
    }
  }

  // MISS: Early = short (front rim brick or airball), Late = long (back rim or backboard)
  if (shotAnim.outcome === "missEarly") {
    if (shotAnim.variant === 0) {
      // Short front-rim brick
      const hit = { x: hoop.x - 0.12, y: hoop.y - 0.04, z: hoop.z + rimR + 0.14 };
      if (u < 0.56) {
        return evalArc(
          start,
          { x: hoop.x - 0.1, y: hoop.y + 1.25, z: (start.z + hit.z) * 0.5 },
          hit,
          u / 0.56
        );
      } else {
        const t = (u - 0.56) / 0.44;
        return evalArc(
          hit,
          { x: hoop.x - 0.65, y: hoop.y + 0.45, z: hit.z + 0.9 },
          { x: hoop.x - 1.25, y: 0.14, z: hit.z + 1.95 },
          t
        );
      }
    } else {
      // Short airball
      return evalArc(
        start,
        { x: hoop.x + 0.25, y: hoop.y + 1.05, z: hoop.z + 1.45 },
        { x: hoop.x + 0.45, y: 0.14, z: hoop.z + 0.65 },
        u
      );
    }
  }

  // MISS LATE: Long (off back of rim or backboard)
  if (shotAnim.variant === 0) {
    // Off the backboard long
    const hit = { x: hoop.x + 0.18, y: hoop.y + 0.62, z: boardZ };
    if (u < 0.56) {
      return evalArc(
        start,
        { x: hoop.x + 0.1, y: hoop.y + 2.25, z: (start.z + hit.z) * 0.45 },
        hit,
        u / 0.56
      );
    } else {
      const t = (u - 0.56) / 0.44;
      return evalArc(
        hit,
        { x: hoop.x + 0.75, y: hoop.y + 0.85, z: hit.z + 1.25 },
        { x: hoop.x + 1.35, y: 0.14, z: hit.z + 2.6 },
        t
      );
    }
  } else {
    // Off back of the rim long
    const hit = { x: hoop.x - 0.16, y: hoop.y + 0.14, z: hoop.z - rimR - 0.04 };
    if (u < 0.56) {
      return evalArc(
        start,
        { x: hoop.x - 0.08, y: hoop.y + 2.15, z: (start.z + hit.z) * 0.45 },
        hit,
        u / 0.56
      );
    } else {
      const t = (u - 0.56) / 0.44;
      return evalArc(
        hit,
        { x: hoop.x - 0.8, y: hoop.y + 1.1, z: hit.z + 1.1 },
        { x: hoop.x - 1.4, y: 0.14, z: hit.z + 2.45 },
        t
      );
    }
  }
}

export function updateShotAnimation(dt, callbacks) {
  const { ballMesh } = getSceneRefs();
  if (!shotAnim.active || !ballMesh) return;

  shotAnim.elapsed += dt;
  const u = Math.min(1, shotAnim.elapsed / shotAnim.duration);

  const pos = getShotPosition(u);
  ballMesh.position.set(pos.x, pos.y, pos.z);
  ballMesh.rotation.x += shotAnim.spinSpeed.x * dt;
  ballMesh.rotation.y += shotAnim.spinSpeed.y * dt;
  ballMesh.rotation.z += shotAnim.spinSpeed.z * dt;

  // Trigger outcome impact sounds
  if (!shotAnim.impactSoundTriggered) {
    if (shotAnim.outcome === "make") {
      if (shotAnim.variant === 1 && u >= 0.54) {
        shotAnim.impactSoundTriggered = true;
        playSound("backboardThud");
      } else if ((shotAnim.variant === 0 && u >= 0.56) || (shotAnim.variant === 2 && u >= 0.52)) {
        shotAnim.impactSoundTriggered = true;
        playSound("rimClank");
      }
    } else if (
      (shotAnim.outcome === "nearMissEarly" || shotAnim.outcome === "nearMissLate") &&
      u >= 0.58
    ) {
      shotAnim.impactSoundTriggered = true;
      playSound("rimClank");
    } else if (shotAnim.outcome === "missEarly" && shotAnim.variant === 0 && u >= 0.56) {
      shotAnim.impactSoundTriggered = true;
      playSound("rimClank");
    } else if (shotAnim.outcome === "missLate" && u >= 0.56) {
      shotAnim.impactSoundTriggered = true;
      playSound(shotAnim.variant === 0 ? "backboardThud" : "rimClank");
    }
  }

  // Trigger net jiggle, camera shake, haptics, and swish audio
  if (shotAnim.outcome === "swish" && !shotAnim.netTriggered && u >= 0.62) {
    shotAnim.netTriggered = true;
    triggerNetJiggle(0.11, true);
    triggerCameraShake(shotAnim.isBonus ? 0.085 : 0.038, shotAnim.isBonus ? 0.34 : 0.2);
    triggerHaptic([28, 45, 36]); // Double pulse on swish
    triggerMadeShotFx("swish", shotAnim.isBonus);
    playSound("swish");
    if (shotAnim.isBonus) {
      playSound("crowdSwell");
    }
  } else if (shotAnim.outcome === "make" && !shotAnim.netTriggered && u >= 0.72) {
    shotAnim.netTriggered = true;
    triggerNetJiggle(0.065, false);
    triggerHaptic(28); // Short pulse on make
    triggerMadeShotFx("make", false);
    playSound("swish");
  }

  // Floor bounce sound when the ball lands
  if (!shotAnim.bounceSoundTriggered && u >= 0.96) {
    shotAnim.bounceSoundTriggered = true;
    playSound("floorBounce");
  }

  if (!shotAnim.feedbackTriggered && u >= 0.65) {
    shotAnim.feedbackTriggered = true;
    callbacks.onFeedback(shotAnim.outcome);
  }

  if (u >= 1) {
    shotAnim.doneHoldTimer += dt;
    if (shotAnim.doneHoldTimer >= 0.45) {
      shotAnim.active = false;
      ballMesh.position.set(baseBallPos.x, baseBallPos.y, baseBallPos.z);
      ballMesh.rotation.set(0, 0, 0);
      callbacks.onComplete();
    }
  }
}

export function updateNetJiggle(dt) {
  const { netLines, netRestPositions } = getSceneRefs();
  if (!netLines || !netRestPositions || netJiggle.amplitude <= 0.0005) return;

  netJiggle.time += dt;
  netJiggle.amplitude *= Math.exp(-5.2 * dt);

  const posAttr = netLines.geometry.attributes.position;
  const arr = posAttr.array;
  const rest = netRestPositions;
  const hoopY = CONFIG.scene.hoopY;
  const hoopX = CONFIG.scene.hoopX;
  const hoopZ = CONFIG.scene.hoopZ;

  for (let i = 0; i < arr.length; i += 3) {
    const rx = rest[i];
    const ry = rest[i + 1];
    const rz = rest[i + 2];
    // Pin the top ring to the rim; move lower rings more
    const weight = Math.max(0, Math.min(1, (hoopY - ry) / 0.42));
    if (weight > 0.01) {
      const dx = rx - hoopX;
      const dz = rz - hoopZ;
      const radial = netJiggle.swishSnap
        ? Math.sin(netJiggle.time * 22) * netJiggle.amplitude * 1.4
        : Math.sin(netJiggle.time * 16 + rx * 6) * netJiggle.amplitude;
      const swayX = Math.sin(netJiggle.time * 18 + ry * 8) * netJiggle.amplitude * 0.45;
      arr[i] = rx + dx * radial * weight * 4.0 + swayX * weight;
      arr[i + 1] =
        ry +
        (netJiggle.swishSnap
          ? Math.abs(Math.cos(netJiggle.time * 14)) * netJiggle.amplitude * 0.5 * weight
          : 0);
      arr[i + 2] = rz + dz * radial * weight * 4.0;
    }
  }
  posAttr.needsUpdate = true;

  if (netJiggle.amplitude <= 0.0005) {
    // Restore exact rest positions
    for (let i = 0; i < arr.length; i++) {
      arr[i] = rest[i];
    }
    posAttr.needsUpdate = true;
    netJiggle.amplitude = 0;
  }
}

export function updateCameraShake(dt) {
  const { camera } = getSceneRefs();
  if (!camera) return;
  const baseX = CONFIG.scene.cameraPos.x;
  const baseY = CONFIG.scene.cameraPos.y;
  const baseZ = CONFIG.scene.cameraPos.z;

  if (camShake.elapsed < camShake.duration && camShake.intensity > 0) {
    camShake.elapsed += dt;
    const decay = Math.max(0, 1 - camShake.elapsed / camShake.duration);
    const mag = camShake.intensity * decay;
    camera.position.set(
      baseX + (Math.random() - 0.5) * 2 * mag,
      baseY + (Math.random() - 0.5) * 2 * mag,
      baseZ
    );
  } else {
    camera.position.set(baseX, baseY, baseZ);
  }
}
