**[Čeština](#čeština)** · **[English](#english)**

# Čeština

## Začínáme

Tato složka obsahuje tři části:

- `frontend/`: webová aplikace.
- `backend/`: API.
- `caddy/`: reverzní proxy pro produkci (Tour de Cloud). Lokální vývoj ji nepoužívá.

Spuštění všeho lokálně:

```bash
docker compose up
```

Frontend běží na `http://localhost:3000`, API na `http://localhost:3001/api`. Porty 3000, 3001 a 3306 (MySQL) musí být před spuštěním volné. V Docker Desktopu pro macOS nebo Windows nejdřív zapněte host networking (Settings → Resources → Network → "Enable host networking"); Linux a OrbStack to podporují bez nastavování.

## Nasazení

Push do větve `main` spustí `.github/workflows/deploy.yml`, který nahraje projekt na Tour de Cloud. Před prvním pushem:

1. Přidejte repository secret `TDC_TOKEN` (Settings → Secrets and variables → Actions) s vaším Tour de Cloud tokenem.
2. Otevřete `tourdeapp.yaml` a nahraďte `<slug>` slugem vašeho projektu, ve všech čtyřech řádcích `image:`.

Pak pushněte do `main`.

## Frontend: React (JavaScript, Vite)

Jednostránková aplikace v Reactu postavená na Vite.

Kód je v `frontend/src/`:

- `api.js`: komunikace s backendem (`getProducts`, `createProduct`, `updateProduct`, `deleteProduct`).
- `App.jsx`: hlavní komponenta, drží stav seznamu produktů.
- `ProductForm.jsx`: formulář pro přidání a úpravu.
- `ProductTable.jsx`: vykresluje seznam produktů.
- `index.css`: styly.

`docker compose up` spustí vývojový server Vite s live reloadem: úprava kterékoli komponenty se v prohlížeči projeví bez ručního refreshe.

Spuštění mimo Docker: `cd frontend && npm install && npm run dev -- --port 3000`. Backend volá na `http://localhost:3001/api` (nastaveno v `.env` jako `VITE_API_URL`).

Výchozí mapa používá seed `3359081467` a generuje se příkazem `npm run map:generate` ve `frontend/`; tři porovnávací mapy se vytvoří příkazem `npm run map:previews`. Galerie a generátor seedů na `/mapa/nahledy` jsou dostupné jen lokálně ve vývojovém režimu, nejsou součástí veřejného webu.

## Backend: Python Django

API v Django REST Frameworku s MySQL (přes `pymysql`, nainstalovaný jako náhrada za `mysqlclient`, takže nepotřebuje kompilované rozšíření).

Kód je v `backend/`:

- `products/models.py`: modely `Product`, `Team`, `TeamMember` a `Stop`.
- `products/serializers.py`: tvar požadavků a odpovědí.
- `products/views.py`: `ProductViewSet` s CRUD akcemi a endpoint týmu.
- `products/urls.py`: mapuje `/api/product` a `/api/product/<id>` na akce view setu.
- `buffet/urls.py`: připojuje API produktů a endpoint `/api/team`.
- `buffet/settings.py`: připojení k databázi, CORS, nainstalované aplikace.

Migrace vytvoří databázovou strukturu včetně zastávek a uloží tým Kernel Panic s jeho členy do MySQL. Frontend načítá tým z `/api/team` a zobrazuje jej v patičce. Při nasazení se existující migrace aplikují příkazem `migrate`.

`docker compose up` spustí `manage.py runserver`, který se sám restartuje po každé úpravě: stačí uložit soubor a další požadavek už použije novou verzi.

Spuštění mimo Docker: nejdřív spusťte MySQL příkazem `docker compose up -d mysql`, pak `pip install -r requirements.txt` a `sh start.sh` (na Windows `start.bat`), což spustí migrace a server. API poslouchá na `http://localhost:3001/api/product`.

# English

## Getting started

This folder has three parts:

- `frontend/`: the web app.
- `backend/`: the API.
- `caddy/`: the reverse proxy used in production (Tour de Cloud). Local development skips it.

Run everything locally:

```bash
docker compose up
```

The frontend is at `http://localhost:3000`, the API at `http://localhost:3001/api`. Ports 3000, 3001 and 3306 (MySQL) must be free before you start. On Docker Desktop for macOS or Windows, turn on host networking first (Settings → Resources → Network → "Enable host networking"); Linux and OrbStack support it by default.

## Deploying

Pushing to `main` runs `.github/workflows/deploy.yml`, which uploads the project to Tour de Cloud. Before the first push:

1. Add a repository secret named `TDC_TOKEN` (Settings → Secrets and variables → Actions) with your Tour de Cloud token.
2. Open `tourdeapp.yaml` and replace `<slug>` with your project's slug in all four `image:` lines.

Then push to `main`.

## Frontend: React (JavaScript, Vite)

A React single-page app built with Vite.

Code lives in `frontend/src/`:

- `api.js`: talks to the backend (`getProducts`, `createProduct`, `updateProduct`, `deleteProduct`).
- `App.jsx`: the top-level component, holds the product list state.
- `ProductForm.jsx`: the add/edit form.
- `ProductTable.jsx`: renders the product list.
- `index.css`: styling.

`docker compose up` runs the Vite dev server with live reload: edit any component and the browser updates without a manual refresh.

To run it outside Docker: `cd frontend && npm install && npm run dev -- --port 3000`. It calls the backend at `http://localhost:3001/api` by default (set in `.env` as `VITE_API_URL`).

The default map uses seed `3359081467`. Generate it with `npm run map:generate` from `frontend/`, or create the three seed previews with `npm run map:previews`. The gallery and seed generator at `/mapa/nahledy` are available only in local development and are excluded from the public website.

## Backend: Python Django

A Django REST Framework API with MySQL (via `pymysql`, installed as a drop-in replacement for `mysqlclient` so it needs no compiled extension).

Code lives in `backend/`:

- `products/models.py`: the `Product`, `Team`, `TeamMember`, and `Stop` models.
- `products/serializers.py`: request and response shape.
- `products/views.py`: the `ProductViewSet` with CRUD actions and the team endpoint.
- `products/urls.py`: maps `/api/product` and `/api/product/<id>` to the view set's actions.
- `buffet/urls.py`: mounts the product API and `/api/team`.
- `buffet/settings.py`: database connection, CORS, installed apps.

Migrations create the database structure, including stops, and store the Kernel Panic team and its members in MySQL. The frontend fetches the team from `/api/team` and displays it in the footer. Deployment applies committed migrations with `migrate`.

`docker compose up` runs `manage.py runserver`, which reloads automatically: edit any file and the next request picks up the change.

To run it outside Docker: start MySQL with `docker compose up -d mysql`, then `pip install -r requirements.txt` and `sh start.sh` (or `start.bat` on Windows), which runs migrations and starts the server. The API listens on `http://localhost:3001/api/product`.
