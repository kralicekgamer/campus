# Think different Academy — Campus

Web fiktivního kampusu od týmu Kernel Panic. Zobrazuje zastávky, linky, přestupy, odjezdy, jízdní řády jednotlivých spojů a interaktivní mapu kampusu.

## Rychlý start

V kořeni repozitáře spusť:

```sh
docker compose up -d --wait
```

Otevři [web na portu 3000](http://localhost:3000). Pokud je port obsazený, nastav před spuštěním proměnnou `WEB_PORT`, například v PowerShellu `$env:WEB_PORT = '3010'`. API běží pod `/api` na stejném portu jako web.

| Potřebuji | Dokumentace |
| --- | --- |
| Používat mapu a najít linku nebo zastávku | [Návod pro uživatele](docs/UZIVATEL.md) |
| Spustit vývoj, otestovat změny nebo nasadit aplikaci | [Vývoj a provoz](docs/VYVOJ.md) |
| Pochopit kód, data a generování mapy | [Architektura](docs/ARCHITEKTURA.md) |
| Číst síť přes HTTP nebo měnit linky a zastávky | [Reference REST API](NETWORK_API.md) |
| Pracovat v repozitáři jako AI agent | [AGENTS.md](AGENTS.md) a [příručka pro psaní a ověřování testů](docs/TESTY.md) |

## English quick start

Run `docker compose up -d --wait` at the repository root and open [localhost:3000](http://localhost:3000). The API is available at the same origin under `/api`. Start with [AGENTS.md](AGENTS.md) for a repository map, [development and operations](docs/VYVOJ.md) for setup and testing, or the [REST API reference](NETWORK_API.md) for endpoint contracts.
