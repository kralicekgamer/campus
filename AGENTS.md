# Campus repository instructions

Campus is the Think different Academy transit web app. Product-facing copy and human documentation are in Czech. Preserve existing naming and terminology.

## Entry points

| Task | Read first |
| --- | --- |
| Start or deploy | [docs/VYVOJ.md](docs/VYVOJ.md), `compose.yaml`, `tourdeapp.yaml` |
| Write, run, or verify tests | [Agent testing guide](docs/TESTY.md) |
| Change pages or navigation | `frontend/src/main.jsx`, `Layout.jsx`, relevant `*Page.jsx` |
| Change an API contract | [NETWORK_API.md](NETWORK_API.md), `backend/buffet/urls.py`, `products/views.py`, `products/serializers.py`, `frontend/src/api.js` |
| Change network writes | `backend/products/network_admin.py`, `network.py`, `models.py`, `test_network.py` |
| Change map rendering or seed | [docs/ARCHITEKTURA.md](docs/ARCHITEKTURA.md), `frontend/src/map/`, `frontend/src/map/data/seeds.js` |
| Change the landing page | `frontend/src/App.jsx`; root `campus-*.html` files are standalone prototypes |

## Invariants

- Use the database ID for navigation and joins. A line's `number` is a unique display string.
- Public line details return an array of route objects whose `direction` is the terminal stop name when available. Admin routes use an object keyed by `outbound` and `inbound`. Positions start at 1. Preserve repeated stop IDs on loop routes.
- Use `network.py` for relation updates and deletion. Keep position normalization, transfer recomputation and transaction boundaries intact. Document omitted versus empty versus null values if changing writes.
- The live API owns the current network. Seed files own initial content and serve as inputs to the map generator. Committed map JSON holds generated geometry and baseline data. Change the generator or its inputs when changing generated content.
- `initialize_network` seeds once and preserves existing networks. Treat manual `seed_stops` and `seed_lines` as data-changing commands and use a disposable database for verification.
- Keep admin credentials server-side. The `VITE_*` environment is public in the built client.
- Keep documentation and affected tests in sync with externally visible behavior. Preserve the legacy API contract when editing shared serializers or permissions.

## Verification

- Read the [agent testing guide](docs/TESTY.md). For a bug fix, reproduce the failure with a focused regression test before applying the fix when possible. Run the focused test and the full affected suite after changing code.
- Frontend from `frontend/`: `npm ci`, `npm test`, `npm run build`.
- Backend from `backend/`: `python manage.py test products --settings=buffet.test_settings` for an in-memory SQLite run. For changes to migrations, database constraints, locking or transactions, also run against a disposable MySQL test database. See the [Compose procedure](docs/VYVOJ.md#testy).
- For a network edit, check the relevant authenticated endpoint and the public snapshot using a disposable database. For UI changes, open the real URL, refresh it, and check a narrow viewport and empty or error state where relevant.
- Report which checks ran and any unavailable dependencies. Follow [README.md](README.md) for the documentation index.
