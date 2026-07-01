const DEFAULT_SETTINGS = {
  enabled: true,
  volume: 200,
  bass: 0,
  mid: 0,
  treble: 0,
  mode: "auto"
};

let captureActive = false;

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.sync.get(DEFAULT_SETTINGS, (stored) => {
    const merged = { ...DEFAULT_SETTINGS, ...stored };
    chrome.storage.sync.set(merged);
    updateBadge(merged);
  });
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "sync") return;
  chrome.storage.sync.get(DEFAULT_SETTINGS, async (settings) => {
    broadcastSettings(settings);
    updateBadge(settings);
    if (captureActive) {
      chrome.runtime.sendMessage({
        type: "OFFSCREEN_UPDATE",
        target: "offscreen",
        settings
      });
    }
  });
});

function updateBadge(settings) {
  if (!settings.enabled) {
    chrome.action.setBadgeText({ text: "OFF" });
    chrome.action.setBadgeBackgroundColor({ color: "#555" });
    return;
  }
  const pct = Math.round(settings.volume);
  chrome.action.setBadgeText({ text: pct >= 1000 ? "MAX" : String(Math.round(pct / 10)) });
  chrome.action.setBadgeBackgroundColor({ color: "#ff4d2e" });
}

function broadcastSettings(settings) {
  chrome.tabs.query({}, (tabs) => {
    for (const tab of tabs) {
      if (tab.id) {
        chrome.tabs.sendMessage(tab.id, { type: "SETTINGS_UPDATED", settings }).catch(() => {});
      }
    }
  });
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "SAVE_SETTINGS") {
    chrome.storage.sync.set(msg.settings, () => {
      broadcastSettings(msg.settings);
      updateBadge(msg.settings);
      sendResponse({ ok: true });
    });
    return true;
  }

  if (msg.type === "GET_SETTINGS") {
    chrome.storage.sync.get(DEFAULT_SETTINGS, (settings) => {
      sendResponse(settings);
    });
    return true;
  }

  if (msg.type === "START_TAB_CAPTURE") {
    const tabId = msg.tabId ?? sender.tab?.id;
    if (tabId) {
      startTabCapture(tabId).then(sendResponse).catch((e) => sendResponse({ error: e.message }));
    } else {
      chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
        if (!tab?.id) {
          sendResponse({ error: "Aucun onglet actif" });
          return;
        }
        startTabCapture(tab.id).then(sendResponse).catch((e) => sendResponse({ error: e.message }));
      });
    }
    return true;
  }

  if (msg.type === "STOP_TAB_CAPTURE") {
    stopTabCapture().then(sendResponse);
    return true;
  }

  if (msg.type === "CAPTURE_STATUS") {
    sendResponse({ active: captureActive });
    return true;
  }
});

async function ensureOffscreen() {
  const existing = await chrome.runtime.getContexts({
    contextTypes: ["OFFSCREEN_DOCUMENT"]
  });
  if (existing.length > 0) return;

  await chrome.offscreen.createDocument({
    url: "offscreen/offscreen.html",
    reasons: ["USER_MEDIA"],
    justification: "Process tab audio with volume boost and EQ"
  });
}

async function muteTabForCapture(mute) {
  const tabs = await chrome.tabs.query({});
  for (const tab of tabs) {
    if (tab.id) {
      chrome.tabs.sendMessage(tab.id, { type: "CAPTURE_MUTE", mute }).catch(() => {});
    }
  }
}

async function startTabCapture(tabId) {
  if (!tabId) throw new Error("Onglet introuvable");

  await ensureOffscreen();
  const streamId = await chrome.tabCapture.getMediaStreamId({ targetTabId: tabId });
  const settings = await getSettings();

  await muteTabForCapture(true);

  chrome.runtime.sendMessage({
    type: "OFFSCREEN_START",
    target: "offscreen",
    streamId,
    settings
  });

  captureActive = true;
  return { ok: true };
}

async function stopTabCapture() {
  chrome.runtime.sendMessage({ type: "OFFSCREEN_STOP", target: "offscreen" });
  await muteTabForCapture(false);
  captureActive = false;
  return { ok: true };
}

function getSettings() {
  return new Promise((resolve) => {
    chrome.storage.sync.get(DEFAULT_SETTINGS, resolve);
  });
}

chrome.storage.sync.get(DEFAULT_SETTINGS, updateBadge);