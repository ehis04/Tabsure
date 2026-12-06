import type { BrowserContextOptions, ViewportSize } from 'playwright'

/** Everything the engine pins so two runs of the same app look identical. */
export interface SessionSettings {
  viewport: ViewportSize
  locale: string
  timezoneId: string
  reducedMotion: 'reduce' | 'no-preference'
}

/**
 * The determinism settings from the architecture doc: fixed viewport, locale,
 * timezone and reduced motion. Every target opens with these unless a caller
 * explicitly overrides one (only the reduced-motion check may, and it says so).
 */
export const DETERMINISTIC_SETTINGS: SessionSettings = {
  viewport: { width: 1280, height: 800 },
  locale: 'en-GB',
  timezoneId: 'Europe/Dublin',
  reducedMotion: 'reduce',
}

/**
 * Injected into every page unless disabled. The reduced-motion state check
 * (2.3.3) opens its own context with animations enabled; everything else runs
 * with transitions and animations off so screenshots and focus diffs are
 * stable. Playwright's `reducedMotion: 'reduce'` only sets the media query —
 * pages that animate regardless still need this stylesheet.
 *
 * `animation: none`, not `animation-play-state: paused`: paused freezes an
 * in-flight animation at whichever frame the stylesheet happened to land on,
 * which depends on load timing (measured: identical pages froze at opacity
 * 0 vs 0.15). Cancelling the animation entirely leaves nothing to vary.
 */
export const ANIMATIONS_OFF_STYLE = `
*, *::before, *::after {
  transition: none !important;
  animation: none !important;
  scroll-behavior: auto !important;
}
`

/** Maps the determinism settings onto Playwright's context options. */
export function toContextOptions(settings: SessionSettings): BrowserContextOptions {
  return {
    viewport: settings.viewport,
    locale: settings.locale,
    timezoneId: settings.timezoneId,
    reducedMotion: settings.reducedMotion,
  }
}

/**
 * Init script that installs the animations-off stylesheet. At document-start
 * neither <html> nor <head> exists yet (verified against Chromium), so the
 * first call is a no-op and DOMContentLoaded does the install. Idempotent via
 * the id check; the element is engine-owned. Returns null when the caller
 * wants animations enabled.
 */
export function initScript(animationsOff: boolean): string | null {
  return animationsOff
    ? `const css = ${JSON.stringify(ANIMATIONS_OFF_STYLE)};
       const install = () => {
         if (document.getElementById('tabsure-animations-off')) return;
         const parent = document.head ?? document.documentElement;
         if (!parent) return;
         const style = document.createElement('style');
         style.id = 'tabsure-animations-off';
         style.textContent = css;
         parent.append(style);
       };
       install();
       document.addEventListener('DOMContentLoaded', install, { once: true });`
    : null
}
