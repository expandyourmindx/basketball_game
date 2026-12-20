/* =====================================================================
   STATS PAGE (READ-ONLY)
   Reads public.plays from Supabase and computes standings, splits,
   superlatives, honorable mentions, recent plays, and CSV export.
   ===================================================================== */
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "https://soeyjjwmupcghbviaigp.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_2tdYpa8XBgK2qx8UBB52Kw_1xxF_4nR";

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const statusEl = document.getElementById("stats-status");
const kpiRoundsEl = document.getElementById("kpi-rounds");
const kpiPointsEl = document.getElementById("kpi-points");
const kpiSwishEl = document.getElementById("kpi-swish");
const kpiBonusEl = document.getElementById("kpi-bonus");
const awardsGridEl = document.getElementById("awards-grid");
const hmListEl = document.getElementById("hm-list");
const standingsBodyEl = document.getElementById("standings-body");
const recentBodyEl = document.getElementById("recent-body");
const refreshBtnEl = document.getElementById("refresh-btn");
const csvBtnEl = document.getElementById("csv-btn");
const filterButtons = Array.from(document.querySelectorAll("[data-range]"));

let allPlays = [];
let activeRange = "all";
let currentStandings = [];

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function pct(part, total) {
  if (!total) return 0;
  return Math.round((part / total) * 100);
}

function getFilteredPlays() {
  if (activeRange === "all") return allPlays;
  const now = new Date();
  let cutoff = 0;
  if (activeRange === "today") {
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    cutoff = startOfDay.getTime();
  } else if (activeRange === "week") {
    cutoff = now.getTime() - 7 * 24 * 60 * 60 * 1000;
  }
  return allPlays.filter(function (p) {
    return new Date(p.created_at).getTime() >= cutoff;
  });
}

function computeStats(plays) {
  const byPlayer = new Map();
  let totalPoints = 0;
  let totalThrows = 0;
  let totalSwishes = 0;
  let totalBonus = 0;

  let biggestChoke = null; // Made 3/3 then missed bonus
  const oneAwayCounts = new Map();

  for (const play of plays) {
    const name = play.player_name;
    if (!byPlayer.has(name)) {
      byPlayer.set(name, {
        name,
        totalScore: 0,
        rounds: 0,
        bestRound: 0,
        throws: 0,
        swishes: 0,
        makes: 0,
        misses: 0,
        bonusUnlocked: 0,
        bonusSwishes: 0,
        bonusMisses: 0,
      });
    }
    const p = byPlayer.get(name);
    p.totalScore += play.score;
    p.rounds += 1;
    if (play.score > p.bestRound) p.bestRound = play.score;
    totalPoints += play.score;

    const results = Array.isArray(play.results) ? play.results : [];
    let regMade = 0;
    for (const r of results) {
      p.throws += 1;
      totalThrows += 1;
      if (r.outcome === "swish") {
        p.swishes += 1;
        totalSwishes += 1;
        regMade += 1;
      } else if (r.outcome === "make") {
        p.makes += 1;
        regMade += 1;
      } else {
        p.misses += 1;
      }
    }

    if (regMade === 2) {
      oneAwayCounts.set(name, (oneAwayCounts.get(name) || 0) + 1);
    }

    if (play.bonus_result) {
      p.bonusUnlocked += 1;
      totalBonus += 1;
      const bo = play.bonus_result.outcome;
      if (bo === "swish") {
        p.bonusSwishes += 1;
      } else if (bo !== "make") {
        p.bonusMisses += 1;
        biggestChoke = {
          name,
          score: play.score,
          when: play.created_at,
        };
      }
    }
  }

  const standings = Array.from(byPlayer.values())
    .map(function (p) {
      return Object.assign({}, p, {
        avgScore: p.rounds ? +(p.totalScore / p.rounds).toFixed(1) : 0,
        swishPct: pct(p.swishes, p.throws),
        makePct: pct(p.makes, p.throws),
        missPct: pct(p.misses, p.throws),
        hitPct: pct(p.swishes + p.makes, p.throws),
      });
    })
    .sort(function (a, b) {
      return b.totalScore - a.totalScore || b.avgScore - a.avgScore;
    });

  return {
    standings,
    totalRounds: plays.length,
    totalPoints,
    totalSwishPct: pct(totalSwishes, totalThrows),
    totalBonus,
    biggestChoke,
    oneAwayCounts,
  };
}

function makeAwardCard(tag, winner, stat, desc, accent) {
  return (
    '<div class="award-card ' +
    (accent || "") +
    '">' +
    '<div class="award-tag">' +
    escapeHtml(tag) +
    "</div>" +
    '<div class="award-winner">' +
    escapeHtml(winner) +
    "</div>" +
    '<div class="award-stat">' +
    escapeHtml(stat) +
    "</div>" +
    '<div class="award-desc">' +
    escapeHtml(desc) +
    "</div>" +
    "</div>"
  );
}

