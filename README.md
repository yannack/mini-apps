# Mini Apps (`mini-apps.brehon.fr`)

Collection of small, zero-dependency, offline-first Progressive Web Apps (PWAs) hosted on GitHub Pages at **[https://mini-apps.brehon.fr](https://mini-apps.brehon.fr)**.

Each app lives under `apps/<slug>/` with its own scoped Web App Manifest (`id`, `start_url`, `scope`), cache-prefixed Service Worker, namespaced `localStorage`, and `node --test` unit test suite so multiple PWAs can be installed cleanly on the same device without colliding.

## Available Apps

| App | URL | Description |
| :--- | :--- | :--- |
| **Jojo Multis** | [mini-apps.brehon.fr/jojo-multis/](https://mini-apps.brehon.fr/jojo-multis/) | Kid-friendly French multiplication flashcards (tables 2–10) with Adult Red/Green mode & Solo auto-submit Keypad mode, table mastery stars, configurable per-card timer, adaptive repetition, mastery heatmap, and 1-minute no-mistake Challenge mode. |
| **Jojo Dictée** | [mini-apps.brehon.fr/jojo-dictee/](https://mini-apps.brehon.fr/jojo-dictee/) | Kid-friendly French audio spelling dictation for the 14 *mots invariables* school lists (146 words with homophone-disambiguating context sentences, Normal/Slow TTS, word-by-word adaptive drill & 10-word paper correction sheet, spelling-trap highlights, and list mastery stars). |

## Development

Zero external npm dependencies (requires Node.js 24+):

```bash
# Run unit tests across all mini-apps
npm test

# Build production static bundle into dist/
npm run build
```

## License

Licensed under [AGPL-3.0-or-later](./LICENSE).
