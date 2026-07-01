let audioContext = null;
let chain = null;
let source = null;
let currentStream = null;

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function createChain(ctx) {
  const gain = ctx.createGain();
  const bass = ctx.createBiquadFilter();
  const mid = ctx.createBiquadFilter();
  const treble = ctx.createBiquadFilter();
  const limiter = ctx.createDynamicsCompressor();

  bass.type = "lowshelf";
  bass.frequency.value = 120;
  mid.type = "peaking";
  mid.frequency.value = 1000;
  treble.type = "highshelf";
  treble.frequency.value = 4000;

  limiter.threshold.value = -6;
  limiter.ratio.value = 8;

  gain.connect(bass);
  bass.connect(mid);
  mid.connect(treble);
  treble.connect(limiter);

  return { gain, bass, mid, treble, limiter, output: limiter };
}

function applySettings(s) {
  if (!chain) return;
  chain.gain.gain.value = clamp(s.volume, 100, 600) / 100;
  chain.bass.gain.value = clamp(s.bass, -12, 12);
  chain.mid.gain.value = clamp(s.mid, -12, 12);
  chain.treble.gain.value = clamp(s.treble, -12, 12);
}

async function startCapture(streamId, settings) {
  stopCapture();

  audioContext = new AudioContext();
  chain = createChain(audioContext);
  applySettings(settings);

  currentStream = await navigator.mediaDevices.getUserMedia({
    audio: {
      mandatory: {
        chromeMediaSource: "tab",
        chromeMediaSourceId: streamId
      }
    },
    video: false
  });

  source = audioContext.createMediaStreamSource(currentStream);
  source.connect(chain.gain);
  chain.output.connect(audioContext.destination);

  await audioContext.resume();
}

function stopCapture() {
  if (source) {
    source.disconnect();
    source = null;
  }
  if (currentStream) {
    currentStream.getTracks().forEach((t) => t.stop());
    currentStream = null;
  }
  if (audioContext) {
    audioContext.close();
    audioContext = null;
  }
  chain = null;
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.target !== "offscreen") return;

  if (msg.type === "OFFSCREEN_START") {
    startCapture(msg.streamId, msg.settings)
      .then(() => sendResponse({ ok: true }))
      .catch((e) => sendResponse({ error: e.message }));
    return true;
  }

  if (msg.type === "OFFSCREEN_STOP") {
    stopCapture();
    sendResponse({ ok: true });
    return true;
  }

  if (msg.type === "OFFSCREEN_UPDATE") {
    applySettings(msg.settings);
    sendResponse({ ok: true });
    return true;
  }
});