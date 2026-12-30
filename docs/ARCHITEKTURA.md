# Architektura Campus

## Běh aplikace

```mermaid
flowchart TD
  Browser["Prohlížeč"] --> Proxy["Vite lokálně / Caddy při nasazení"]
  Proxy -->|Web| React["React a statické soubory"]
  Proxy -->|"/api/*"| Django["Django REST Framework"]
  Django --> MySQL["MySQL 8.4"]
  Seeds["CSV a JSON výchozí sítě"] -->|Inicializace| Django
  Seeds --> Generator["Generátor mapy v Node.js"]
  Generator --> Map["JSON geometrie mapy"]
  Map --> React
```

| Oblast | Kde začít |
| --- | --- |
| Vstup a URL webu | `frontend/src/main.jsx` vybírá stránku podle `pathname`. Neznámá cesta zobrazí úvod. |
| Stránky, navigace a data | `*Page.jsx`, `Layout.jsx`, `api.js`, `search.js`. Načítání zdrojů a linek zastávky sdílejí stránky přes `shared/useResource.js` a `shared/useStopLines.js`. |
| Vzhled | `index.css` obsahuje společné barvy, rozměry a prvky. Pravidla pro jednotlivé stránky jsou v souborech CSS vedle komponent. `shared/Notice.jsx` rozlišuje stav načítání, prázdný výsledek a chybu podle předaného obsahu a příznaku `error`. |
| Spojení | `ConnectionsPage.jsx` načte zastávky a dotaz z URL. V adresáři `connections/` zpracuje `SearchForm.jsx` zadání, `Results.jsx` postupně načítá výsledky a `ConnectionCard.jsx` vykreslí jednu cestu. |
| Odjezdy a detail spoje | `StopDetailPage.jsx`, `timetable/Board.jsx`, `Timetable.jsx`, `timetable/useSchedule.jsx`, `departures.js`, `tripProgress.js`, `backend/products/timetable.py` |
| Schéma a průběh linky | `NetworkMap.jsx` s `networkSchema.js`, `RouteDiagram.jsx` s `lineRoutes.js`. |
| Mapa a ovládání | `map/CampusMap.jsx`, `MapCanvas.jsx`, komponenty vrstev a `viewBox.js`. |
| Integrace mapy se sítí | `map/liveNetwork.js` a `map/roadRouting.js`. |
| Náhledy zastávek | `StopImage.jsx`, `frontend/public/images/stops/`, datová migrace `0010_stop_previews.py` a seed zastávek. |
| API | `backend/buffet/urls.py` směruje požadavky. V `backend/products/` obsluhuje síť `views.py`, administraci `network_admin.py`, oprávnění `permissions.py` a původní API produktů a týmu `products_api.py`. Tvar odpovědí určuje také `serializers.py`. |
| Databáze | `backend/products/models.py`, `migrations/`, `network.py`. |
| Samostatné návrhy úvodu | `campus-3d.html`, `campus-navrh.html`. Produkční úvod je v `App.jsx`. |

## Datový model a zdroje dat

| Entita | Vztahy a význam |
| --- | --- |
| `Stop` | Poloha, náhled a vybavení. Bez obou souřadnic zastávka nemá vykreslitelnou polohu. |
| `Line` | Unikátní textové číslo linky, název, typ a barva. URL detailu používá databázové ID. |
| `Route` | Jeden směr linky. Dvojice linka a směr je unikátní, databáze přijímá `outbound` a `inbound`. |
| `RouteStop` | Zastávka na určité pozici trasy. Pozice začíná od 1 a je v rámci trasy unikátní. Stejné ID zastávky se může na trase opakovat. |
| `Vehicle`, `Trip` | Vozidlo má více jízd. Každý spoj odkazuje na vozidlo a jedinou trasu. |
| `StopTime` | Pro dvojici spoj a výskyt zastávky na trase ukládá nejvýše jeden pár časů. |
| `NetworkState` | Záznam jednorázové inicializace. Po jejím dokončení běžný restart původní síť neobnoví ani po smazání všech linek a zastávek. |
| `Team`, `TeamMember`, `Product` | Tým a jeho členové pro úvod, produkty z původní šablony pro samostatné API. |

