(() => {
  if (window.__WCAG_HELPER_LOADED__) return;
  window.__WCAG_HELPER_LOADED__ = true;

  let styleTag = null;
  const DATA_ATTR = "data-wcag-orig";
  const TOUCHED_ATTR = "data-wcag-touched";

  function ensureStyleTag() {
    if (styleTag && styleTag.isConnected) return styleTag;
    styleTag = document.createElement("style");
    styleTag.id = "wcag-helper-style";
    document.head.appendChild(styleTag);
    return styleTag;
  }
  function clearInjectedStyles() {
    if (styleTag) { styleTag.remove(); styleTag = null; }
  }

  function isVisible(el) {
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity) === 0) return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }
  function hasVisibleText(el) {
    if (!isVisible(el)) return false;
    const text = (el.textContent || "").trim();
    if (!text) return false;
    const tag = el.tagName.toLowerCase();
    const likely = ["p","span","a","li","button","label","div","td","th","h1","h2","h3","h4","h5","h6"];
    return likely.includes(tag);
  }

  function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

  function parseColor(input) {
    if (!input) return null;
    input = input.trim().toLowerCase();
    if (input === "transparent") return { r:0, g:0, b:0, a:0 };
    if (input.startsWith("rgb")) {
      const parts = input.replace(/rgba?\(|\)/g, "").split(",").map(s => s.trim());
      const r = parseFloat(parts[0]), g = parseFloat(parts[1]), b = parseFloat(parts[2]);
      const a = parts[3] !== undefined ? parseFloat(parts[3]) : 1;
      return { r, g, b, a };
    }
    if (input.startsWith("#")) {
      let hex = input.slice(1);
      if (hex.length === 3) hex = hex.split("").map(c => c + c).join("");
      if (hex.length === 6) {
        const r = parseInt(hex.slice(0,2),16);
        const g = parseInt(hex.slice(2,4),16);
        const b = parseInt(hex.slice(4,6),16);
        return { r, g, b, a: 1 };
      }
    }
    return null;
  }
  function toRgbString({r,g,b,a=1}) {
    return a !== 1 ? `rgba(${r}, ${g}, ${b}, ${a})` : `rgb(${r}, ${g}, ${b})`;
  }
  function srgbToLinear(c) {
    c /= 255;
    return (c <= 0.04045) ? c / 12.92 : Math.pow((c + 0.055)/1.055, 2.4);
  }
  function relativeLuminance({r,g,b}) {
    const R = srgbToLinear(r), G = srgbToLinear(g), B = srgbToLinear(b);
    return 0.2126 * R + 0.7152 * G + 0.0722 * B;
  }
  function contrastRatio(c1, c2) {
    const L1 = relativeLuminance(c1);
    const L2 = relativeLuminance(c2);
    const light = Math.max(L1, L2);
    const dark  = Math.min(L1, L2);
    return (light + 0.05) / (dark + 0.05);
  }
  function rgbToHsl({r,g,b,a=1}) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r,g,b), min = Math.min(r,g,b);
    let h, s, l = (max + min) / 2;
    if (max === min) { h = s = 0; }
    else {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch(max){
        case r: h = (g - b) / d + (g < b ? 6 : 0); break;
        case g: h = (b - r) / d + 2; break;
        case b: h = (r - g) / d + 4; break;
      }
      h *= 60;
    }
    return { h, s, l, a };
  }
  function hslToRgb({h,s,l,a=1}) {
    const c = (1 - Math.abs(2*l - 1)) * s;
    const x = c * (1 - Math.abs((h/60) % 2 - 1));
    const m = l - c/2;
    let r=0,g=0,b=0;
    if (0 <= h && h < 60) { r=c; g=x; b=0; }
    else if (60 <= h && h < 120) { r=x; g=c; b=0; }
    else if (120 <= h && h < 180) { r=0; g=c; b=x; }
    else if (180 <= h && h < 240) { r=0; g=x; b=c; }
    else if (240 <= h && h < 300) { r=x; g=0; b=c; }
    else if (300 <= h && h < 360) { r=c; g=0; b=x; }
    return {
      r: Math.round((r+m)*255),
      g: Math.round((g+m)*255),
      b: Math.round((b+m)*255),
      a
    };
  }
  function isLargeText(el) {
    const cs = getComputedStyle(el);
    const sizePx = parseFloat(cs.fontSize) || 16;
    const weight = (parseInt(cs.fontWeight, 10) || 400) >= 700;
    return (sizePx >= 24) || (weight && sizePx >= 18.66);
  }
  function adjustTextColorForContrast(fg, bg, targetRatio) {
    const fgHsl = rgbToHsl(fg);
    let best = { color: fg, ratio: contrastRatio(fg, bg) };
    if (best.ratio >= targetRatio) return best.color;
    for (let dir of [-1, 1]) {
      let hsl = { ...fgHsl };
      for (let step = 0; step < 28; step++) {
        hsl.l = clamp(hsl.l + dir * 0.03, 0, 1);
        const cand = hslToRgb(hsl);
        const r = contrastRatio(cand, bg);
        if (r > best.ratio) best = { color: cand, ratio: r };
        if (r >= targetRatio) return cand;
      }
    }
    return best.color;
  }

  // Red/green → orange/blue
  function remapRedGreen(hsl) {
    if (hsl.s > 0.15) {
      if (hsl.h <= 20 || hsl.h >= 340) hsl.h = 30;   // reds -> orange
      if (hsl.h >= 90 && hsl.h <= 150) hsl.h = 200;  // greens -> blue
    }
    return hsl;
  }
  function colorblindSafe(color) { return hslToRgb(remapRedGreen(rgbToHsl(color))); }

  // --- store original inline values, then set with !important ---
  function getOrigMap(el) {
    try { return el.getAttribute(DATA_ATTR) ? JSON.parse(el.getAttribute(DATA_ATTR)) : {}; }
    catch { return {}; }
  }
  function setOrig(el, prop) {
    const map = getOrigMap(el);
    if (!(prop in map)) {
      map[prop] = el.getAttribute("style") && el.style[prop] ? el.style[prop] : "";
      el.setAttribute(DATA_ATTR, JSON.stringify(map));
      el.setAttribute(TOUCHED_ATTR, "1");
    }
  }
  function setInlineImportant(el, prop, value) {
    setOrig(el, prop);
    // Use !important so we override author !important rules
    el.style.setProperty(prop.replace(/[A-Z]/g, m => "-" + m.toLowerCase()), value, "important");
  }
  function restoreOriginal(el) {
    const map = getOrigMap(el);
    for (const prop in map) {
      if (map[prop]) {
        el.style.setProperty(prop.replace(/[A-Z]/g, m => "-" + m.toLowerCase()), map[prop], "");
      } else {
        el.style.removeProperty(prop.replace(/[A-Z]/g, m => "-" + m.toLowerCase()));
      }
    }
    el.removeAttribute(DATA_ATTR);
    el.removeAttribute(TOUCHED_ATTR);
  }

  function getEffectiveBackgroundColor(el) {
    let e = el;
    while (e && e !== document.documentElement) {
      const c = parseColor(getComputedStyle(e).backgroundColor);
      if (c && c.a > 0) return c;
      e = e.parentElement;
    }
    return { r:255, g:255, b:255, a:1 };
  }

  function applyCssToggles(opts) {
    const s = ensureStyleTag();
    const rules = [];
    if (opts.underlineLinks) rules.push(`a { text-decoration: underline !important; }`);
    if (opts.focusOutline) rules.push(`*:focus { outline: 3px solid #005fcc !important; outline-offset: 2px !important; }`);
    s.textContent = rules.join("\n");
  }

  function adjustElementColors(el, opts) {
    const cs = getComputedStyle(el);

    // Remap backgrounds & borders for colorblind safety
    if (opts.colorblindSafe) {
      const bg = parseColor(cs.backgroundColor);
      if (bg && bg.a > 0) {
        const mappedBg = toRgbString(colorblindSafe(bg));
        if (mappedBg !== cs.backgroundColor) setInlineImportant(el, "backgroundColor", mappedBg);
      }
      const remapBorder = (side) => {
        const width = parseFloat(cs[`border${side}Width`]);
        if (width > 0) {
          const bc = parseColor(cs[`border${side}Color`]);
          if (bc) {
            const mapped = toRgbString(colorblindSafe(bc));
            if (mapped !== cs[`border${side}Color`]) setInlineImportant(el, `border${side}Color`, mapped);
          }
        }
      };
      ["Top","Right","Bottom","Left"].forEach(remapBorder);

      if (el instanceof SVGElement) {
        const fill = cs.fill && parseColor(cs.fill);
        if (fill) {
          const mapped = toRgbString(colorblindSafe(fill));
          if (mapped !== cs.fill) setInlineImportant(el, "fill", mapped);
        }
        const stroke = cs.stroke && parseColor(cs.stroke);
        if (stroke) {
          const mapped = toRgbString(colorblindSafe(stroke));
          if (mapped !== cs.stroke) setInlineImportant(el, "stroke", mapped);
        }
      }
    }

    // Text color: remap first, then fix contrast against effective background
    if (hasVisibleText(el)) {
      const fg = parseColor(cs.color);
      if (fg) {
        let cur = { ...fg };
        if (opts.colorblindSafe) cur = colorblindSafe(cur);
        if (opts.fixContrast) {
          const bgEff = getEffectiveBackgroundColor(el);
          const target = isLargeText(el) ? 3.0 : 4.5;
          const ratio = contrastRatio(cur, bgEff);
          if (ratio < target) cur = adjustTextColorForContrast(cur, bgEff, target);
        }
        const finalFg = toRgbString(cur);
        if (finalFg !== cs.color) setInlineImportant(el, "color", finalFg);
      }
    }
  }

  function applyAll(opts) {
    applyCssToggles(opts);
    const nodes = document.body.getElementsByTagName("*");
    for (let i = 0; i < nodes.length; i++) {
      const el = nodes[i];
      if (!isVisible(el)) continue;
      adjustElementColors(el, opts);
    }
    setTimeout(() => {
      const again = document.body.getElementsByTagName("*");
      for (let i = 0; i < again.length; i++) {
        const el = again[i];
        if (!isVisible(el)) continue;
        adjustElementColors(el, opts);
      }
    }, 250);
  }

  function resetAll() {
    document.querySelectorAll(`[${TOUCHED_ATTR}]`).forEach(restoreOriginal);
    clearInjectedStyles();
  }

  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.type === "APPLY_WCAG") {
      try {
        resetAll();
        applyAll(msg.opts || {});
        sendResponse({ status: "applied" });
      } catch (e) {
        console.error("APPLY_WCAG error:", e);
        sendResponse({ status: "error", message: String(e) });
      }
    }
    if (msg.type === "RESET_WCAG") {
      try {
        resetAll();
        sendResponse({ status: "reset" });
      } catch (e) {
        console.error("RESET_WCAG error:", e);
        sendResponse({ status: "error", message: String(e) });
      }
    }
  });
})();
