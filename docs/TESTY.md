# Testy Campus pro AI agenty

Testy ověřují chování, které používá prohlížeč, klient API nebo správce sítě. Při práci začni reprodukcí konkrétního scénáře a změř výsledek na veřejném rozhraní. Pokud je příčina v ukládání dat, zkontroluj také výsledný stav databáze.

## Jak testovat změnu

1. Najdi vstupní bod podle [AGENTS.md](../AGENTS.md) a zkontroluj existující testy. Pokud scénář chybí, přidej cílenou regresi.
2. U opravy spusť regresní test před opravou a ověř, že selže na očekávaném chování. U nové funkce pokryj běžný případ a relevantní hranici, chybu nebo prázdný stav.
3. Po úpravě spusť cílený test a pak celou sadu dotčené části. Změnu formátu HTTP ověř na backendu i ve frontendovém klientovi. Změnu mapy ověř i s chybějící polohou nebo obrácenou trasou podle dopadu.
4. V závěru uveď příkazy a výsledky. U backendu uveď použitou databázi. U neprovedeného ověření uveď konkrétní překážku.

## Frontend

V adresáři `frontend/`:

```sh
npm ci
npm test
npm run build
```

`npm test` používá vyhledávání testů v Node.js. Stejný příkaz funguje na Windows i v linuxovém kontejneru. V PowerShellu můžeš použít `npm.cmd`, pokud prostředí blokuje `npm.ps1`.

| Kde | Co se zde ověřuje |
| --- | --- |
| `src/search.test.js`, `src/lineRoutes.test.js`, `src/networkSchema.test.js` | Vyhledávání, pořadí zastávek, výběr směru, přestupy a schéma. |
| `src/departures.test.js`, `src/tripProgress.test.js` | Okna odjezdů, čekání na konečné, opakované zastávky, průjezd půlnocí a odhad polohy. |
| `src/map/*.test.js`, `src/map/data/*.test.js` | Výřez mapy, promítnutí živé sítě, trasy a deterministické generování. |
| `tests/gitStatus.test.js`, `tests/http-and-ui.test.js` | Stránka Status ve vývoji i produkci, výpadky služeb a změny v jednorázovém repozitáři. Test pracovní kopie vyžaduje Git. |
| `tests/http-and-ui.test.js` | Navigace, dostupná hlášení, dílčí výpadek linek, cesty klienta pod `/api`, chybové odpovědi, HTML detailu spoje, návrat na zastávku, vypnutá vrstva vozidel, diagram, náhledy a odpovědi vývojového generátoru mapy. |

```sh
node --test src/departures.test.js src/tripProgress.test.js tests/http-and-ui.test.js
node --test --test-name-pattern "souřadnice"
```

- V jednotkových testech používej malé datové sady a `node:assert/strict`. Číselné ID linky a její zobrazené číslo záměrně rozliš, pokud scénář prověřuje navigaci.
- Testy klienta nahrazují `fetch` přes `t.mock.method`. Kontroluj požadovanou URL a chování při chybě. Mock ukončí testovací framework.
- Komponenty se načítají přes Vite a kontroluje se výstup Reactu. Stabilními kontrolami jsou například odkazy, pořadí a přístupné popisy. Běh efektů, kliknutí, historii prohlížeče, responsivní rozložení a skutečné načtení obrázků ověř v běžící aplikaci.
- Pro ruční ověření otevři dotčenou URL přímo i po obnovení. Podle změny zkontroluj klávesnici, úzkou obrazovku, přepnutí směru nebo vrstvy a relevantní prázdný či chybový stav.

## Backend

V adresáři `backend/` s Pythonem 3.12 a nainstalovaným `requirements.txt`:

```sh
python manage.py test products --settings=buffet.test_settings
python manage.py test products.test_api_contracts.NetworkContractTests --settings=buffet.test_settings
python manage.py test products.test_timetable products.test_schedule_contracts --settings=buffet.test_settings
```

`buffet.test_settings` používá dočasnou SQLite databázi v paměti a běžné Django migrace. Pro rychlý běh nepotřebuješ Docker ani přístup k MySQL. Běžné nastavení aplikace stále používá MySQL.

| Kde | Co se zde ověřuje |
| --- | --- |
| `backend/products/tests.py` | Soutěžní API, tým, health, import dat a databázová omezení tras. |
| `backend/products/test_network.py` | Změny tras a umístění nad seedovanou sítí, autorizace a zachování sítě po restartu. |
| `backend/products/test_timetable.py` | Import původních časů, dvě navazující provozní období a počty vozidel. |
| `backend/products/test_schedule_contracts.py` | Okruhy, časové a relační podmínky, odpovědi API, změna trasy, noční oběhy a obnova po chybě seedu. |
| `backend/products/test_api_contracts.py` | Veřejný snapshot, okružní trasy, význam prázdných polí u PATCH, rollback, poloha zastávek, oprávnění, inicializace a původní API produktů. |

