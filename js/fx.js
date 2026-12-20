/* =====================================================================
   VISUAL EFFECTS
   Meter slice streaks, rim/net/backboard glow, screen flash, sparkles.
   All driven by performance.now deltas.
   ===================================================================== */
import * as THREE from "three";
import { CONFIG } from "./config.js";
import { getSceneRefs } from "./scene.js";

const meterBarEl = document.getElementById("meter-bar");
const screenFlashEl = document.getElementById("screen-flash");

const activeSlices = [];
const hoopFx = {
  active: false,
  elapsed: 0,
  duration: 0,
  color: new THREE.Color(0xffffff),
  baseNetColor: new THREE.Color(0xffffff),
  rimIntensity: 0,
  squareIntensity: 0,
  glowScale: 1,
  glowOpacity: 0,
  isBonus: false,
};
const screenFlash = {
  active: false,
  elapsed: 0,
  duration: 0,
  maxOpacity: 0,
};

export function spawnMeterSlice(pos, outcome) {
  if (!meterBarEl) return;
  const slice = document.createElement("div");
  slice.className = "meter-slice";
  slice.style.left = (pos * 100).toFixed(3) + "%";

  let widthPx = CONFIG.fx.sliceWidthMiss;
  let duration = CONFIG.fx.sliceDuration;
  let scaleY = 1;

  if (outcome === "swish") {
    widthPx = CONFIG.fx.sliceWidthSwish;
    slice.style.background =
      "linear-gradient(180deg, #f3e8ff 0%, #c084fc 50%, #f3e8ff 100%)";
    slice.style.boxShadow =
      "0 0 18px 4px rgba(192, 132, 252, 0.95), 0 0 6px #ffffff";
    scaleY = 1.25;
  } else if (outcome === "make") {
    widthPx = CONFIG.fx.sliceWidthMake;
    slice.style.background =
      "linear-gradient(180deg, #dcfce7 0%, #4ade80 50%, #dcfce7 100%)";
    slice.style.boxShadow = "0 0 10px 2px rgba(74, 222, 128, 0.85)";
    scaleY = 1.1;
  } else if (outcome === "nearMissEarly" || outcome === "nearMissLate") {
    // Dull white flick, noticeably smaller than a make slice
    widthPx = CONFIG.fx.sliceWidthNearMiss;
    duration = CONFIG.fx.sliceDuration * 0.72;
    slice.style.background = "rgba(226, 232, 240, 0.55)";
    slice.style.boxShadow = "none";
    scaleY = 0.65;
  } else {
    // Translucent white streak for regular miss
    widthPx = CONFIG.fx.sliceWidthMiss;
    slice.style.background = "rgba(255, 255, 255, 0.55)";
    slice.style.boxShadow = "0 0 6px rgba(255, 255, 255, 0.35)";
    scaleY = 0.92;
  }

  slice.style.width = widthPx + "px";
  slice.style.opacity = "1";
  slice.style.transform = "translateX(-50%) scaleY(" + scaleY + ")";
  meterBarEl.appendChild(slice);

  activeSlices.push({
    el: slice,
    elapsed: 0,
    duration: duration,
    baseScaleY: scaleY,
  });
}

function triggerScreenFlash(cssColor, maxOpacity, duration) {
  if (!screenFlashEl) return;
  screenFlashEl.style.backgroundColor = cssColor;
  screenFlash.active = true;
  screenFlash.elapsed = 0;
  screenFlash.duration = duration;
  screenFlash.maxOpacity = maxOpacity;
  screenFlashEl.style.opacity = String(maxOpacity);
}

function spawnSparkleBurst() {
  const { sparkleParticles } = getSceneRefs();
  const life = CONFIG.fx.bonusSwish.sparkleDuration;
  const rimR = CONFIG.scene.rimRadius;
  for (let i = 0; i < sparkleParticles.length; i++) {
    const p = sparkleParticles[i];
    const angle = (i / sparkleParticles.length) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
    const speed = 1.0 + Math.random() * 1.4;
    p.mesh.position.set(
      CONFIG.scene.hoopX + Math.cos(angle) * rimR,
      CONFIG.scene.hoopY + 0.02,
      CONFIG.scene.hoopZ + Math.sin(angle) * rimR
    );
    p.vx = Math.cos(angle) * speed;
    p.vy = 1.1 + Math.random() * 1.5;
    p.vz = Math.sin(angle) * speed * 0.8;
    p.age = 0;
    p.life = life * (0.75 + Math.random() * 0.4);
    p.rotSpeed = 5 + Math.random() * 6;
    p.mesh.scale.setScalar(0.8 + Math.random() * 0.7);
    p.mesh.material.opacity = 1;
    p.mesh.visible = true;
  }
}

