# REST API Campus

Při spuštění s Compose použij `http://localhost:3000/api`, případně svůj `WEB_PORT`. Pro samostatný lokální Django server použij `http://127.0.0.1:3001/api`. Cesty níže jsou relativní k této základní adrese. Volání posílej bez koncového lomítka. Pro JSON zápisy použij `Content-Type: application/json`.

## Veřejné čtení

| Metoda a cesta | Odpověď při úspěchu |
| --- | --- |
| `GET /v1/health` | `{"status":"ok"}`. Při databázové chybě `OperationalError` vrací 503 a `{"status":"loading"}`. Kontrola provádí `SELECT 1`. |
| `GET /v1/network` | Objekt `{stops, lines}`. Zastávky mají navíc `has_bench` a `has_display`, linky obsahují trasy jako detail linky. |
| `GET /v1/stops` | Pole zastávek. |
| `GET /v1/stops/{id}` | Jedna zastávka. |
| `GET /v1/stops/{id}/lines` | Pole unikátních základních objektů linek, které obsluhují zastávku. |
| `GET /v1/lines` | Pole základních objektů linek. |
| `GET /v1/lines/{id}` | Základní objekt linky s polem `routes`. |
| `GET /team` | `{"name":"Kernel Panic","members":[{"name":"…"}]}`. Pokud tým chybí, vrátí 404. |

U detailů linek a zastávek je `{id}` kladné databázové ID. Chybně zadané ID vrací 400, platné ID bez odpovídajícího záznamu 404.

Základní **zastávka** obsahuje `id`, `name`, `image_url`, `x`, `y`, `wheelchair_accessible`, `has_shelter`, `has_ticket_machine`, `has_wifi` a `is_on_request`. ID je číslo. Poloha a obrázek mohou být `null`. Vybavení je typu boolean.

Základní **linka** obsahuje `id`, `number`, `name`, `type` a `color`. ID je číslo. Číslo linky `number` je text a barva má tvar `#RRGGBB`.

Veřejná **trasa** obsahuje `id`, `direction` a `stops`. `direction` je název koncové zastávky, u prázdné trasy interní klíč směru. Prvky `stops` mají tvar `{"id":7,"name":"Ukázková zastávka","position":1}`. Jejich `id` je ID zastávky.

## Správa sítě

Každá operace pod `/v1/admin/`, včetně GET, vyžaduje `Authorization: Bearer <klíč>`. Nastav `ADMIN_API_KEY` v prostředí backendu. Lokálně lze použít ignorovaný `backend/.env.local` a restart backendu. Při nasazení nastav proměnnou kontejneru serveru. Bez nakonfigurovaného klíče vrací tato rozhraní 401.

| Cesta | Metody |
| --- | --- |
| `/v1/admin/stops`, `/v1/admin/lines` | GET seznam, POST vytvoření |
| `/v1/admin/stops/{id}`, `/v1/admin/lines/{id}` | GET detail, PATCH změna, DELETE odstranění |

GET a PATCH vrací 200, POST 201 a DELETE 204 bez těla. ID přiděluje server. Neplatný zápis vrací 400, neexistující detail 404. Chyby zastávek a linek používají JSON s polem `error` typu string. Neplatná změna vztahů při zápisu vrací celý zápis zpět.

### Zastávky

Při POST je povinné `name` (max. 255 znaků). Vybavení ve výchozím stavu není zapnuté. `image_url` přijímá URL, cestu pod `/images/` nebo `null`. Pro polohu použij konečná čísla v rozsahu x od −80,48 do 175,52 a y od −71,88 do 184,12. Výsledná zastávka musí mít obě souřadnice vyplněné nebo obě `null`. U zastávky s polohou lze přes PATCH změnit jednu osu. Pro odstranění polohy nastav obě osy na `null`.

```json
{
  "name": "Nová zastávka",
  "x": 35.1,
  "y": 15.84,
  "image_url": null,
  "wheelchair_accessible": true,
  "has_shelter": true,
  "has_bench": true,
  "has_ticket_machine": false,
  "has_display": true,
  "has_wifi": true,
  "is_on_request": false,
  "placements": [{"line_id": 2, "direction": "outbound", "position": 2}]
}
```

`placements` je pole umístění s existujícím `line_id`, směrem `outbound` nebo `inbound` a celočíselnou pozicí od 1. Před zápisem ověř ID a pořadí zastávek. Při výpočtu nového pořadí se nejprve odeberou původní výskyty této zastávky. Nová pozice může být nejvýš o 1 větší než aktuální délka trasy. Vložení posune následující zastávky. Pokud zadaný směr dané linky ještě nemá trasu, první umístění ji vytvoří. PATCH s `placements` nahradí všechna umístění této zastávky, `[]` ji odpojí ze všech linek. Vynechané pole vztahy zachová. DELETE odebere zastávku z tras a přečísluje pořadí. Admin odpověď zahrnuje `placements` a odvozenou hodnotu `is_transfer`.

### Linky

POST vyžaduje `number` (unikátní text do 20 znaků), `name` (do 255 znaků), `type` (text do 50 znaků) a `color` (`#RRGGBB`). `routes` je volitelné. V administraci mají trasy tvar objektu s klíči podle směru a poli ID zastávek. Seznam může obsahovat opakované ID, například na okruhu.

