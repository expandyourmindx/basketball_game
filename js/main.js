/* =====================================================================
   MAIN
   Bootstrap, time-based game loop, visibility pause, and state machine.
   ===================================================================== */
import { initAudioUI, playSound, unlockAudio } from "./audio.js";
import { updateVisualFx, spawnMeterSlice } from "./fx.js";
import {
  getSelectedPlayerName,
  initHud,
  openLeaderboardModal,
  populatePlayerSelect,
  setSaveStatus,
  showBonusBanner,
  showResultPop,
  showSummaryCard,
  startSplashTimer,
  updateScoreHUD,
} from "./hud.js";
import {
  PLAYER_ROSTER,
  PRACTICE_VALUE,
  fetchLeaderboard,
  generateRoundId,
  getSavedPlayerName,
  savePlayerName,
  submitRound,
} from "./leaderboard.js";
import { initInput, resetPendingTap } from "./input.js";
import {
  anchorSweep,
  evaluateOutcome,
  meterState,
  renderMeterDOM,
  resetMeterForThrow,
  sampleMeterAt,
  setHudThrowLabel,
  setMeterHint,
  showMeterToast,
  updateMeter,
} from "./meter.js";
import {
  shotAnim,
  startShotAnimation,
  updateCameraShake,
  updateNetJiggle,
  updateShotAnimation,
} from "./outcomes.js";
import {
  handleResize,
  initScene,
  renderScene,
  updateBulbTwinkle,
  updateIdleBall,
} from "./scene.js";
import {
  areAllRegularThrowsMade,
  recordShotScore,
  resetRoundState,
  roundState,
} from "./scoring.js";
import { initTuning, tickFpsCounter, updateDebugReadout } from "./tuning.js";

let gamePhase = "start"; // "start" | "playing" | "bonusBanner" | "summary"
let isPaused = false;
let lastTime = 0;
let elapsedSimTime = 0;
let currentRoundId = "";

function resetMeter(index) {
  resetPendingTap();
  resetMeterForThrow(index);
  updateDebugReadout();
}

function resetRound() {
  currentRoundId = generateRoundId();
  setSaveStatus("", "");
  resetRoundState();
  updateScoreHUD();
  resetMeter(0);
  gamePhase = "playing";
}

function finishRoundAndSave() {
  gamePhase = "summary";
  playSound("buzzer");
  playSound("crowdSwell");
  showSummaryCard();

  const playerName = getSelectedPlayerName() || getSavedPlayerName();
  if (playerName === PRACTICE_VALUE) {
    setSaveStatus("Practice round — not saved", "");
    return;
  }
  if (!playerName) {
    setSaveStatus("Pick a name on Start to save scores", "err");
    return;
  }

  setSaveStatus("Saving score...", "");
  submitRound({
    roundId: currentRoundId,
    playerName,
    score: roundState.score,
    results: roundState.results,
    bonusResult: roundState.bonusResult,
  }).then(function (res) {
    if (res.ok) {
      setSaveStatus("Saved for " + playerName, "ok");
    } else {
      setSaveStatus("Couldn't save (offline?)", "err");
    }
  });
}

async function handleOpenLeaderboard() {
  const playerName = getSelectedPlayerName() || getSavedPlayerName();
  openLeaderboardModal([], playerName, "Loading...");
  const res = await fetchLeaderboard(30);
  if (res.ok) {
    openLeaderboardModal(res.rows, playerName, "");
  } else {
    openLeaderboardModal([], playerName, "Couldn't load leaderboard");
  }
}

function advanceAfterShot() {
  if (roundState.onBonus) {
    finishRoundAndSave();
    return;
  }

  const thrownCount = roundState.results.length;
  if (thrownCount < 3) {
    resetMeter(thrownCount);
    return;
  }

  // Check if all 3 throws were makes or swishes to unlock BONUS
  if (areAllRegularThrowsMade()) {
    roundState.bonusUnlocked = true;
    roundState.onBonus = true;
    gamePhase = "bonusBanner";
    roundState.bannerTimer = 1.45;
    showBonusBanner();
    setHudThrowLabel("BONUS");
    setMeterHint("Bonus throw unlocked!");
  } else {
    finishRoundAndSave();
  }
}