Živá síť se čte z databáze. `backend/products/data/` obsahuje základní zastávky (`stops.csv`, `extra_stops.csv`), vybavení (`stop_features.csv`) a linky (`lines.json`). Startup spouští po migracích `initialize_network`. Při první inicializaci se seed použije jen tehdy, když databáze ještě nemá zastávky ani linky. Úprava souboru se seedem sama o sobě neaktualizuje existující databázi. Změnu živých dat prováděj přes [admin API](../NETWORK_API.md#správa-sítě), změnu platnou pro existující instalace při vydání řeš podle potřeby datovou migrací.

Existující instalace mohou mít výchozí data upravená migracemi. `0009_west_gate` rozšiřuje pouze odpovídající starší síť. `0010_stop_previews` doplňuje chybějící obrázky u šesti zastávek podle jejich ID a názvu.

Přestup znamená příslušnost k více různým linkám. Dva směry jedné linky se počítají jako jedna linka. Zápisy vztahů a mazání používají společné operace v `network.py`. Při odstranění zastávky se její výskyty odeberou z tras a přečíslují se pozice. Odstranění linky odstraní její trasy a zachová zastávky.

## Geometrie mapy

`frontend/src/map/data/generate.mjs` generuje mapu z číselného seedu, souborů `stops.csv`, `extra_stops.csv` a `lines.json`. Pokud adresář seed dat backendu chybí, generátor načte výchozí zastávky a linky z uloženého `map.json`. Výchozí seed je `3359081467` v `seeds.js`, výstup je `map.json`. Galerie v dev režimu nabízí i varianty `20261210` a `20261211`.

V `frontend/` spusť podle potřeby:

```sh
npm run map:generate
npm run map:previews
npm run map:generate -- 123 src/map/data/map-seed-123.json
```

První příkaz přepíše výchozí mapu, druhý přegeneruje všechny tři uložené varianty a třetí zapíše konkrétní seed do zadaného souboru. Galerie `/mapa/nahledy` umí vygenerovat tři náhodné varianty a zobrazit vybraný seed. Výběr v galerii neukládá soubory v repozitáři. Pro konkrétní seed použij příkaz výše nebo `GET /__map-preview/generate?seed=123` na dev serveru. Platný rozsah seedu je 0–4294967295.

`liveNetwork.js` spojí živé zastávky a linky ze snapshotu API s podkladovou mapou. Předpočítaná geometrie trasy se použije, pokud souhlasí pořadí zastávek i jejich souřadnice. Jinak `roadRouting.js` hledá nejkratší cestu po silničním grafu mezi sousedními zastávkami. Úseky bez dostupné cesty se přeskočí. Pokud API selže, mapa zachová statický podklad a zobrazí chybu načtení sítě. Schéma linek používá vlastní projekci a umí rozložit zastávky bez polohy. Při změně seedu, projekce nebo dat zkontroluj mapu i schéma.

## Oběhy autobusů

Po migracích spustí `initialize_network` jednou také `seed_trips`. U existující instalace porovná směry a pořadí zastávek se základní sítí. Při neshodě načtení přeskočí, vypíše důvod a uloží příznak `timetable_initialized`. Další start import znovu nezkouší. Chyba samotného importu naopak vrátí transakci zpět. Ruční příkaz mění data a při existujících spojích nic nepřepisuje.

Zdrojové soubory `trips.json` a `stop_times.json` pocházejí z fáze 4 ([spoje](https://tourde.cloud/api/static/tasks/trips.json), [časy](https://tourde.cloud/api/static/tasks/stop_times.json)). Na A přibývají čtyři minuty mezi West Gate a Turing Terminal. Generátor v `schedule.py` prokládá pevné jízdy dalšími spoji a střídá směry. Časy ukládá jako minuty od půlnoci včetně hodnot přes 24 hodin. Každý spoj má vlastní ID a patří vozidlu a trase. Pořadí určuje výhradně RouteStop.

Autobusy A1 až D1 jezdí nepřetržitě. Druhá vozidla nastupují kolem šesté a končí kolem 22 hodin, B2 ve 23:10. Při obratu C2 v 15:57 zbývá minuta do odjezdu. Detail spoje odhaduje polohu na časové ose podle příjezdů a odjezdů v pásmu Europe/Prague. Mapa vrstvu vozidel zatím nenabízí.
