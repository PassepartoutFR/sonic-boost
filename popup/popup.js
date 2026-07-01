const DEFAULT_SETTINGS = {
  enabled: true,
  volume: 200,
  bass: 0,
  mid: 0,
  treble: 0,
  mode: "auto"
};

const $ = (id) => document.getElementById(id);

const els = {
  enabled: $("enabled"),
  volume: $("volume"),
  volumeValue: $("volumeValue"),
  bass: $("bass"),
  bassValue: $("bassValue"),
  mid: $("mid"),
  midValue: $("midValue"),
  treble: $("treble"),
  trebleValue: $("trebleValue"),
  reset: $("reset"),
  modeAuto: $("modeAuto"),
  modeCapture: $("modeCapture"),
  modeHint: $("modeHint")
};

let settings = { ...DEFAULT_SETTINGS };
let saveTimer = null;

function formatDb(v) {
  const n = Number(v);
  return `${n > 0 ? "+" : ""}${n} dB`;
}

function updateUI() {
  els.enabled.checked = settings.enabled;
  els.volume.value = settings.volume;
  els.volumeValue.textContent = `${settings.volume}%`;
  els.bass.value = settings.bass;
  els.bassValue.textContent = formatDb(settings.bass);
  els.mid.value = settings.mid;
  els.midValue.textContent = formatDb(settings.mid);
  els.treble.value = settings.treble;
  els.trebleValue.textContent = formatDb(settings.treble);

  document.body.classList.toggle("disabled", !settings.enabled);

  els.modeAuto.classList.toggle("active", settings.mode === "auto");
  els.modeCapture.classList.toggle("active", settings.mode === "capture");

  els.modeHint.textContent =
    settings.mode === "auto"
      ? "Détecte automatiquement les lecteurs audio/vidéo de la page."
      : "Capture tout l'audio de l'onglet actif (double sortie possible — baisse le volume système).";
}

function getSettingsFromUI() {
  return {
    enabled: els.enabled.checked,
    volume: Number(els.volume.value),
    bass: Number(els.bass.value),
    mid: Number(els.mid.value),
    treble: Number(els.treble.value),
    mode: settings.mode
  };
}

function save() {
  settings = getSettingsFromUI();
  updateUI();

  chrome.runtime.sendMessage({ type: "SAVE_SETTINGS", settings }, async () => {
    if (settings.mode === "capture" && settings.enabled) {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      chrome.runtime.sendMessage({ type: "START_TAB_CAPTURE", tabId: tab?.id });
    } else {
      chrome.runtime.sendMessage({ type: "STOP_TAB_CAPTURE" });
    }
  });
}

function debouncedSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(save, 80);
}

els.enabled.addEventListener("change", save);

els.volume.addEventListener("input", () => {
  els.volumeValue.textContent = `${els.volume.value}%`;
  debouncedSave();
});

["bass", "mid", "treble"].forEach((key) => {
  els[key].addEventListener("input", () => {
    els[`${key}Value`].textContent = formatDb(els[key].value);
    debouncedSave();
  });
});

els.reset.addEventListener("click", () => {
  settings = { ...DEFAULT_SETTINGS };
  updateUI();
  save();
});

els.modeAuto.addEventListener("click", () => {
  settings.mode = "auto";
  updateUI();
  save();
});

els.modeCapture.addEventListener("click", () => {
  settings.mode = "capture";
  updateUI();
  save();
});

chrome.runtime.sendMessage({ type: "GET_SETTINGS" }, (stored) => {
  settings = { ...DEFAULT_SETTINGS, ...stored };
  updateUI();
});