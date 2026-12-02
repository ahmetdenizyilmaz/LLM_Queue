import { isElementVisible } from './dom-utils';

const WORD_START_BOUNDARY_RE = /[^\p{L}\p{N}]/u;

// Pre-normalized keywords (lowercase, Turkish İ/ı -> i, Polish ł -> l, NFD diacritics stripped).
const STOP_WORDS = [
  'stop',
  'abort',
  'interrupt',
  // Turkish
  'durdur',
  // German
  'stopp',
  'anhalten',
  'abbrechen',
  // French
  'arreter',
  'arret',
  // Spanish / Portuguese
  'detener',
  'parar',
  'interromper',
  // Italian
  'interrompi',
  'ferma',
  // Dutch
  'stoppen',
  // Polish
  'zatrzymaj',
  'przerwij',
  // Russian / Ukrainian
  'остановить',
  'стоп',
  'прервать',
  'зупинити',
  // Arabic / Persian
  'ايقاف',
  'توقف',
  // Hindi
  'रोकें',
  'बंद करें',
  // Indonesian / Malay
  'hentikan',
  'berhenti',
  // Vietnamese
  'dung',
  // Swedish
  'stoppa',
  'avbryt',
  // Czech
  'zastavit',
  // Greek
  'διακοπη',
  'σταματημα',
  // Hebrew
  'עצור',
  'הפסק',
  // Romanian
  'opreste',
  // Hungarian
  'leallitas',
  'megallitas',
];

const STOP_SUBSTRINGS = [
  // Chinese (Simplified / Traditional)
  '停止',
  '中断',
  '中斷',
  // Japanese
  'ストップ',
  '中止',
  // Korean
  '중지',
  '정지',
  '멈추',
  // Thai
  'หยุด',
];

const CANCEL_WORDS = [
  'cancel',
  'iptal',
  'annuler',
  'cancelar',
  'annulla',
  'anuluj',
  'отменить',
  'скасувати',
  'الغاء',
];

const CANCEL_SUBSTRINGS = ['取消', 'キャンセル', '취소'];

const SEND_WORDS = [
  'send',
  'submit',
  // Turkish
  'gonder',
  'ilet',
  // German
  'senden',
  'abschicken',
  // French
  'envoyer',
  'soumettre',
  // Spanish / Portuguese
  'enviar',
  // Italian
  'invia',
  // Dutch
  'verzenden',
  'versturen',
  'stuur',
  // Polish
  'wyslij',
  // Russian / Ukrainian
  'отправить',
  'надіслати',
  'відправити',
  // Arabic
  'ارسال',
  // Hindi
  'भेजें',
  // Indonesian / Malay
  'kirim',
  'hantar',
  // Vietnamese
  'gui',
  // Swedish
  'skicka',
  // Czech
  'odeslat',
  'poslat',
  // Greek
  'αποστολη',
  // Hebrew
  'שלח',
  // Romanian
  'trimite',
  // Hungarian
  'kuldes',
];

const SEND_SUBSTRINGS = ['发送', '發送', '提交', '送信', '보내기', '전송', '제출', 'ส่ง'];

const NON_SEND_EXCLUDE_WORDS = [
  'voice',
  'mic',
  'mikrofon',
  'ses',
  'sesli',
  'konusma',
  'dictat',
  'dikte',
  'attach',
  'upload',
  'ekle',
  'yukle',
  'dosya',
  'file',
  'image',
  'gorsel',
  'photo',
  'foto',
  'record',
  'kayit',
  'audio',
  'konus',
  'canli',
  'speech',
  'copy',
  'kopyala',
  'close',
  'kapat',
  'menu',
  'settings',
  'ayarlar',
  'search',
  'ara',
  'feedback',
  'geri bildirim',
  'report',
  'bildir',
  'share',
  'paylas',
  'regenerate',
  'yeniden',
  'new chat',
  'yeni sohbet',
];