| Hodnota `routes` | Dopad |
| --- | --- |
| `{"outbound":[1,2,7]}` | Zpáteční směr vznikne obrácením seznamu. |
| `{"outbound":[1,2,7],"inbound":"reverse"}` | Explicitně obrátí seznam z `outbound`. |
| `{"outbound":[1,2,7],"inbound":[7,1]}` | Vlastní zpáteční trasa. |
| `{"outbound":[1,2,7],"inbound":null}` | Jen směr `outbound`. |
| `{"inbound":[7,1]}` | Jen směr `inbound`. |
| `{}` | Odebere všechny trasy. |
| Vynechané pole u PATCH | Zachová stávající trasy. |

Při PATCH přítomné `routes` nahrazují kompletní konfiguraci směrů. DELETE linky odstraní její trasy a zachová zastávky. Odpověď na jednosměrnou linku s `outbound` obsahuje také `"inbound":null`.

Příklad čtení admin detailu v PowerShellu, kde je klíč uložený v proměnné prostředí aktuálního terminálu:

```powershell
$api = 'http://localhost:3000/api'
$headers = @{ Authorization = "Bearer $env:ADMIN_API_KEY" }
Invoke-RestMethod "$api/v1/admin/lines/2" -Headers $headers
```

## Starší rozhraní

| Cesta | Metody a rozdíly |
| --- | --- |
| `/v1/stops`, `/v1/stops/{id}` | Vedle veřejného GET nabízí POST na seznamu a PUT, DELETE na detailu s Bearer klíčem. POST a PUT vyžadují `name`, `wheelchair_accessible`, `has_shelter`, `has_ticket_machine`. Volitelné `image_url` přijímá absolutní URL nebo `null`. Rozšířené vybavení, poloha a umístění patří do admin API. |
| `/v1/lines`, `/v1/lines/{id}` | Vedle veřejného GET nabízí POST na seznamu a PUT, DELETE na detailu s Bearer klíčem. POST a PUT zapisují čtyři základní pole linky. Konfiguraci tras upravuj přes admin API. |
| `/product`, `/product/{id}` | GET a POST na seznamu, PUT a DELETE na detailu bez admin klíče. Produkt má `id`, `name` a celočíselné `cost`. POST, PUT a DELETE vracejí 200. DELETE vrací potvrzení i u neexistujícího produktu, PUT u něj vrací 404. |

Původní chráněné zápisy zastávek a linek podporují soutěžní klíč z historické konfigurace, pokud `ADMIN_API_KEY` není nastavený. Vlastní nastavený klíč se použije i pro tyto operace.

## Jízdní řády

Veřejné GET požadavky podle [specifikace fáze 4](backend/products/data/phase-4-timetables.openapi.yaml) používají databázová ID. Neplatné ID vrátí 400, chybějící objekt 404 a prázdný seznam 200 s `[]`.

| Cesta | Obsah |
|---|---|
| `/v1/lines/{id}/trips` | Spoje obou směrů s výchozí a cílovou zastávkou |
| `/v1/trips/{id}` | Spoj a pole `stops` v pořadí trasy |
| `/v1/stops/{id}/departures` | Odjezdy podle posunu dne a času. Poslední zastávka každého spoje se vynechává. |
| `/v1/vehicles/active` | Simulovaná vozidla včetně přestávek na konečné |

Časy používají HH:MM a samostatný posun dne. Směr spoje používá `outbound` nebo `inbound`. Původní detail linky nadále vrací název konečné.

Rozšíření pro mapu vrací `server_time` a pole `vehicles`. Každé vozidlo má `code`, stav `state` (moving, stopped, layover) a jízdy `current` a `next` s ID spoje, trasy a linky, směrem, cílem a zastávkami (`id`, `position`, `arrival`, `departure`). Časy v tomto rozšíření jsou unixové milisekundy. Vrstva vozidel je zatím v mapě vypnutá.

Při změně pořadí nebo složení zastávek se v téže transakci odstraní jízdní řád dotčené trasy. Beze změny pořadí zůstávají spoje zachované. Smazání linky odstraní i její spoje.

## Vyhledávání spojení

`GET /api/v1/connections?from=1&to=11&date=2026-12-31&time=14:30`

- `from` a `to` jsou různá databázová ID zastávek. `date` má tvar YYYY-MM-DD a `time` HH:MM v čase Europe/Prague. První stránka zahrnuje i odjezdy přesně v zadanou minutu. Jízdní řád se opakuje každý den.
- Odpověď obsahuje `results` s pěti cestami podle odjezdu a číselné kurzory `earlier` a `later`. Pro další stránku ponech původní parametry a přidej `cursor` s vrácenou hodnotou. Pokud cesta neexistuje, vrátí se prázdné pole a oba kurzory jsou `null`.
- Cesta obsahuje `departure_time`, `arrival_time`, příslušné `*_day_offset`, délku `duration` v minutách a pole úseků `legs`. Všechny posuny dnů v této odpovědi se počítají od zadaného data, včetně záporných pro dřívější výsledky.
- Úsek obsahuje `trip_id`, `service_date` (provozní den spoje), `direction`, `destination` (id, name), `line` (id, number, color), minuty čekání před úsekem `wait` a projeté `stops` včetně nástupu a výstupu. Každá položka má `id`, `name`, `stop_order`, časy příjezdu a odjezdu včetně posunů dnů.
- Přestup vyžaduje stejnou zastávku a alespoň pět minut. Pozdější nebo stejně pozdní odjezd s dřívějším či stejným příjezdem a nejvýše stejným počtem přestupů nahrazuje méně výhodnou cestu. Při shodě všech tří kritérií stačí jedna varianta.
- Chybný dotaz vrátí HTTP 400, chybějící zastávka HTTP 404. Popis chyby je v `error`.
