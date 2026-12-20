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
const startLeaderboardBtnEl = document.getElementById("start-leaderboard-btn");
const playerSelectEl = document.getElementById("player-select");
const splashScreenEl = document.getElementById("splash-screen");
const summaryScreenEl = document.getElementById("summary-screen");
const summaryRowsEl = document.getElementById("summary-rows");
const summaryFinalScoreEl = document.getElementById("summary-final-score");
const summarySaveStatusEl = document.getElementById("summary-save-status");
const summaryLeaderboardBtnEl = document.getElementById("summary-leaderboard-btn");
const playAgainBtnEl = document.getElementById("play-again-btn");
const leaderboardScreenEl = document.getElementById("leaderboard-screen");
const leaderboardRowsEl = document.getElementById("leaderboard-rows");
const leaderboardCloseBtnEl = document.getElementById("leaderboard-close-btn");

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

export function populatePlayerSelect(roster, selectedName, practiceValue, onChange) {
  if (!playerSelectEl) return;
  playerSelectEl.innerHTML = "";
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = "— Pick your name —";
  playerSelectEl.appendChild(placeholder);

  const practiceOpt = document.createElement("option");
  practiceOpt.value = practiceValue;
  practiceOpt.textContent = "Practice (not recorded)";
  if (selectedName === practiceValue) practiceOpt.selected = true;
  playerSelectEl.appendChild(practiceOpt);

  roster.forEach(function (name) {
    const opt = document.createElement("option");
    opt.value = name;
    opt.textContent = name;
    if (name === selectedName) opt.selected = true;
    playerSelectEl.appendChild(opt);
  });

  function syncStartButtonState() {
    if (!startBtnEl) return;
    startBtnEl.disabled = !playerSelectEl.value;
  }

  syncStartButtonState();

  playerSelectEl.addEventListener("change", function () {
    syncStartButtonState();
    onChange(playerSelectEl.value);
  });
}

export function getSelectedPlayerName() {
  return playerSelectEl ? playerSelectEl.value : "";
}

export function setSaveStatus(text, tone) {
  if (!summarySaveStatusEl) return;
  summarySaveStatusEl.textContent = text || "";
  summarySaveStatusEl.className = "save-status" + (tone ? " " + tone : "");
}

export function openLeaderboardModal(rows, currentPlayer, errorText) {
  if (!leaderboardScreenEl || !leaderboardRowsEl) return;
  leaderboardRowsEl.innerHTML = "";

  if (errorText) {
    const empty = document.createElement("div");
    empty.className = "lb-empty";
    empty.textContent = errorText;
    leaderboardRowsEl.appendChild(empty);
  } else if (!rows || rows.length === 0) {
    const empty = document.createElement("div");
    empty.className = "lb-empty";
    empty.textContent = "No scores yet — shoot a round!";
    leaderboardRowsEl.appendChild(empty);
  } else {
    rows.forEach(function (row, idx) {
      const el = document.createElement("div");
      el.className = "lb-row" + (row.player_name === currentPlayer ? " me" : "");

      const rank = document.createElement("span");
      rank.className = "lb-rank";
      rank.textContent = String(idx + 1);

      const info = document.createElement("div");
      info.className = "lb-name";
      info.textContent = row.player_name;
      const meta = document.createElement("span");
      meta.className = "lb-meta";
      meta.textContent =
        row.rounds_played + (row.rounds_played === 1 ? " round" : " rounds") +
        " • Best " + row.best_round;
      info.appendChild(meta);

      const score = document.createElement("span");
      score.className = "lb-score";
      score.textContent = String(row.total_score);

      el.appendChild(rank);
      el.appendChild(info);
      el.appendChild(score);
      leaderboardRowsEl.appendChild(el);
    });
  }

  leaderboardScreenEl.classList.remove("hidden");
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
      if (startBtnEl.disabled) return;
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

  if (startLeaderboardBtnEl) {
    startLeaderboardBtnEl.addEventListener("pointerdown", function (e) {
      e.stopPropagation();
      if (callbacks.onOpenLeaderboard) callbacks.onOpenLeaderboard();
    });
  }

  if (summaryLeaderboardBtnEl) {
    summaryLeaderboardBtnEl.addEventListener("pointerdown", function (e) {
      e.stopPropagation();
      if (callbacks.onOpenLeaderboard) callbacks.onOpenLeaderboard();
    });
  }

  if (leaderboardCloseBtnEl) {
    leaderboardCloseBtnEl.addEventListener("pointerdown", function (e) {
      e.stopPropagation();
      if (leaderboardScreenEl) leaderboardScreenEl.classList.add("hidden");
    });
  }
}
