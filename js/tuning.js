/* =====================================================================
   TUNING PANEL (DEV-ONLY)
   Live sliders for CONFIG values, Copy config JSON, and debug readout.
   Only shown and activated when the URL contains ?dev=1.
   ===================================================================== */
import { CONFIG } from "./config.js";
import { anchorSweep, meterState, renderMeterDOM } from "./meter.js";

const gearBtnEl = document.getElementById("gear-btn");
const passReadoutEl = document.getElementById("pass-readout");
const tuningScreenEl = document.getElementById("tuning-screen");
const tuningCloseBtnEl = document.getElementById("tuning-close-btn");
const tuningSlidersEl = document.getElementById("tuning-sliders");
const copyConfigBtnEl = document.getElementById("copy-config-btn");
const debugToggleEl = document.getElementById("debug-toggle");

export const isDevMode = new URLSearchParams(window.location.search).get("dev") === "1";

let debugEnabled = false;
let fpsFrames = 0;
let fpsTimer = 0;
let currentFps = 0;

export function updateDebugReadout() {
  if (!passReadoutEl) return;
  if (!isDevMode || !debugEnabled) {
    passReadoutEl.style.display = "none";
    return;
  }
  passReadoutEl.style.display = "block";
  const stopStr =
    meterState.lastStopPos !== null ? meterState.lastStopPos.toFixed(3) : "--";
  const outcomeStr = meterState.lastOutcome || "--";
  passReadoutEl.textContent =
    "Stop: " + stopStr + " | " + outcomeStr + " | " + currentFps + " FPS";
}

export function tickFpsCounter(dt) {
  if (!isDevMode) return;
  fpsFrames += 1;
  fpsTimer += dt;
  if (fpsTimer >= 0.5) {
    currentFps = Math.round(fpsFrames / fpsTimer);
    fpsFrames = 0;
    fpsTimer = 0;
    if (debugEnabled) {
      updateDebugReadout();
    }
  }
}

function addSliderRow(container, label, min, max, step, getVal, setVal) {
  const row = document.createElement("div");
  row.className = "slider-row";

  const labelRow = document.createElement("div");
  labelRow.className = "slider-label-row";
  const nameSpan = document.createElement("span");
  nameSpan.textContent = label;
  const valSpan = document.createElement("span");
  valSpan.className = "slider-val";
  valSpan.textContent = Number(getVal()).toFixed(2);
  labelRow.appendChild(nameSpan);
  labelRow.appendChild(valSpan);

  const input = document.createElement("input");
  input.type = "range";
  input.className = "tuning-slider";
  input.min = String(min);
  input.max = String(max);
  input.step = String(step);
  input.value = String(getVal());
  input.addEventListener("input", function () {
    const v = parseFloat(input.value);
    setVal(v);
    valSpan.textContent = v.toFixed(2);
    // Re-anchor the sweep so live edits never cause a discontinuity jump
    if (meterState.phase === "sweeping") {
      anchorSweep(performance.now());
    }
    renderMeterDOM();
  });

  row.appendChild(labelRow);
  row.appendChild(input);
  container.appendChild(row);
}

function buildTuningPanel() {
  if (!tuningSlidersEl) return;
  tuningSlidersEl.innerHTML = "";

  const sections = [
    { title: "Throw 1", target: CONFIG.throws[0] },
    { title: "Throw 2", target: CONFIG.throws[1] },
    { title: "Throw 3", target: CONFIG.throws[2] },
    { title: "Bonus Throw", target: CONFIG.bonus },
  ];

  sections.forEach(function (sec) {
    const group = document.createElement("div");
    group.className = "tuning-group";
    const heading = document.createElement("div");
    heading.className = "tuning-group-title";
    heading.textContent = sec.title;
    group.appendChild(heading);

    addSliderRow(group, "Make Width", 0.05, 0.7, 0.01, function () { return sec.target.make; }, function (v) { sec.target.make = v; });
    addSliderRow(group, "Swish Width", 0.01, 0.25, 0.01, function () { return sec.target.swish; }, function (v) { sec.target.swish = v; });
    addSliderRow(group, "Drift Speed", 0, 0.6, 0.01, function () { return sec.target.drift; }, function (v) { sec.target.drift = v; });
    addSliderRow(group, "Sweep Time (s)", 0.3, 2.5, 0.05, function () { return sec.target.sweep; }, function (v) { sec.target.sweep = v; });

    tuningSlidersEl.appendChild(group);
  });

  const globalGroup = document.createElement("div");
  globalGroup.className = "tuning-group";
  const globalHeading = document.createElement("div");
  globalHeading.className = "tuning-group-title";
  globalHeading.textContent = "Global";
  globalGroup.appendChild(globalHeading);

  addSliderRow(
    globalGroup,
    "Near Miss Band (each side)",
    0,
    0.15,
    0.01,
    function () { return CONFIG.nearMissBand; },
    function (v) { CONFIG.nearMissBand = v; }
  );
  addSliderRow(
    globalGroup,
    "Tap Max Move (px)",
    5,
    60,
    1,
    function () { return CONFIG.tapMaxMovePx; },
    function (v) { CONFIG.tapMaxMovePx = v; }
  );
  tuningSlidersEl.appendChild(globalGroup);
}

export function initTuning(callbacks) {
  if (!isDevMode) {
    if (gearBtnEl) gearBtnEl.style.display = "none";
    if (passReadoutEl) passReadoutEl.style.display = "none";
    if (tuningScreenEl) tuningScreenEl.classList.add("hidden");
    return;
  }

  if (gearBtnEl) {
    gearBtnEl.style.display = "inline-flex";
    gearBtnEl.addEventListener("pointerdown", function (e) {
      e.stopPropagation();
      if (callbacks && callbacks.onOpen) callbacks.onOpen();
      buildTuningPanel();
      if (tuningScreenEl) {
        tuningScreenEl.classList.remove("hidden");
      }
    });
  }

  if (tuningCloseBtnEl) {
    tuningCloseBtnEl.addEventListener("pointerdown", function (e) {
      e.stopPropagation();
      if (tuningScreenEl) {
        tuningScreenEl.classList.add("hidden");
      }
    });
  }

  if (debugToggleEl) {
    debugToggleEl.addEventListener("change", function () {
      debugEnabled = debugToggleEl.checked;
      updateDebugReadout();
    });
  }

  if (copyConfigBtnEl) {
    copyConfigBtnEl.addEventListener("click", function (e) {
      e.stopPropagation();
      const jsonText = JSON.stringify(CONFIG, null, 2);
      try {
        const ta = document.createElement("textarea");
        ta.value = jsonText;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
        copyConfigBtnEl.textContent = "Copied!";
        setTimeout(function () {
          copyConfigBtnEl.textContent = "Copy config";
        }, 1400);
      } catch (err) {
        copyConfigBtnEl.textContent = "Copy failed";
        setTimeout(function () {
          copyConfigBtnEl.textContent = "Copy config";
        }, 1400);
      }
    });
  }
}
