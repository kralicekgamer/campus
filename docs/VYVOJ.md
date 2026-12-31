# Vývoj a provoz

## Formátování a kontrola kódu

Ve `frontend/` nainstaluj závislosti příkazem `npm ci`. Příkaz `npm run format:check` zkontroluje formát bez zápisu a `npm run format` opraví soubory přes Prettier. Generovaná data mapy v JSON zůstávají beze změny.

V adresáři `backend/` použij aktivní virtuální prostředí s Pythonem 3.12. Vývojové závislosti zahrnují i běžné závislosti serveru.

```sh
python -m pip install -r requirements-dev.txt
python -m ruff check .
python -m ruff format --check .
```

Příkaz `python -m ruff format .` zapíše změny formátování. Ruff vynechá migrace a datové soubory. Po úpravě kódu pokračuj podle [příručky testů](TESTY.md).

## Lokální spuštění s Dockerem

Potřebuješ Docker s příkazem `docker compose` a běžícím enginem pro linuxové kontejnery. Na Windows použij Docker Desktop v režimu Linux containers. Na Linuxu použij Docker Engine s Compose. Příkazy spouštěj v kořeni repozitáře.

```sh
docker compose up -d --wait
docker compose ps
docker compose logs -f web server mysql
```

Ve vývoji čte stránka `/status` větev, krátký hash commitu a příznak změn z vývojové cesty Vite `/__git-status`. Mimo Docker spouští Vite přímo `git status`. V Compose čte repozitář každých 10 sekund pomocný kontejner `git-status` bez sítě s přístupem pouze pro čtení. Přes svazek `git-version` předává webu souhrn bez názvů souborů. Po 25 sekundách bez aktualizace se údaje považují za nedostupné. Propojené pracovní kopie s adresářem Gitu mimo připojený repozitář nemusí být v Dockeru dostupné.

Produkční sestavení zobrazuje jen krátký hash. GitHub Actions ho předává jako `VITE_GIT_COMMIT` v souboru `frontend/.env.production`. Při místním sestavení bez této proměnné se použije aktuální commit, pokud je dostupný.

| Služba | Lokální přístup |
| --- | --- |
| `web` | `http://localhost:3000`. Vite načítá změny z připojeného adresáře. |
| `server` | Django na portu 3001 uvnitř Compose. Z hostitele použij `http://localhost:3000/api/v1/network`. |
| `mysql` | `127.0.0.1:3306`. Přihlašovací údaje lokálního vývoje odpovídají konfiguraci Compose a backendu. |

`--wait` čeká na zdraví MySQL, backendu i webu. Webový healthcheck ověřuje úvodní stránku a `/api/v1/health` přes Vite proxy. Při prvním startu se stahují obrazy a instalují závislosti.

Vite předává `/api` na `http://server:3001`. Zdraví kontejneru backendu se ověřuje přes `/api/v1/network`. Pro rychlou kontrolu z prohlížeče otevři `/api/v1/health` a pak `/api/v1/network` na portu webu. První kontroluje připojení k databázi, druhý ověřuje i načtení sítě. `docker compose stop` zastaví služby a ponechá kontejnery.

Pro ověření startu z hostitele spusť v Bash `curl -fsS http://127.0.0.1:3000/api/v1/network` nebo v PowerShellu `Invoke-RestMethod http://127.0.0.1:3000/api/v1/network`. Pokud používáš vlastní `WEB_PORT`, uprav port v URL. `docker compose config --quiet` kontroluje konfiguraci. Přístup k enginu ověříš příkazem `docker info`.

## Vývoj mimo kontejnery webu a backendu

Použij Node.js 22, Python 3.12 a MySQL 8.4 jako v obrazech projektu. MySQL lze spustit příkazem `docker compose up -d --wait mysql`. V adresáři `backend/` vytvoř virtuální prostředí příkazem `python -m venv .venv` a aktivuj ho (`.\.venv\Scripts\Activate.ps1` v PowerShellu, `source .venv/bin/activate` v Bash). Před migracemi nastav `DJANGO_DB_*` podle MySQL v prostředí nebo `backend/.env.local`. Pro MySQL z Compose použij hodnoty z `backend/.env`, který Compose načítá jako `env_file`. Lokální host je `127.0.0.1` a port `3306`. Poté spusť:

```sh
python -m pip install -r requirements.txt
python manage.py migrate
python manage.py initialize_network
python manage.py runserver 127.0.0.1:3001
```

