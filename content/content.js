(function () {
  "use strict";

  const DEFAULT_SETTINGS = {
    enabled: true,
    volume: 200,
    bass: 0,
    mid: 0,
    treble: 0
  };

  let settings = { ...DEFAULT_SETTINGS };
  let audioContext = null;
  const processedElements = new WeakMap();

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function getContext() {
    if (!audioContext || audioContext.state === "closed") {
      audioContext = new AudioContext();
    }
    if (audioContext.state === "suspended") {
      audioContext.resume();
    }
    return audioContext;
  }

  function createChain(ctx) {
    const gain = ctx.createGain();
    const bass = ctx.createBiquadFilter();
    const mid = ctx.createBiquadFilter();
    const treble = ctx.createBiquadFilter();
    const limiter = ctx.createDynamicsCompressor();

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

    return { gain, bass, mid, treble, limiter, output: limiter };
  }

  function applyToChain(chain) {
    const volume = clamp(settings.volume, 100, 600);
    chain.gain.gain.value = volume / 100;
    chain.bass.gain.value = clamp(settings.bass, -12, 12);
    chain.mid.gain.value = clamp(settings.mid, -12, 12);
    chain.treble.gain.value = clamp(settings.treble, -12, 12);
  }

  function processElement(element) {
    if (processedElements.has(element)) {
      applyToChain(processedElements.get(element).chain);
      return;
    }

    if (!element.src && !element.srcObject && element.tagName !== "AUDIO") return;

    try {
      const ctx = getContext();
      const chain = createChain(ctx);
      const source = ctx.createMediaElementSource(element);

      source.connect(chain.gain);
      chain.output.connect(ctx.destination);

      element._sonicBoostProcessed = true;
      processedElements.set(element, { chain, source });

      applyToChain(chain);

      element.addEventListener("play", () => ctx.resume(), { once: false });
    } catch (err) {
      if (!element._sonicBoostProcessed) {
        console.debug("[Sonic Boost] Skip element:", err.message);
      }
    }
  }

  function scanMedia() {
    if (!settings.enabled) return;
    document.querySelectorAll("audio, video").forEach(processElement);
  }

  function disconnectAll() {
    processedElements.forEach((_, el) => {
      try {
        el.pause();
      } catch (_) {}
    });
  }

  function updateAllChains() {
    processedElements.forEach(({ chain }) => applyToChain(chain));
  }

  const observer = new MutationObserver(() => scanMedia());
  observer.observe(document.documentElement, { childList: true, subtree: true });

  chrome.storage.sync.get(DEFAULT_SETTINGS, (stored) => {
    settings = { ...DEFAULT_SETTINGS, ...stored };
    if (settings.enabled) scanMedia();
  });

  function setCaptureMute(mute) {
    document.querySelectorAll("audio, video").forEach((el) => {
      if (mute) {
        if (el._sonicBoostPrevVolume === undefined) {
          el._sonicBoostPrevVolume = el.volume;
        }
        el.volume = 0;
        el.muted = true;
      } else if (el._sonicBoostPrevVolume !== undefined) {
        el.volume = el._sonicBoostPrevVolume;
        el.muted = false;
        delete el._sonicBoostPrevVolume;
      }
    });
  }

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type === "SETTINGS_UPDATED") {
      settings = { ...settings, ...msg.settings };
      if (settings.mode === "capture" && settings.enabled) {
        setCaptureMute(true);
      } else {
        setCaptureMute(false);
        if (settings.enabled) {
          updateAllChains();
          scanMedia();
        }
      }
    }
    if (msg.type === "CAPTURE_MUTE") {
      setCaptureMute(msg.mute);
    }
    if (msg.type === "GET_STATUS") {
      return true;
    }
  });

  document.addEventListener("click", () => getContext().resume(), { once: true, capture: true });
  setInterval(scanMedia, 3000);
})();