# Návod pro uživatele Campus

| Stránka | Co na ní najdeš |
| --- | --- |
| `/` | Úvod, stav spojení se serverem a členy týmu Kernel Panic. |
| `/spoje/{id}` | Detail spoje, příjezdy a odjezdy na celé trase. Symbol ⁺¹ označuje následující den. |
| `/stops` | Seznam zastávek a vyhledávání podle názvu. |
| `/stops/{id}` | Detail zastávky, obsluhující linky a údaje o vybavení. U zastávky bez odkazu na obrázek se zobrazí znak kampusu. |
| `/linky` | Přehled linek a schéma sítě. |
| `/linky/{id}` | Zastávky v jednotlivých směrech s odkazy na detaily. Odkazy na návazné linky jsou na telefonu vedle názvů zastávek a ve vodorovném schématu na odbočkách. |
| `/mapa` | Mapa ulic, budov a dopravní sítě s ovládáním vrstev. |

Na telefonu najdeš odkazy **Zastávky**, **Linky** a **Mapa** pod tlačítkem **Menu** v záhlaví.

Chceš zjistit, jak se na zastávku dostat? Najdi linku v **Linkách**, otevři její detail a vyber směr podle cílové zastávky. V detailu trasy otevřeš zastávku nebo navazující linku. Na **Mapě** můžeš měnit výřez tažením a přiblížením, zapínat vrstvy a kliknutím na zastávku otevřít její údaje. Vrstvu **Vozidla** připravujeme.

Zastávka se v seznamu a na trase může zobrazit i bez polohy. Pro její zobrazení na mapě musí mít obě souřadnice. Po úpravě sítě obnov stránku.

Na schématu sítě v **Linkách** označuje prázdné kolečko v barvě linky zastávku na znamení. Přestupní stanice mají bílý střed a kroužek v barvách obsluhujících linek. Význam značek ukazuje legenda pod schématem.

V okně zastávky na mapě vede název na detail zastávky a barevná kolečka na detaily linek. Modrá ikona značí dostupné vybavení, šedá přeškrtnutá jeho absenci. Červená ikona za názvem označuje zastávku na znamení a zobrazí se jen při tomto režimu.

Úvod průběžně kontroluje, zda se backend dokáže spojit s databází. Pokud se stav po spuštění nezmění nebo se nenačte mapa či seznam, zkontroluj běh služeb. Při vlastním spuštění najdeš postup pro kontrolu služeb v [příručce k vývoji a provozu](VYVOJ.md).

Na detailu zastávky najdeš odjezdy všech linek. Kliknutím na odjezd otevřeš průběh spoje se zvýrazněnou zastávkou. Odkaz vlevo nahoře tě vrátí na její detail. Před příjezdem uvidíš odhad polohy po kliknutí na **Zobrazit předchozí zastávky**. Od příjezdu na vybranou zastávku je značka viditelná i se sbalenou trasou. Tlačítka **Předchozí odjezdy** a **Další odjezdy** přidávají po šesti spojích. Označení **V zastávce** vychází z jízdního řádu a zahrnuje i čekání na opačný směr. Jízdní řád se opakuje denně.
