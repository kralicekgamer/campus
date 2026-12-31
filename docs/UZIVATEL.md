# Návod pro uživatele Campus

| Stránka | Co na ní najdeš |
| --- | --- |
| `/` | Úvod, členové týmu Kernel Panic a odkaz na Status. |
| `/status` | Dostupnost webu, backendu a MySQL, čas poslední kontroly, prostředí a krátký hash commitu. |
| `/spojeni` | Vyhledání přímé cesty nebo cesty s přestupy podle data a času odjezdu. |
| `/spoje/{id}` | Detail spoje, příjezdy a odjezdy na celé trase. Symbol ⁺¹ označuje následující den. |
| `/stops` | Seznam zastávek a vyhledávání podle názvu. |
| `/stops/{id}` | Detail zastávky, obsluhující linky a údaje o vybavení. U zastávky bez odkazu na obrázek se zobrazí znak kampusu. |
| `/linky` | Přehled linek a schéma sítě. |
| `/linky/{id}` | Zastávky v jednotlivých směrech s odkazy na detaily. Odkazy na návazné linky jsou na telefonu vedle názvů zastávek a ve vodorovném schématu na odbočkách. |
| `/mapa` | Mapa ulic, budov a dopravní sítě s ovládáním vrstev. |

Na telefonu najdeš odkazy **Spojení**, **Zastávky**, **Linky** a **Mapa** pod tlačítkem **Menu** v záhlaví. Aktuální sekci poznáš podle zeleného podtržení. Klávesou Escape nabídku zavřeš a vrátíš se na tlačítko **Menu**.

V **Spojeních** vyber zastávky **Odkud** a **Kam**. Stačí zadat část názvu bez diakritiky a vybrat ze seznamu. Šipka mezi poli zastávky prohodí. Hledání začíná aktuální minutou v Praze. Datum vybereš v kalendáři nebo tlačítky **Dnes** a **Zítra**. Čas zadej ve 24hodinovém formátu, případně ho uprav tlačítky po hodině, minutě nebo 15 minutách a zvol **Potvrdit čas**. Tlačítko **Teď** obnoví aktuální datum i čas v Praze.

Po kliknutí na **Vyhledat spojení** dostaneš pět možností. Dalších pět přidáš přes **Dřívější spojení** nebo **Pozdější spojení**. U každé linky vidíš nástup a výstup s časy, mezi nimi i dobu čekání na přestup. Pokud spoj projíždí dalšími zastávkami, zobrazíš je přes **Zobrazit mezizastávky** nebo kliknutím na záhlaví karty. Na každý přestup máš aspoň pět minut na stejné zastávce.

Odkaz **Detail spoje** otevře celou jízdu. Přes **Zpět na spojení** se vrátíš k vybrané cestě. Tlačítko **Zpět** v prohlížeči obnoví i pozici v seznamu, přidané výsledky a rozbalené mezizastávky. Adresu výsledků můžeš sdílet.

Chceš si projít celou trasu? Najdi linku v **Linkách**, otevři její detail a vyber směr podle cílové zastávky. V detailu trasy otevřeš zastávku nebo navazující linku. Na **Mapě** můžeš měnit výřez tažením a přiblížením, zapínat vrstvy a kliknutím na bod nebo název zastávky otevřít její údaje. Vrstvu **Vozidla** připravujeme.

Zastávka se v seznamu a na trase může zobrazit i bez polohy. Pro její zobrazení na mapě musí mít obě souřadnice. Po úpravě sítě obnov stránku.

Na schématu sítě v **Linkách** označuje prázdné kolečko v barvě linky zastávku na znamení. Přestupní stanice mají bílý střed a kroužek v barvách obsluhujících linek. Význam značek ukazuje legenda pod schématem.

V okně zastávky na mapě vede název na detail zastávky a barevná kolečka na detaily linek. Modrá ikona značí dostupné vybavení, šedá přeškrtnutá jeho absenci. Červená ikona za názvem označuje zastávku na znamení a zobrazí se jen při tomto režimu.

Pod týmem na úvodu otevři **Status**. Každých 10 sekund se ověří dostupnost webu a spojení backendu s databází. Když backend neodpovídá, u MySQL uvidíš **Nelze ověřit**. Postup pro kontrolu kontejnerů najdeš v [příručce k vývoji a provozu](VYVOJ.md).

V režimu **Lokální vývoj · DEV mód** vidíš také větev a údaj **Necommitované změny**. Započítávají se úpravy připravené i nepřipravené ke commitu a nové soubory, které Git neignoruje. Pokud Git není dostupný, zobrazí se **Nelze ověřit**. V režimu **Produkce** jsou větev a stav pracovní kopie skryté.

Na detailu zastávky najdeš odjezdy všech linek. Kliknutím na odjezd otevřeš průběh spoje se zvýrazněnou zastávkou. Odkaz vlevo nahoře tě vrátí na její detail. Před příjezdem uvidíš odhad polohy po kliknutí na **Zobrazit předchozí zastávky**. Od příjezdu na vybranou zastávku je značka viditelná i se sbalenou trasou. Tlačítka **Předchozí odjezdy** a **Další odjezdy** přidávají po šesti spojích. Označení **V zastávce** vychází z jízdního řádu a zahrnuje i čekání na opačný směr. Jízdní řád se opakuje denně.
