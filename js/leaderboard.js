/* =====================================================================
   LEADERBOARD (Supabase)
   Placeholder roster of 30 names (swap PLAYER_ROSTER when ready).
   Saves round scores to public.plays and reads public.leaderboard.
   ===================================================================== */
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "https://soeyjjwmupcghbviaigp.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_2tdYpa8XBgK2qx8UBB52Kw_1xxF_4nR";
const STORAGE_KEY = "ft_player_name";
export const PRACTICE_VALUE = "__practice__";

export const PLAYER_ROSTER = [
  "Ruby Redd",
  "Crystal Clear",
  "Jasper Stone",
  "Amber Waves",
  "Jade Green",
  "Opal Bright",
  "Pearl E. Gates",
  "Cliff Granite",
  "Flint Sparks",
  "Sandy Shores",
  "Clay Potter",
  "Cole Mine",
  "Mica Check",
  "Slate Clean",
  "Sterling Silver",
  "Rusty Iron",
  "Dusty Quartz",
  "Talc A. Lot",
  "Shale Storm",
  "Onyx Night",
  "Beryl Strong",
  "Garnet Hill",
  "Topaz Joe",
  "Pyrite Pete",
  "Marble Head",
  "Chalk White",
  "Cobalt Blue",
  "Copper Penny",
  "Nickel Back",
  "Diamond Dave",
];

let supabaseClient = null;
try {
  supabaseClient = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
} catch (err) {
  supabaseClient = null;
}

export function getSavedPlayerName() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === PRACTICE_VALUE || (saved && PLAYER_ROSTER.includes(saved))) return saved;
  } catch (err) {
    // Ignore storage errors
  }
  return "";
}

export function savePlayerName(name) {
  try {
    if (name) localStorage.setItem(STORAGE_KEY, name);
  } catch (err) {
    // Ignore storage errors
  }
}

export function generateRoundId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export async function submitRound({ roundId, playerName, score, results, bonusResult }) {
  if (!supabaseClient || !playerName) {
    return { ok: false, reason: "no-player" };
  }
  try {
    const { error } = await supabaseClient.from("plays").insert({
      round_id: roundId,
      player_name: playerName,
      score: Math.max(0, Math.min(120, Math.round(score))),
      results: results || [],
      bonus_result: bonusResult || null,
    });
    if (error) {
      // Duplicate round_id means this round was already saved
      if (error.code === "23505") return { ok: true, duplicate: true };
      return { ok: false, error };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err };
  }
}

export async function fetchLeaderboard(limit = 30) {
  if (!supabaseClient) return { ok: false, rows: [] };
  try {
    const { data, error } = await supabaseClient
      .from("leaderboard")
      .select("player_name, total_score, rounds_played, best_round")
      .order("total_score", { ascending: false })
      .limit(limit);
    if (error) return { ok: false, rows: [], error };
    return { ok: true, rows: data || [] };
  } catch (err) {
    return { ok: false, rows: [], error: err };
  }
}