V druhém terminálu v adresáři `frontend/` spusť následující příkazy v PowerShellu. V Bash použij `export VITE_API_URL=/api API_PROXY_TARGET=http://127.0.0.1:3001`.

```powershell
$env:VITE_API_URL = '/api'
$env:API_PROXY_TARGET = 'http://127.0.0.1:3001'
npm ci
npm run dev -- --port 3000 --strictPort
```

Stránka `/status` kontroluje web požadavkem `HEAD /` a backend s databází přes `/v1/health` pod nastavenou adresou API. Jde o dostupnost služeb z prohlížeče. Přesný stav kontejnerů ukáže `docker compose ps`.

| Nastavení | K čemu slouží |
| --- | --- |
| `WEB_PORT` | Port webu na hostiteli v Compose, výchozí 3000. |
| `VITE_API_URL` | Základ API v klientu, při nasazení `/api`. V produkci se zapíše do balíčku při sestavení. |
| `API_PROXY_TARGET` | Cíl přesměrování `/api` v dev serveru Vite. |
| `DJANGO_DB_HOST`, `DJANGO_DB_PORT`, `DJANGO_DB_NAME`, `DJANGO_DB_USER`, `DJANGO_DB_PASSWORD` | Připojení Django k MySQL. |
| `PORT` | Port procesu. Backend má v `start.sh` výchozí 3001, Vite a produkční web 3000. |
| `ADMIN_API_KEY` | Serverový klíč pro chráněné operace. Lokálně lze použít `backend/.env.local`. |

## Testy

Ve `frontend/` nainstaluj závislosti pomocí `npm ci`. Pak spusť `npm test` a `npm run build`. Rychlé backendové ověření bez MySQL spustíš v `backend/` přes `python manage.py test products --settings=buffet.test_settings`.

Postupy pro psaní a cílené spouštění testů jsou v [příručce pro AI agenty](TESTY.md).

Pro MySQL 8.4 použij [izolovaný běh testů](TESTY.md#izolovany-beh). Doplněk `compose.test.yaml` spolu s vlastním názvem projektu umožní spustit dočasnou MySQL i vedle běžící aplikace. Oprávnění pro schéma `test_product` nastav pouze v tomto projektu.

Při změně modelů ověř stav migrací přes `docker compose exec server python manage.py makemigrations --check --dry-run`. Při změně sítě ověř seznam i detail, přestupy a mapu. Při změně assetu ověř skutečnou odpověď na jeho URL a náhradní zobrazení u zastávky bez obrázku.

## Nasazení

Push do `main` spouští [.github/workflows/deploy.yml](../.github/workflows/deploy.yml). Workflow nahrává aplikaci do Tour de Cloud s GitHub Actions secretem `TDC_TOKEN`. Manifest [tourdeapp.yaml](../tourdeapp.yaml) už používá registry pro `kernel_panic`. Při přesunu do jiného projektu uprav názvy image podle cílového projektu.

Caddy obsluhuje port 80. Požadavky `/api/*` posílá na Django na portu 3001 a ostatní na statický web na portu 3000, který poskytuje i SPA fallback. Produkční start backendu použije `start.sh`, počká na TCP spojení s databází, spustí migrace a inicializaci a potom server. Lokální Compose Caddy nezapíná.

Po nasazení otevři `/`, `/mapa`, detail linky a `/api/v1/network` na cílové doméně. U naplánované změny databáze ověř zálohu a dopad migrace. Při návratu ke staršímu buildu posuď kompatibilitu s již aplikovanými migracemi a živou sítí.

## Diagnostika

| Projev | Kontrola |
| --- | --- |
| Web neběží na 3000 | `docker compose ps`, obsazení portu a hodnota `WEB_PORT`. |
| `/api/v1/network` vrací HTML nebo síťová volání selhávají | Ověř origin, `VITE_API_URL`, cíl proxy a logy backendu. |
| Health vrací 503 | Ověř stav MySQL a konfiguraci `DJANGO_DB_*`. |
| Health vrací 200, síť selhává | Ověř migrace a `docker compose logs server mysql`. |
| Správa vrací 401 | Ověř serverové `ADMIN_API_KEY`, hlavičku Bearer a restart backendu po změně. |
| Změna CSV po restartu chybí | Existující síť se čte z DB. Pro její změnu použij admin API nebo cílenou migraci. |
| Zastávka je v seznamu a chybí v mapě | Zkontroluj `x` i `y` v odpovědi `/api/v1/network`. |