/**
 * Normalize label text safely across Turkish (İ/ı), accented Latin, Cyrillic,
 * Arabic, Greek, Hebrew, and CJK scripts.
 */
export function normalizeLabel(raw: string): string {
  return raw
    .replace(/İ/g, 'i')
    .replace(/I(?=[A-Za-z]*[ğüşöçı])/g, 'i')
    .replace(/ı/g, 'i')
    .replace(/[łŁ]/g, 'l')
    .replace(/[إأآٱ]/g, 'ا')
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .trim();
}

function matchesWordKeyword(normalizedText: string, words: string[]): boolean {
  if (!normalizedText) return false;
  for (const kw of words) {
    let idx = normalizedText.indexOf(kw);
    while (idx !== -1) {
      const beforeOk =
        idx === 0 || WORD_START_BOUNDARY_RE.test(normalizedText[idx - 1]!);
      if (beforeOk) {
        // Require boundary after short ambiguous words (e.g. "ara", "gui", "ses", "dung")
        if (kw.length <= 4) {
          const afterIdx = idx + kw.length;
          const afterOk =
            afterIdx === normalizedText.length ||
            WORD_START_BOUNDARY_RE.test(normalizedText[afterIdx]!);
          if (afterOk) return true;
        } else {
          return true;
        }
      }
      idx = normalizedText.indexOf(kw, idx + 1);
    }
  }
  return false;
}

function matchesAnyKeyword(
  normalizedText: string,
  words: string[],
  substrings: string[],
): boolean {
  if (!normalizedText) return false;
  if (matchesWordKeyword(normalizedText, words)) return true;
  return substrings.some((sub) => normalizedText.includes(sub));
}

function collectAttributeLabels(el: HTMLElement): string {
  const parts = [
    el.getAttribute('aria-label') ?? '',
    el.getAttribute('title') ?? '',
    el.getAttribute('mattooltip') ?? '',
    el.getAttribute('data-tooltip') ?? '',
    el.getAttribute('data-testid') ?? '',
  ];
  return normalizeLabel(parts.filter(Boolean).join(' '));
}

export function getElementLabelText(el: HTMLElement): string {
  const attrLabels = collectAttributeLabels(el);
  const rawText = (el.textContent ?? '').trim();
  const shortText = rawText.length <= 48 ? normalizeLabel(rawText) : '';
  return [attrLabels, shortText].filter(Boolean).join(' ').trim();
}

/**
 * Language-independent stop-icon detector (CSS classes, Material icons, square SVG rect).
 */
export function hasStopIcon(el: HTMLElement): boolean {
  const testId = (el.getAttribute('data-testid') ?? '').toLowerCase();
  if (testId === 'stop-button' || testId.includes('stop')) {
    return true;
  }

  const cls =
    typeof el.className === 'string' ? el.className.toLowerCase() : '';
  if (
    cls.includes('stop-button') ||
    cls.includes('stop-icon') ||
    (cls.includes('send-button') && /\bstop\b/.test(cls))
  ) {
    return true;
  }

  const matIcon = el.querySelector('mat-icon, .mat-icon');
  if (matIcon) {
    const iconName = normalizeLabel(
      [
        matIcon.getAttribute('fonticon') ?? '',
        matIcon.getAttribute('data-mat-icon-name') ?? '',
        matIcon.textContent ?? '',
      ].join(' '),
    );
    if (iconName === 'stop' || iconName === 'stop_circle' || iconName.startsWith('stop ')) {
      return true;
    }
  }

  if (el.querySelector('.stop-icon')) {
    return true;
  }

  // Only inspect raw SVG geometry on known primary composer submit buttons to avoid false positives.
  const isPrimarySubmit =
    el.id === 'composer-submit-button' ||
    cls.includes('send-button') ||
    el.getAttribute('type') === 'submit';

  if (isPrimarySubmit) {
    const svg = el.querySelector('svg');
    if (svg) {
      const rects = svg.querySelectorAll('rect');
      const pathsOrPolys = svg.querySelectorAll('path, polygon, polyline');
      if (rects.length === 1 && pathsOrPolys.length === 0) {
        const rect = rects[0]!;
        const w = parseFloat(rect.getAttribute('width') ?? '');
        const h = parseFloat(rect.getAttribute('height') ?? '');
        if (!Number.isNaN(w) && !Number.isNaN(h) && w >= 6 && Math.abs(w - h) <= 2) {
          return true;
        }
      }
    }
  }

  return false;
}

