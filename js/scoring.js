/* =====================================================================
   SCORING
   Swish = 20, Make = 15, Miss/Near Miss = 0.
   All 3 made unlocks BONUS: Swish = x2, Make = +15, Miss = keep total.
   Max possible score = 120.
   ===================================================================== */
export const roundState = {
  score: 0,
  results: [], // { label, displayOutcome, ptsLabel, outcome }
  onBonus: false,
  bonusUnlocked: false,
  bonusResult: null,
  bannerTimer: 0,
};

export function getDisplayOutcome(outcome) {
  if (outcome === "swish") return "SWISH";
  if (outcome === "make") return "MAKE";
  return "MISS"; // Near miss displays as MISS
}

export function resetRoundState() {
  roundState.score = 0;
  roundState.results = [];
  roundState.onBonus = false;
  roundState.bonusUnlocked = false;
  roundState.bonusResult = null;
  roundState.bannerTimer = 0;
}

export function recordShotScore(outcome) {
  const display = getDisplayOutcome(outcome);

  if (roundState.onBonus) {
    let ptsLabel = "+0";
    if (outcome === "swish") {
      roundState.score = roundState.score * 2;
      ptsLabel = "x2";
    } else if (outcome === "make") {
      roundState.score += 15;
      ptsLabel = "+15";
    }
    roundState.bonusResult = {
      label: "BONUS",
      displayOutcome: display,
      ptsLabel: ptsLabel,
      outcome: outcome,
    };
  } else {
    let pts = 0;
    if (outcome === "swish") pts = 20;
    else if (outcome === "make") pts = 15;
    roundState.score += pts;
    roundState.results.push({
      label: "Throw " + (roundState.results.length + 1),
      displayOutcome: display,
      ptsLabel: "+" + pts,
      outcome: outcome,
    });
  }
}

export function areAllRegularThrowsMade() {
  return roundState.results.every(function (r) {
    return r.outcome === "swish" || r.outcome === "make";
  });
}
