# Správa dopravní sítě

Lokálně použij základní adresu `http://127.0.0.1:3001/api/v1`. Veřejné
`GET /network` vrací zastávky s vybavením a linky s trasami pro mapu.
Změny se zobrazí po obnovení stránky. Mapa vede nové trasy po nejbližších
silnicích. Zastávky bez souřadnic v mapě neuvidíš.

## Přístup

Pro všechny požadavky na `/admin/` nastav v Postmanu typ autorizace **Bearer Token**
a tělo požadavku **raw / JSON**. Použij hodnotu serverové proměnné `ADMIN_API_KEY`.
Lokálně ji můžeš nastavit v ignorovaném souboru `backend/.env.local` ve tvaru
`ADMIN_API_KEY=...`. Po změně restartuj backend. Při nasazení nastav proměnnou
v prostředí kontejneru serveru. Soubor se nekopíruje do image.

Bez nastaveného klíče vrací nové administrační endpointy 401. Původní soutěžní
endpointy zachovávají v takovém případě ověření původního klíče podle otisku.
Nastavením vlastního klíče jej nahradíš i pro původní endpointy. Pro ostrý provoz
použij nový klíč, protože starý byl součástí historie repozitáře.

| Cesta | Metody |
|---|---|
| `/admin/stops`, `/admin/lines` | GET seznam, POST vytvoření |
| `/admin/stops/{id}`, `/admin/lines/{id}` | GET detail, PATCH změna, DELETE odstranění |

ID přiděluje server. POST vrací 201, GET a PATCH 200, DELETE 204.
Chybná data vrátí 400 a celý zápis se zruší. Neexistující detail vrátí 404.

## Vložení zastávky

Pro `POST /admin/stops` je povinný název. Vybavení je ve výchozím stavu vypnuté.
Souřadnice zadávej ve stejných jednotkách jako u ostatních zastávek. Rozsah mapy
je x od −80,48 do 175,52 a y od −71,88 do 184,12. Pro odstranění polohy nastav obě
souřadnice na `null`. Fotka může být URL nebo cesta pod `/images/`.

```json
{
  "name": "Nová zastávka",
  "x": 35.1, "y": 15.84, "image_url": null,
  "wheelchair_accessible": true, "has_shelter": true, "has_bench": true,
  "has_ticket_machine": false, "has_display": true, "has_wifi": true,
  "is_on_request": false,
  "placements": [
    {"line_id": 2, "direction": "outbound", "position": 2},
    {"line_id": 2, "direction": "inbound", "position": 8}
  ]
}
```

Příklad počítá s osmi zastávkami na lince 2 včetně Brikulí. Před vložením ověř
jejich pořadí přes `GET /admin/lines/2`. Pozice se číslují od 1. Uveď každý
směr zvlášť. Další zastávky se posunou. PATCH s `placements` nahradí všechna
umístění této zastávky, prázdné pole ji odpojí ze všech linek. Bez `placements`
se vazby nezmění. DELETE odebere zastávku ze všech tras a přečísluje pořadí.

## Linky a směry

Příklad v PowerShellu s tokenem uloženým v proměnné prostředí aktuálního terminálu.
V Postmanu stačí použít stejnou adresu a JSON z proměnné `$body`.

```powershell
$api = 'http://127.0.0.1:3001/api/v1/admin'
$headers = @{ Authorization = "Bearer $env:ADMIN_API_KEY" }
$body = '{"number":"D","name":"Purple Line","type":"bus","color":"#963BFF","routes":{"outbound":[1,2,7,8,15]}}'
$line = Invoke-RestMethod "$api/lines" -Method Post -Headers $headers -ContentType application/json -Body $body
curl.exe -H "Authorization: Bearer $env:ADMIN_API_KEY" "$api/lines/$($line.id)"
```

Číslo je unikátní text, barva má formát `#RRGGBB`. Pole `routes` je volitelné.
Při zápisu pouze `outbound` se zpáteční trasa vytvoří obrácením seznamu ID.
Totéž zadáš přes `"inbound":"reverse"`. Pro jednosměrnou linku použij
`"inbound":null`. Opakovat ID na trase lze i pro okružní linku.

PATCH s `routes` nahradí kompletní konfiguraci směrů. Prázdný objekt odstraní
všechny trasy. PATCH bez `routes` zachová trasy. Příklad vlastní cesty zpět
a následného odstranění ukázkové linky bez smazání zastávek:

```powershell
$body = '{"routes":{"outbound":[1,2,7,8,15],"inbound":[15,8,2,1]}}'
Invoke-RestMethod "$api/lines/$($line.id)" -Method Patch -Headers $headers -ContentType application/json -Body $body
Invoke-RestMethod "$api/lines/$($line.id)" -Method Delete -Headers $headers
```

Při startu backend spouští po migracích `python manage.py initialize_network`.
Výchozí síť se načte pouze při první inicializaci prázdné databáze. Ruční
spuštění `seed_stops` a `seed_lines` může přepsat změny původní sítě.