- Na HTTP kontrakty používej Django testovacího klienta nebo DRF `APIClient`. Test admin endpointu má používat vlastní klíč nastavený jen po dobu testu. Veřejný GET ověř bez autorizace.
- Vytvářej minimální data přes ORM nebo veřejné vstupní body. Seed využij v testech, které výslovně potřebují výchozí síť nebo příkaz inicializace. ID ber z výsledku vytvoření.
- U chybného zápisu ověř stavový kód, tvar chyby a zachování původního stavu. U vztahů ověř podle potřeby také výsledek v `/api/v1/network`.
- Pro změny migrací, omezení, zamykání a transakcí spusť sadu také na MySQL 8.4. SQLite neposkytuje stejné chování jako MySQL pro souběh a zamykání. Použij samostatnou testovací databázi podle [příručky k provozu](VYVOJ.md#testy).
- Testy nespouštěj proti produkční nebo sdílené instanci. Pro ruční změny přes admin API použij jednorázovou vývojovou databázi.

## Jak navrhnout regresi

| Změna | Co musí test zachytit |
| --- | --- |
| Okružní trasa A → B → A → C → A | Dva odjezdy z A. Poslední příjezd na A zůstává v detailu. Navigace z druhého průjezdu musí vybrat správnou pozici. Při obratu zvýrazni jen odpovídající čas odjezdu. |
| Změna sítě | Zopakuj stejný seznam zastávek, odmítni neplatné ID a teprve pak změň jedno pořadí. Po každém kroku zkontroluj dotčené spoje, opačný směr a veřejný snapshot. Použij `APIClient` s testovacím klíčem. |
| Inicializace | Ověř čistou DB, restart, již upravenou síť a selhání uprostřed importu. Po chybě se musí vrátit i příznaky. Při vědomém přeskočení nekompatibilní sítě se naopak výsledek uloží. |
| Čas přes půlnoc | Ve zdroji je 24:14, v DB 1454 minut a v odpovědi 00:14 s posunem 1. Porovnej i datum při čtení `vehicles/active`. |
| Zobrazení spoje | Předej `TripDetails` přesné `now` v pražských minutách a `search` se vstupní zastávkou. Ověř cíl odkazu, přítomnost značky a popisek odhadu. Pro návrat bez kontextu ověř ID linky i trasy. |

**Práce s časem.** Pro backend volej `active_at(datetime(..., tzinfo=PRAGUE))`. V JS použij minuty včetně zlomku, třeba `7 * 60 + 4.5`. Nečekej v testu na konkrétní hodinu. Čas prohlížeče a serveru je nutné řídit zvlášť. Při simulaci obratu v prohlížeči připrav odpovídající odpověď `vehicles/active`. Samotné posunutí hodin v prohlížeči server neovlivní.

**Databázové kontroly.** `StopTime.clean()` hlídá vazbu na trasu, databáze hlídá unikátnost a rozsah časů. `bulk_create()` a `update()` nevolají `save()`. Při importu validuj vazby před hromadným zápisem. Očekávaný `IntegrityError` zachyť vně vnořené `transaction.atomic()`, aby šlo pokračovat ve stejném testu.

**React a Vite.** V `tests/http-and-ui.test.js` načti moduly přes `server.ssrLoadModule` společně na začátku před registrací testů. Při pozdním načtení může Node zavřít Vite ještě před dokončením importu. Statické HTML neprokazuje, že proběhl `useEffect`. Chování po kliknutí testuj zvlášť v prohlížeči.

## Kontrola v prohlížeči

Na výchozí síti začni na `/stops` a vyzkoušej následující cestu při šířce 375 i 1280 px. U vlastní sítě nejprve zjisti ID z `/api/v1/network`.

1. Vyhledej „Ada Exchange“, obnov stránku a ověř zachování dotazu. Vyzkoušej i text bez výsledku.
2. Otevři zastávku, načti předchozí a další odjezdy. Žádný spoj tady nesmí zobrazovat svůj poslední výskyt. Klikni na odjezd, obnov detail a zkontroluj návrat na stejnou zastávku.
3. Pro kontrolu odhadu otevři `/spoje/302001?zastavka=8&odjezd=15:46` s časem 15:43, 15:46 a 15:49 v Praze. V 15:43 má být značka vidět pouze po rozbalení. V 15:46 má být na kolečku Kernel Hub a v 15:49 na dalším úseku i se sbalenou trasou. Ověř rozbalení a opětovné sbalení.
4. U `/spoje/301007` zkontroluj následující den a návrat na linku. U neplatného ID spoje, linky a zastávky i na neznámé adrese ověř statickou ilustraci 404, konkrétní hlášku a oba odkazy. V nové relaci otevři přímo `/404` a ověř, že stránku nezakrývá úvodní animace. Při dočasné chybě API zkontroluj **Zkusit znovu**.
5. Na `/mapa` otevři stejnou zastávku kliknutím na název, kliknutím na bod a klávesou Enter. Tažení začínající na názvu nesmí otevřít okno zastávky. Přepínač vozidel má být nedostupný.

<a id="izolovany-beh"></a>
## Izolovaný běh v Docker Compose

Spouštěj z kořene v Bash s Compose v2 podporujícím `!reset`. [Testovací doplněk](../compose.test.yaml) zruší vystavení portů. Vždy připoj oba soubory ve správném pořadí a vlastní název projektu. Tím oddělíš MySQL, síť i svazky od vývojového projektu. Kontejnery vidí pracovní soubory přes bind mount. Build proto zapisuj do `/tmp`. Používej lokální hodnoty z vývojových souborů prostředí. Výchozí testovací schéma je `test_product`.

```bash
project="campus-test-$$"
campus_test() {
  docker compose -p "$project" -f compose.yaml -f compose.test.yaml "$@"
}
campus_test config --quiet
campus_test up -d --wait mysql
campus_test exec -T mysql sh -ec \
  'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot -e "GRANT ALL ON test_product.* TO tda_user"'
campus_test run --rm --no-deps server sh -ec '
  pip install -q -r requirements.txt
  python manage.py check
  python manage.py makemigrations --check --dry-run
  python manage.py test products --settings=buffet.test_settings
  python manage.py test products
'
campus_test run --rm --no-deps web sh -ec '
  npm ci
  npm test
  npm run build -- --outDir /tmp/campus-dist
'
```

Při chybě zastav a ověř výstup daného kroku. Jestliže stačí frontend, spusť pouze definici projektu, funkce a příkaz pro web. Pro rychlé testy v SQLite stačí příkaz pro server bez posledního testu na MySQL. Příkaz `run --no-deps` nepouští `start.sh` ani inicializaci vývojové databáze.

Po ověření zkontroluj název projektu pomocí `campus_test ps -a`. Jen pro právě vytvořený jednorázový projekt použij ve stejném shellu `campus_test down -v`. Příkaz smaže i jeho svazky. Nepoužívej jej na běžném vývojovém projektu.

## Co uvést při předání

Uveď scénář selhání před opravou, výsledky cílených i celých sad, použitou DB a výsledek buildu. U rozhraní popiš vyzkoušené URL, šířky a stavy. Když kontrola neproběhla, napiš konkrétní důvod. Výsledek lokálního testu nevypovídá o verzi spuštěné v produkci.

## Vyhledávání spojení

- Pro vyhledávací algoritmus spusť v backendu `python manage.py test products.test_connections --settings=buffet.test_settings`. Ověř přestupy na hranici pěti minut, přímou alternativu, provozní dny a opakované zastávky. Nové scénáře zakládej na malých jízdních řádech se známým výsledkem.
- Ve frontendu spusť `node --test src/connectionTime.test.js tests/http-and-ui.test.js`. Na výchozí síti otevři `/spojeni?from=1&to=11&date=2026-12-31&time=14%3A30` i po obnovení. Ve sbalené kartě ověř oba časy a zastávky každého úseku i dobu přestupu. Rozbal první výsledek, přidej dřívější i pozdější spojení a ověř 15 karet se stále otevřeným výsledkem. Z další stránky otevři detail spoje a vrať se přes **Zpět na spojení**.
- Rozbal přes **Zobrazit mezizastávky** dvě různé karty, otevři detail spoje a použij **Zpět** v prohlížeči. Po načtení ověř původní pozici, všech 15 výsledků a obě rozbalené karty. Při návratu z detailu sbalené cesty má karta zůstat sbalená.
- Na 375 a 1280 px v prohlížeči s jazykem en-US ověř český formát 31. 12. 2026 a 23:55, posun o 15 minut na 01. 01. 2027 v 00:10, zrušení klávesou Escape, našeptávač, ovládání klávesnicí, prohození, přechod přes půlnoc a prázdné výsledky. U jiné než aktuální jízdy nesmí detail zobrazit odhad polohy dnešního spoje.
