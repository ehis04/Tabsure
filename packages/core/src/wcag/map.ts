import type { Layer } from '../findings/model.js'

/**
 * The only place WCAG mappings live. Criteria metadata (number, title,
 * level, Understanding URL) for the full WCAG 2.2 set — layer 1 (axe)
 * reports against far more criteria than Tabsure's own layers target —
 * plus the registry of Tabsure's own rule ids.
 */

export interface WcagCriterion {
  /** e.g. "2.1.1" */
  id: string
  title: string
  level: 'A' | 'AA' | 'AAA'
  understanding: string
  /**
   * Set for 4.1.1 only: removed in WCAG 2.2, kept because rule engines
   * still report against it under 2.x tags.
   */
  removedIn22?: true
}

function criterion(id: string, title: string, level: 'A' | 'AA' | 'AAA', slug: string) {
  return {
    id,
    title,
    level,
    understanding: `https://www.w3.org/WAI/WCAG22/Understanding/${slug}.html`,
  } satisfies WcagCriterion
}

export const CRITERIA: ReadonlyMap<string, WcagCriterion> = new Map(
  (
    [
      // Principle 1: Perceivable
      ['1.1.1', criterion('1.1.1', 'Non-text Content', 'A', 'non-text-content')],
      [
        '1.2.1',
        criterion(
          '1.2.1',
          'Audio-only and Video-only (Prerecorded)',
          'A',
          'audio-only-and-video-only-prerecorded',
        ),
      ],
      ['1.2.2', criterion('1.2.2', 'Captions (Prerecorded)', 'A', 'captions-prerecorded')],
      [
        '1.2.3',
        criterion(
          '1.2.3',
          'Audio Description or Media Alternative (Prerecorded)',
          'A',
          'audio-description-or-media-alternative-prerecorded',
        ),
      ],
      ['1.2.4', criterion('1.2.4', 'Captions (Live)', 'AA', 'captions-live')],
      [
        '1.2.5',
        criterion(
          '1.2.5',
          'Audio Description (Prerecorded)',
          'AA',
          'audio-description-prerecorded',
        ),
      ],
      [
        '1.2.6',
        criterion('1.2.6', 'Sign Language (Prerecorded)', 'AAA', 'sign-language-prerecorded'),
      ],
      [
        '1.2.7',
        criterion(
          '1.2.7',
          'Extended Audio Description (Prerecorded)',
          'AAA',
          'extended-audio-description-prerecorded',
        ),
      ],
      [
        '1.2.8',
        criterion(
          '1.2.8',
          'Media Alternative (Prerecorded)',
          'AAA',
          'media-alternative-prerecorded',
        ),
      ],
      ['1.2.9', criterion('1.2.9', 'Audio-only (Live)', 'AAA', 'audio-only-live')],
      ['1.3.1', criterion('1.3.1', 'Info and Relationships', 'A', 'info-and-relationships')],
      ['1.3.2', criterion('1.3.2', 'Meaningful Sequence', 'A', 'meaningful-sequence')],
      ['1.3.3', criterion('1.3.3', 'Sensory Characteristics', 'A', 'sensory-characteristics')],
      ['1.3.4', criterion('1.3.4', 'Orientation', 'AA', 'orientation')],
      ['1.3.5', criterion('1.3.5', 'Identify Input Purpose', 'AA', 'identify-input-purpose')],
      ['1.3.6', criterion('1.3.6', 'Identify Purpose', 'AAA', 'identify-purpose')],
      ['1.4.1', criterion('1.4.1', 'Use of Color', 'A', 'use-of-color')],
      ['1.4.2', criterion('1.4.2', 'Audio Control', 'A', 'audio-control')],
      ['1.4.3', criterion('1.4.3', 'Contrast (Minimum)', 'AA', 'contrast-minimum')],
      ['1.4.4', criterion('1.4.4', 'Resize Text', 'AA', 'resize-text')],
      ['1.4.5', criterion('1.4.5', 'Images of Text', 'AA', 'images-of-text')],
      ['1.4.6', criterion('1.4.6', 'Contrast (Enhanced)', 'AAA', 'contrast-enhanced')],
      [
        '1.4.7',
        criterion('1.4.7', 'Low or No Background Audio', 'AAA', 'low-or-no-background-audio'),
      ],
      ['1.4.8', criterion('1.4.8', 'Visual Presentation', 'AAA', 'visual-presentation')],
      [
        '1.4.9',
        criterion('1.4.9', 'Images of Text (No Exception)', 'AAA', 'images-of-text-no-exception'),
      ],
      ['1.4.10', criterion('1.4.10', 'Reflow', 'AA', 'reflow')],
      ['1.4.11', criterion('1.4.11', 'Non-text Contrast', 'AA', 'non-text-contrast')],
      ['1.4.12', criterion('1.4.12', 'Text Spacing', 'AA', 'text-spacing')],
      [
        '1.4.13',
        criterion('1.4.13', 'Content on Hover or Focus', 'AA', 'content-on-hover-or-focus'),
      ],

      // Principle 2: Operable
      ['2.1.1', criterion('2.1.1', 'Keyboard', 'A', 'keyboard')],
      ['2.1.2', criterion('2.1.2', 'No Keyboard Trap', 'A', 'no-keyboard-trap')],
      ['2.1.3', criterion('2.1.3', 'Keyboard (No Exception)', 'AAA', 'keyboard-no-exception')],
      ['2.1.4', criterion('2.1.4', 'Character Key Shortcuts', 'A', 'character-key-shortcuts')],
      ['2.2.1', criterion('2.2.1', 'Timing Adjustable', 'A', 'timing-adjustable')],
      ['2.2.2', criterion('2.2.2', 'Pause, Stop, Hide', 'A', 'pause-stop-hide')],
      ['2.2.3', criterion('2.2.3', 'No Timing', 'AAA', 'no-timing')],
      ['2.2.4', criterion('2.2.4', 'Interruptions', 'AAA', 'interruptions')],
      ['2.2.5', criterion('2.2.5', 'Re-authenticating', 'AAA', 're-authenticating')],
      ['2.2.6', criterion('2.2.6', 'Timeouts', 'AAA', 'timeouts')],
      [
        '2.3.1',
        criterion(
          '2.3.1',
          'Three Flashes or Below Threshold',
          'A',
          'three-flashes-or-below-threshold',
        ),
      ],
      ['2.3.2', criterion('2.3.2', 'Three Flashes', 'AAA', 'three-flashes')],
      [
        '2.3.3',
        criterion('2.3.3', 'Animation from Interactions', 'AAA', 'animation-from-interactions'),
      ],
      ['2.4.1', criterion('2.4.1', 'Bypass Blocks', 'A', 'bypass-blocks')],
      ['2.4.2', criterion('2.4.2', 'Page Titled', 'A', 'page-titled')],
      ['2.4.3', criterion('2.4.3', 'Focus Order', 'A', 'focus-order')],
      ['2.4.4', criterion('2.4.4', 'Link Purpose (In Context)', 'A', 'link-purpose-in-context')],
      ['2.4.5', criterion('2.4.5', 'Multiple Ways', 'AA', 'multiple-ways')],
      ['2.4.6', criterion('2.4.6', 'Headings and Labels', 'AA', 'headings-and-labels')],
      ['2.4.7', criterion('2.4.7', 'Focus Visible', 'AA', 'focus-visible')],
      ['2.4.8', criterion('2.4.8', 'Location', 'AAA', 'location')],
      ['2.4.9', criterion('2.4.9', 'Link Purpose (Link Only)', 'AAA', 'link-purpose-link-only')],
      ['2.4.10', criterion('2.4.10', 'Section Headings', 'AA', 'section-headings')],
      [
        '2.4.11',
        criterion('2.4.11', 'Focus Not Obscured (Minimum)', 'AA', 'focus-not-obscured-minimum'),
      ],
      [
        '2.4.12',
        criterion('2.4.12', 'Focus Not Obscured (Enhanced)', 'AAA', 'focus-not-obscured-enhanced'),
      ],
      ['2.4.13', criterion('2.4.13', 'Focus Appearance', 'AAA', 'focus-appearance')],
      ['2.5.1', criterion('2.5.1', 'Pointer Gestures', 'A', 'pointer-gestures')],
      ['2.5.2', criterion('2.5.2', 'Pointer Cancellation', 'A', 'pointer-cancellation')],
      ['2.5.3', criterion('2.5.3', 'Label in Name', 'A', 'label-in-name')],
      ['2.5.4', criterion('2.5.4', 'Motion Actuation', 'A', 'motion-actuation')],
      ['2.5.5', criterion('2.5.5', 'Target Size (Enhanced)', 'AAA', 'target-size-enhanced')],
      [
        '2.5.6',
        criterion('2.5.6', 'Concurrent Input Mechanisms', 'AAA', 'concurrent-input-mechanisms'),
      ],
      ['2.5.7', criterion('2.5.7', 'Dragging Movements', 'AA', 'dragging-movements')],
      ['2.5.8', criterion('2.5.8', 'Target Size (Minimum)', 'AA', 'target-size-minimum')],

      // Principle 3: Understandable
      ['3.1.1', criterion('3.1.1', 'Language of Page', 'A', 'language-of-page')],
      ['3.1.2', criterion('3.1.2', 'Language of Parts', 'AA', 'language-of-parts')],
      ['3.1.3', criterion('3.1.3', 'Unusual Words', 'AAA', 'unusual-words')],
      ['3.1.4', criterion('3.1.4', 'Abbreviations', 'AAA', 'abbreviations')],
      ['3.1.5', criterion('3.1.5', 'Reading Level', 'AAA', 'reading-level')],
      ['3.1.6', criterion('3.1.6', 'Pronunciation', 'AAA', 'pronunciation')],
      ['3.2.1', criterion('3.2.1', 'On Focus', 'A', 'on-focus')],
      ['3.2.2', criterion('3.2.2', 'On Input', 'A', 'on-input')],
      ['3.2.3', criterion('3.2.3', 'Consistent Navigation', 'AA', 'consistent-navigation')],
      ['3.2.4', criterion('3.2.4', 'Consistent Identification', 'AA', 'consistent-identification')],
      ['3.2.5', criterion('3.2.5', 'Change on Request', 'AAA', 'change-on-request')],
      ['3.2.6', criterion('3.2.6', 'Consistent Help', 'A', 'consistent-help')],
      ['3.3.1', criterion('3.3.1', 'Error Identification', 'A', 'error-identification')],
      ['3.3.2', criterion('3.3.2', 'Labels or Instructions', 'A', 'labels-or-instructions')],
      ['3.3.3', criterion('3.3.3', 'Error Suggestion', 'AA', 'error-suggestion')],
      [
        '3.3.4',
        criterion(
          '3.3.4',
          'Error Prevention (Legal, Financial, Data)',
          'AA',
          'error-prevention-legal-financial-data',
        ),
      ],
      ['3.3.5', criterion('3.3.5', 'Help', 'AAA', 'help')],
      ['3.3.6', criterion('3.3.6', 'Error Prevention (All)', 'AAA', 'error-prevention-all')],
      ['3.3.7', criterion('3.3.7', 'Redundant Entry', 'A', 'redundant-entry')],
      [
        '3.3.8',
        criterion(
          '3.3.8',
          'Accessible Authentication (Minimum)',
          'AA',
          'accessible-authentication-minimum',
        ),
      ],
      [
        '3.3.9',
        criterion(
          '3.3.9',
          'Accessible Authentication (Enhanced)',
          'AAA',
          'accessible-authentication-enhanced',
        ),
      ],

      // Principle 4: Robust. 4.1.1 was removed in WCAG 2.2; kept because rule
      // engines still report against it under WCAG 2.x tags, so its
      // Understanding link points at the WCAG 2.1 document.
      [
        '4.1.1',
        {
          id: '4.1.1',
          title: 'Parsing',
          level: 'A',
          understanding: 'https://www.w3.org/WAI/WCAG21/Understanding/parsing.html',
          removedIn22: true,
        } satisfies WcagCriterion,
      ],
      ['4.1.2', criterion('4.1.2', 'Name, Role, Value', 'A', 'name-role-value')],
      ['4.1.3', criterion('4.1.3', 'Status Messages', 'AA', 'status-messages')],
    ] satisfies [string, WcagCriterion][]
  ).map(([id, c]) => [id, c] as const),
)

