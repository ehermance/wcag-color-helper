# WCAG Color Helper

### Chrome Extension by EDH Dev

---

## Overview

[**WCAG Color Helper**](https://chromewebstore.google.com/detail/hbmmmchhonhpclipgkoidifjjjjmghom?utm_source=item-share-cb) is a Chrome extension that improves web page accessibility according to **WCAG 2.0 guidelines**.

It focuses on:

- Ensuring **minimum color contrast** for text (1.4.3 Contrast, Minimum).
- Providing **colorblind-safe remapping** for problematic hues (e.g., red/green).
- Underlining links so **color is not the only cue** (1.4.1 Use of Color).
- Adding a **visible focus indicator** for keyboard users (2.4.7 Focus Visible).

Built with **vanilla JavaScript (ES6)**, HTML, and CSS.

## Disclaimer

This is an assistive tool; it does not claim to make any page fully compliant.

## Installation (Developer Mode)

1. Clone or download this repo.
2. Open Chrome and go to: `chrome://extensions/`.
3. Enable **Developer Mode** (toggle in top-right).
4. Click **Load unpacked**.
5. Select the project folder (`wcag-color-helper/`).

The extension icon will appear in your toolbar.

## Usage

1. Navigate to any web page.
2. Click the extension icon in the Chrome toolbar.
3. Select the adjustments you'd like to apply:
   - Fix text contrast
   - Apply colorblind-safe remapping
   - Underline links
   - Enable visible focus outlines
4. Click **Apply**.
5. Click **Reset** to restore the original styles.

## Release Notes

**v1.0.0 (Initial Release)**

- Implemented popup UI with user-selectable WCAG features.
- Content script adjusts text contrast ratios to meet WCAG 2.0 (≥4.5:1 normal, ≥3:1 large text).
- Added colorblind-safe hue remapping (reds → orange, greens → blue).
- Underlines links to reinforce non-color cues.
- Adds visible focus outline for keyboard navigation.
- Reset button restores original styles.
