# Risk Review

Review date: 2026-05-12
release_blocker: no

## Security And Abuse Risk

- No real API keys, OAuth client IDs, tokens, emails, phone numbers, addresses, customer records, product records, or business documents are included in this public copy.
- Profile data is encrypted locally with Web Crypto API AES-GCM and PBKDF2-derived keys.
- Gmail import uses readonly OAuth scope and is optional.
- Claude API usage is optional and requires a user-provided key at runtime.

## Structural Risk

- The extension content script can run on broad URL matches so it can detect forms on arbitrary pages. This is necessary for the prototype, but it increases review burden before Chrome Web Store release.
- Form filling is user-triggered and previewed before writing values.
- Background services use explicit message handling boundaries.

## API Consumption Risk

- Claude API calls happen only for unmatched field mapping or user-triggered extraction.
- Gmail calls fetch recent messages only when the user starts the Gmail import flow.
- Worst-case cost amplification is bounded by UI-triggered calls, but production release should add visible quotas for LLM and Gmail reads.

## Multi-Call Amplification Checks

- No background polling loop sends API calls automatically.
- MutationObserver runs in the page, but API mapping remains gated by user interaction.
- Gmail message fetches fan out across recent message IDs; production release should cap the maximum message count in UI.

## Operational Controls

- Dependabot is configured for npm and GitHub Actions.
- GitHub vulnerability alerts and automated security fixes should be enabled after repository creation.
- Recommended production controls: LLM monthly budget, Gmail max-results cap, kill switch, and user-visible audit log.

## Residual Risks

- Severity: medium. Broad content-script matching means a production extension should undergo a dedicated Chrome extension permission review before store distribution.
- Severity: medium. Optional Gmail import handles user email text in memory. Keep readonly scope, require explicit user action, and avoid background refresh.
- Severity: low. User-provided API keys are stored in Chrome extension storage; production release should consider OS-backed or enterprise-managed secret storage if available.

## Final Statement

This public release copy is suitable for GitHub portfolio publication after automated secret scans pass. It is not marked as Chrome Web Store production-ready.