/**
 * Determine whether a visible button represents an AI Stop / Abort control.
 */
export function isStopButtonElement(el: HTMLElement, insideComposer = false): boolean {
  if (hasStopIcon(el)) {
    return true;
  }

  const label = insideComposer ? getElementLabelText(el) : collectAttributeLabels(el);
  if (matchesAnyKeyword(label, STOP_WORDS, STOP_SUBSTRINGS)) {
    return true;
  }

  if (
    insideComposer &&
    el.matches('[data-testid*="stop" i], .stop-button, #composer-submit-button, .send-button') &&
    matchesAnyKeyword(label, CANCEL_WORDS, CANCEL_SUBSTRINGS)
  ) {
    return true;
  }

  return false;
}

/**
 * Determine whether a visible button represents a chat Send / Submit control.
 */
export function isSendButtonElement(el: HTMLElement): boolean {
  if (isStopButtonElement(el, true)) {
    return false;
  }

  const label = getElementLabelText(el);
  if (matchesWordKeyword(label, NON_SEND_EXCLUDE_WORDS)) {
    return false;
  }

  const testId = (el.getAttribute('data-testid') ?? '').toLowerCase();
  if (testId === 'send-button' || testId === 'submit-button') {
    return true;
  }
  if (el.matches('button[type="submit"]')) {
    return true;
  }

  return matchesAnyKeyword(label, SEND_WORDS, SEND_SUBSTRINGS);
}

/**
 * Locate the closest composer container enclosing the chat input element.
 */
export function findComposerContainer(input: HTMLElement): HTMLElement | null {
  const semantic = input.closest('form, fieldset, [role="form"]');
  if (semantic instanceof HTMLElement && semantic !== document.body) {
    return semantic;
  }

  let cur: HTMLElement | null = input.parentElement;
  for (let depth = 0; depth < 6 && cur; depth++) {
    if (cur === document.body || cur === document.documentElement) {
      break;
    }
    const buttons = cur.querySelectorAll('button, [role="button"]');
    if (buttons.length > 0 && buttons.length <= 15) {
      for (const btn of buttons) {
        if (isElementVisible(btn)) {
          return cur;
        }
      }
    }
    cur = cur.parentElement;
  }

  return null;
}

/**
 * Search within the composer bar (or main viewport fallback for Stop when input
 * is temporarily hidden) for a visible Stop or Send button across languages.
 */
export function findComposerActionButton(
  input: HTMLElement | null,
  kind: 'stop' | 'send',
): HTMLElement | null {
  if (input) {
    const container = findComposerContainer(input);
    if (container) {
      const candidates = container.querySelectorAll('button, [role="button"]');
      for (const node of candidates) {
        if (!isElementVisible(node)) continue;
        if (kind === 'stop' && isStopButtonElement(node, true)) {
          return node;
        }
        if (kind === 'send' && isSendButtonElement(node)) {
          return node;
        }
      }
    }
  }

  if (kind === 'stop') {
    const scope = document.querySelector('main') ?? document.body;
    if (!scope) return null;
    const candidates = scope.querySelectorAll('button, [role="button"]');
    for (const node of candidates) {
      if (!isElementVisible(node)) continue;
      if (isStopButtonElement(node, false)) {
        return node;
      }
    }
  }

  return null;
}
