# Campus – pokyny pro práci v repozitáři

Campus je dopravní web Think different Academy. Texty rozhraní a dokumentaci pro lidi piš česky. Zachovej názvy linek, zastávek a dosavadní terminologii.

## Než začneš

1. Ověř pracovní adresář, větev a rozpracované změny pomocí `git status -sb`, `git diff` a `git diff --cached`. Zkontroluj také nové soubory, které běžný diff nezobrazuje. Zachovej cizí rozpracovanou práci.
2. Vyber vstupní bod podle tabulky. Při opravě nejdřív reprodukuj chybu na konkrétní URL, datové sadě nebo API. Pokud je to možné, přidej cílený test a ověř, že před opravou selhává ze správného důvodu.
3. Projdi [příručku testů](docs/TESTY.md). Pracuj s lokální aplikací a oddělenou testovací databází. Testování nevyžaduje push. [Workflow nasazení](.github/workflows/deploy.yml) po pushi do `main` odesílá aplikaci do Tour de Cloud. Bez zadání k publikaci nenasazuj.

## Kde začít

| Změna | Vstupní body |
| --- | --- |
| Spuštění a nasazení | [Vývoj a provoz](docs/VYVOJ.md), `compose.yaml`, `tourdeapp.yaml`, `backend/start.sh` |
| Psaní nebo spouštění testů | [Testy pro AI agenty](docs/TESTY.md), `compose.test.yaml` |
| Stránky, navigace a vzhled | `frontend/src/main.jsx` vybírá stránku podle URL. Pokračuj přes `Layout.jsx`, příslušnou stránku a `index.css`. Úvod je v `App.jsx`, kořenové `campus-*.html` jsou prototypy. |
| Vyhledávání a linky | `StopsPage.jsx`, `search.js`, `LinesPage.jsx`, `LineDetailPage.jsx`, `lineRoutes.js`, `RouteDiagram.jsx` |
| Hledání spojení | `frontend/src/ConnectionsPage.jsx`, `connectionTime.js`, `backend/products/connections.py` a `test_connections.py`. Přestup na stejném ID zastávky trvá alespoň 5 minut. Posuny dnů ve výsledcích se počítají od data dotazu. |
| Tabule a detail spoje | `StopDetailPage.jsx` → `Timetable.jsx` → `departures.js`, `tripProgress.js`. Klient HTTP je `frontend/src/api.js`. |
| Změna REST API | [Reference](NETWORK_API.md), `backend/buffet/urls.py`, v `backend/products/` soubory `views.py`, `serializers.py`, `timetable.py`. Pro spoje porovnej [OpenAPI](backend/products/data/phase-4-timetables.openapi.yaml) a klienta. |
| Zápisy a mazání v síti | `backend/products/network_admin.py`, `network.py`, `models.py`, `test_network.py`, `test_schedule_contracts.py` |
| Výchozí síť a spoje | `backend/products/management/commands/initialize_network.py`, příkazy `seed_*`, `backend/products/schedule.py` a `data/` |
| Mapa a geometrie | [Architektura](docs/ARCHITEKTURA.md), `frontend/src/map/CampusMap.jsx`, `liveNetwork.js`, `roadRouting.js`, `data/seeds.js`, `data/generate.mjs` |

## Pravidla, která je potřeba zachovat

- Naviguj a propojuj entity podle databázového ID. Číslo linky je jedinečný text určený k zobrazení. Veřejný detail linky má pole tras se jménem konečné v `direction`, pokud existuje. Administrace používá objekt s klíči `outbound` a `inbound`. Spoj má v `direction` kód směru a název cíle v `destination.name`.
- Pořadí určuje `RouteStop.position` od 1. Stejná zastávka se může vyskytovat vícekrát. Na tabuli vynech jen poslední výskyt na konci jízdy. Odkaz na spoj nese `zastavka` a `odjezd` kvůli návratu i rozlišení výskytů.
- Časy v databázi jsou minuty od půlnoci provozního dne. V API používej HH:MM s odpovídajícím `*_day_offset`. Provoz používá Europe/Prague. Poloha na detailu je odhad. Vrstva vozidel na mapě je vypnutá.
- Vztahy a mazání měň přes `network.py`. Zachovej transakci, souvislé pozice a přepočet přestupů. Změna pořadí zastávek ruší spoje dotčené trasy. Stejná posloupnost má zachovat i ID výskytů. U zápisů popiš význam vynechané hodnoty, prázdného seznamu a `null`.
- Aktuální síť vlastní API. Zdrojová data slouží k první inicializaci a generování mapy. Při změně generované geometrie uprav vstupy nebo generátor a znovu vytvoř výstupy. Ruční příkazy `seed_stops`, `seed_lines` i `seed_trips` mění data. Pro ověření používej jednorázovou DB. Zachovej jednorázové příznaky `NetworkState` včetně úmyslně vyprázdněné sítě.
- Admin klíče patří jen na server. Hodnoty `VITE_*` jsou v klientu veřejné. Do testů dávej vlastní dočasný klíč. Při změně společných oprávnění nebo serializace ověř také původní API.

## Před předáním

- Spusť cílený test a celou dotčenou sadu. Frontend v `frontend/` používá `npm ci`, `npm test`, `npm run build`. Backend v `backend/` používá `python manage.py test products --settings=buffet.test_settings`. U migrací, omezení, zamykání a transakcí přidej [izolovanou MySQL](docs/TESTY.md#izolovany-beh).
- Zápis do sítě ověř autentizovaným požadavkem a veřejným snapshotem. Změnu UI otevři na skutečné URL i po obnovení, zkontroluj úzkou obrazovku a vhodný prázdný nebo chybový stav.
- Srovnej testy a dokumentaci s veřejným chováním podle [rozcestníku](README.md). Zkontroluj `git diff --check`, rozsah změn a nové soubory. Uveď provedené kontroly, použitou databázi, případné chybějící závislosti a co zůstalo neověřené.