export function triggerMadeShotFx(outcome, isBonus) {
  if (outcome === "make") {
    const cfg = CONFIG.fx.make;
    hoopFx.active = true;
    hoopFx.elapsed = 0;
    hoopFx.duration = cfg.duration;
    hoopFx.color.setHex(cfg.color);
    hoopFx.rimIntensity = cfg.rimEmissive;
    hoopFx.squareIntensity = 0;
    hoopFx.glowScale = cfg.glowScale;
    hoopFx.glowOpacity = cfg.glowOpacity;
    hoopFx.isBonus = false;
  } else if (outcome === "swish" && !isBonus) {
    const cfg = CONFIG.fx.swish;
    hoopFx.active = true;
    hoopFx.elapsed = 0;
    hoopFx.duration = cfg.duration;
    hoopFx.color.setHex(cfg.color);
    hoopFx.rimIntensity = cfg.rimEmissive;
    hoopFx.squareIntensity = cfg.squareEmissive;
    hoopFx.glowScale = cfg.glowScale;
    hoopFx.glowOpacity = cfg.glowOpacity;
    hoopFx.isBonus = false;

    triggerScreenFlash("rgba(192, 132, 252, 1)", cfg.flashOpacity, cfg.flashDuration);
  } else if (outcome === "swish" && isBonus) {
    const cfg = CONFIG.fx.bonusSwish;
    hoopFx.active = true;
    hoopFx.elapsed = 0;
    hoopFx.duration = cfg.duration;
    hoopFx.color.setHex(cfg.goldColor);
    hoopFx.rimIntensity = cfg.rimEmissive;
    hoopFx.squareIntensity = cfg.squareEmissive;
    hoopFx.glowScale = cfg.glowScale;
    hoopFx.glowOpacity = cfg.glowOpacity;
    hoopFx.isBonus = true;

    triggerScreenFlash("rgba(255, 209, 102, 1)", cfg.flashOpacity, cfg.flashDuration);
    spawnSparkleBurst();
  }
}

export function updateVisualFx(dt) {
  const { rimMat, sqMat, netLines, hoopGlowSprite, sparkleParticles } = getSceneRefs();

  // 1. Update meter slice streaks
  for (let i = activeSlices.length - 1; i >= 0; i--) {
    const s = activeSlices[i];
    s.elapsed += dt;
    const t = Math.min(1, s.elapsed / s.duration);
    const fade = 1 - t;
    s.el.style.opacity = String(fade * fade);
    s.el.style.transform =
      "translateX(-50%) scaleX(" +
      (1 + t * 0.5).toFixed(3) +
      ") scaleY(" +
      (s.baseScaleY * (1 - t * 0.15)).toFixed(3) +
      ")";
    if (t >= 1) {
      if (s.el.parentNode) s.el.parentNode.removeChild(s.el);
      activeSlices.splice(i, 1);
    }
  }

  // 2. Update rim / net / backboard-square emissive pulse & hoop glow sprite
  if (hoopFx.active) {
    hoopFx.elapsed += dt;
    const t = Math.min(1, hoopFx.elapsed / hoopFx.duration);
    // Quick attack, smooth ease-out decay
    const env = t < 0.12 ? t / 0.12 : Math.pow(1 - (t - 0.12) / 0.88, 2);

    if (rimMat) {
      rimMat.emissive.copy(hoopFx.color);
      rimMat.emissiveIntensity = hoopFx.rimIntensity * env;
    }
    if (sqMat && hoopFx.squareIntensity > 0) {
      sqMat.emissive.copy(hoopFx.color);
      sqMat.emissiveIntensity = hoopFx.squareIntensity * env;
    }
    if (netLines && netLines.material) {
      netLines.material.color.copy(hoopFx.baseNetColor).lerp(hoopFx.color, Math.min(1, env * 0.95));
    }
    if (hoopGlowSprite) {
      hoopGlowSprite.visible = env > 0.01;
      hoopGlowSprite.material.color.copy(hoopFx.color);
      hoopGlowSprite.material.opacity = hoopFx.glowOpacity * env;
      const sc = hoopFx.glowScale * (0.75 + 0.35 * t);
      hoopGlowSprite.scale.set(sc, sc, 1);
    }

    if (t >= 1) {
      hoopFx.active = false;
      if (rimMat) rimMat.emissiveIntensity = 0;
      if (sqMat) sqMat.emissiveIntensity = 0;
      if (netLines && netLines.material) netLines.material.color.copy(hoopFx.baseNetColor);
      if (hoopGlowSprite) {
        hoopGlowSprite.visible = false;
        hoopGlowSprite.material.opacity = 0;
      }
    }
  }

  // 3. Update full-screen flash overlay
  if (screenFlash.active && screenFlashEl) {
    screenFlash.elapsed += dt;
    const t = Math.min(1, screenFlash.elapsed / screenFlash.duration);
    const alpha = screenFlash.maxOpacity * Math.pow(1 - t, 1.8);
    screenFlashEl.style.opacity = String(Math.max(0, alpha));
    if (t >= 1) {
      screenFlash.active = false;
      screenFlashEl.style.opacity = "0";
    }
  }

  // 4. Update bonus swish low-poly sparkle particles
  for (let i = 0; i < sparkleParticles.length; i++) {
    const p = sparkleParticles[i];
    if (!p.mesh.visible) continue;
    p.age += dt;
    if (p.age >= p.life) {
      p.mesh.visible = false;
      p.mesh.material.opacity = 0;
      continue;
    }
    p.vy -= 3.2 * dt; // Light gravity
    p.mesh.position.x += p.vx * dt;
    p.mesh.position.y += p.vy * dt;
    p.mesh.position.z += p.vz * dt;
    p.mesh.rotation.x += p.rotSpeed * dt;
    p.mesh.rotation.y += p.rotSpeed * 0.8 * dt;
    const fade = 1 - p.age / p.life;
    p.mesh.material.opacity = fade;
  }
}