function renderAwards(stats) {
  const s = stats.standings;
  if (!s.length) {
    awardsGridEl.innerHTML = '<div class="empty-state">No rounds yet. Go put some shots up.</div>';
    hmListEl.innerHTML = "";
    return;
  }

  const eligible = s.filter(function (p) { return p.rounds >= 2; });
  const pool = eligible.length ? eligible : s;

  const sniper = pool.slice().sort(function (a, b) {
    return b.swishPct - a.swishPct || b.swishes - a.swishes;
  })[0];

  const moneyMaker = pool.slice().sort(function (a, b) {
    return b.avgScore - a.avgScore || b.totalScore - a.totalScore;
  })[0];

  const ironMan = s.slice().sort(function (a, b) {
    return b.rounds - a.rounds || b.totalScore - a.totalScore;
  })[0];

  const bonusBandit = s.slice().sort(function (a, b) {
    return b.bonusUnlocked - a.bonusUnlocked || b.bonusSwishes - a.bonusSwishes;
  })[0];

  const brickLayer = s.slice().sort(function (a, b) {
    return b.misses - a.misses || b.missPct - a.missPct;
  })[0];

  const highRoller = s.slice().sort(function (a, b) {
    return b.bestRound - a.bestRound || b.totalScore - a.totalScore;
  })[0];

  const clutch = s.slice().sort(function (a, b) {
    return b.bonusSwishes - a.bonusSwishes || b.bonusUnlocked - a.bonusUnlocked;
  })[0];

  const cards = [
    makeAwardCard(
      "Sniper",
      sniper.name,
      sniper.swishPct + "%",
      sniper.swishes + " swishes on " + sniper.throws + " regular shots",
      "accent-swish"
    ),
    makeAwardCard(
      "Money Maker",
      moneyMaker.name,
      moneyMaker.avgScore + " AVG",
      "Highest average points per round",
      "accent-amber"
    ),
    makeAwardCard(
      "High Roller",
      highRoller.name,
      String(highRoller.bestRound),
      "Best single-round score",
      "accent-amber"
    ),
    makeAwardCard(
      "Iron Man",
      ironMan.name,
      ironMan.rounds + " RDS",
      "Most rounds submitted (respect the grind)",
      "accent-make"
    ),
    makeAwardCard(
      "Bonus Bandit",
      bonusBandit.name,
      String(bonusBandit.bonusUnlocked),
      "Most bonus throws unlocked (3/3 made)",
      "accent-swish"
    ),
    makeAwardCard(
      "Brick Layer",
      brickLayer.name,
      brickLayer.misses + " MISS",
      "Building a whole new office wing out there",
      ""
    ),
  ];

  if (clutch && clutch.bonusSwishes > 0) {
    cards.push(
      makeAwardCard(
        "Clutch Factor",
        clutch.name,
        clutch.bonusSwishes + " X2",
        "Drained the bonus swish under pressure",
        "accent-swish"
      )
    );
  }

  awardsGridEl.innerHTML = cards.join("");

  // Honorable Mentions
  const mentions = [];

  if (s.length >= 2) {
    mentions.push({
      title: "Always the Bridesmaid",
      text: s[1].name + " — sitting #2 overall with " + s[1].totalScore + " pts (" + (s[0].totalScore - s[1].totalScore) + " behind the leader).",
    });
  }

  const oneAwayEntries = Array.from(stats.oneAwayCounts.entries()).sort(function (a, b) {
    return b[1] - a[1];
  });
  if (oneAwayEntries.length) {
    mentions.push({
      title: "One Away Club",
      text: oneAwayEntries[0][0] + " — finished 2/3 (one shot shy of Bonus) " + oneAwayEntries[0][1] + (oneAwayEntries[0][1] === 1 ? " time." : " times."),
    });
  }

  if (stats.biggestChoke) {
    mentions.push({
      title: "So Close It Hurts",
      text: stats.biggestChoke.name + " — went 3/3 to unlock Bonus, then bricked it (still kept " + stats.biggestChoke.score + " pts).",
    });
  }

  const lowestAvg = s.slice().sort(function (a, b) {
    return a.avgScore - b.avgScore || b.rounds - a.rounds;
  })[0];
  if (lowestAvg && s.length > 1) {
    mentions.push({
      title: "Just Happy to Be Here",
      text: lowestAvg.name + " — " + lowestAvg.avgScore + " avg across " + lowestAvg.rounds + (lowestAvg.rounds === 1 ? " round" : " rounds") + ". Nowhere to go but up.",
    });
  }

  const sharpshooterMake = s.slice().sort(function (a, b) {
    return b.hitPct - a.hitPct || b.throws - a.throws;
  })[0];
  if (sharpshooterMake) {
    mentions.push({
      title: "Pure Buckets",
      text: sharpshooterMake.name + " — " + sharpshooterMake.hitPct + "% overall make rate (swishes + makes).",
    });
  }

  hmListEl.innerHTML = mentions
    .map(function (m) {
      return (
        '<div class="hm-item">' +
        '<span class="hm-title">' +
        escapeHtml(m.title) +
        "</span>" +
        '<span class="hm-text">' +
        escapeHtml(m.text) +
        "</span>" +
        "</div>"
      );
    })
    .join("");
}

