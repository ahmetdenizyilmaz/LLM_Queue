# Changelog

All notable changes to **LLM Queue** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.2] - 2026-12-02

### Added
- **Multilingual Stop & Send button detection**: Added support across 25+ languages (including Turkish, German, French, Spanish, Portuguese, Italian, Dutch, Polish, Russian, Ukrainian, Arabic, Persian, Hindi, Chinese, Japanese, Korean, Indonesian, Vietnamese, Swedish, Czech, Greek, Hebrew, Thai, Romanian, and Hungarian) with proper Turkish `İ`/`ı` and Arabic Alef normalization (`src/adapters/i18n-matchers.ts`).
- **Language-independent icon detection**: Added fallback matching for Material stop icons, `.stop-icon` / `.stop-button` classes, and square `<svg><rect>` stop icons inside primary submit buttons.
- **Test coverage**: Added multilingual and icon-based adapter test suite (`tests/i18n-adapters.test.ts`) and expanded `ComposerInterceptor` tests (`tests/interceptor.test.ts`).

### Fixed
- **Prevented localized Stop buttons from matching Send**: Filtered out Stop controls in `getSendButton()` and rejected voice/mic/attachment/utility labels so heuristic matching never triggers non-send buttons.
- **Reliable `Enter` auto-queueing**: Moved capture-phase `keydown` listener from `document` to `window`, added `event.composedPath()` detection for Shadow DOM composers, and queued plain `Enter` during active cooldowns when items are already queued (`src/content/interceptor.ts`).

## [1.0.1] - 2026-11-27

### Changed
- Cleaned `manifest.json`, `package.json`, Chrome Web Store listing copy, and store promo graphics to remove comma-separated third-party brand lists for Chrome Web Store compliance (`docs/CHROME_WEB_STORE.md`, `docs/store-description.txt`).
- Added Chrome Web Store screenshots and promo tile generator (`scripts/generate-store-assets.py`) plus icon/screenshot previews in `README.md`.

## [1.0.0] - 2026-11-26

### Added
- Initial release of **LLM Queue** (Manifest V3 Chrome extension) supporting 13 built-in AI chat websites plus custom CSS selector rules and on-demand tab injection.
- Shadow DOM floating pill and collapsible drawer UI with auto light/dark theme detection, drag-and-drop reordering, inline editing, **Pause/Resume**, **Step 1** mode, **Send Now**, `---` batch splitting, reusable prompt chain presets, and JSON export/import.
- Verified submission with automatic retries, transition-window `Enter` queueing, serialized `chrome.storage.local` queue persistence, and SPA new-chat URL queue migration.
