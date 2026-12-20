/* =====================================================================
   METER
   Time-based ping-pong indicator and drifting target zone.
   Uses an anchored triangle-wave model so pointer event.timeStamp can
   sample the exact position regardless of frame rate.
   State: "delay" -> "sweeping" -> "pending" -> "frozen"
   ===================================================================== */
import { CONFIG } from "./config.js";

const hudThrowEl = document.getElementById("hud-throw");
const zoneMakeEl = document.getElementById("zone-make");
const zoneSwishEl = document.getElementById("zone-swish");
const meterIndicatorEl = document.getElementById("meter-indicator");
const meterHintEl = document.getElementById("meter-hint");
const meterToastEl = document.getElementById("meter-toast");

let toastTimeoutId = null;

export const meterState = {
  throwIndex: 0, // 0, 1, 2 = throws 1-3; 3 = bonus
  phase: "delay", // "delay" | "sweeping" | "pending" | "frozen"
  delayTimer: CONFIG.meterStartDelay,
  indicatorPos: 0,
  indicatorDir: 1,
  zoneCenter: 0.5,
  driftDir: 1,
  lastStopPos: null,
  lastOutcome: null,
  // Anchor snapshot for timestamp-accurate sampling
  anchorTime: 0,
  anchorIndicatorPos: 0,
  anchorIndicatorDir: 1,
  anchorZoneCenter: 0.5,
  anchorDriftDir: 1,
};

export function getCurrentThrowConfig() {
  return meterState.throwIndex < 3
    ? CONFIG.throws[meterState.throwIndex]
    : CONFIG.bonus;
}

export function setMeterHint(text) {
  if (meterHintEl) {
    meterHintEl.textContent = text;
  }
}

export function setHudThrowLabel(text) {
  if (!hudThrowEl) return;
  hudThrowEl.textContent = text;
  const isWord = /[A-Za-z]/.test(text);
  hudThrowEl.classList.toggle("hud-digits", !isWord);
}

export function showMeterToast(msg) {
  if (!meterToastEl) return;
  meterToastEl.textContent = msg;
  meterToastEl.classList.add("show");
  if (toastTimeoutId) clearTimeout(toastTimeoutId);
  toastTimeoutId = setTimeout(function () {
    meterToastEl.classList.remove("show");
  }, 1200);
}

/**
 * Pure triangle-wave bounce evaluator between [minVal, maxVal].
 * `period` is the seconds needed to traverse from minVal to maxVal once.
 */
function evalPingPong(startPos, startDir, elapsedSec, period, minVal, maxVal) {
  if (maxVal <= minVal || period <= 0) {
    return { pos: (minVal + maxVal) / 2, dir: startDir };
  }
  const span = maxVal - minVal;
  const norm = Math.max(0, Math.min(1, (startPos - minVal) / span));
  const startU = startDir >= 0 ? norm : 2 - norm;
  const distance = elapsedSec / period;
  const u = (((startU + distance) % 2) + 2) % 2;
  if (u <= 1) {
    return { pos: minVal + u * span, dir: 1 };
  }
  return { pos: minVal + (2 - u) * span, dir: -1 };
}

export function anchorSweep(now) {
  const ts = typeof now === "number" ? now : performance.now();
  meterState.anchorTime = ts;
  meterState.anchorIndicatorPos = meterState.indicatorPos;
  meterState.anchorIndicatorDir = meterState.indicatorDir;
  meterState.anchorZoneCenter = meterState.zoneCenter;
  meterState.anchorDriftDir = meterState.driftDir;
}

/**
 * Sample the meter indicator and drifting zone at a specific DOMHighResTimeStamp
 * (same timebase as performance.now() and event.timeStamp).
 */
