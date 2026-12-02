import { beforeEach, describe, expect, it, vi } from 'vitest';
import { isSendButtonElement, isStopButtonElement, normalizeLabel } from '../src/adapters/i18n-matchers';
import { resolveAdapter } from '../src/adapters/registry';

describe('multilingual and icon-based stop/send detection', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('normalizes Turkish dotted/dotless I and Latin diacritics properly', () => {
    expect(normalizeLabel('İstem gönder')).toBe('istem gonder');
    expect(normalizeLabel('Yanıtı durdur')).toBe('yaniti durdur');
    expect(normalizeLabel('Arrêter la réponse')).toBe('arreter la reponse');
  });

  it('detects Turkish ChatGPT Stop and Send controls and prevents clicking Stop as Send', async () => {
    document.body.innerHTML = `
      <form>
        <div id="prompt-textarea" contenteditable="true"></div>
        <button id="composer-submit-button" aria-label="Yanıtı durdur" type="button">Stop</button>
      </form>
    `;

    const adapter = resolveAdapter(new URL('https://chatgpt.com/c/123'))!;
    expect(adapter.isBusy()).toBe(true);
    expect(adapter.getStopButton()).not.toBeNull();
    expect(adapter.getSendButton()).toBeNull();

    // Switch button from Turkish Stop to Turkish Send
    const btn = document.querySelector('#composer-submit-button') as HTMLButtonElement;
    const input = document.querySelector('#prompt-textarea') as HTMLElement;
    btn.setAttribute('aria-label', 'İstem gönder');
    btn.textContent = '';
    const onSend = vi.fn(() => {
      input.textContent = '';
    });
    btn.addEventListener('click', onSend);

    expect(adapter.isBusy()).toBe(false);
    expect(adapter.getSendButton()).toBe(btn);

    const res = await adapter.submitPrompt('Merhaba!');
    expect(res.ok).toBe(true);
    expect(onSend).toHaveBeenCalledTimes(1);
  });

  it('detects Turkish Claude and Turkish Gemini streaming states', () => {
    // Turkish Claude
    document.body.innerHTML = `
      <fieldset>
        <div class="ProseMirror" contenteditable="true"></div>
        <button aria-label="Yanıtı durdur" type="button"></button>
      </fieldset>
    `;
    const claude = resolveAdapter(new URL('https://claude.ai/chat/1'))!;
    expect(claude.isBusy()).toBe(true);
    expect(claude.getSendButton()).toBeNull();

    const claudeBtn = document.querySelector('button')!;
    claudeBtn.setAttribute('aria-label', 'Mesaj gönder');
    expect(claude.isBusy()).toBe(false);
    expect(claude.getSendButton()).toBe(claudeBtn);

    // Turkish Gemini where button.send-button lacks .stop class
    document.body.innerHTML = `
      <div class="input-area">
        <rich-textarea>
          <div class="ql-editor" contenteditable="true"></div>
        </rich-textarea>
        <button class="send-button" aria-label="Yanıtı durdur" type="button"></button>
      </div>
    `;
    const gemini = resolveAdapter(new URL('https://gemini.google.com/app'))!;
    expect(gemini.isBusy()).toBe(true);
    expect(gemini.getStopButton()).not.toBeNull();
    expect(gemini.getSendButton()).toBeNull();

    const gemBtn = document.querySelector('button.send-button')!;
    gemBtn.setAttribute('aria-label', 'İstem gönder');
    expect(gemini.isBusy()).toBe(false);
    expect(gemini.getSendButton()).toBe(gemBtn);
  });

  it.each([
    ['German', 'Generierung stoppen', 'Nachricht senden'],
    ['French', 'Arrêter la réponse', 'Envoyer le message'],
    ['Spanish', 'Detener respuesta', 'Enviar mensaje'],
    ['Russian', 'Остановить генерацию', 'Отправить сообщение'],
    ['Arabic', 'إيقاف الإنشاء', 'إرسال'],
    ['Japanese', '生成を停止', '送信'],
    ['Korean', '응답 중지', '보내기'],
    ['Chinese', '停止生成', '发送'],
  ])('detects %s Stop and Send labels on generic/localized composer', (_lang, stopLabel, sendLabel) => {
    document.body.innerHTML = `
      <form>
        <div id="prompt-textarea" contenteditable="true"></div>
        <button id="action-btn" aria-label="${stopLabel}" type="button"></button>
      </form>
    `;
    const adapter = resolveAdapter(new URL('https://chatgpt.com/'))!;
    expect(adapter.isBusy()).toBe(true);
    expect(adapter.getSendButton()).toBeNull();

    const btn = document.querySelector('#action-btn')!;
    btn.setAttribute('aria-label', sendLabel);
    expect(adapter.isBusy()).toBe(false);
    expect(adapter.getSendButton()).toBe(btn);
  });

  it('detects language-independent stop icons even with unknown labels', () => {
    // Material icon fonticon="stop"
    document.body.innerHTML = `
      <div class="composer">
        <div class="ql-editor" contenteditable="true"></div>
        <button class="send-button" aria-label="unknown-xyz" type="button">
          <mat-icon fonticon="stop"></mat-icon>
        </button>
      </div>
    `;
    const gemini = resolveAdapter(new URL('https://gemini.google.com/app'))!;
    expect(gemini.isBusy()).toBe(true);
    expect(gemini.getSendButton()).toBeNull();

    // Square SVG rect inside #composer-submit-button
    document.body.innerHTML = `
      <form>
        <div id="prompt-textarea" contenteditable="true"></div>
        <button id="composer-submit-button" aria-label="unknown-xyz" type="button">
          <svg viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="2"></rect></svg>
        </button>
      </form>
    `;
    const chatgpt = resolveAdapter(new URL('https://chatgpt.com/'))!;
    expect(chatgpt.isBusy()).toBe(true);
    expect(chatgpt.getSendButton()).toBeNull();
  });

  it('avoids false positives for voice/mic/utility buttons and modal cancel buttons', () => {
    document.body.innerHTML = `
      <div id="modal">
        <button aria-label="İptal" type="button">İptal</button>
        <button aria-label="Cancel" type="button">Cancel</button>
      </div>
      <form>
        <div id="prompt-textarea" contenteditable="true"></div>
        <button id="mic" aria-label="Sesli mod başlat" type="button"></button>
        <button id="voice" aria-label="Voice mode" type="button"></button>
        <button id="attach" aria-label="Dosya ekle" type="button"></button>
        <button id="feedback" aria-label="Send feedback" type="button"></button>
        <button id="desktop" aria-label="Desktop view" type="button"></button>
      </form>
    `;

    const adapter = resolveAdapter(new URL('https://chatgpt.com/'))!;
    expect(adapter.isBusy()).toBe(false);
    expect(adapter.getSendButton()).toBeNull();

    for (const id of ['mic', 'voice', 'attach', 'feedback', 'desktop']) {
      const el = document.getElementById(id)!;
      expect(isSendButtonElement(el)).toBe(false);
      expect(isStopButtonElement(el, true)).toBe(false);
    }
  });
});
