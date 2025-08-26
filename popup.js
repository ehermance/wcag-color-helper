// popup.js (MV3-ready)
// - Injects content.js on Apply and sends options
// - Reset now clears styles, unchecks all toggles, and clears storage

const OPTION_KEYS = ["fixContrast", "colorblindSafe", "underlineLinks", "focusOutline"];
const el = {
  fixContrast: document.getElementById("fixContrast"),
  colorblindSafe: document.getElementById("colorblindSafe"),
  underlineLinks: document.getElementById("underlineLinks"),
  focusOutline: document.getElementById("focusOutline"),
  applyBtn: document.getElementById("applyBtn"),
  resetBtn: document.getElementById("resetBtn")
};

let busy = false;

// ---------- helpers ----------
async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

async function saveOptions() {
  const opts = {
    fixContrast: !!el.fixContrast.checked,
    colorblindSafe: !!el.colorblindSafe.checked,
    underlineLinks: !!el.underlineLinks.checked,
    focusOutline: !!el.focusOutline.checked
  };
  await chrome.storage.sync.set(opts);
  return opts;
}

async function loadOptions() {
  const stored = await chrome.storage.sync.get(OPTION_KEYS);
  el.fixContrast.checked = !!stored.fixContrast;
  el.colorblindSafe.checked = !!stored.colorblindSafe;
  el.underlineLinks.checked = !!stored.underlineLinks;
  el.focusOutline.checked = !!stored.focusOutline;
}

async function clearStoredOptions() {
  await chrome.storage.sync.remove(OPTION_KEYS);
}

function uncheckAll() {
  el.fixContrast.checked = false;
  el.colorblindSafe.checked = false;
  el.underlineLinks.checked = false;
  el.focusOutline.checked = false;
}

function setBusy(state) {
  busy = state;
  el.applyBtn.disabled = state;
  el.resetBtn.disabled = state;
  el.applyBtn.textContent = state ? "Applying…" : "Apply";
}

// Inject content.js into the active tab (idempotent per page load)
async function ensureContentScriptInjected(tabId) {
  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ["content.js"]
    });
  } catch (e) {
    if (chrome.runtime.lastError) {
      // Likely already injected or page is restricted – safe to ignore here.
    }
  }
}

// Send a message to the active tab and return a promise that resolves/rejects cleanly
async function sendToTab(tabId, payload) {
  return new Promise((resolve, reject) => {
    chrome.tabs.sendMessage(tabId, payload, (resp) => {
      const err = chrome.runtime.lastError;
      if (err) return reject(err);
      resolve(resp);
    });
  });
}

// ---------- event handlers ----------
async function onApplyClick() {
  if (busy) return;
  setBusy(true);
  try {
    // Persist options first
    const opts = await saveOptions();

    const tab = await getActiveTab();
    if (!tab || !tab.id) throw new Error("No active tab found.");

    // Make sure content.js is present
    await ensureContentScriptInjected(tab.id);

    // Ask content script to apply settings
    await sendToTab(tab.id, { type: "APPLY_WCAG", opts });

    // Optional: brief UI feedback
    el.applyBtn.textContent = "Applied!";
    setTimeout(() => { el.applyBtn.textContent = "Apply"; }, 900);
  } catch (e) {
    console.error("Apply failed:", e?.message || e);
    alert("Could not apply on this page (e.g., restricted URL). Try a normal website tab.");
  } finally {
    setBusy(false);
  }
}

async function onResetClick() {
  if (busy) return;
  setBusy(true);
  try {
    const tab = await getActiveTab();
    if (!tab || !tab.id) throw new Error("No active tab found.");

    // Reset the page (inject first if content.js not present)
    try {
      await sendToTab(tab.id, { type: "RESET_WCAG" });
    } catch {
      await ensureContentScriptInjected(tab.id);
      await sendToTab(tab.id, { type: "RESET_WCAG" });
    }

    // Clear UI + storage
    uncheckAll();
    await clearStoredOptions();

    // Optional UI feedback
    el.resetBtn.textContent = "Reset!";
    setTimeout(() => { el.resetBtn.textContent = "Reset"; }, 900);
  } catch (e) {
    console.error("Reset failed:", e?.message || e);
    alert("Could not reset on this page. Try again on a regular website tab.");
  } finally {
    setBusy(false);
  }
}

// ---------- init ----------
(async function init() {
  await loadOptions();

  // Save on toggle change (so user prefs persist)
  [el.fixContrast, el.colorblindSafe, el.underlineLinks, el.focusOutline].forEach((checkbox) => {
    checkbox?.addEventListener("change", saveOptions);
  });

  el.applyBtn?.addEventListener("click", onApplyClick);
  el.resetBtn?.addEventListener("click", onResetClick);
})();