export function sampleMeterAt(timeStamp) {
  const cfg = getCurrentThrowConfig();
  const validTs =
    typeof timeStamp === "number" && timeStamp > 0 && timeStamp < 1e11
      ? timeStamp
      : performance.now();
  const elapsedSec = Math.max(0, (validTs - meterState.anchorTime) / 1000);

  const sweepTime = Math.max(0.15, cfg.sweep);
  const ind = evalPingPong(
    meterState.anchorIndicatorPos,
    meterState.anchorIndicatorDir,
    elapsedSec,
    sweepTime,
    0,
    1
  );

  let zoneCenter = meterState.anchorZoneCenter;
  let driftDir = meterState.anchorDriftDir;
  if (cfg.drift > 0) {
    const halfMake = Math.max(0, Math.min(1, cfg.make)) / 2;
    const minCenter = halfMake;
    const maxCenter = 1 - halfMake;
    if (maxCenter > minCenter) {
      const span = maxCenter - minCenter;
      const driftPeriod = span / cfg.drift;
      const zone = evalPingPong(
        meterState.anchorZoneCenter,
        meterState.anchorDriftDir,
        elapsedSec,
        driftPeriod,
        minCenter,
        maxCenter
      );
      zoneCenter = zone.pos;
      driftDir = zone.dir;
    } else {
      zoneCenter = 0.5;
    }
  }

  return {
    indicatorPos: ind.pos,
    indicatorDir: ind.dir,
    zoneCenter,
    driftDir,
  };
}

export function renderMeterDOM() {
  const cfg = getCurrentThrowConfig();
  const makeW = Math.max(0, Math.min(1, cfg.make));
  const swishW = Math.max(0, Math.min(makeW, cfg.swish));

  const makeLeft = (meterState.zoneCenter - makeW / 2) * 100;
  const swishLeft = (meterState.zoneCenter - swishW / 2) * 100;

  if (zoneMakeEl) {
    zoneMakeEl.style.left = makeLeft + "%";
    zoneMakeEl.style.width = makeW * 100 + "%";
  }
  if (zoneSwishEl) {
    zoneSwishEl.style.left = swishLeft + "%";
    zoneSwishEl.style.width = swishW * 100 + "%";
  }
  if (meterIndicatorEl) {
    meterIndicatorEl.style.left = meterState.indicatorPos * 100 + "%";
  }
}

export function resetMeterForThrow(index) {
  meterState.throwIndex = index;
  meterState.phase = "delay";
  meterState.delayTimer = CONFIG.meterStartDelay;
  meterState.indicatorPos = 0;
  meterState.indicatorDir = 1;
  meterState.zoneCenter = 0.5;
  meterState.driftDir = Math.random() < 0.5 ? 1 : -1;
  meterState.anchorTime = performance.now();
  meterState.anchorIndicatorPos = 0;
  meterState.anchorIndicatorDir = 1;
  meterState.anchorZoneCenter = 0.5;
  meterState.anchorDriftDir = meterState.driftDir;

  const cfg = getCurrentThrowConfig();
  setHudThrowLabel(cfg.label);
  setMeterHint("Get ready...");
  renderMeterDOM();
}

export function evaluateOutcome(pos, zoneCenter) {
  const cfg = getCurrentThrowConfig();
  const center = typeof zoneCenter === "number" ? zoneCenter : meterState.zoneCenter;
  const halfSwish = Math.max(0, cfg.swish) / 2;
  const halfMake = Math.max(halfSwish * 2, cfg.make) / 2;
  const nearBand = Math.max(0, CONFIG.nearMissBand);
  const dist = pos - center;
  const absDist = Math.abs(dist);

  if (absDist <= halfSwish) return "swish";
  if (absDist <= halfMake) return "make";
  if (absDist <= halfMake + nearBand) {
    return dist < 0 ? "nearMissEarly" : "nearMissLate";
  }
  return dist < 0 ? "missEarly" : "missLate";
}

export function updateMeter(dt, now) {
  if (meterState.phase === "delay") {
    meterState.delayTimer -= dt;
    if (meterState.delayTimer <= 0) {
      const overshootMs = Math.max(0, -meterState.delayTimer * 1000);
      meterState.phase = "sweeping";
      anchorSweep((typeof now === "number" ? now : performance.now()) - overshootMs);
      setMeterHint("Tap anywhere to shoot");
    }
    renderMeterDOM();
    return;
  }

  if (meterState.phase !== "sweeping") {
    return;
  }

  const sample = sampleMeterAt(now);
  meterState.indicatorPos = sample.indicatorPos;
  meterState.indicatorDir = sample.indicatorDir;
  meterState.zoneCenter = sample.zoneCenter;
  meterState.driftDir = sample.driftDir;
  renderMeterDOM();
}