function renderStandings(standings) {
  if (!standings.length) {
    standingsBodyEl.innerHTML =
      '<tr><td colspan="10" class="empty-state">No scores in this time range.</td></tr>';
    return;
  }

  standingsBodyEl.innerHTML = standings
    .map(function (p, i) {
      return (
        "<tr>" +
        '<td class="digits">' + (i + 1) + "</td>" +
        "<td>" + escapeHtml(p.name) + "</td>" +
        '<td class="num digits amber">' + p.totalScore + "</td>" +
        '<td class="num digits">' + p.rounds + "</td>" +
        '<td class="num digits">' + p.avgScore + "</td>" +
        '<td class="num digits">' + p.bestRound + "</td>" +
        '<td class="num digits">' + p.swishPct + "%</td>" +
        '<td class="num digits">' + p.makePct + "%</td>" +
        '<td class="num digits">' + p.missPct + "%</td>" +
        '<td class="num digits">' + p.bonusUnlocked + "</td>" +
        "</tr>"
      );
    })
    .join("");
}

function renderThrowTags(play) {
  const results = Array.isArray(play.results) ? play.results : [];
  const tags = results.map(function (r) {
    const cls = "tag-" + (r.displayOutcome || "miss").toLowerCase();
    return '<span class="tag ' + cls + '">' + escapeHtml(r.displayOutcome || "MISS") + "</span>";
  });
  if (play.bonus_result) {
    const bo = (play.bonus_result.displayOutcome || "miss").toLowerCase();
    tags.push(
      '<span class="tag tag-' + bo + '">B:' + escapeHtml(play.bonus_result.displayOutcome || "MISS") + "</span>"
    );
  }
  return tags.join("");
}

function renderRecent(plays) {
  const recent = plays.slice(0, 25);
  if (!recent.length) {
    recentBodyEl.innerHTML =
      '<tr><td colspan="4" class="empty-state">No recent plays yet.</td></tr>';
    return;
  }

  recentBodyEl.innerHTML = recent
    .map(function (play) {
      const dt = new Date(play.created_at);
      const when = dt.toLocaleString(undefined, {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      });
      return (
        "<tr>" +
        "<td>" + escapeHtml(when) + "</td>" +
        "<td>" + escapeHtml(play.player_name) + "</td>" +
        "<td>" + renderThrowTags(play) + "</td>" +
        '<td class="num digits amber">' + play.score + "</td>" +
        "</tr>"
      );
    })
    .join("");
}

function renderAll() {
  const plays = getFilteredPlays();
  const stats = computeStats(plays);
  currentStandings = stats.standings;

  kpiRoundsEl.textContent = String(stats.totalRounds);
  kpiPointsEl.textContent = String(stats.totalPoints);
  kpiSwishEl.textContent = stats.totalSwishPct + "%";
  kpiBonusEl.textContent = String(stats.totalBonus);

  renderAwards(stats);
  renderStandings(stats.standings);
  renderRecent(plays);
}

async function loadData() {
  statusEl.textContent = "Loading...";
  const { data, error } = await supabase
    .from("plays")
    .select("player_name, score, results, bonus_result, created_at")
    .order("created_at", { ascending: false })
    .limit(5000);

  if (error) {
    statusEl.textContent = "Error loading data";
    standingsBodyEl.innerHTML =
      '<tr><td colspan="10" class="empty-state">Couldn\'t reach Supabase.</td></tr>';
    return;
  }

  allPlays = data || [];
  statusEl.textContent = allPlays.length + " total rounds loaded";
  renderAll();
}

function exportCsv() {
  const header = ["Rank", "Player", "Total", "Rounds", "Avg", "Best", "Swish%", "Make%", "Miss%", "Bonus"];
  const lines = [header.join(",")];
  currentStandings.forEach(function (p, i) {
    const safeName = '"' + String(p.name).replace(/"/g, '""') + '"';
    lines.push(
      [i + 1, safeName, p.totalScore, p.rounds, p.avgScore, p.bestRound, p.swishPct, p.makePct, p.missPct, p.bonusUnlocked].join(",")
    );
  });
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "basketball-contest-stats-" + activeRange + ".csv";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

filterButtons.forEach(function (btn) {
  btn.addEventListener("click", function () {
    activeRange = btn.getAttribute("data-range") || "all";
    filterButtons.forEach(function (b) {
      b.classList.toggle("active", b === btn);
    });
    renderAll();
  });
});

if (refreshBtnEl) refreshBtnEl.addEventListener("click", loadData);
if (csvBtnEl) csvBtnEl.addEventListener("click", exportCsv);

loadData();
