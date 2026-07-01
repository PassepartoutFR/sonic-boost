/**
 * Sonic Boost — Web Audio processing chain
 * Gain → Bass → Mid → Treble → Limiter
 */

export const DEFAULT_SETTINGS = {
  enabled: true,
  volume: 200,
  bass: 0,
  mid: 0,
  treble: 0,
  mode: "auto"
};

export function createAudioChain(audioContext, settings = DEFAULT_SETTINGS) {
  const gain = audioContext.createGain();
  const bass = audioContext.createBiquadFilter();
  const mid = audioContext.createBiquadFilter();
  const treble = audioContext.createBiquadFilter();
  const limiter = audioContext.createDynamicsCompressor();

  bass.type = "lowshelf";
  bass.frequency.value = 120;
  bass.Q.value = 0.7;

  mid.type = "peaking";
  mid.frequency.value = 1000;
  mid.Q.value = 1.0;

  treble.type = "highshelf";
  treble.frequency.value = 4000;
  treble.Q.value = 0.7;

  limiter.threshold.value = -6;
  limiter.knee.value = 12;
  limiter.ratio.value = 8;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.15;

  gain.connect(bass);
  bass.connect(mid);
  mid.connect(treble);
  treble.connect(limiter);

  const chain = { gain, bass, mid, treble, limiter, input: gain, output: limiter };

  applySettings(chain, settings);
  return chain;
}

export function applySettings(chain, settings) {
  const volume = Math.max(100, Math.min(600, settings.volume ?? 200));
  chain.gain.gain.value = volume / 100;

  chain.bass.gain.value = clamp(settings.bass ?? 0, -12, 12);
  chain.mid.gain.value = clamp(settings.mid ?? 0, -12, 12);
  chain.treble.gain.value = clamp(settings.treble ?? 0, -12, 12);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export async function getStoredSettings() {
  return new Promise((resolve) => {
    chrome.storage.sync.get(DEFAULT_SETTINGS, (result) => {
      resolve({ ...DEFAULT_SETTINGS, ...result });
    });
  });
}