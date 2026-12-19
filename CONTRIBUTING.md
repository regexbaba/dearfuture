# Contributing to Dear Future

Thank you for helping improve Dear Future! Because this is an open-source, privacy-first project, we value simplicity, accessibility, minimal dependencies, and strict client-side encryption hygiene.

## Development Workflow

1. **Fork and clone** the repository.
2. **Install dependencies:**
   ```bash
   npm install
   ```
3. **Create a branch** for your change (`feat/...`, `fix/...`, `i18n/...`, `docs/...`).
4. **Run locally:**
   ```bash
   npm run dev
   ```
5. **Verify tests and build:**
   ```bash
   npm test
   npm run build
   ```
6. **Open a Pull Request** describing what changed, why, and how you tested it.

## Coding Guidelines

- **No hard-coded user-facing strings:** Every visible label, button, placeholder, `aria-label`, validation error, and page title must live in `src/i18n/locales/*.json`.
- **Keep dependencies minimal:** Prefer Web Platform APIs (`crypto.subtle`, `Intl`, `<canvas>`, `Notification`, CSS animations) over external libraries.
- **Preserve privacy guarantees:** Never log, transmit, or persist user passwords, derived encryption keys, or plaintext letter contents on the server or in `localStorage`.
- **Accessibility & motion:** Maintain WCAG AA contrast on both light and dark themes and respect `prefers-reduced-motion`.
- **Preserve `logo.jpeg`:** Do not replace or regenerate the original `logo.jpeg` file in the repository root.

## Adding a New Translation

Dear Future discovers locale JSON files automatically via Vite's `import.meta.glob('./locales/*.json')`. Adding a language only requires **one new JSON file**:

1. Copy `src/i18n/locales/en.json` to `src/i18n/locales/<code>.json` (using the ISO 639-1 lowercase code, e.g. `de.json`, `fr.json`, `es.json`).
2. Update the `_meta` section at the top of the new file:
   ```json
   "_meta": {
     "code": "es",
     "name": "Español",
     "dir": "ltr"
   }
   ```
   Set `"dir": "rtl"` for right-to-left languages (Arabic, Hebrew, Persian, etc.).
3. Translate every string value while keeping **all JSON keys and `{placeholder}` tokens** (such as `{date}`, `{count}`, `{max}`) exact and unchanged.
4. Check the UI in both light and dark modes on mobile and desktop widths to ensure longer strings wrap cleanly without breaking layouts.
5. Run `npm test` and `npm run build` to verify your JSON parses cleanly.
6. Open a Pull Request titled `i18n: add <Language Name> translation`.

## Reporting Security Issues

If you discover a vulnerability in the encryption flow, date-lock gate, or serverless handlers, please avoid posting exploit details publicly. Open a private security advisory in the repository host or contact the maintainers directly.
