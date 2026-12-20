/* =====================================================================
   AUDIO
   Sample-backed sound pools routed through playSound(name).
   Preloads on audio unlock; falls back to synth if a sample isn't loaded.
   ===================================================================== */
let audioCtx = null;
let isMuted = false;
let preloadStarted = false;

const SOUND_POOLS = {
  swish: [
    "audio/untitled%20-%20Net%20Swish%201.wav",
    "audio/untitled%20-%20Net%20Swish%202.wav",
    "audio/untitled%20-%20Net%20Swish%203.wav",
    "audio/untitled%20-%20Net%20Swish%204.wav",
  ],
  rimClank: [
    "audio/untitled%20-%20Rim%20Clank.wav",
  ],
  backboardThud: [
    "audio/untitled%20-%20Backboard%20Hit.wav",
  ],
  floorBounce: [
    "audio/untitled%20-%20Floor%20Bounce%201.wav",
    "audio/untitled%20-%20Floor%20Bounce%202.wav",
    "audio/untitled%20-%20Floor%20Bounce%203.wav",
    "audio/untitled%20-%20Floor%20Bounce%204.wav",
    "audio/untitled%20-%20Floor%20Bounce%205.wav",
    "audio/untitled%20-%20Floor%20Bounce%206.wav",
    "audio/untitled%20-%20Floor%20Bounce%207.wav",
  ],
  crowdSwell: [
    "audio/Crowd%20Swell.mp3",
  ],
  buzzer: [
    "audio/Buzzer.mp3",
  ],
};

const sampleBuffers = {};
const poolIndex = {};

const muteBtnEl = document.getElementById("mute-btn");
const muteIconOnEl = document.getElementById("mute-icon-on");
const muteIconOffEl = document.getElementById("mute-icon-off");

function preloadSamples() {
  if (preloadStarted || !audioCtx) return;
  preloadStarted = true;

  Object.keys(SOUND_POOLS).forEach(function (name) {
    const urls = SOUND_POOLS[name];
    sampleBuffers[name] = [];
    poolIndex[name] = 0;

    urls.forEach(function (url) {
      fetch(url)
        .then(function (res) {
          if (!res.ok) throw new Error("HTTP " + res.status);
          return res.arrayBuffer();
        })
        .then(function (data) {
          return audioCtx.decodeAudioData(data);
        })
        .then(function (buffer) {
          sampleBuffers[name].push(buffer);
        })
        .catch(function () {
          // Ignore individual sample load errors; synth fallback stays active
        });
    });
  });
}

function playSampleFromPool(name, gainLevel, now) {
  const buffers = sampleBuffers[name];
  if (!buffers || buffers.length === 0) return false;

  const idx = poolIndex[name] % buffers.length;
  poolIndex[name] = (idx + 1) % buffers.length;

  const src = audioCtx.createBufferSource();
  src.buffer = buffers[idx];
  const gain = audioCtx.createGain();
  gain.gain.setValueAtTime(gainLevel, now);
  src.connect(gain);
  gain.connect(audioCtx.destination);
  src.start(now);
  return true;
}

export function unlockAudio() {
  try {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      audioCtx = new Ctx();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume();
    }
    // Play a tiny silent buffer to reliably unlock Web Audio on iOS
    const buf = audioCtx.createBuffer(1, 1, 22050);
    const src = audioCtx.createBufferSource();
    src.buffer = buf;
    src.connect(audioCtx.destination);
    src.start(0);

    preloadSamples();
  } catch (err) {
    // Ignore audio initialization errors on restricted devices
  }
}

function createNoiseBuffer(durationSec) {
  const sampleRate = audioCtx.sampleRate;
  const length = Math.floor(sampleRate * durationSec);
  const buffer = audioCtx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

export function playSound(name) {
  if (isMuted || !audioCtx || audioCtx.state !== "running") return;

  try {
    const now = audioCtx.currentTime;

    if (name === "swish") {
      if (playSampleFromPool("swish", 0.9, now)) return;

      // Filtered noise burst fallback
      const src = audioCtx.createBufferSource();
      src.buffer = createNoiseBuffer(0.28);

      const filter = audioCtx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(1900, now);
      filter.frequency.exponentialRampToValueAtTime(900, now + 0.26);
      filter.Q.value = 1.6;

      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.32, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.27);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(audioCtx.destination);
      src.start(now);
      src.stop(now + 0.28);
    } else if (name === "rimClank") {
      if (playSampleFromPool("rimClank", 0.9, now)) return;

      // Metallic dual-oscillator ping fallback
      const freqs = [340, 615];
      freqs.forEach(function (f, idx) {
        const osc = audioCtx.createOscillator();
        osc.type = idx === 0 ? "triangle" : "square";
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.exponentialRampToValueAtTime(f * 0.88, now + 0.18);

        const gain = audioCtx.createGain();
        gain.gain.setValueAtTime(idx === 0 ? 0.18 : 0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.21);
      });
    } else if (name === "backboardThud") {
      if (playSampleFromPool("backboardThud", 0.9, now)) return;

      // Low woody thud fallback
      const osc = audioCtx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(135, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.14);

      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.17);
    } else if (name === "floorBounce") {
      if (playSampleFromPool("floorBounce", 0.85, now)) return;

      // Soft boardwalk bounce fallback
      const osc = audioCtx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(105, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.12);

      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.15);
    } else if (name === "crowdSwell") {
      if (playSampleFromPool("crowdSwell", 0.75, now)) return;

      // Warm filtered noise cheer swell fallback
      const src = audioCtx.createBufferSource();
      src.buffer = createNoiseBuffer(1.1);

      const filter = audioCtx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(650, now);
      filter.frequency.linearRampToValueAtTime(1150, now + 0.45);
      filter.frequency.exponentialRampToValueAtTime(520, now + 1.05);
      filter.Q.value = 0.85;

      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.22, now + 0.32);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.08);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(audioCtx.destination);
      src.start(now);
      src.stop(now + 1.1);
    } else if (name === "buzzer") {
      playSampleFromPool("buzzer", 0.65, now);
    }
  } catch (err) {
    // Ignore playback errors
  }
}

export function initAudioUI() {
  if (!muteBtnEl) return;
  muteBtnEl.addEventListener("pointerdown", function (e) {
    e.stopPropagation();
    unlockAudio();
    isMuted = !isMuted;
    muteBtnEl.classList.toggle("muted", isMuted);
    if (muteIconOnEl) muteIconOnEl.style.display = isMuted ? "none" : "block";
    if (muteIconOffEl) muteIconOffEl.style.display = isMuted ? "block" : "none";
  });
}