function resumeSweepingFromFreeze(showToast) {
  if (meterState.phase === "pending") {
    // Unfreeze and resume sweeping from the exact position where it froze
    meterState.phase = "sweeping";
    anchorSweep(performance.now());
    setMeterHint("Tap anywhere to shoot");
    if (showToast) {
      showMeterToast("Just tap!");
    }
  }
}

function update(dt, now) {
  elapsedSimTime += dt;

  // Handle bonus unlock banner transition before starting bonus meter
  if (gamePhase === "bonusBanner") {
    roundState.bannerTimer -= dt;
    if (roundState.bannerTimer <= 0) {
      gamePhase = "playing";
      resetMeter(3);
    }
  } else if (gamePhase === "playing") {
    // Update time-based timing meter
    updateMeter(dt, now);
  }

  // Update active shot animation or idle ball bob
  if (shotAnim.active) {
    updateShotAnimation(dt, {
      onFeedback(outcome) {
        showResultPop(outcome);
        recordShotScore(outcome);
        updateScoreHUD();
      },
      onComplete() {
        advanceAfterShot();
      },
    });
  } else {
    updateIdleBall(elapsedSimTime, dt);
  }

  // Update net jiggle, camera shake, visual FX, and carnival lights
  updateNetJiggle(dt);
  updateCameraShake(dt);
  updateVisualFx(dt);
  updateBulbTwinkle(elapsedSimTime);
}

function loop(now) {
  requestAnimationFrame(loop);

  if (isPaused) return;

  if (lastTime === 0) {
    lastTime = now;
  }
  // Clamp dt to 0.05s to prevent jumps on slow devices or tab switches
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  tickFpsCounter(dt);
  update(dt, now);
  renderScene();
}

function bootstrap() {
  initScene();
  handleResize();
  window.addEventListener("resize", handleResize);

  initAudioUI();

  populatePlayerSelect(PLAYER_ROSTER, getSavedPlayerName(), PRACTICE_VALUE, function (name) {
    savePlayerName(name);
  });

  initHud({
    onStart() {
      unlockAudio();
      resetRound();
    },
    onPlayAgain() {
      unlockAudio();
      resetRound();
    },
    onOpenLeaderboard() {
      unlockAudio();
      handleOpenLeaderboard();
    },
  });

  initInput({
    canAcceptTap() {
      return !isPaused && gamePhase === "playing";
    },
    onTapStart(eventTimeStamp) {
      if (meterState.phase !== "sweeping") return null;

      // Sample meter position directly from the pointer event's timeStamp
      const sample = sampleMeterAt(eventTimeStamp);
      meterState.indicatorPos = sample.indicatorPos;
      meterState.indicatorDir = sample.indicatorDir;
      meterState.zoneCenter = sample.zoneCenter;
      meterState.driftDir = sample.driftDir;

      // Visually freeze line at touch start; wait for pointerup to distinguish tap vs flick
      meterState.phase = "pending";
      renderMeterDOM();

      return { pos: sample.indicatorPos, zoneCenter: sample.zoneCenter };
    },
    onTapCommit(capturedPos, capturedZoneCenter) {
      if (meterState.phase !== "pending") return;

      // Valid tap: commit shot using the exact position sampled at pointerdown
      meterState.phase = "frozen";
      meterState.indicatorPos = capturedPos;
      meterState.zoneCenter = capturedZoneCenter;
      meterState.lastStopPos = capturedPos;
      meterState.lastOutcome = evaluateOutcome(capturedPos, capturedZoneCenter);
      renderMeterDOM();
      updateDebugReadout();

      spawnMeterSlice(capturedPos, meterState.lastOutcome);
      setMeterHint("Shooting...");
      startShotAnimation(meterState.lastOutcome, roundState.onBonus);
    },
    onTapFlick() {
      resumeSweepingFromFreeze(true);
    },
    onTapCancel(showToast) {
      resumeSweepingFromFreeze(showToast);
    },
  });

  initTuning({
    onOpen() {
      unlockAudio();
    },
  });

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
      isPaused = true;
    } else {
      isPaused = false;
      // Reset timestamp so returning from background never causes a huge dt jump
      const resumeNow = performance.now();
      lastTime = resumeNow;
      if (meterState.phase === "sweeping") {
        anchorSweep(resumeNow);
      }
    }
  });

  resetMeter(0);
  updateScoreHUD();
  lastTime = performance.now();
  requestAnimationFrame(loop);
  startSplashTimer();
}

window.addEventListener("load", bootstrap);
