# Návod pro uživatele Campus

| Stránka | Co na ní najdeš |
| --- | --- |
| `/` | Úvod, stav spojení se serverem a členy týmu Kernel Panic. |
| `/stops` | Seznam zastávek a vyhledávání podle názvu. |
| `/stops/{id}` | Detail zastávky, obsluhující linky a údaje o vybavení. U zastávky bez odkazu na obrázek se zobrazí znak kampusu. |
| `/linky` | Přehled linek a schéma sítě. |
| `/linky/{id}` | Zastávky v jednotlivých směrech, návazné linky a odkazy na detaily zastávek. |
| `/mapa` | Mapa ulic, budov a dopravní sítě s ovládáním vrstev. |

Chceš zjistit, jak se na zastávku dostat? Najdi linku v **Linkách**, otevři její detail a vyber směr podle cílové zastávky. V detailu trasy otevřeš zastávku nebo navazující linku. Na **Mapě** můžeš měnit výřez tažením a přiblížením, zapínat vrstvy a kliknutím na zastávku otevřít její údaje. Vrstva **Vozidla** je označená jako připravovaná.

Zastávka se v seznamu a na trase může zobrazit i bez polohy. Pro její zobrazení na mapě musí mít obě souřadnice. Po úpravě sítě obnov stránku.

Úvod průběžně kontroluje, zda se backend dokáže spojit s databází. Pokud se stav po spuštění nezmění nebo se nenačte mapa či seznam, zkontroluj běh služeb. Při vlastním spuštění najdeš postup pro kontrolu služeb v [příručce k vývoji a provozu](VYVOJ.md).