/** Throws on an unknown criterion: typos must fail loudly, not pass silently. */
export function getCriterion(id: string): WcagCriterion {
  const found = CRITERIA.get(id)
  if (found === undefined) {
    throw new Error(`unknown WCAG criterion: ${id}`)
  }
  return found
}

export interface RuleDefinition {
  /** e.g. "walk/unreachable" */
  id: string
  layer: Layer
  /** WCAG criteria the rule maps to; empty only for best-practice rules. */
  wcag: readonly string[]
  kind: 'violation' | 'best-practice' | 'needs-review'
}

/**
 * Tabsure's own rules, registered as checks land (axe rules are converted
 * directly from axe results and never registered here).
 */
export const RULES: ReadonlyMap<string, RuleDefinition> = new Map([
  [
    'walk/unreachable',
    { id: 'walk/unreachable', layer: 'walk', wcag: ['2.1.1'], kind: 'violation' },
  ],
  ['walk/trap', { id: 'walk/trap', layer: 'walk', wcag: ['2.1.2'], kind: 'violation' }],
  [
    'walk/focus-not-visible',
    { id: 'walk/focus-not-visible', layer: 'walk', wcag: ['2.4.7'], kind: 'violation' },
  ],
  [
    'walk/focus-obscured',
    { id: 'walk/focus-obscured', layer: 'walk', wcag: ['2.4.11'], kind: 'violation' },
  ],
  ['walk/order', { id: 'walk/order', layer: 'walk', wcag: ['2.4.3'], kind: 'needs-review' }],
])

/** Throws on an unknown rule id. */
export function getRule(id: string): RuleDefinition {
  const found = RULES.get(id)
  if (found === undefined) {
    throw new Error(`unknown rule: ${id}`)
  }
  return found
}
