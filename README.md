# AutoForm AI

Privacy-first Chrome extension prototype for filling web forms from a local encrypted profile. It combines deterministic field rules with optional Claude API mapping when a form cannot be matched from labels, names, or autocomplete attributes.

## Highlights

- Manifest V3 Chrome extension built with React, TypeScript, Vite, and CRXJS.
- Local profile vault encrypted with Web Crypto API AES-GCM and PBKDF2-derived keys.
- Master password gate with auto-lock.
- Rule engine for common form fields plus optional LLM fallback.
- Preview-before-fill workflow so values are not written without user action.
- Optional Gmail readonly import for extracting profile data from user-selected account context.
- Unit and E2E tests for crypto, profile storage, mapping, content scripts, and options UI.

## Privacy Notes

This public repository is sanitized. It does not contain real API keys, OAuth client IDs, customer data, product data, emails, phone numbers, addresses, or business records.

Runtime secrets are entered by the user in the extension UI and stored in Chrome extension storage. Do not commit real keys or exported extension storage to this repository.

## Setup

```bash
npm install
npm run build
npm test
```

For local extension development:

```bash
npm run dev
```

Then load the generated extension from Chrome's extension developer mode.

## Architecture

```text
src/background/   service worker, encryption, profile vault, API clients
src/content/      form detection, metadata extraction, autofill execution
src/options/      setup, profile editor, API/OAuth settings
src/popup/        unlock state, active page status, fill action
tests/            unit and Playwright tests
docs/             source-to-doc notes for key modules
```

## Security Model

- Profile values are encrypted before storage.
- The extension uses Gmail readonly scope only when the optional import flow is configured.
- Claude API calls are limited to field mapping or user-triggered extraction flows.
- Form filling requires explicit user action.
- Public examples use redacted placeholders instead of real-looking sample personal data.

See [RISK_REVIEW.md](RISK_REVIEW.md) for release risk notes and residual controls.
