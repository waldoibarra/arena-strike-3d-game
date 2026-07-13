// Pure browser/device detection: reads `navigator` only, never touches the
// DOM. Kept separate from hud.js (the sole DOM module) so main.js can ask
// "what kind of client is this?" as a plain data question at boot, then hand
// the answer to hud.js to decide how — or whether — to render a notice.
// Reading navigator.userAgent/userAgentData/maxTouchPoints is not DOM
// manipulation; only document.* is restricted to hud.js (see CLAUDE.md).

export function detectPlatform() {
  const ua = navigator.userAgent || '';

  // Prefer the structured User-Agent Client Hints API when available — it
  // reports brands directly instead of pattern-matching a spoofable string.
  // Fall back to UA sniffing for browsers that don't implement it (Firefox,
  // Safari): Chromium-based if a Chromium-family token appears and it isn't
  // actually Firefox (whose UA also contains "Chrome"-adjacent tokens on
  // some platforms). This distinction matters here because the silent-audio
  // unlock trick in audio.js only works on Chromium browsers, not Firefox/
  // Zen/Safari — see the notes in audio.js.
  const brands = navigator.userAgentData?.brands;
  const isChromiumBased = brands?.length
    ? brands.some(b => /Chromium|Google Chrome/i.test(b.brand))
    : /Chrome|CriOS|Edg|OPR/i.test(ua) && !/Firefox|FxiOS/i.test(ua);

  // Bias toward NOT flagging a desktop as mobile: a UA substring match is
  // trusted on its own (real mobile browsers announce themselves), but the
  // touch-based fallback requires BOTH multi-touch AND a coarse pointer
  // media query — a touchscreen laptop still has a keyboard and a precise
  // pointer, so touch points alone must not trip the mobile notice.
  const uaMobile = /Mobi|Android|iPhone|iPad|iPod/i.test(ua);
  const touchMobile = (navigator.maxTouchPoints || 0) > 1 &&
    typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  const isMobile = uaMobile || touchMobile;

  return { isChromiumBased, isMobile };
}
