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
| `src/map/*.test.js`, `src/map/data/*.test.js` | Výřez mapy, promítnutí živé sítě, trasy a deterministické generování. |
| `tests/http-and-ui.test.js` | Cesty klienta pod `/api`, chybové odpovědi, HTML diagramu a náhledu zastávky a odpovědi vývojového generátoru mapy. |

```sh
node --test tests/http-and-ui.test.js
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
```

`buffet.test_settings` používá dočasnou SQLite databázi v paměti a běžné Django migrace. Pro rychlý běh nepotřebuješ Docker ani přístup k MySQL. Běžné nastavení aplikace stále používá MySQL.

| Kde | Co se zde ověřuje |
| --- | --- |
| `backend/products/tests.py` | Soutěžní API, tým, health, import dat a databázová omezení tras. |
| `backend/products/test_network.py` | Změny tras a umístění nad seedovanou sítí, autorizace a zachování sítě po restartu. |
| `backend/products/test_api_contracts.py` | Veřejný snapshot, okružní trasy, význam prázdných polí u PATCH, rollback, poloha zastávek, oprávnění, inicializace a původní API produktů. |

- Na HTTP kontrakty používej Django testovacího klienta nebo DRF `APIClient`. Test admin endpointu má používat vlastní klíč nastavený jen po dobu testu. Veřejný GET ověř bez autorizace.
- Vytvářej minimální data přes ORM nebo veřejné vstupní body. Seed využij v testech, které výslovně potřebují výchozí síť nebo příkaz inicializace. ID ber z výsledku vytvoření.
- U chybného zápisu ověř stavový kód, tvar chyby a zachování původního stavu. U vztahů ověř podle potřeby také výsledek v `/api/v1/network`.
- Pro změny migrací, omezení, zamykání a transakcí spusť sadu také na MySQL 8.4. SQLite neposkytuje stejné chování jako MySQL pro souběh a zamykání. Použij samostatnou testovací databázi podle [příručky k provozu](VYVOJ.md#testy).
- Testy nespouštěj proti produkční nebo sdílené instanci. Pro ruční změny přes admin API použij jednorázovou vývojovou databázi.
