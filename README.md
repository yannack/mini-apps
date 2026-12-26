# Mini Apps (`mini-apps.brehon.fr`)

Collection of small, zero-dependency, offline-first Progressive Web Apps (PWAs) hosted on GitHub Pages at **[https://mini-apps.brehon.fr](https://mini-apps.brehon.fr)**.

Each app lives under `apps/<slug>/` with its own scoped Web App Manifest (`id`, `start_url`, `scope`), cache-prefixed Service Worker, namespaced `localStorage`, and `node --test` unit test suite so multiple PWAs can be installed cleanly on the same device without colliding.

## Available Apps

| App | URL | Description |
| :--- | :--- | :--- |
| **Jojo Multis** | [mini-apps.brehon.fr/jojo-multis/](https://mini-apps.brehon.fr/jojo-multis/) | Kid-friendly French multiplication flashcards (tables 2–10) with big green/red grading buttons, configurable per-card timer (default 2.0 s auto-fail), adaptive repetition after the initial pass, Parent/Enfant answer visibility toggle, mastery heatmap, and 1-minute no-mistake Challenge mode. |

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
