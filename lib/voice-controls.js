'use strict';

/**
 * Runs INSIDE a Discord page (stringified by buildVoiceControlScript), so it must stay self-contained.
 * Sets the user's own Mute or Deafen button to an explicit state and confirms the result.
 * Returns { found, ok }. It never toggles blindly: without a readable button it changes nothing.
 */
async function setVoiceControlInPage(kind, target) {
  const scope = 'section[aria-label] button[aria-label], [class*="panels_"] button[aria-label]';
  const verbs = kind === 'deafen' ? ['deafen', 'undeafen'] : ['mute', 'unmute'];

  const findButton = () => {
    const byLabel = Array.from(document.querySelectorAll(scope)).find((b) => {
      const label = (b.getAttribute('aria-label') || '').trim().toLowerCase();
      if (kind === 'mute' && /channel|server|deafen/.test(label)) return false;
      return verbs.some((v) => label === v || label.startsWith(`${v} `));
    });
    if (byLabel) return byLabel;
    // Non-English Discord: the user panel shows Mute first and Deafen second
    const switches = document.querySelectorAll('[class*="panels_"] button[role="switch"][aria-checked]');
    return switches.length >= 2 ? switches[kind === 'deafen' ? 1 : 0] : null;
  };

  const isOn = (button) => {
    const checked = button.getAttribute('aria-checked');
    if (checked !== null) return checked === 'true';
    return (button.getAttribute('aria-label') || '').trim().toLowerCase().startsWith(verbs[1]);
  };

  const button = findButton();
  if (!button) return { found: false, ok: false };
  if (isOn(button) === target) return { found: true, ok: true };

  button.click();
  // Discord updates the button asynchronously and may replace the element
  for (let i = 0; i < 10; i += 1) {
    const current = findButton();
    if (current && isOn(current) === target) return { found: true, ok: true };
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  return { found: true, ok: false };
}

function buildVoiceControlScript(kind, target) {
  if (kind !== 'mute' && kind !== 'deafen') {
    throw new Error(`Unknown voice control: ${String(kind)}`);
  }
  return `(${setVoiceControlInPage.toString()})(${JSON.stringify(kind)}, ${Boolean(target)})`;
}

module.exports = { setVoiceControlInPage, buildVoiceControlScript };
