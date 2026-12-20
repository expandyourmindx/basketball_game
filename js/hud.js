/* =====================================================================
   HUD
   Score readout, result pop, bonus banner, splash, start & summary cards.
   ===================================================================== */
import { getDisplayOutcome, roundState } from "./scoring.js";

const hudScoreEl = document.getElementById("hud-score");
const resultPopEl = document.getElementById("result-pop");
const bonusBannerEl = document.getElementById("bonus-banner");
const startScreenEl = document.getElementById("start-screen");
const startBtnEl = document.getElementById("start-btn");
const splashScreenEl = document.getElementById("splash-screen");
const summaryScreenEl = document.getElementById("summary-screen");
const summaryRowsEl = document.getElementById("summary-rows");
const summaryFinalScoreEl = document.getElementById("summary-final-score");
const playAgainBtnEl = document.getElementById("play-again-btn");

let splashDismissed = false;
let splashTimerId = null;

export function dismissSplash() {
  if (splashDismissed || !splashScreenEl) return;
  splashDismissed = true;
  if (splashTimerId) {
    clearTimeout(splashTimerId);
    splashTimerId = null;
  }
  splashScreenEl.classList.add("fade-out");
  setTimeout(function () {
    if (splashScreenEl && splashScreenEl.parentNode) {
      splashScreenEl.parentNode.removeChild(splashScreenEl);
    }
  }, 600);
}

export function startSplashTimer() {
  splashTimerId = setTimeout(dismissSplash, 2000);
}

export function updateScoreHUD() {
  if (hudScoreEl) {
    hudScoreEl.textContent = String(roundState.score);
  }
}

export function showResultPop(outcome) {
  if (!resultPopEl) return;
  const display = getDisplayOutcome(outcome);
  resultPopEl.textContent = display;
  resultPopEl.className = "";
  // Force reflow so rapid replays always re-trigger animation
  void resultPopEl.offsetWidth;
  resultPopEl.className = "show " + display.toLowerCase();
}

export function showBonusBanner() {
  if (!bonusBannerEl) return;
  bonusBannerEl.className = "";
  void bonusBannerEl.offsetWidth;
  bonusBannerEl.className = "show";
}

export function showSummaryCard() {
  if (summaryRowsEl) {
    summaryRowsEl.innerHTML = "";
    const allRows = roundState.results.slice();
    if (roundState.bonusResult) {
      allRows.push(roundState.bonusResult);
    }
    allRows.forEach(function (item) {
      const row = document.createElement("div");
      row.className = "summary-row";
      const cls = "tag-" + item.displayOutcome.toLowerCase();
      row.innerHTML =
        '<span class="row-label">' +
        item.label +
        "</span>" +
        '<span class="row-outcome ' +
        cls +
        '">' +
        item.displayOutcome +
        ' <span class="row-pts">(' +
        item.ptsLabel +
        ")</span></span>";
      summaryRowsEl.appendChild(row);
    });
  }
  if (summaryFinalScoreEl) {
    summaryFinalScoreEl.textContent = String(roundState.score);
  }
  if (summaryScreenEl) {
    summaryScreenEl.classList.remove("hidden");
  }
}

export function initHud(callbacks) {
  if (splashScreenEl) {
    splashScreenEl.addEventListener("pointerdown", function (e) {
      e.stopPropagation();
      dismissSplash();
    });
  }

  if (startBtnEl) {
    startBtnEl.addEventListener("pointerdown", function (e) {
      e.stopPropagation();
      if (startScreenEl) {
        startScreenEl.classList.add("hidden");
      }
      callbacks.onStart();
    });
  }

  if (playAgainBtnEl) {
    playAgainBtnEl.addEventListener("pointerdown", function (e) {
      e.stopPropagation();
      if (summaryScreenEl) {
        summaryScreenEl.classList.add("hidden");
      }
      callbacks.onPlayAgain();
    });
  }
}
