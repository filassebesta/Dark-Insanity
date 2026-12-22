# Insanity Kingdom — předávací dokument (handoff)

Shrnutí všeho, co vzniklo v dlouhé pracovní konverzaci nad touto hrou: co hra umí,
jak je postavená, jak se s ní pracuje, co je hotové a co zbývá. Je určený pro
kohokoli, kdo na projekt naváže (člověka i další AI session).

**Větev:** `claude/kind-lamport-19swo3` (dřív `claude/insanity-kingdom-html-game-dccy50`) · **Jazyk hry i komunikace:** čeština

---

## 1. Co je to za hru

Textová rozhodovací středověká strategie v prohlížeči ve stylu *The Life and
Suffering of Sir Brante*. Každé období (jaro, léto, podzim, zima) přijde
událost s textem, obrázkem a 2–4 volbami; volby mění zdroje, provincie, dvůr
a vztahy. Vládce stárne, umírá a vládu přebírá dědic. Hra se ukládá do
`localStorage`.

**Jedna kronika od pluhu ke koruně (žádný výběr scénáře).** Každá nová hra
začíná jako sedlák a v téže uložené hře postupuje výš. `state.scenario` dál
existuje, ale znamená **životní stupeň** rodu, ne volbu hráče:

| Stupeň (`scenario`) | Titul (`statusTier`) | Jak se postoupí dál |
|---|---|---|
| `sedlak` | 1 Sedlák → 2 Svobodník | výkup (`s_vykup`), statečnost v bitvě (`s_bitva`) nebo některá z cest v `events_freedom.js`; pak tvrz s erbem (`s_zemansky_statek`) nebo rytířský pás (`s_pasovani`) |
| `slechtic` | 3 Drobný šlechtic → 4 Významný šlechtic | královská milost (`n_povyseni`), koupě titulu; pak trůn: nárok po smrti krále, spiknutí a převrat, nebo **povstání proti koruně** (válečné tažení) |
| `panovnik` | 5 Král → 6 Císař | zlatý věk (konec hry), nebo dobytí dvou cizích korun (císař, hra pokračuje) |

Povýšení (`endGame: 'ennobled' | 'crowned'` ve větvi) už **není konec kroniky**:
`promote()` ve `state.js` převede hru na další stupeň a vloží kartu kapitoly
(`kapitola_erb`, `kapitola_koruna` v `events_career.js`). Konce `ennobled`/`crowned`
na obrazovce konce zůstaly jen pro staré uložené hry (tlačítko je převede).

---

## 2. Jak spustit a testovat

Žádný build, čisté HTML + CSS + ES moduly.

```bash
cd Dark-Insanity
python3 -m http.server 8123      # pak otevřít http://localhost:8123/
```

**Simulace (vyvážení, hledání chyb):** spouští tisíce náhodných her přímo nad
enginem, bez prohlížeče. Výstup: délka her, rozdělení konců, chyby.

```bash
node tools/sim/sim_career.mjs 400 0.7 150  # celá kronika od sedláka; 2. arg = ambice, 3. = max. let
node tools/sim/sim.mjs                     # Panovník, 400 her
node tools/sim/sim_noble.mjs 400 1         # Šlechtic; 2. argument = ambice (0–1), jak často bot volí cestu k trůnu
node tools/sim/sim_peasant.mjs 400 0.5     # Sedlák; 2. argument = ambice
node tools/sim/sim_trade.mjs sedlak 200    # libovolný scénář s botem, který obchoduje (3. arg "notrade" = bez obchodu)
node tools/sim/sim_empire.mjs 300 40 careful  # císař se dvěma korunami: příběhy říše, věrnost zemí, konce (mód random|smart|careful)
node tools/sim/sim_regency.mjs 200 panovnik  # dítě na trůnu: regentství, plnoletost, zakázané činy dítěte
node tools/sim/test_houses.mjs                # velké rody: všechny události rodů, akce panelu, staré uložené hry (výstup „all ok“)
node tools/sim/test_path.mjs                  # ekonomika, vojevůdci, cesty šlechtice a korouhve: každá událost a volba, úspěch i neúspěch, obě pohlaví (výstup „problems: 0“)
node tools/sim/sim_war.mjs 150 40          # vojsko podle typů pod zátěží: verbování, posádky, tažení, bitvy; kontroluje army == součet troops
```

**Prohlížečové testy:** Playwright (Chromium). Moduly lze importovat přímo ve
stránce, např. `page.evaluate(async () => (await import('/js/state.js')).createNewGame(...))`,
uložit stav přes `saveGame` a kliknout na „Pokračovat“. Obrazovka `screen-game`
musí být aktivní, jinak je mapa skrytá. Screenshoty ukládat mimo repozitář.

---

## 3. Architektura (soubory)

| Soubor | Obsah |
|---|---|
| `index.html` | všechny obrazovky (menu s původní rytinou, nová hra, výběr scénáře, hra, mapa, postava, detail osoby, konec) |
| `css/style.css` | celý vzhled (Sir Brante styl, světlý pergamen pro texty, tmavé panely) |
| `js/main.js` | řízení toku hry, kliknutí, klávesy (1–4 volby, Enter, Esc, **M** mapa, **P** postava, **O** obchod), hudba |
| `js/engine.js` | jádro: interpolace textů, aplikace efektů voleb, ekonomika, drift provincií, stárnutí, nástupnictví, krize, ozvěny, přídomky, výnosy, konce |
| `js/state.js` | tvorba nových her pro 3 scénáře, přechody (`ennoblePeasant`, `crownNoble`), ukládání |
| `js/data.js` | zdroje (s názvy podle scénáře), vlastnosti, tituly, rody, provincie, jména |
| `js/court.js` | role a tituly dvora podle scénáře, životopisy, povahy rádců |
| `js/council.js` | rada: rádci doporučují volbu |
| `js/trade.js` | obchod: zboží, trhy, karavany, zakázky (bez DOM) |
| `js/economy.js` | pokladna: kniha příjmů, daně, půjčky, doba (situace) (bez DOM) |
| `js/career.js` | vojevůdci, cesty šlechtice (meč koruny, pán země), korouhve (bez DOM) |
| `js/panels.js` | panel Pokladna a karta Cesta rodu |
| `js/banners.js` | kresba korouhví rodů a koruny |
| `js/map.js` | interaktivní malovaná mapa (SVG nad obrázkem), vrstvy, výnosy, obchodní vrstva, vstup do měst |
| `js/build.js` | stavění: sídla, úrovně, parcely, budovy, stavební hutě, výnosy staveb (bez DOM) |
| `js/town.js` | plán sídla (parcely, kreslené budovy, jmenovky, staveniště) a boční panel stavění; na gruntu i výběh se zvířaty a panel Hospodářství |
| `js/town_scene.js` | scéna kolem parcel: malovaná mapa sídla jako spodní vrstva, roční barva, život (kouř, postavy, ptáci); bez mapy kreslené pozadí (nebe, kopce, silnice, pole, stromy, hradby, voda) |
| `js/town_layouts.js` | `TOWN_LAYOUTS[id]`: kde na malované mapě `assets/towns/<id>.jpg` leží parcely (v pixelech obrázku 1376 × 768, uložené jako zlomky u, v) |
| `js/town_kit.js` | malá sada kreslení (barvy, náhodná čísla podle id, chaloupka, postavička) pro `town.js` a `town_scene.js` |
| `js/town_art.js` | velikost a „pata“ vystřižených budov `assets/buildings/<klíč>.webp` (vzniká skriptem `tools/images/make_cutouts.py`) |
| `js/farm.js` | hospodářství gruntu: obilí, krávy, koně, prasata, místo a výnosy podle staveb, nákup a prodej (bez DOM) |
| `js/ui.js` | vykreslení karty události, výsledků, panelů, konce |
| `js/character.js` | list postavy, Síň předků, detail člena dvora |
| `js/audio.js` | hlavní téma a bitevní hudba s prolínáním, hlasitost |
| `js/events.js` | sestavuje `EVENTS` ze všech souborů níže; základní události Panovníka + klidné období |
| `js/events_more.js` | dalších 55 událostí Panovníka |
| `js/events_noble.js` | 32 událostí Šlechtice |
| `js/houses.js` | velké rody: `state.houses` (síla, vztah, `rel` mezi rody, léno, hrozba vzpoury), roční vývoj `houseYear`, hotovost `houseMuster`, dvojice rodů `pickPair`, akce panelu `houseActions` / `doHouseAction`, opravy starých uložených her `ensureHouses` (bez DOM) |
| `js/heraldry.js` | vlastní erb hráče: model `state.crest` (tvar štítu, dělení, dvě barvy pole, znamení, počet, barva, lem), kreslení SVG (`crestSvgOf`, `crestInnerOf`), náhodný erb podle pravidla kov na barvu, popis erbu česky (`blazon`), `ensureCrest` pro starší uložené hry |
| `js/crest_ui.js` | editor erbu v okně s živým náhledem (`openCrestEditor`) |
| `js/crests.js` | kreslené erby osmi rodů (`crestSvg`, `crestInner`; barvy v `NOBLE_HOUSES[].colors`) |
| `js/events_houses.js` | 17 událostí o rodech mezi sebou, o pěti novějších rodech a o vazalech koruny |
| `js/events_peasant.js` | 32 událostí Sedláka + krize, ozvěny a klidné období sedláka |
| `js/events_career.js` | karty kapitol (erb, koruna), konec povstání (vítězství / porážka), posel z Marek, ozvěny „vyhnaný král“ a „účet z Marek“ |
| `js/realms.js` | sousední království (Východní marky, Severní pustiny, Jižní říše): vládci stárnou a umírají, síla, vztah, dobytí koruny, příjem z cizích korun (bez DOM) |
| `js/empire.js` | říše: záznam držené země (`state.empire.r[klíč]`: místní velmož, jeho ctižádost, nárokovatel, místokrál, rok výnosu), roční dění v říši, tokeny `{emp.*}`, `{elord.*}`, `{lost.*}` a rodové tvary `{X:…}`, `{U:…}`, `{W:…}`, `{Z:…}` (bez DOM) |
| `js/events_empire.js` | 13 událostí říše: roční výnos `risa_sprava`, 10 příběhových, karty `risa_vrchol` a `risa_rozpad` (viz kap. 4) |
| `js/regency.js` | regentství dítěte na trůnu: `state.regency`, volba regenta, roční dění, tokeny `{regent.*}`, `{G:…}` (bez DOM) |
| `js/events_regency.js` | `regentstvi`, `regent_moc`, `plnoletost` |
| `js/events_freedom.js` | cesty z nevolnictví: rok a den, locace, záchrana pána, stará listina, tchán, klášter (16 událostí, viz kap. 4) |
| `js/events_foreign.js` | příběhové linky z cizích zemí (kupec Zénon, nájezd ze severu, Racčí ostrov, náčelník Bjarn, jižní poselstvo a půjčka, boj o cizí trůn) |
| `js/world.js` | mapa světa (SVG na pergamenu, volitelně pod ní malba `assets/map/world_map.jpg`) a její boční panel |
| `js/events_echoes.js` | krize (vyčerpané zdroje) a ozvěny rozhodnutí + tabulka `ECHO_HOOKS` |
| `js/events_court.js` | události podle povah rádců + výchova dědice u šlechtice |
| `js/events_trade.js` | přepadení karavany, piráti, cizí kupec, clo, hlad na severu, vlastní loď |
| `js/talk.js` | rozhovory s dvorem: témata podle role a povahy, hod k%, věrnost, drby (bez DOM) |
| `js/talk_ui.js` | sekce Rozhovor v detailu člena dvora |
| `js/gear.js` | výzbroj: zbraně, zbroj, štít, kůň, obchod (bez DOM) |
| `js/combat.js` | souboj po kolech: nepřátelé, akce, hody k6+, zranění z boje (bez DOM) |
| `js/dice_ui.js` | „stůl“: hod k% u riskantních voleb a souboj po kolech v příběhovém panelu |
| `js/events_bandits.js` | zbojníci: na cestě, noční přepadení, zbojnický hejtman |
| `js/war.js` | válečná tažení: cíle a skladba nepřítele, sbor v poli, zásoby, morálka, postup, konec tažení, tributy (bez DOM) |
| `js/troops.js` | typy vojáků (kopiníci, lučištníci, jízda, stroje, žoldnéři), `state.troops`, `syncTroops`, verbování a fronta výcviku, údržba podle typů, posádky provincií (bez DOM) |
| `js/battle.js` | bitva se sloty: rozestavení, protiklady, záloha, ztráty po typech, vyprávění, `autoDeploy`, zpravodajství o nepříteli (bez DOM) |
| `js/war_ui.js` | stránky vojska v panelu Válka (záložky Tažení / Vojsko / Posádky): sbor, verbování, posádky; HTML a kliknutí |
| `js/battle_ui.js` | obrazovka rozestavení před bitvou a výsledek (v příběhovém panelu, bez drag&dropu) |
| `js/events_war.js` | 9 událostí v poli (bitva, obléhání, přepadení, úplavice, dezertéři, mír, hlad, hrdina, zvěd) + triumf a porážka |
| `js/ambitions.js` | ambice: cíle vládce s termínem, postup, odměna, nesplnění (bez DOM) |
| `js/events_ambition.js` | událost „Čeho chceš dosáhnout“ (nabídka tří ambicí, `free: true`) |
| `js/achievements.js` | Síň slávy: 28 úspěchů napříč všemi hrami (localStorage) |
| `js/fame.js` | lišta ambice nad příběhem, obrazovka Síň slávy, úspěchy na konci kroniky, oznámení |
| `js/injuries.js` | zranění vládce: druhy, postihy, hojení, zánět, náhrady, přídomky podle zranění (bez DOM) |
| `js/events_injury.js` | ranhojič, řemeslník s náhradou (dřevěná noha, železná ruka, páska), posměch u dvora |
| `js/privileges.js` | privilegia a úřady: katalog `PRIVILEGES`, udělení a ztráta, sezónní dávky a povinnosti, tokeny (bez DOM) |
| `js/events_privileges.js` | 17 událostí k privilegiím: nabídky, život s nimi, ozvěny a odebrání |
| `js/events_build.js` | 16 událostí kolem staveb (požár, nákaza, cech, žold, nájezd, městská práva, poutníci… a 4 pro grunt) |
| `docs/gemini-prompts.md` | objednávkový list obrázků (prompty, stav, dávkový prompt) |
| `docs/udalosti.md` | čitelný přehled všech událostí a voleb |
| `tools/sim/` | simulace (viz výše); `free.mjs` vyřeší událost „navíc“ (nabídku ambice) stejně jako hra |
| `tools/images/process_batch.py` | zpracování dávky obrázků (detekce a oprava tmavého pruhu, ořez a změna velikosti) |

**Celkem:** ~10 500 řádků JS, 205 událostí (95 Panovník, 39 Šlechtic, 41 Sedlák,
30 pro více scénářů — z toho 12 o stavbách a 3 o zraněních).

### Formát události (zkráceně)

```js
{
  id: 's_drab', scenario: 'sedlak',          // nebo scenarios: ['panovnik', 'slechtic', 'sedlak']
  cooldown: 10, minTurn: 3, seasons: [1, 2], weight: 1, oneTime: false,
  requires: (s) => ..., target: (s) => provinceId | houseId | role,   // cíl → {province.name}, {house.*}, {target.*}
  forced: true,      // nikdy se nelosuje, jen přes state.pendingEvent / ozvěny
  image: 'assets/events/xyz.jpg',                                     // záložní obrázek
  title, text,
  choices: [{
    label, hintType: 'resource'|'trait', hintKey,
    requires,                                  // volba se skryje, když neplatí
    effects: { gold: -5 },                     // zdroje
    // NEBO hod kostkou:
    isRoll: true, baseChance, traitKey, traitScale, resourceKey, resourceScale, chanceBonus: (s) => ...,
    onSuccess: { ...větev }, onFailure: { ...větev },
    chronicle: 'text do kroniky',
  }],
}
```

**Efekty větve** (zpracovává `applyBranch` v `engine.js`): `effects`,
`provinceEffects`, `courtEffects`, `replaceCourt`, `houseEffects`, `noble`
(spiknutí, tajemství), `setTier`, `newKing`, `endGame`, `hiddenEffects`
(příznaky), `traitGain`, `heirTraits`, `echo` (naplánuje ozvěnu), `music: 'battle'`,
obchodní `trade`, `tradeOffer`, `tradeMod`, `tradeStock`.

**Textové tokeny:** `{ruler.name}`, `{heir.name}`, `{chancellor.Title}`,
`{province.name}`, `{target.*}`, `{house.*}`, `{king.*}`, `{lord.*}`, `{village}`, `{target.Role}` (role velkým písmenem na začátku věty),
`{cargo.*}` a rodové tvary `{R:muž|žena}` (vládce), `{H:…}` (hlava rodu),
`{T:…}` (cíl), `{D:…}` (dědic), `{L:…}` (pán), `{M:…}` (manžel/ka).
Cizí vládci: `{realm.east}` („král Ctibor“), `{realm.east.Ruler}` (totéž na začátku věty), `{realm.east.name}`,
`{realm.east.title}`/`{realm.east.Title}`, `{realm.east.claimant}` (nápadník trůnu) a rodové tvary `{E:…}` (Marky), `{N:…}` (Pustiny), `{S:…}` (Říše).

---

## 4. Co se v konverzaci udělalo (chronologicky)

### Základ a vzhled
- Hra přestavěná do stylu Sir Brante (malířské scény, pergamen, ikony, krok výsledku, klávesové ovládání). **Hlavní menu zůstává původní rytina.**
- **Interaktivní mapa**: malovaná mapa s klikacími provinciemi, místy a cestami, přibližování a posun, vrstvy (věrnost, nepokoje, posádky, cesty).
- **Postava** (avatar, vlastnosti a jejich vliv na vládu, postavení, rodina, předkové) a **detail člena dvora** (životopis, věrnost, rozhodnutí, která ho ovlivnila).
- **Hudba**: hlavní téma hraje celou hru, bitevní hudba při bojích a válkách; ovladač hlasitosti a ztlumení. V menu nejsou vidět červené zvýrazněné oblasti.
- **Skryté důsledky**: hráč nevidí, co volba přinese ani jakou vlastnost zvýší; vidí jen šanci u hodů.

### Obsah a obrázky
- Další dávky událostí (celkem 82 u Panovníka), opravy (nekonečná klidná období, opakující se „Dědic dospěl“, rodové tvary titulů).
- Prompty pro obrázky v `docs/gemini-prompts.md`, **dávkové** a samostatné (pro AI bez přístupu k repozitáři).
- Zapracování desítek zipů s obrázky, včetně těch se špatnými názvy (třídění podle obsahu) a oprav „vloženého tmavého pruhu“.

### Scénář Šlechtic
- Přízeň krále, tři soupeřící rody (Bílá Brána, Rudí, Sokolové), válečná povinnost, intriky a spiknutí, smrt krále a boj o trůn, převrat, panel Rody, vlastnictví provincií na mapě, konce korunovace, poprava, vyhnanství.
- Později rozšířeno na **osm rodů** (viz „Velké rody a vazalové“ níže).

### Revize mechanik (první kolo)
- **Krize:** když dojde zlato, jídlo, vojsko, víra, prestiž, legitimita nebo přízeň, přijde vynucená krizová událost (štítek „Krize“).
- **Ozvěny rozhodnutí:** 17 (+2 u sedláka) dřívějších voleb se po letech vrátí jako vlastní událost se štítkem „Ozvěna“ a rokem původní volby. Přidávají se jedním řádkem v `ECHO_HOOKS`.
- **Přídomky a Síň předků:** podle průběhu vlády dostane vládce přídomek (Udatný, Moudrá, Krutý, Tichý…), předci se zobrazují se třemi nejvýznamnějšími rozhodnutími.

### Revize mechanik (druhé kolo)
- **Dědic zdědí výchovu:** dědic má vlastní vlastnosti, výchova je mění a s nimi převezme vládu.
- **Rada:** u události doporučí volbu až dva rádci podle oboru, vlastního zájmu a povahy; nevěrní mohou radit špatně.
- **Výnosy:** jednou za rok na mapě výnos pro vlastní provincii (sedlák: práce na gruntu).
- **Povahy rádců:** oddaný, ctižádostivý, chamtivý, schopný, opatrný, odvážný, zbožný; roční efekty, bonusy k šancím, 4 události.
- **Scénář Sedlák** (viz tabulka v kap. 1): ekonomika gruntu s robotou a dávkami pánovi, rychtář/kovář/krčmář místo dvora, záložka Rodina, 32 událostí, 3 krize, 2 ozvěny, konce Erb a tvrz, Vyhnání z gruntu, Zpustlý grunt.

### Obchod
- Provincie vyrábějí zboží do skladu (obilí, železo, kožešiny, sůl a ryby, sukno; víno jen dovozem).
- Trh v Brodu (prodej hned), karavany a lodě do Východních marek, Jižní říše a Severních pustin, dodávky na královský dvůr (šlechtic) a panský dvůr (sedlák).
- Ceny se mění, cesty trvají 1–3 období a hrozí přepadení (události s výkupným/bojem/odepsáním), doprovod snižuje riziko.
- Zakázky s termínem; královské a panské jsou závazné (nesplnění stojí přízeň).
- Obchodní vrstva mapy (cesty, trhy, pohybující se karavany), záložka **Obchod**, klávesa **O**, zprávy z cest u události.
- **Lišta povinných zakázek** (`contract_bar.js`, `#contract-bar` v horní liště, kreslí se v `refreshAllPanels`): každá povinná zakázka pána/koruny (`obligation: true`) je karta s dárcem, nákladem, ukazatelem skladu (zelený, když zboží stačí), počtem období do termínu a datem („do podzimu roku 4“) a tenkým časovým proužkem; barva podle naléhavosti (`contractStatus().urgency`: klid, od 2 období jantarová, od 1 období červená a pulzuje). Klik na kartu otevře mapu v obchodní vrstvě na trhu zadavatele, **Splnit** (`fulfillContract`) pošle přesný náklad (doprovod jen když ho hráč naposledy zvolil nebo je cesta nebezpečná), „koupit“ otevře Brod. Bez povinných zakázek je lišta skrytá (třída `has-contract-bar` na `body` posouvá toasty). Šipka u nadpisu („Povinné zakázky“, `data-ctb-toggle`) lištu sbalí na jeden řádek s nejbližším termínem (červeně, když je nějaká zakázka na posledním období); volba se pamatuje v `localStorage` (`insanityKingdom.contractBarFolded`). Poslední období před termínem přijde zpráva i toast (`takeTradeAlerts`), propadlá zakázka vypíše, co se ztratilo (přízeň −3 a odměna).
- **Obchod v mapě:** trendy cen (↑ ↓ → a % proti základní ceně, `trendOf`), nejlepší trh pro každé zboží ve skladu a tlačítko „Prodat za nejlepší cenu“ (v Brodu prodá hned, jinde předvyplní karavanu), „Prodat vše“ (v Brodu, zboží slíbené povinným zakázkám zůstane), sloupec Zisk (nákup v Brodu a prodej tady), odhad zisku karavany i s rizikem (`planEstimate`), zapamatovaná poslední volba (`t.last`), řádek co trh chce, zakázky řazené povinné nahoře a pak podle termínu. Sklad má strop 20 vozů; budovy **Skladiště** (+6, města) a **Kolna na vozy** (+4, grunt) ho zvedají (`maxStock`, nejvýš +18). Víno se v Brodu vykupuje jen za 1, aby nákup v Jižní říši a hned prodej nebyl nekonečný zisk; východní železo a jižní kožešiny platí o 1 víc.

### Stavění ve městech a vsích
- Klik na město/ves na mapě otevře **plán sídla** s parcelami; klik na volnou parcelu nabídne stavby, klik na stavbu ukáže detail (strhnout, zastavit stavbu).
- 9 sídel (`SETTLEMENTS` v `build.js`): Vlčí Úděl, Brod, Přístav Mark, Klášter na útesu, Železná Huť, Sokolov a nové vsi Lipnice, Dubovice, Zářečí. Sedlák místo Lipnice staví na **vlastním gruntu** (`towns.grunt`).
- Úrovně Osada → Ves → Městys → Město → Královské město (klášter a grunt mají vlastní názvy), každá otevírá víc parcel; povýšení stojí zlato, čas a hotové stavby (Město potřebuje hradby, Královské město katedrálu, Statek svobodný stav).
- 16 budov království (3 jen pro přístav, důl a myslivce) a 11 staveb gruntu. Účinky: `income` (každé období), `yearly` (na jaře), `drift` (klid a věrnost kraje, strop 8/6), `stock` (zboží do skladu), `onBuild`/`onProv` (jednou).
- Jen jedna stavba v sídle naráz a omezený počet **stavebních hutí** v celé zemi (Panovník 2, Šlechtic a Sedlák 1).
- Stavět jde jen ve vlastních krajích (šlechtic jen na svém panství, po korunovaci všude). Cizí sídla jde prohlížet.
- Stavby, které stojí od začátku (`base: true`), nic navíc nedávají — jsou započtené v původní ekonomice, aby se nezměnilo vyvážení.
- Ukládá se do `state.towns`; staré uložené hry si sídla vytvoří samy.
- **Události o stavbách** (`events_build.js`): cílí na konkrétní sídlo (`target` vrací `'town:<id>'`, v textu `{town.loc}` = „v Brodu“, `{town.Loc}`, `{town.name}`). Větev může mít `town: { destroy: 'random' | '<klíč>', start: '<klíč>', hurry: n, levelUp: true, at: '<id>' }`. Stavby tak mají i rizika: požár nebo nájezd může stavbu zničit, hradby nájezd odrazí, špitál zastaví nákazu, mistr stavitel přidá stavební huť (`flags.mistr_stavitel`).
- Stará událost „Katedrála“ teď při plném financování opravdu začne stavět katedrálu ve Vlčím Údělu; po dostavbě přijde „Svěcení katedrály“.
- Obrázky budov a sídel jsou volitelné (prompty v `docs/gemini-prompts.md`, sekce 16); po dodání je zapnout v `BUILDING_ART` / `TOWN_ART` v `js/town.js`.

### Zranění vládce
- `state.ruler.injuries = [{ key, since, healsAt?, treated?, aided? }]`; definice v `INJURIES` (`js/injuries.js`).
- Dočasná: pohmožděniny (1–2 období), zlomená ruka (3–5), hluboká rána (4–6, 4 % za období, že se zanítí a vládce zemře, dokud není ošetřená).
- Trvalá: chromá noha, zohyzděná tvář, ztracené oko, ztracená ruka, ztracená noha. Náhrada (páska, železná ruka, dřevěná noha) postih zmírní.
- Postihy: nižší **efektivní vlastnosti** (`effectiveTraits` — hody, roční vliv vlastností, přídomky; základ zůstává a dědic ho dědí), horší šance v boji (`army`), u sedláka méně zásob (`work`), kratší život (`deathRisk`), jednorázová ztráta prestiže.
- Vznik: větev události `injury: '<klíč>' | 'random' | { pool, chance }` (rvačka, atentát, turnaj, hon, souboj, první linie, vlk, roj) a obecně 30 % po každém neúspěšném hodu na sílu (`noInjury: true` to vypne, např. u „síly“ ve smyslu tvrdosti při jednání).
- Větve `heal`, `treat`, `worsen`, `aid` léčí, ošetřují, zhoršují a dávají náhradu.
- Zranění se ukazují na plaketě (červeně snížené vlastnosti, „bez nohy“), v listu postavy (sekce Zranění) a v Síni předků; trvalé zranění může dát přídomek (Jednooký, Chromá…).

### Kostky a souboje
- **Každá riskantní volba se hází k% (1–100)** jako v Dračím doupěti: `rollParts` (`engine.js`) rozloží šanci na **cílové číslo** (obtížnost pro průměrného vládce) a **modifikátory k hodu**: vlastnost od průměru 5 (Síla 7 při `traitScale` 0,05 = +10), zdroj od 50, zranění, schopný rádce (+6), okolnosti (`chanceBonus`, popisek `bonusLabel`). Hod + modifikátory ≥ cíl = úspěch, 96–100 vždy úspěch, 1–5 vždy neúspěch. Pravděpodobnost je přesně stejná jako dřív (`computeSuccessChance` = `rollParts().chance`), vyvážení se nemění.
- Hráč klikne na volbu → panel s cílem, modifikátory a tlačítkem **Hodit kostkou** (Enter) → animace dvou k10 → verdikt → Pokračovat. `resolveChoice(state, event, i, { success })` přijme výsledek ze stolu; bez něj hází engine sám (simulace).
- **Souboj** (`combat: '<nepřítel>'` u volby s `isRoll`): po kolech, hody **k6+** (šestka se hází znovu a přičítá). Útok = k6+ + ÚČ proti k6+ + OČ, zásah bere rozdíl + zbraň. Vládce: životy 8 + Síla, ÚČ = Síla/2, OČ = (Síla + Trpělivost)/4 (+1 zbroj u pána), zbraň +2 (sedlák +1). Akce: Útok, Silný úder (ÚČ −1, rána +3), Kryt (OČ +3, příští útok +1), Zastrašit (výřečnost proti odvaze), Lest (inteligence: nepříteli OČ −2, útok +2), Útěk (trpělivost). Klávesy 1–6, Enter.
- Nepřátelé (`ENEMIES`): rváči, zbojníci, zbojnický hejtman, najatý vrah, vlčí smečka, vlk, turnajový rytíř, šlechtic s mečem, dráb s pacholky, soused Hrubý. Těžký zásah (5+) může zranit, prohraný boj zraní vždy (u rváčů jen modřiny). Zranění z boje nahrazují `injury` větve.
- Souboje jsou u: rvačka v krčmě, atentát, turnaj, vlčí hon, souboj s autorem písně, Sedlák: dráb, vlk, Hrubý, a v nových událostech se zbojníky. Průměrný vládce (vše 5) vyhraje se zbojníky ~75 %, s hejtmanem ~45–50 %, sedlák se zbojníky ~55 %; silná postava (Síla 8) vyhrává výrazně častěji.
- Simulace souboje nehrají, berou šanci z `baseChance` a `traitKey` volby (proto je volba se soubojem i dál `isRoll`).

### Rozhovory s dvorem
- V detailu člena dvora (Dvůr → klik na osobu) je sekce **Rozhovor**: s každým jednou za období (`c.talkTurn`).
- Témata (`TOPICS` v `talk.js`): zeptat se, jak se má (výřečnost), požádat o radu (inteligence, 1× ročně, rádce přinese zdroj podle oboru), pochválit (věrnost +5, ctižádostiví ostatní žárlí), dar (5 zlata / 2 groše, chamtivý ocení víc), výtka (síla, riskantní). Podle povahy: modlitba (zbožný), učit se (schopný → +1 vlastnost vládci, 1× ročně), slib moci (ctižádostivý, jen jednou), boje (odvážný), rizika (opatrný), svěřit se (oddaný). Rodina: učit dědice (zvedne nejslabší vlastnost, 1× ročně), večer s manželem/kou. Špehmistr/krčmář: drby (kdo je nejméně věrný, který rod škodí).
- Riskantní témata jdou přes stejný hod k% jako volby (`topicRollChoice` → `rollParts`); věrnost pod 40 dá −10, nad 70 +5. Výsledek se zapíše do historie osoby.

### Výzbroj a družina
- `state.gear` (`gear.js`): pán začíná s mečem a kroužkovou košilí, sedlák s cepem. V listu postavy (P) sekce **Výzbroj** s obchodem: dlouhý meč (ÚČ +1), válečná sekera (zbraň +3), mistrovský meč, plátová zbroj (+4 životy, útěk −2), štít (OČ +1), jezdecký kůň, válečný oř (+4 k hodům na sílu a vojsko, ukazuje se v rozpisu hodu). Sedlák u kováře: sekera, kabátec, štít, kůň.
- Kompletní výzbroj pána (~60 zlata) zvedne šanci proti hejtmanovi z ~43 % na ~83 %, tedy zhruba jako +3 Síla.
- **Družina:** v boji proti tlupě (ne v souboji muže proti muži: turnaj, souboj, hejtman, vrah, Hrubý) jde s vládcem maršál (u Sedláka kovář), pokud má věrnost aspoň 50. Útočí každé kolo (ÚČ 2, schopný 3). Nevěrný se drží stranou. Proti zbojníkům zvedne šanci ~73 → ~86 %.

### Válečná tažení
- Záložka **Válka** (klávesa **V**, vrstva mapy „Válka“) u Panovníka a Šlechtice; Sedlák války nevede.
- Cíle (`warTargets`): Východní marky (síla 1,3, tribut 3 zlata/období na 6 let), Severní pustiny (0,9, zima, kožešiny a malý tribut), Jižní říše (1,6, nájezd po moři, kořist), **znovudobytí ztraceného kraje** (bez něj nepřijde zlatý věk) a u Šlechtice **soukromá válka** proti rodu, který není spojenec ani příbuzný (kořist, rod oslabí, král se mračí).
- Hráč sestaví **sbor**: kolik kterého typu vytáhne (kroky podle dávky typu, předvolby Oddíl 15 / Vojsko 25 / Celá hotovost 40 plní kroky sami; zbytek zůstane doma, doma musí zůstat aspoň 8 a muži v posádkách do pole nemohou) a zvolí velitele: vládce osobně (morálka +, šance +8 %, riziko zranění, doma chybí: stabilita −1 každé 2. období), nebo maršál. `startWar(state, key, sbor | 'small'|'medium'|'large', leader)` bere i název velikosti (sim_career.mjs).
- `state.war`: pochod 1–2 období, pak v poli každé období +6 % postupu (u pevností +1,5 za obléhací stroj, nejvýš +8) a jedna válečná událost (`state.pendingEvent`), větve `war: { progress, morale, power, won, wound, end, scout }`. `war.troops` = sbor po typech, `war.power` je vždy jeho součet. Vojsko jí `ceil((muži − žoldnéři)/8)` jídla za období; žoldnéři v poli berou 0,3 zlata za muže, bez zlata 35 % zběhne; dlouhá válka a zima berou morálku.
- Konec: 100 % postupu = vítězství (událost `w_triumf`), morálka 0 nebo ≤ 2 muži = porážka (`w_porazka`), mír z události, nebo odvolání (prestiž −3). Mezi taženími 8 období odpočinku.
- Šance (`warBonus`, `oddsLabel`): sbor proti skutečné skladbě nepřítele (`battle.js scoreAgainst`), morálka, velitel. Menší oddíl než nepřítel prohrává téměř jistě (bitva je „téměř deterministická“), vyrovnané síly s rozumným rozestavením asi 65–75 %.
- Simulace botů tažení nezačínají (kromě povstání v `sim_career.mjs`), takže vyvážení bez války je beze změny. Bot, který válčí pořád a volí náhodně, ale Panovníka vyčerpá (kolapsy ~60 %).

#### Vojsko podle typů (`troops.js`)
- `state.resources.army` zůstává jediným číslem, které znají události a ekonomika; `state.troops = { spear, archer, horse, siege, merc }` je jeho rozpis a **vždy platí army == součet troops**. `syncTroops(state)` to vynutí po každé změně (konec `applyBranch`, `resolveChoice`, konec `advanceTurn`, mapa): nárůst z událostí přijde jako levy (kopiníci 4 : lučištníci 1), úbytek se bere poměrně, nejdřív z volných mužů (posádky až naposled). Starý stav bez `troops` se líně rozdělí 60/25/15 %; Sedlák `troops` nemá (jeho „vojsko“ je čeleď), při povýšení se smaže.
- Typy (`TROOPS`): kopiníci (6 zlata za 5, 1 období výcviku), lučištníci (9 za 5, 1), jízda a rytíři (10 zlata + 1 železo za 2, 2 období; potřebuje železo ze skladu obchodu `state.trade.stock.iron`), obléhací stroje (18 zlata + 2 železa za kus, 2 období; k ničemu v poli), žoldnéři (12 zlata za 5, hned; žold zlatem každé období, bez zlata 35 % odejde). Ikony `TROOP_ICONS` v `icons.js`.
- Fronta výcviku `state.recruitQueue = [{ type, n, ready }]`, hotové jednotky přidá `processTroops` na začátku `advanceTurn`; zrušení vrátí půl zlata. **Limit** `recruitCap` = 30 + 20 × vlastní kraje + 10 × kasárna + 4 × kovárna (nejvýš 250), počítá se doma + v poli + ve výcviku. „Zbrojnice“ ve hře není, její roli mají kasárna a kovárna. Propuštění `disband` jen u volných mužů.
- **Údržba** (`armyUpkeep`): místo `army / 14` (král `/ 15`) vážený součet podle typů (kopiníci 0,95 · lučištníci 1,0 · jízda 1,5 · stroje 1,5 · žoldnéři 4,5; jídlo 1,0 / 1,0 / 1,25 / 0,5 / 0). Výchozí skladba 60/25/15 má váhu ~1,04 a levy z událostí (kopiníci 4 : lučištníci 1) ~0,96, takže ekonomika zůstala v původním pásmu.
- **Posádky:** `province.troops = { spear, archer, horse, merc }`. Posádka (váha: kopiník 1, lučištník 0,8, žoldnéř 1,2, jízda 0,6) snižuje cílové nepokoje až o 12 a zvyšuje cílovou věrnost až o 5 (`garrisonDrift` v `driftProvinces`); v `applyProvinceEffects` od síly 8 zabrání ztrátě kraje s šancí `síla / 40` (nejvýš 70 %, posádka přijde o 15 % mužů), od síly 4 zmírní škodlivé posuny (nepokoje nahoru, věrnost a bohatství dolů) nejvýš o polovinu. Správa v záložce Posádky a v panelu kraje (tlačítko „Spravovat posádku“).

#### Bitva s rozestavením (`battle.js`)
- Události s volbou `deploy: 'field' | 'siege' | 'ambush'` (`w_bitva`, `w_obleh`, nová `w_prepad`; `stance: 'flank'` u obchvatu) otevřou obrazovku rozestavení (`battle_ui.js`): sloty levé křídlo / střed / pravé křídlo / záloha, u obléhání hradby / brána / průlom / záloha, steppery (krok 1/5/10), „Automaticky“, „Všichni do zálohy“. Nerozdělení jdou do zálohy, ta dorazí tam, kde je nejhůř. Výsledek jde do `resolveChoice` jako `decided = { success, battle }`; větve události (`onSuccess`/`onFailure`) zůstávají jen pro záložní cestu bez vojska v poli, radu a boty, jejich `war` se u odehrané bitvy **přeskočí** a použije se výsledek (`applyBattleResult`: ztráty po typech, postup, morálka, zranění velitele).
- Pravidla: v každém slotu moc = muži × síla typu × protiklady (kopiníci > jízda > lučištníci > kopiníci; žoldnéři neutrální) × místo (jízda na křídle ×1,2, ve středu ×0,85; lučištníci za kopiníky až ×1,3 a menší ztráty) × terén cíle × domácí půda. Skóre S = půl součtu sil + půl průměru slotů, prolomený slot −0,05, k tomu morálka, velitel (vládce osobně, schopný maršál, síla), hlad a náhoda (sd ≈ 0,11). Stupně: rozhodující vítězství / vítězství / nerozhodně / porážka / rozprášeni. Ztráty po slotech podle tlaku a protikladů. Vyprávění 3–5 vět s rodovými tokeny `{R:…|…}` / `{V:…|…}` (velitel).
- **Zpravodajství:** přesná skladba nepřítele, když má schopný maršál nebo špeh, po `war.scouted` (zvěd `w_zved` zaplacený), po první bitvě tažení nebo u bystrého velitele; jinak jen odhad („převážně jízda“, „asi 25–40 mužů“) a počty ±30 %. `autoDeploy(state, battle)` rozestaví podle toho, co hráč ví; boti a události bez zásahu hráče používají `autoFight` (výchozí rozestavení = automatické).
- Skladba nepřátel (`WAR_TARGETS`, `warTargets`): `army` (váhy), `style` (jak stojí v řadě), `terrain`, `def`, `fort`: východní marky těžká jízda na křídlech, sever pěchota a luky v lese, jih posádky a lučištníci na pobřeží, kraje a koruna smíšeně (koruna i s žoldnéři), rod podle `troops` a `muster` v záznamu `NOBLE_HOUSES` (nepovinné; družiny spojenců při povstání taky, `allyRetinue`). Počet mužů nepřítele `enemyMen` = `25 × síla × 1,125 / průměrná síla skladby`, takže výchozí sbor 25 mužů je pořád vyrovnaný soupeř síly 1,0.

### Ambice a Síň slávy
- **Ambice** (`ambitions.js`): zhruba jednou za 1–2 roky (pokud žádná neběží) přijde událost `ambice` se třemi cíli podle scénáře (19 ambicí: stavby, povýšení sídla, pokladna, bitvy, víra, prestiž, klid v krajích, obchod, výchova dědice, legitimita, královská přízeň, spojenectví, a 8 selských). Druh `gain` (přírůstek od začátku), `reach` (dosáhnout), `below` (nejvýš). Splnění: odměna (větev události) + bod vlastnosti; nesplnění v termínu: prestiž −2 (sedlák −1). Nový vládce začíná bez ambice.
- Událost s `free: true` nezabírá období: po ní hned přijde běžná událost téhož období (`nextEventSameSeason` v `main.js`). Jinak by nabídka ubírala události a měnila vyvážení.
- **Statistiky** `state.stats` (`bumpStat` v `data.js`): `built`, `upgrades`, `battlesWon`, `delivered`, `tradeGold`, `injuries`, `scars`, `crises`, `ambitionsDone`; `state.origin` = scénář, kterým kronika začala.
- **Síň slávy** (`achievements.js`): úspěchy se kontrolují po každé volbě a období, ukládají se do `localStorage` (`insanityKingdom.achievements`) a platí pro všechny hry. Obrazovka `screen-hall` (z Možností a z konce kroniky), 3 skryté „temné“ úspěchy.
- Rady pro začátečníky byly na přání uživatele odstraněny — nepřidávat je znovu.

### Obrázky pro Sedláka
- Zapracováno 31 obrázků: 8 portrétů sedláka, 10 portrétů rodiny a vsi, 3 konce, 10 scén.

---

### Jedna kariéra, povstání a další království (session `claude/kind-lamport-19swo3`)
- **Výběr scénáře zrušen.** Nová hra: jméno, muž/žena, jméno rodu → rovnou sedlák v Lipnici. `createNewGame(…, scenario)` přijímá stupeň jen kvůli simulacím a testům.
- **Povýšení uvnitř hry:** `promote(state, 'ennobled' | 'crowned')` (`state.js`). Volá ho `resolveChoice` až po zápisu kroniky volby (`state.pendingPromotion`), takže kronika jde ve správném pořadí. Při erbu: noví rádci místo sousedů z Lipnice, grunt se prodá, lichvář si vybere dluh, panské zakázky a karavany zmizí (zboží zpět do skladu), rodina si nechá selské životopisy (`c.bio`). Při koruně: starý král odchází (`state.formerKing`), staří služebníci nad 60 let odcházejí na odpočinek, dospělý dědic už „nedovrší 16 let“. Při obou: ambice skončí, karta kapitoly jde jako první a ostatní vynucené události čekají ve frontě `state.eventQueue` (`queueEvent` v `engine.js`).
- **Povstání proti koruně** (`war.js` `rebellionTarget`): cíl tažení `crown` pro významného šlechtice (tier 4), dokud žije král. Síla královského vojska 1,7 × 25 mužů, slabší o spojence (−0,22 za rod, a jejich družiny po 6 mužích jdou s tebou), nárok ≥ 40, spiknutí ≥ 2 a cizí pomoc (`flags.cizi_podpora` z události `n_cizi_posel`). Během vzpoury `flags.rebellion`: přízeň 0 bez vyhnanství, královské události (`ROYAL_EVENTS`) a zakázky dvora se nelosují. Výhra → `w_povstani_vitezstvi` (osud krále: klášter / poprava / vyhnanství s ozvěnou `ozvena_vyhnany_kral`) → koruna. Porážka nebo odvolání → `w_povstani_porazka` (milost, obrana tvrze, útěk). Mír z `w_mir` → přízeň 20. Test: bez spojenců ~38 % koruna, se 2 spojenci ~61 %.
- **Mocný šlechtic:** vyhraná soukromá válka proti rodu s mocí ≤ 30 mu vezme sídlo (kraj přejde na hráče, `stats.seized`).
- **Další království** (`realms.js`): `state.realms.{east,north,south}` s vládcem, silou a vztahem. Vládci stárnou a umírají (zprávy z ciziny), síla se obnovuje. Králova výhra proti zemi jí vezme 25 síly (tribut jako dřív); když tím klesne na 25 a méně, **koruna padne** a hráč ji nosí taky (+3 / +1 zlata za období). Dvě cizí koruny = **císař** (tier 6). Nespokojená dobytá země se může vzbouřit a odtrhnout. Jižní říši dobýt nejde. Větev události může měnit vztah: `realm: { east: { attitude, power } }`. Tokeny `{realm.east}` („král Ctibor“), `{realm.east.name}`.
- **Mapa světa:** tlačítko „Svět“ v hlavičce mapy (`world.js`); pod hranicemi je malba `assets/map/world_map.jpg` (2000 × 1342, hranice obtažené podle ní, funkce `P` přepočítává na 1264 × 848), bez ní se kreslí SVG. Klik na zemi → panel s vládcem, silou, vztahem a tlačítkem „Připravit tažení“. Vlčí Úděl vrací na mapu království.
- **Tokeny rodu panovníka:** `{king.title}`/`{king.Title}` (král/královna), `{K:…|…}` (podle krále), `{F:…|…}` a `{formerKing.name}` (sesazený), `{house.gen}` (2. pád rodu: „z rodu pánů z Bílé Brány“). Názvy událostí se teď taky interpolují.
- **Opravy návazností** (audit): sňatek dědice jen jeden napříč stupni (`flags.heir_married`), noví králové mívají dědice, smrt vzdáleného krále nemění přízeň pána, rádci mimo královský dvůr v 66+ letech umírají a jsou nahrazeni, nová domácnost po nástupnictví odpovídá věku vládce, nevolník nedostává události o zahraničním obchodu.
- **Začátek za sedláka:** grunt bez roční „práce na gruntu“ (výnos z mapy) chátrá; kdo ji neobjevil, krachoval (rozumný hráč 23 %). Když hráč do podzimu nic nenaplánuje, přijde po žních volná událost `s_prace_na_gruntu` (`events_farm.js`) se stejnými možnostmi; větev `decree: '<klíč>'` zadá práci stejně jako mapa (`issueDecree`). Kdo mapu používá, ji neuvidí. Simulace mají „rozumného hráče“ `tools/sim/smart.mjs` (váží účinky voleb podle toho, čeho je málo; parametr = podíl náhodných voleb). Pozor: čistě náhodný bot s touto událostí vychází hůř, protože v ní volí naslepo místo rozumné práce z mapy — to je vlastnost bota, ne hry.
- **Druhé kolo (podle design review agenta):**
  - *Boj o trůn* (`events_throne.js`, `engine.js processThroneArc`): 6 let po dosažení významného šlechtice (nebo když je králi 60) král padne na honu → regentská rada (místo regenta = nárok +15) → spor o nástupnictví → do 4–7 období rozhodnutí o trůnu v `n_smrt_krale`. Nový král spouští odpočet znovu (`state.throneReset`). Během války se linka nehýbe.
  - *Zlatý věk* už kroniku sám neukončí: událost `zlaty_vek` nabídne konec ve slávě, ambici „Říše“ (`cisarstvi`) nebo vládu dál (znovu nejdřív za 10 let).
  - *Karty kapitol* i pro svobodu (`kapitola_svoboda`), velmože (`kapitola_velmoz`) a císaře (`kapitola_cisar`); `TIER_CHAPTERS` v `engine.js`, `state.milestones.tierN`.
  - *Grunt:* práce „Najmout čeledíny“ (`hire`), klučení stojí 1 čeledína, čeledník od úrovně 2, hlad −3 grunt za období místo −5, první zpustnutí = chalupa na kraji vsi (`s_chalupa`, `flags.chalupa`), hladová krize nabízí nákup obilí, ambice „Ruce k práci“ = +8 čeledi.
  - *Převrat:* první nezdar `n_prevrat` = útěk tajnou chodbou (`flags.prevrat_selhal`), až druhý = poprava.
  - *Prolog* (`events_prologue.js`): tři volné karty před první sezónou (původ: fara / pytlák / kovář / krčma → `traits: {…}` posune víc vlastností a později přijde jedna vlastní událost; první zima; hold pánovi). *Povaha pána* `LORD_NATURES` (chamtivý / spravedlivý / krutý) mění podzimní dávky a jak rychle pán zapomíná; token `{lord.nature}`, `{lord.natureText}`.
  - *Nové události* (`events_stages.js`): 8 + 2 ozvěny pro svobodníka (`f_*`), 8 + 4 ozvěny pro významného šlechtice (`v_*`).
  - *Popisky voleb* se interpolují (rodové tvary fungují i v nich).
  - *Rozumný hráč* v simulacích: `tools/sim/smart.mjs`, `SMART=0.4 node tools/sim/sim_career.mjs`.
- **Láska, svatba a děti** (`family.js`, `events_family.js`, témata v `talk.js`): nová kronika začíná svobodně a bez dědice (manžel/ka a dědic jsou zástupné objekty s `none: true, alive: false`; v Dvoře se nezobrazují). V listu postavy → Rodina jsou tři nápadnice / nápadníci (`state.suitors`, podle stupně: mlynářova dcera, dcera rytíře, cizí princezna…; dcera rodu = spojenectví, princezna = vztah s říší, věno do zdrojů). Klik → *Námluvy*: dát se do řeči, dárek, tanec (1× ročně), svést (od náklonnosti 35), požádat o ruku (od 55; úspěch = `marry`). S manželem/kou téma *Toužit spolu po dítěti* (šance podle věku matky, do 42 let, max. 5 dětí) → `state.pregnancy` → za 3 období událost `narozeni`. Dítě je dědic, pokud žádný není, jinak `state.children`; když dědic zemře, nastoupí nejstarší z dětí (`nextHeir`). Kdo nemluví: příroda občas dá dítě sama, od 26 let přijde dohazovač (`f_dohazovac`), od 38 let bez dědice schovanec (`f_schovanec`). Bot bez rozhovorů: svatba ~28 let, dědic ~33 let, vymření rodu ~3 %. Role v rozhovorech: `personOf(state, 'suitor:1' | 'child:0' | 'spouse')`. Tokeny `{child.name}`, `{child.word}`, `{C:…|…}`, `{suitor.0.name}`, `{suitor.0.kind}`.
- **Mapa bez rozhodování** (přání uživatele: interakce na mapě nesmí duplikovat rozhodování v příběhu). Mapa slouží jen k přehledu a správě: čtyři režimy `MODES` v `map.js` (Kraje / Ves a kraj, Obchod, Válka, Svět) místo sedmi přepínačů vrstev; kraje jako karty (barevný proužek kraje, stav, věrnost a nepokoje), detail kraje se sídly (úroveň, Stavět / Prohlédnout). **Výnosy a práce na gruntu z mapy zmizely** — roční rozhodnutí je jen v příběhu: sedlák každý podzim `s_prace_na_gruntu`, šlechtic a král každé jaro (nebo léto) `vynos_roku` pro nejneklidnější vlastní kraj (`events_farm.js`, větev `decree`, kontext kraje přes `setTargetContext` i u vynucených událostí). Cesta k Orlí Stráži se vybírá jen v kartě události, mapa ji ukazuje. Bot `smart.mjs` počítá i dopad výnosu na kraj.
- **Herní test celé kampaně** (testeři ve skutečném prohlížeči; seznam a stav v `docs/testovani.md`). Opraveno: nástupnictví má vlastní kartu `nastupnictvi` (events_family.js), sourozenci zůstávají a nejstarší je dědicem, dokud vládce nemá dítě; manžel/ka nového vládce je vždy opačného pohlaví a s jedinečným jménem (`generateSuccessorHousehold`). Krize `krize_rozvrat` při stabilitě < 15, zpráva o hladu. Desítky textů v rodě podle pohlaví krále/vládce (`{K:…}`, `{king.Title}`, `{R:…}`), rod se zadává v 2. pádě („z rodu Dvořáků“). Během regentství a povstání král sám nejedná (`kingHelpless`, `KING_ACTS`); dobyté Marky nevyhlašují válku (`MARCHES_ABROAD`); protivník ve válce nesílí; válečné události se neopakují a po 100 % válka hned končí. Výnos roku: „Letos nic neměnit“ = `decreeSkip`, výsledek ukazuje zlato. Konce a úspěchy za cizí korunu a císaře. Zbývá S13–S16 a test sedláka.
- **Rodina podle hráče** (přání: začít bez manželky a dítěte, vztah z rozhovorů, dítě jen z vlastní volby, víc dětí různého pohlaví): žádné samovolné těhotenství; dítě jen z rozhovoru s manželem/kou (*Toužit spolu po dítěti*) nebo z volby ve scéně `touha_po_diteti` („Večer u ohně“: ano / ještě ne / dětí máme dost → `flags.no_more_children`, platí jen dokud žije vlastní dítě). Váha události může být funkce (`weight: (s) => …`): rodu bez vlastního dědice se scéna i dohazovač nabízejí častěji. Nový vládce po nástupu je svobodný, pokud ho hráč jako dědice neoženil (`flags.heir_married`) — pak má i děti z let manželství. Sourozenci zůstávají (`state.siblings`, v Rodině „Bratr/Sestra“); nejstarší drží místo dědice (`heir.presumptive`), dokud se nenarodí vlastní dítě. Vymírání rodu u bota, který nemluví: ~5 %.
- **Další opravy z testu:** rady zohledňují nedostatek (hladové vojsko nezbrojí, `need()` v `council.js`), Síň předků nevypisuje rutinní scény (`ROUTINE_SCENES`), vládce v poli nepořádá hostiny ani soudy (`AT_COURT`), jedna rána = nejvýš jedno trvalé zranění, karta dobytí cizí koruny `kapitola_cizi_koruna` (tokeny `{conquest.*}`, větev `realm: { conquest: … }`).
- **Ženy, milenky, levobočci, vedlejší větev** (přání uživatele): nová hra je vždy za muže (formulář bez volby pohlaví; dcery mohou dědit později). Sedlák začíná s 1–3 mladšími sourozenci (`state.siblings`). V listu postavy galerie žen s portréty (`.cs-suitors`): svobodný má na výběr 5, ženatý 3 „ženy v okolí“; každá má náklonnost i věrnost (`loyalty`). Rozhovory (`talk.js`): od náklonnosti 35 svést, od 50 nabídnout poměr (`nam_milenka` → `lover: true`), s milenkou strávit noc / chtít dítě (`mil_dite` → `state.loverPregnancy`) / ukončit poměr; žádost o ruku jen svobodný, od náklonnosti 75 jistá. Dítě milenky = levoboček (`state.bastards`, událost `narozeni_levobocka`: uznat / tajně / do kláštera; větve `acknowledge`, `bastardAway`, token `{B:…}`, `{bastard.*}`). Zanedbaná milenka chladne a může poměr prozradit (manžel/ka −20 věrnosti). Pořadí dědiců: dědic → mladší děti → sourozenci (`presumptive`) → uznaný levoboček. Když nastoupí sourozenec nebo levoboček, rod pokračuje jako **vedlejší větev** (`state.cadetBranch`, legitimita −10, prestiž −5, plaketa „vedlejší větev“, věta v `nastupnictvi` přes `{succession.note}`, `{predecessor.rel}`); bez nikoho rod vymírá. Jména: 40 mužských a 36 ženských, bývalé nápadnice se nevracejí (`pastSuitorNames`).
- **Příběhy z cizích zemí** (`events_foreign.js`): řetězy 3–5 navázaných událostí. Další krok čeká na příznak z předchozí volby a na odstup od předchozího kroku (`eventHistory`, 2–12 období), je `oneTime` a má vyšší váhu (5 u sedláka a šlechtice, 10 u krále), aby se nit neztratila; začátky mají váhu 0,5–1 a objeví se zhruba jednou za stupeň. Dřívější volby mění, které volby se nabídnou později.
  - *Sedlák:* `zenon_1` Kupec v blátě → (`zenon_pritel`/`zenon_znamy`) `zenon_2` Zapečetěná truhla → (`zenon_truhla`, `zenon_vi`/`zenon_pecet`) `zenon_3` Drábova prohlídka → `zenon_dluh`; krádež (`zenon_okraden`) vede na `zenon_2b` Ztracený balík. `sever_1` Zvěsti z hor (`sever_zvest` + `sever_skrys`/`sever_hradba`/`sever_pan`) → `sever_2` Cizinec ve sněhu (`sever_host`/`sever_vydan`) → `sever_3` Nájezdníci ze severu (skrýš, připravená ves a ošetřený Severan otevírají volby; `sever_znameni`).
  - *Šlechtic:* `racci_1` Racčí ostrov (spor s markrabětem Dětřichem z Marek, `racci`) → `racci_2` Pašeráci v zátoce (`racci_podil`/`racci_zabaveno`/`racci_udal`) → `racci_3` Schůzka na ostrově (dělba, zasnoubení dědice = `heir_married`, vydírání, souboj; `racci_mir`) → `racci_4a` Výběrčí v přístavu (vzal podíl) nebo `racci_4b` Dar z Marek (`marky_pritel`). `bjarn_1` Host z hor (spojenec / obchod / zrada; se `sever_znameni` pobratimství) → `bjarn_2` Válka v horách (`bjarn_vitez`/`bjarn_padl`) → `bjarn_3a` Pán průsmyků (`bjarn_pritel`), `bjarn_3b` Lidé od Bílé řeky, nebo `bjarn_3c` Dar ze severu.
  - *Král:* `jih_1` Purpurové plachty (smlouva s Jižní říší; se `zenon_dluh` místo ní `jih_1z` Starý známý z jihu) → `jih_2` Bankéři z Purpurového města (`jih_pujcka`) → za 3 roky `jih_3a` Den splatnosti → při neplacení (`jih_dluznik`) `jih_4` Galéry před přístavem; se smlouvou a bez půjčky `jih_3b` Pozvání do Purpurového města (dědic na jižní dvůr). **Boj o cizí trůn** `trun_<east|north|south>_*`: když v cizí zemi nastoupí nový vládce (`realms.js` zapisuje `realm.changed`), do 8 období přijde nápadník (`realm.claimant`, jméno losuje `onPick`) → podpora zlatem / vojskem / přes starého přítele (`marky_pritel`, `bjarn_pritel`, `zenon_dluh`) / uznání / „host“ → `_2` válka o trůn (hod; vítěz se stane vládcem té země v `markSeen`) → `_3a` vděčný vládce, `_3b` pomsta, `_3c` host ve věži (propuštění vrací příběh ke kroku 2). Naráz jen jeden takový příběh (další nejdřív 24 období po začátku předchozího). Válku příběhy nezačínají, mění jen vztah a sílu země (`realm`); o zemi, kterou hráč drží nebo s ní válčí, se nevyprávějí.
  - Simulace (`SMART=0.4`, 300 kronik): Zénon začne v ~75 % her (truhla ~25 %, prohlídka ~20 %), nájezd ze severu ~60 % (dokončen ~50 %), Racčí ostrov ~85 % (4. krok ~80 %), Bjarn ~75 % (konec ~65 %), jižní poselstvo ~70 % (splatnost ~60 %, blokáda ~40 %), boj o trůn pro každou zemi ~45 % (válka o trůn ~12 %). Mezi kroky obvykle 6–13 období.
- **Dědické právo** (přání uživatele: syn předchází dceři, pokud hráč nerozhodne jinak): výchozí zvyk `state.heirPolicy` (jinak „male“): narodí-li se syn, když je dědičkou dcera, stane se dědicem syn a dcera přejde mezi děti (`state.lastSwap`, volná událost `dedicke_pravo`: nechat syna / ponechat dceru → `keepDaughter`, nastaví politiku „eldest“). Po smrti dědice nastupuje nejdřív nejstarší syn (`nextHeir` řadí muže první, pokud je politika „male“). Hráč může kdykoli určit jiné dítě dědicem v listu postavy u dítěte (tlačítko `make-heir`, `makeHeir` v `family.js`); volba dcery před synem přepne politiku na „eldest“, volba syna před dcerou na „male“.
- **Rozvod a dospělé portréty:** v rozhovoru s manželem/kou téma *Navrhnout rozvod* (`rozvod`, dvě kliknutí; nejde při těhotenství). `divorce()` v `family.js`: partner odejde (`state.spouse` = prázdné místo `divorced: true`, záznam v `state.exSpouses`), děti zůstávají; víra, prestiž (u šlechtice a krále i legitimita) klesají, rod nebo říše partnera ochladne o 30, dědicova věrnost −6. Později jde znovu hledat partnera (galerie žen). Portréty: od 17 let (`ADULT_AGE` v `character.js`) mají děti, sourozenci a levobočci `adult_<s|n>_<male|female>_<0|1>.jpg` (dávka R8), dodány jsou všechny (8 ks); jako záloha zůstává `spouse_male`/`s_spouse_male` a `ruler_*_female`.
- Zbývající drobnosti z auditu: `docs/analyza-logiky.md`. Obrázky kariéry (`docs/obrazky-kariera.md`) jsou všechny dodané: scény kapitol a povstání, císař a císařovna (`ruler_emperor_*`, bez nich nosí portrét krále), cizí panovníci (`realm_<země>_<pohlaví>.jpg`) a mapa světa.

### Cesty ze svobody sedláka (`js/events_freedom.js`)
- K výkupu (`s_vykup`) a bitvě (`s_bitva`) přibylo šest cest; všechny berou jen `statusTier === 1`, úspěch je `setTier: 2` (karta `kapitola_svoboda` přijde sama) a po prvním dokončení ostatní umlknou. Úspěch zapíše `flags.volnost_<cesta>` a smaže rozdělané příznaky. Neúspěch něco stojí (přízeň, grunt, zranění), kroniku nekončí. Rozdělané cesty, které berou hospodáře z gruntu (`sv_rok`, `sv_locace`, `sv_pisar`), se navzájem blokují (`busy`).
- **Rok a den** `sv_rok_1` (jaro/léto, od 3. roku, 6 grošů; váha 1 při přízni < 40, jinak 0,45; útěk do Brodu nebo cechmistr s hodem na výřečnost → `sv_rok`, `sv_rok_mistr`) → po 4+ obdobích `sv_rok_2` Panští jezdci v Brodě (skrýt se = trpělivost, před radu = výřečnost; bonus za mistra, `zenon_pritel`, `p_krcma`, pověst; neúspěch = odvlečen, přízeň −14, zranění; třetí volba návrat s pokorou).
- **Locace** `sv_locace_1` (jaro/léto, čeleď ≥ 25 a zásoby ≥ 30 pro přihlášení) → po 3+ obdobích `sv_locace_2` První zima v hvozdu (všechny zásoby do jámy = jistota, nebo hod na sílu s bonusem za čeleď a zásoby; úspěch +grunt, neúspěch ztráta čeledi a zásob, nebo návrat domů).
- **Záchrana pána** `sv_zachrana_vlci` (zima, souboj `vlci`), `sv_zachrana_pozar` (léto/podzim), `sv_zachrana_povoden` (jaro); od 4. roku, přízeň ≥ 35, váhy 0,3–0,45 (zhruba 5–7 % her každá). Dvě riskantní volby (síla / inteligence / trpělivost) dávají svobodu, třetí (výřečnost) jen odměnu; neúspěch = zranění.
- **Stará listina** `sv_listina_1` (jednou; čtení jen s `p_fara` nebo inteligencí ≥ 6, farář za 2 groše přidá `sv_listina_fara`; prodat nebo spálit = konec) → `sv_listina_2` Před rychtářem (hod na inteligenci před lavicí, nebo výřečnost u pána za 12 grošů; neúspěch = padělek, přízeň −10, listina pryč).
- **Tchán** `sv_tchan_<mlyn|krcma|rychtar|brod>`: jen když `state.spouse.kindLabel` je mlynářova / krčmářova / rychtářova rodina nebo „z Brodu“ (`family.js` KINDS); přijmout (platí se obilím, groši nebo přízní a gruntem), nebo smlouvat (výřečnost, levněji), nebo odmítnout.
- **Klášter** `sv_klaster_dar` (víra ≥ 50, grunt ≥ 45; dar louky = grunt −14, nebo smlouvat) a `sv_pisar_1` → `sv_pisar_2` Opatova odměna (jen kdo čte; celý rok, nebo jen zima; opsat věrně = trpělivost, nebo doplnit listinu = inteligence a −8 víry, při odhalení −8 pověsti).
- Vyvážení (`SMART=0.4`, 1000 sedláků do svobody): medián roku svobody 9,0 → 6,8, rozdělení cest ~ výkup 37 %, bitva 17 %, klášter 12 %, tchán 11 %, záchrana 10 %, písař 5 %, listina 4 %, rok a den 2 %, locace 1 % (rozumný bot do vícekrokových cest sám nevstupuje; hráč, který je zvolí, jimi projde ve 40–60 %). Kdo hru náhodně klikne (`sim_peasant.mjs`): medián 8,5 → 6,5, zpustlý grunt 12 → 6 ze 400. Chybějící obrázky: scény mají zatím záložní malby ze stávajících událostí.
### Privilegia a úřady (`js/privileges.js`, `js/events_privileges.js`)
- `state.privileges = { <klíč>: { since, year, season, low?, grace? } }` (vznikne sám, staré hry fungují). Sedm práv v katalogu `PRIVILEGES`: **Rychtář** (selský i svobodný; první záznam, drží ho dál `flags.s_rychtar`, takže staré události a popisky dvora fungují; `grantPrivilege` vlajku nastaví, `revokePrivilege` smaže, `ensurePrivileges` při načtení staré hry vlajku převede na záznam), **Mlýnské právo** (jen s dostavěným mlýnem na gruntu), **Osvobození od roboty** (jen nevolník, svobodníkovi zmizí potichu), **Hospodské právo**, **Právo lovu a rybolovu**, **Tržní právo a mýto** (sklad +4 vozy přes `privilegeStock` v `maxStock`), **Konšelské místo** (zakázky z rady o 25 % štědřejší, `contractBonus`). Práva s horní hranicí stavu (rychtář, mlýn, robota) při povýšení zaniknou, ostatní (stav 2–3) přejdou na drobného šlechtice a zaniknou až u významného.
- Každé právo má `grants` a `duties` (`season` / `spring` / `autumn` → efekty na zdroje, `grain` = pytle ve stodole), `risks` (šance za podzim, že se něco pokazí, s řádkem do zpráv) a `hint` (co je třeba k získání). `processPrivileges(state)` se volá z `advanceTurn` po `processFarm` a vrací `{ gold, food, news, event }` (zlato a jídlo jdou do souhrnu období). Čísla jsou záměrně malá (čisté roční +1 až +3 groše nebo +3–4 zásoby, platí se jednorázově 4–14 grošů), aby se ekonomika nenafoukla; rychtář má navíc dávky přímo v `processPeasantEconomy` jako dřív.
- Větve událostí: `grantPrivilege: '<klíč>'`, `revokePrivilege: '<klíč>' | '$loss'`, `keepPrivilege: '$loss'` (`applyPrivilegeEffects` v `applyBranch`, poznámky „Nové privilegium: …“, „Ztraceno privilegium: …“). Řádek do kroniky („Rod … získal / přišel o privilegium: …“) jde přes `state.privilegeNews` až za vlastní text volby (`flushPrivilegeNews` v `resolveChoice`). Token `{privilege.what}` jmenuje právo, které pán bere zpět.
- **Limit:** nejvýš 3 práva od pána naráz (rychtář se nepočítá), mezi dvěma novými aspoň 6 období, ztracené právo se 12 období (3 roky) nenabízí znovu (`canOffer`, `state.privilegeTurn`, `state.privilegesLost`). Na plném stavu přijde `pv_vic_ne` (pán připomene limit, hráč může jedno právo vrátit za přízeň).
- **Ztráta:** když přízeň vrchnosti klesne na 12 a méně ve dvou obdobích po sobě, pán chce některé své právo zpět (`state.privilegeLoss`, vynucená událost `pv_odebrani`: zaplatit / prosit / vzdát se; po záchraně 8 období klid). Ostatní cesty ven jsou ve volbách událostí (rychtář přijme podplacení a ves ho sesadí, sabotáž mlýna, křivé svědectví o pytlákovi, panský vůz na mostě, mrtvý pasák ve výčepu, obvinění z koupených hlasů v radě, nesplněný slib z echo událostí `pv_mlyn_dluh`, `pv_myto_dluh`).
- Události (`pv_*`, aby je Síň předků počítala za pamětihodná rozhodnutí; na rozdíl od prologových `p_*`): nabídky `pv_mlyn_nabidka`, `pv_hospoda_nabidka`, `pv_lov_nabidka` (od pána nebo od opata při víře ≥ 55), `pv_myto_nabidka`, `pv_robota_nabidka`, `pv_konsel_nabidka`; život s právem `pv_rychtar_spor`, `pv_mlynar`, `pv_hospoda_rvacka` (souboj `rvaci`), `pv_pytlak`, `pv_myto_vybirci`, `pv_konsel_rada`; ozvěny `pv_mlyn_dluh`, `pv_myto_dluh`, `pv_konsel_obvineni`; vynucené `pv_odebrani`; `pv_vic_ne`. Váhy jsou nízké (1,2–1,5), aby nenaředily ostatní události svobodníka (příliš těžké váhy posouvaly erb o rok).
- List postavy: sekce **Privilegia a úřady** (`privilegeBlock` v `character.js`, styl `.cs-priv`): u každého práva od kdy, co dává a co žádá (čísla jsou jen tady, ve volbách ne), nebezpečí a upozornění „pán je nespokojený“, pod tím tlumeně, co ještě jde získat (jen názvy a nápověda).
- Simulace: `smart.mjs` oceňuje `grantPrivilege` (+9), `revokePrivilege` (−10) a `keepPrivilege` (+8); `sim_peasant.mjs` a `sim_career.mjs` vypisují, kolik práv se udělilo a ztratilo. `SMART=0.4 sim_career`: svobodník ~100 % (r. 7), erb 99–100 % (r. 21), koruna ~91 % (r. 38), beze změny proti dřívějšku; `sim_peasant`: svoboda 100 %, medián roku 8,5, erb 97 %, zpustlý grunt ~3 %.

### Hospodářství gruntu (`js/farm.js`)
- *(Obilí a mlýn jsou od kapitoly „Jeden řetěz“ níže jinak: vozy ve skladu, mlýn mele mouku.)* Grunt má konkrétní zásoby `state.farm = { grain, cows, horses, pigs }` (vznikne sám při prvním použití; staré hry dostanou krávu za postavený chlév a koně za koupeného jezdeckého koně). Stavby gruntu dávají **místo** a **výnosy** podle tabulky `FARM_WORKS`: stodola pojme 12 pytlů obilí (bez ní 4 na půdě, co se nevejde, zplesniví), nový **mlýn** (`mlynek`, 12 grošů, od úrovně Grunt) dá 1 pytel každé období, **chlév** 3 krávy (první krávu přivede při dostavbě; místo dřívějších abstraktních +3 zásob za rok), nová **stáj** (`staj`, 8 grošů) 3 koně, nový **chlívek** (`chlivek`, 4 groše) 4 prasata (přivede prasnici).
- Výnosy (`processFarm`, volá ho `advanceTurn` po stavbách): kráva zásoby +1 každé období kromě zimy a na jaře 50 % na tele, je-li místo; kůň obilí +2 na jaře (orba) a +1 na podzim (svážení); prasnice na jaře 1–2 selata (75 %), v zimě zabijačka od dvou prasat (zásoby +4). Když zásoby klesnou pod 15, domácnost sama semele obilí (pytel = zásoby +2).
- Na gruntu v panelu **Hospodářství** jde koupit a prodat zvířata jen do volného místa (kráva 5/3 groše, kůň 10/6, prase 3/2) a prodat pytel obilí za 1 groš nebo ho semlít do zásob. Je to správa, ne příběhová volba — u voleb v událostech se nic neukazuje.
- Jezdecký kůň sedláka je jeden z koní gruntu: u kováře ho koupí jen se stájí a volným místem, prodej posledního koně vezme i jezdeckého. Při povýšení do šlechtického stavu se zásoby prodají se gruntem (jezdecký kůň jde s vládcem), při zpustnutí gruntu (chalupa) zmizí.
- Příběh: větev `farm: { cows: -1, grain: -99 }` mění zásoby (nemoc v chlévě, požár stodoly), práce „Přikoupit krávu“ přidá krávu, je-li v chlévě místo.
- Simulace: `FARM=1` zapne v `sim_peasant.mjs` a `sim_career.mjs` jednoduché pravidlo `farmRule` (`smart.mjs`): stavět chlév, stáj, mlýn a chlívek, plnit výběhy a prodávat přebytečné obilí. Bez `FARM=1` boti grunt nestaví a vyvážení je jako dřív.

### Jeden řetěz „pole → stodola → mlýn → trh“ (`js/farm.js`, `js/trade.js`, `js/town.js`, `js/map.js`)
- **Jedno obilí.** Zrno gruntu už nemá vlastní počítadlo: `state.farm = { cows, horses, pigs }`, obilí i mouka jsou **vozy v obchodním skladu** (`state.trade.stock.grain`, `.flour`). Starý záznam `farm.grain` (pytle) se při prvním `ensureFarm` jednou přesune do skladu (1 pytel = 1 vůz) a zmizí; nová hra dostane 4 vozy z loňské úrody. Stodola omezuje **jen obilí sedláka**: `grainRoom` = 4 (půda chalupy) + 12 (stodola) + místo navíc ze skladu (Kolna na vozy, právo mýta), v `trade.js` ho vynucuje `stockCap(state, good)` (nákup v Brodu, zpáteční náklad, `tradeStock`). Co se nevejde, zplesniví a přijde zpráva. Ostatní zboží a mouka mají strop `maxStock`.
- **Žně a koně** už nejsou v `produce()` (ten sedláka přeskočí), ale v `processFarm`: na podzim +2 vozy a občas +1 (`stabilita/180`), obojí jen při zásobách ≥ 20 (jako dřív); kůň +2 na jaře a +1 na podzim.
- **Mlýn (`mlynek`)** nic nepřidává zadarmo, ale každé období semele až **2 vozy obilí na 2 vozy mouky** (ne to, co je slíbené povinné zakázce) a mlynářova mírka zůstane v komoře jako **zásoby +1 z vozu**. Tlačítko „Semlít vůz na mouku“ semele jeden vůz hned.
- **Ceny a sazby.** Ve statku se prodává za ceny Brodu (`sellAtHome`). Do domácnosti dá vůz obilí zásoby **+3** (ruční žernov) a **+4** s mlýnem (`grindRate`; pán a král mají mlýn od začátku → +4), vůz mouky **+5** (`eatFood`); naopak vymlátit vůz stojí **6 zásob** (`THRESH_FOOD`), takže smyčka zadarmo nevznikne. Vždy platí jedna sazba ve statku, v obchodním panelu (`convertFood`) i při automatickém mletí, když zásoby klesnou pod 15 (nejdřív obilí, pak mouka, nikdy zboží slíbené povinné zakázce).
- **Mouka** je nové zboží `flour` (`GOODS`, gen „mouky“): prodej Brod 2, panský dvůr 3, královský dvůr 3, Jih 3, Marky 2, Sever 7; v Brodu se mouka i kupuje (4), proto ji losuje i `offerContract` (panský dvůr poptává mouku). Je v grafu cen, skladových řádcích i bot-sim (`farmRule` ji prodává v Brodu).
- **Mlýn království (`mlyn`)** dává navíc 1 vůz mouky každé jaro do skladu; **Mlýnské právo** dává podzim +2 groše a +1 vůz mouky (dřív 3 groše a 3 pytle), činže jaro −1 groš.
- **Pohled gruntu**: blok „Od pole k trhu“ (žně → stodola n/místo → mlýn → mouka → kde se prodá nejlépe podle `bestMarket`) s tlačítky Semlít, Prodat mouku / obilí v Brodu a „Obchod na mapě →“; karty Obilí a Mouka mají Prodat vůz a Semlít / Upéct do zásob; čipy staveb říkají, co mlýn dělá.
- **Přehled majetku** na začátku panelu Obchod (`holdingsBlock` v `map.js`, styl `.own-grid` / `.own-card`): groše / zásoby / čeleď (u šlechtice a krále zlato / jídlo / vojsko), u sedláka krávy, koně, prasata (s budovou nebo „potřebují chlév“), obilí n/místo a mouka, pak další zboží ve skladu s lištou proti stropu, jedním řádkem karavany a povinné zakázky s nejbližším termínem (tlačítko Zobrazit). Překresluje ho `refreshTradeView`, takže čísla drží s prodejem i vysláním karavany.
- Sim: `farmRule` bot (`FARM=1`) prodává veškerou mouku v Brodu a obilí nad 8 vozů; bez `FARM=1` nic neprodává, vyvážení je jako dřív (zásoba obilí slouží jen jako pojistka proti hladu).

### Vzhled sídel: malované mapy (`js/town_scene.js`, `js/town_layouts.js`, `assets/towns/`)
- Každé sídlo má malovanou mapu `assets/towns/<id>.jpg` (1376 × 768, pohled z ptačí perspektivy, bez budov, s vymalovanými mýtinami pro parcely). Ids: `capital`, `brod`, `port`, `abbey`, `mine`, `lodge`, `lipnice`, `dubovice`, `zareci`, `grunt` (grunt = `FARM_ID`). V `TOWN_BACKDROPS` (`town_scene.js`) jsou ids, k nimž soubor existuje; **při přidání nového souboru doplň id tam**, bez souboru se kreslí procedurální pozadí (nebe, kopce, silnice, pole, stromy, voda, hradby při `hradby`). Načítá se jen mapa otevřeného sídla (200 kB), obraz se rozsvítí plynule. Roční období se projeví lehkým barevným filtrem a ve zimě sněhem; mapy jsou dělané jako „jaro/léto“ s podzimními akcenty.
- **Parcely nesedí na mřížce.** `TOWN_LAYOUTS[id].plots[slot] = [u, v, šířka, volná]` je střed vymalované mýtiny a její šířka (zlomky obrázku, v kódu psané v pixelech); šířka řídí velikost budovy (zadní řady menší), `volná = 1` je parcela na louce nebo pláži (dostane záplatu hlíny). Pořadí = pořadí otevírání s úrovní (nejdřív střední mýtiny). Mapy vsí, lovecké osady a gruntu mají stejnou šablonu 16 mýtin, každé sídlo si z ní bere svých deset (střídavě, ať se budovy nepřekrývají); přístav, klášter, hlavní město a důl mají vlastní. Převod u,v → jednotky scény je na jednom místě (`toScene`). `node tools/town_layout_report.mjs` vypíše parcely, které by se přetínaly. Grunt má v rozvržení navíc dům, výběh, chlívek a pytle (`house`, `paddock`, `sty`, `sacks`); zvířata kreslí `farmYard` v `town.js` podle nich.
- **Budovy na scéně jsou kreslené ikony** (`ICONS` v `town.js`) se stínem, záplatou země a teplým barevným ladění. Vystřižené malované budovy (`assets/buildings/<klíč>.webp`, skript `tools/images/make_cutouts.py` vyřízne béžové pozadí z originálů v `assets/_source/gemini/stavby_b2/` a zapíše `js/town_art.js`) jsou **vypnuté**: přepínač `USE_PAINTED_BUILDINGS` v `town.js` (celý soubor) nebo seznam `PAINTED_ALLOW` (jednotlivé klíče). Miniatury v nabídce staveb a obrázek v detailu zůstávají malované (`assets/buildings/<klíč>.jpg`).
- Jmenovky a ukazatele stavby jsou v horní vrstvě (`.plot-tag`, klik na jmenovku vybere parcelu) a `fitPlaques()` je po vykreslení změří a rozsune, aby se nepřekrývaly. Obraz vyplní panel jako „cover“, ale výřez se posune doprostřed parcel (`fitScene()`); na úzké obrazovce (telefon) je obraz vysoký jako panel a dá se tahem posouvat do stran. Animace (kouř, postavy po cestách, ptáci, zvířata, sníh) se vypnou při `prefers-reduced-motion`.

### Říše a regentství (`js/empire.js`, `js/events_empire.js`, `js/regency.js`, `js/events_regency.js`)
- **Říše** (panovník, držená cizí koruna; nejbohatší obsah při dvou korunách = stupeň 6). Držená země má **věrnost** (`realm.attitude`) a **moc koruny** (`realm.power`: jak pevně drží hrady; po dobytí ≤ 25). Každý rok (`ageRealms`): věrnost +1 při legitimitě ≥ 60 jinak −1, +1 pod 45, −1 při moci nad 60 (ruka, kterou nikdo nemá rád), −2 a moc −3 když rok bez výnosu; pod 25 hrozí povstání (šance 25 % + nižší věrnost − vyšší moc) a země se odtrhne (`empireLost`, při stupni 6 spadne na 5). Příjem země (`realmYield`) je při věrnosti ≥ 60 o třetinu vyšší, pod 30 nižší (3 zlata → 4 / 3 / 2). Vyvážení: hlupák, který pokaždé bere zlato a vojáky, přijde o koruny do pár let; opatrný hráč je drží a po osmi klidných letech dostane `risa_vrchol`.
- **Roční výnos** `risa_sprava` (forced, free; `processEmpire` ho vyvolá na podzim, v zimě když byl podzim zaneprázdněný; pro každou držená zemi zvlášť, nejméně věrnou první, druhý přijde z fronty): potvrdit zákony / správci do hradů / nový odvod / odměnit pány / vyšší daň / obilí z hlavního města / nic neměnit. Volby mění věrnost a moc země (větev `realm: { focus: { attitude, power } }`) a zdroje; `empire: { decreed: true, ambition: n }` zapíše rok, zvedne `stats.empireDecrees` a přidá ctižádost místního velmože. Kontext země dává `target` ve tvaru `'realm:<klíč>'` (`setTargetContext` → `eventContext.realm`).
- **Příběhy** (neforced, `scenario: 'panovnik'`; všechny berou `ownedRealms ≥ 1`, sněm a výročí dvě koruny): `risa_snem` Císařský sněm (hádka markrabího a náčelníka, hod na výřečnost), `risa_mistodrzici` Správce roste přes hlavu (jen země s mocí ≥ 35; dvě hodovací volby, hod na sílu a výřečnost), `risa_pretendent` Dědic poražené dynastie (`pretender` 1 na svobodě / 2 ve věži / 3 u dvora / 4 mrtvý; vražda nastaví `flags.risa_pretendent_krev`), `risa_neduh` mor v Markách nebo hlad v Pustinách, `risa_karavany`, `risa_mistokral` (dědic ≥ 13 let jako místokrále: `viceroy` +2 věrnost za rok; váha 18 při ambici `risa_dedic`), `risa_vyroci` (výročí korunovace, od 3. roku; milost = `empire: { pardon }` propustí vězněné nárokovatele), `risa_jih` (jednou: `flags.risa_jih_pritel` / `risa_jih_nepritel`), `risa_spiknuti` (váha roste s nespokojeností země, ctižádostí velmože, nárokovatelem na svobodě a `risa_jih_nepritel`; věta o tom, co se kuje, je token `{emp.plot}`), `risa_viry` spor o víru. Tokeny: `{emp.gen}`, `{emp.loc}`, `{emp.Loc}`, `{emp.dat}`, `{emp.lord}`, `{emp.lordTitle}`, `{emp.mood}`, `{elord.east}`, `{empire.realmsGen}`, `{pretender.name}`; rod místního velmože `{X:…|…}`, nárokovatele `{Z:…|…}`, markrabího `{U:…|…}`, náčelníka `{W:…|…}`. Větev může měnit `realm: { focus | held | east | north | south: { attitude, power } }` (focus = země události, held = všechny držené).
- **Konce a karty:** `risa_vrchol` (forced; 8 let po sobě obě země ≥ 60, stabilita a legitimita ≥ 55; znovu nejdřív za 12 let) nabídne konec `empire_peak` („Říše na vrcholu“), vládu dál nebo říšský zákoník; `risa_rozpad` (po povstání, které rozbilo říši) nabídne znovudobytí (ambice `cisarstvi`), smíření, a když nezbývá žádná koruna, konec `empire_fall` („Rozpad říše“). Texty konců v `NOBLE_ENDINGS`, nadpisy v `ENDING_TITLES` (ui.js); obrázky `assets/endings/ending_empire_peak.jpg`, `ending_empire_fall.jpg` zatím chybí.
- **Úspěchy:** `risa_sprava` (deset výnosů), `risa_vrchol`, skrytý `risa_rozpad`. **Ambice:** `cisarstvi` je teď „mít obě koruny“ (`reach` 2, 14 let), nově `risa_pevna` (věrnost nejméně věrné země ≥ 60) a `risa_dedic` (místokrál z rodu).
- **Regentství:** když nastoupí vládce mladší 16 let (`handleSuccession`), vznikne `state.regency = { started, until, regent, name, gender, rel, loyalty, ambition, grab, cand: { spouse, sibling } }` a za scénou `nastupnictvi` přijde vynucená `regentstvi`: vládne vdova/vdovec (`spouse`: legitimita +, šlechtické rody −), strýc/teta nebo sourozenec zemřelého (`sibling`: stabilita, prestiž, ale legitimita − a ctižádost 50–80), kancléř (`chancellor`: stabilita, zlato, legitimita −, rok co rok ctižádost +3) nebo rada (`council`: rody +, stabilita −, ročně 50 % −1 stabilita; rodový tvar je ženský). Skryté: `loyalty`, `ambition` (rodič 10–30, kancléř 30–65, příbuzný 50–80, rada 10). Ambiciózní kancléř nebo příbuzný vyvolá `regent_moc` (hod na výřečnost / víc moci / dozor velmožů / odvolat); regent nad 58 let může zemřít a nastoupí rada. Dítě na trůnu nechodí na souboje, rvačky, turnaje, lovy ani námluvy (`CHILD_ACTS` a každá událost s `combat` v `eventAvailable` a ozvěnách), nevede vojsko (`startWar` vynutí maršála, mapa skryje „osobně“), jméno regenta je na plaketě („pod regentstvím (matka Ludmila)“), kroniku zapíše nástup i volba. V šestnácti (`processRegencyScenes`) přijde `plnoletost`: poděkovat (u ambiciózního regenta hod na výřečnost), nechat ho u dvora jako rádce (`flags.regent_poradce`), poslat na statky s dary, nebo zbavit moci (hod na sílu; neúspěch `flags.regent_odpor`). Tokeny `{regent.who}`, `{regent.Who}`, `{regent.name}`, `{regent.mood}`, `{ruler.ageLabel}`, `{G:…|…}` (pohlaví regenta). Staré uložené hry s dítětem na trůnu dostanou regentství líně (`state.regency === undefined`). Karta `narozeni` (a `dedicke_pravo`, `narozeni_levobocka`) umírajícího vládce se po nástupu už neukáže (`dropStaleBirthCards`; do kroniky přibude řádek), a vynucená událost může mít `dropIf(state)` — když důvod zmizel, přeskočí se.
- **Větve:** `empire: { decreed, ambition, viceroy, pretender, pardon }`, `regency: { appoint, ambition, loyalty, grab, dismiss, end }`, `realm: { focus | held }`.
- **Nová id:** `risa_sprava, risa_snem, risa_mistodrzici, risa_pretendent, risa_neduh, risa_karavany, risa_mistokral, risa_vyroci, risa_jih, risa_spiknuti, risa_viry, risa_vrchol, risa_rozpad`, `regentstvi, regent_moc, plnoletost`; konce `empire_peak, empire_fall`; úspěchy `risa_sprava, risa_vrchol, risa_rozpad`; ambice `risa_pevna, risa_dedic`.
- **Test:** `node tools/sim/sim_empire.mjs 300 40 careful` (stav panovníka vynucený na stupeň 6 se dvěma korunami, mód `random` / `smart` / `careful` = volby podle věrnosti) vypíše četnost příběhů a kolik korun se ztratilo; `node tools/sim/sim_regency.mjs 200 [panovnik|slechtic|sedlak]` zabije vládce s dítětem jako dědicem a zkontroluje pořadí scén, zakázané činy dítěte a tokeny. Náhodné volby dávají ~0,8 příběhu říše za rok (každý ~40–80 % her za 20 let) a o čtvrtinu korun přijdou; „opatrný“ hráč koruny udrží a v ~90 % her dojde k `risa_vrchol`; bot `smartPick` volí jen podle zdrojů (bere zlato a vojáky) a o koruny přijde skoro vždy, což je záměr: o věrnosti rozhoduje výnos.

### Vlastní erb (`js/heraldry.js`, `js/crest_ui.js`)
- Hned po povýšení na šlechtice (kapitola „Erb a tvrz“, `kapitola_erb`) se otevře editor erbu (`presentEvent` v `main.js`). Poprvé nejde zavřít bez erbu; je tam tlačítko „Náhodný erb“. Později jde změnit z panelu Rody / Vazalové (karta „Tvůj rod“, `data-action="edit-crest"`).
- Uložení: `state.crest` (`auto: true` = jen zástupný erb ze jména rodu pro starší uložené hry, `ensureCrest`). Při uložení se do kroniky zapíše popis erbu.
- Zobrazení: hlavička hry (jen šířka nad 560 px), karta v panelu Rody, řádek rodu v panelu Postava. Na mapě je vlastní erb nad sídlem (šlechtic: Pobřežní marka, král: hlavní město; `ownSeatMarker` v `map.js`), na praporu vojska v poli a v záhlaví panelu Válka. Znamení je 25 (vlk, medvěd, orel, věž, meč, koruna, hvězda, půlměsíc, slunce, dub, snop, pluh, kladivo, roh, klíč, lilie, kolo, lev, kůň, ryba, loď, kanec, křídlo, zvon, kotva, kříž).
- Každý nakreslený štít má vlastní `clipPath` s unikátním `id` (klip ve skrytém `<svg>` jinak nefunguje pro ostatní štíty).

### Událost, která bere peníze za stavbu, musí stavbu opravdu začít
- Větev události `town: { at: '<sídlo>', start: '<budova>' }` zahájí stavbu zdarma (`applyTownEffects` v `build.js`), peníze strhne sama událost. Volba i událost si před tím ověří `canRaise(state, id, key)` (sídlo je hráčovo, budova tam patří a ještě nestojí, nic jiného se nestaví, je volná parcela), jinak by hráč zaplatil a nedostal nic.
- Takhle fungují „Postavit malou výheň na vlastním gruntu“ (`p_kovar_vyhen`, nová selská budova `vyhen`: +1 groš ročně a stabilita při dostavbě) a „Postavit mlýn“ (`n_mlyn`, mlýn v Přístavu Mark). Ostatní „postavit“ (kamenný hrad, chrám, kaple, mosty) jsou vyprávěné jen v kraji a žádnou budovu na mapě nemají.

### Grunt nad 100
- Stabilita sedláka („Grunt“) je zásoba jako zlato: strop 200 (`PEASANT_CAP` v `data.js`, `capOf(key, scenario)`, `clampRes(key, v, scenario)`). Šlechtic a král mají stabilitu dál 0–100. Efekty událostí (`applyEffects`) i roční hospodářství sedláka hlídají tenhle strop; panel mapy ukáže číslo nad 100 s plným ukazatelem a bublina u suroviny „Grunt 150 / 200“.

### Dědicové rodů a vyhubení rodu (`houses.js`, událost `w_rod_osud`)
- Každý rod má `heirs` (1–3 děti hlavy; starší uložené hry je dostanou v `ensureHouses`). Dědicové stárnou, při smrti hlavy nastoupí nejstarší dospělý (`takeNextHead`), jinak neznámý příbuzný. Panel Rody je ukazuje u každého rodu.
- Po vyhrané soukromé válce proti rodu (`house:<id>`) se po návratu vojska přidá událost **Osud poraženého rodu** (`w_rod_osud`, `state.lastWar.house`): nechat rod žít a vzít výkupné / zajmout dědice jako rukojmí (`houseFate: 'hostages'`) / **vyhubit rod a zabrat jeho pozemky** (`houseFate: 'extinct'`).
- `applyHouseFate(state, id, 'extinct')`: hlava i dědicové padnou, rod odejde z `state.houses` do `state.deadHouses` (`ensureHouses` ho už neoživí, `houseOf` ho pro příběh ještě zná); všechny kraje s `owner: id` se stanou hráčovými, držba nových rodů se zapíše do `state.seized` (každá +1 groš ročně v `engine.js`); ostatní rody −8 vztah, přízeň krále −6, prestiž −3. Test: `node tools/sim/test_extinct.mjs`.

### Záložky jako ikony (`js/tab_icons.js`, `initBookTabs` v `ui.js`)
- Záložky horní lišty (Postava, Mapa, Obchod, Válka, Dvůr / Rodina, Rody / Vazalové, Kronika) jsou ikonová tlačítka; jméno je vidět v bublině po najetí myší nebo přejití klávesnicí (na dotykovém displeji se neukazuje, ikony jsou po klepnutí hned panel) a čte ho čtečka (`aria-label`). Malované ikony jsou hotové pro Postavu, Mapu, Obchod, Válku a Kroniku (`assets/ui/tab_*.webp`, `tools/images/make_icons_key.py`); chybí Dvůr, Rodina a Rody. Ikona je nakreslená linková, dokud klíč není v `TAB_ART` a nedorazí malovaný `assets/ui/tab_<klíč>.webp` (prompt a zpracování: `docs/obrazky-ikony.md`). Název záložky se mění podle fáze života (`retitleTab`).

### Název pod číslem u surovin
- Každá surovina v horní liště má pod číslem malý název (Zlato / Groše, Jídlo / Zásoby, Víra, Přízeň …; `chipName` v `ui.js`), takže je poznat na první pohled bez najíždění. Bublina s vysvětlením (níž) zůstává pro podrobnosti. Styl pozná surovinu podle `data-res`, ne podle `title`.

### Bublina u surovin v horní liště (`js/ui.js`, `RESOURCE_HELP` v `js/data.js`)
- Po najetí myší, klepnutí (telefon) nebo přejití klávesnicí na surovinu se hned ukáže bublina: název podle fáze života (Zlato / Groše, Jídlo / Zásoby…), hodnota z maxima a krátké vysvětlení, co to je a co se stane při nule; při kritické hodnotě „Nebezpečně málo“. Popisy jsou v `RESOURCE_HELP` (`by` = jiný text pro sedláka nebo šlechtice). Na telefonu zůstane bublina do dalšího klepnutí jinam.

### Posun postranního panelu mapy (`sidebar()` v `map.js`)
- Panel se při překreslení téhož pohledu (nákup krávy, prodej obilí, stavba, počet nákladu, záložky války) už nevrací nahoru: `sidebar()` porovná nadpis a nadpisek nového obsahu se starým a při shodě obnoví `scrollTop` panelu (na telefonu i `.map-body`). Jiný pohled začíná nahoře.

### Obraz bojiště s klikacími zónami (`js/battle_ui.js`, `assets/battle/`)
- Rozestavění má nahoře malovaný obraz bojiště (`bt_field.jpg`, `bt_siege.jpg`, `bt_ambush.jpg`, 1376 × 768) a přes něj tři klikací zóny po třetinách (levé křídlo / střed / pravé křídlo; u obléhání hradby / brána / průlom) a pruh zálohy dole (`THIRDS`, `RESERVE_ZONE` v `battle_ui.js`). Zóna ukazuje jméno, kdo v ní stojí a stav fronty; klik ji otevře a pod obrazem se objeví její nabídka (steppery typů vojáků). Střed je otevřený hned.
- Siege: slot `B` se jmenuje „Průlom“ (rozbořená hradba vpravo na obraze); pravidla ve `battle.js` jsou beze změny.
- Zdroj obrázků: `assets/_source/gemini/bitvy/` (originály od Gemini, kde model nakreslil pomocné zóny jako šedé průhledné pásy, černé čáry a rámeček). `python3 tools/images/clean_battle_guides.py` je odstraní a zapíše do `assets/battle/`.

### Velké rody a vazalové (`js/houses.js`, `js/crests.js`, `js/events_houses.js`, `NOBLE_HOUSES` v `js/data.js`)
- **Osm rodů** místo tří. K Bílé Bráně (lichváři, Brodná), Rudým (válečníci, Železný Hřeben) a Sokolům (pohraničníci, Sokolí Hvozd) přibylo pět: **Jelenové z Doubravy** (lesní: dřevo, lov, lučištníci), **páni z Kamenného Kříže** (církevní: víra, desátky), **Říční páni z Přívozu** (řeka, mýta, trh), **Jezdci z Pustého Pole** (stepní jezdci, koně) a **páni z Právova** (staré právo, listiny, legitimita). Záznam v `NOBLE_HOUSES`: `trait` (zaměření jednou větou), `focus`, `troops { spear, archer, horse }` (váhy, součet 1), `muster` (muži družiny při síle 50), `boon` (co ročně přinese přátelský rod: spojenec nebo příbuzný s vztahem ≥ 45), `bonds` (počáteční vztahy k ostatním rodům), `colors` (barvy erbu), u nových rodů `hold`.
- **Sídla: državy, ne nové provincie.** Malovaná mapa má pět krajů, které vyplňují celou pevninu (pobřeží, hřeben, hvozd, koruna, obilnice), a každý kraj má v kódu napevno vlastní zboží (`PROVINCE_GOOD`), sídla (`FEATURES`), události i váhu v ekonomice krále (`totalWealth / 50`, zlatý věk chce všechny kraje). Rozdělit kraj na dva by znamenalo přemalovat a znovu vyvážit panovníka, a mapa nemá volné místo. Nové rody proto drží **državu uvnitř cizího kraje**: `hold = { name, kind, at: [x, y] }` v souřadnicích malby 1264 × 848, `seat` = kraj, v němž leží. Doubrava a Kamenný Kříž jsou v Sokolím Hvozdu a na Hřebeni, Přívoz a Pusté Pole v Brodné, Právov v korunním Vlčím Údělu. V `createWorld` dostane kraj jako majitele jen rod bez `hold`; `warTargets` (`js/war.js`) proto prochází osm rodů beze změny a cíl „Soukromá válka“ se jen nezmění v zabrání kraje (`seat.owner === t.house` neplatí). Změny ve `war.js`: jedna věta (`Nájezd na državu Doubrava` místo `panství Sokolí Hvozd`). Na mapě má každá država erb (`.map-hold`, hover a zoom ukáže jméno, klik otevře postranní panel), válečný cíl stojí vedle erbu (`targetPoint`), v postranním panelu kraje i přehledu je seznam „Državy rodů“.
- **Vztahy mezi rody:** `house.rel[jiný] ∈ −100…100` (souměrné, `addRel`). Každé jaro (`houseYear`, volá `advanceTurn`) se vztahy vracejí k původní vazbě z `bonds` ±náhoda; dva přátelé hráče se sbližují, přítel a nepřítel hráče se rozcházejí, velká moc proti malé tlačí. Při vztahu ≤ −75 se rody ničí (moc −2 ročně, zpráva v souhrnu). `pickPair(state, (a, b, rel) => …)` vybere dvojici pro událost a nastaví `eventContext = { house, house2 }`: tokeny `{house2.gen}`, `{house2.head}`, `{house2.headTitle}`, `{house2.HeadTitle}`, `{house2.seat}`, rodový tvar `{J:…|…}` (hlava druhého rodu), efekty `houseEffects: { target2: … }` a větev `houseRel: ±n` (vztah dvojice po volbě). `{house.seat}` je u nových rodů jméno državy (Doubrava), `{house.trait}` zaměření.
- **Roční dar a hněv:** přátelský rod (`ally` nebo `married`, vztah ≥ 45) přinese `boon` (jídlo, víra, zlato, prestiž, stabilita, legitimita; **nikdy vojsko**, to by mu ekonomika vrátila jako trvalé náklady a šlechtic by padal do kolapsu). Král cítí navíc hněv: při ≥ 1 rodu s vztahem < 25 a mocí ≥ 60 ztratí stabilitu −1 za rok. Váhy `muster`: `houseMuster(h)` = `muster × (0,5 + síla/100)`, rozdělený podle `troops`; `musterText` píše „7 kopiníků, 4 lučištníci, 3 jezdci“. **Čte je i přepracovaný válečný systém**: `NOBLE_HOUSES[].troops` a `.muster` jsou jeho vstup, struktura se bez dohody nemění.
- **Panovník:** `state.houses` přežije korunování (`crownNoble` ho nemaže, kraje se přepíšou podle vztahu rodů). Panel se jmenuje **Vazalové** (záložka i nadpis), nahoře „Hotovost vazalů“ (součet družin rodů se vztahem ≥ 35), nálada rodů a varování před příliš mocnými. U každého rodu akce (`houseActions`, `doHouseAction`, mezi akcemi na jeden rod `ACTION_PAUSE` = 3 období): **svolat hotovost** (vojsko + počet mužů družiny, vztah −4), **udělit přízeň** (10 zlata, vztah +12), **udělit léno** (jednou, vztah +20, moc +8), **oženit dítě** (heir ≥ 14 let, sňatek + spojenectví, věno 10 zlata a legitimita +4), **zkrotit rod** (jen moc ≥ 55, moc −10, vztah −18, 15–40 % že se rod vzbouří). Šlechtic má v panelu jen **dar** (8 zlata, vztah +7). Hrozbu vzpoury zakládá `houseYear` (vztah < 30, moc ≥ 60, 35 % ročně, nikdy dva najednou) nebo neúspěšné zkrocení; vynucená událost `h_v_vzpoura_rodu` (`target` = rod s `rebelPending`, `dropIf` když žádný není) ji řeší třemi způsoby (válka, ústupky, věrné rody).
- **Události** (`events_houses.js`, váha 0,7, cooldown 18–30): `h_spor_o_hranici`, `h_rod_proti_koruna` (jen šlechtic: rod se vzbouřil proti králi, hráč se přidá / podpoří korunu / smíří / prodává obilí), `h_svatba_rodu`, `h_rodova_valka`, `h_nova_hlava`, pět o zvláštních řemeslech (`h_les_hajenky`, `h_kriz_desatek`, `h_ricane_myto` s `tradeMod` na Brod, `h_pustopolci_kone`, `h_soudci_listina`), `h_turnaj_rodu`; jen pro krále `h_v_mocny_rod`, `h_v_vzpoura_rodu`, `h_v_zadost_o_leno`, `h_v_snatek_koruny`, `h_v_hotovost_opozdena`, `h_v_rody_pred_korunou`. Nové větve efektů: `houseEffects: { <rod>|target|target2: { fief: true, rebel: true|false } }`, `houseRel`, `provinceEffects: { seat: … }` (kraj rodu v příběhu).
- **Rodina:** nápadnice a nápadníci „dcera/syn rodu {house}“ se losují z `state.houses` (osm rodů) a věno dostane navíc dvojnásobek `boon` rodu. Staré uložené hry: `loadGame` volá `ensureHouses` (doplní nové rody, `rel`, a králi z doby před rody dá rody), `advanceTurn` totéž hlídá.
- **UI:** panel Rody / Vazalové je `renderHousesPanel` v `ui.js` (prefix `hs-` v `style.css`): erb, zaměření, vztah, moc, družina (třibarevný pruh), přínos přátelského rodu, tři nejsilnější vztahy s jinými rody, tlačítka akcí a dole žebříček vztahů mezi rody. Kliky obsluhuje `main.js` (`#houses-list`). Erby kreslí `crests.js` (štít 40 × 48; jedna funkce na rod).
- **Test:** `node tools/sim/sim_noble.mjs 400 1` a `SMART=0.4 node tools/sim/sim_career.mjs 400 0.7 150` (viz kap. 6), a hlavně `node tools/sim/test_houses.mjs`: každá událost z `events_houses.js` v obou stupních a u obou pohlaví, každá volba s úspěchem i neúspěchem (žádný nevyřešený token ani výjimka), akce panelu, oprava starých uložených her, souměrnost vztahů, součet družiny a pán Sedláka.

### Pokladna, daně, půjčky a doba (`js/economy.js`, `js/events_economy.js`, `js/panels.js`)
- **Záložka Pokladna** (ikona měšce, `treasury` v `tab_icons.js`, panel `#panel-treasury`): **kniha příjmů a výdajů** za minulé období (zlato i jídlo po řádcích: daně z krajů, vojsko, dvůr, stavby, statek, práva, žold vojevůdců, úroky…), **doba** (běžící situace), **daně** a **dluhy**. Obchod a události se počítají zvlášť. Kniha se skládá v `processTurnEconomy` (engine.js) a `advanceTurn` do ní doplní stavby, statek, práva a cizí koruny; ukládá se do `state.economy.ledger`.
- **Daně** (jen šlechtic a král, jednou za rok): nízké ×0,7 daní, věrnost +6 a nepokoje −5 v cíli driftu krajů; vysoké ×1,4, věrnost −7, nepokoje +9. Násobí se jen podíl daní (`totalWealth / goldDiv`), ne žold ani ostatní (`processEconomy`, `taxTargets` → `driftProvinces`).
- **Půjčky** (`LENDERS`): bankéři z Bílé Brány 5 %, kupecká gilda z Brodu 6 % (rod Přívozských), lichvář 9 %; na 8 období, nejvýš dva dluhy. Úrok každé období; nesplacený dluh naroste o čtvrtinu, odloží se o 4 období, prestiž −5 a rod věřitele vztah −10; druhé nesplacení vyvolá `e_veritele`. Rod se vztahem < 25 nepůjčí. Korouhev Bílé Brány zlevní půjčku o 2 %.
- **Doba / situace** (`SITUATIONS`, šance 10 % za období, nejvýš dvě naráz, od 4. období): neúroda, hojný rok, sucho, mor dobytka, nové ložisko, válka v Markách, piráti, znehodnocená mince, jarmark v Brodu, stávka cechů, hlad po zboží na Jihu, povodeň, drahé peníze, železná horečka. Mění ceny na trzích (`addTradeMod`), riziko karavan (`riskModifier` v `riskOf`), výrobu kraje (`productionMod` v produkci `trade.js`: mor a stávka ji zastaví, ložisko zdvojí), jídlo a daně. Když se týká hráčovy půdy, vyvolá v 75 % rozhodnutí (`e_*`, u sedláka `s_e_*`; `situationCtx` dá `{province.name}` přes `target`). Větev `economy: { endSituation: 'ctx'|klíč, situation, situationWealth, forgiveLoan, stretchLoan, tax }`. Tokeny `{sit.prov}`, `{loan.name}`, `{loan.sum}`.

### Vojevůdci, cesty šlechtice a korouhve (`js/career.js`, `js/events_path.js`, `js/banners.js`)
- **Vojevůdci** (Válka → záložka **Vojevůdci** v `war_ui.js`): každý rok tři zájemci (žoldnéř, syn kováře, cizinec, mladý rytíř, muž z rodu), umění války 2–9, věrnost, žold za období, povaha (odvážný, opatrný, lstivý, oblíbený, krutý, zkušený, úplatný). Šlechtic uživí 1 (+1 od velmože, +1 od zemského hejtmana), král 3. Vrchní velitel může **vést tažení** (`leader: 'general'` ve `war.js`; `leaderPerson`, `leaderLabel`), jeho `generalEdge` se přičítá k `warBonus` i `commanderEdge` v bitvě a ukáže se jako modifikátor v hodu u voleb s `resourceKey: 'army'` nebo `war: true`. Po vyhraném tažení se může zlepšit, po prohraném může padnout (`afterCampaign`). Úplatný při prázdné pokladně zběhne s pěti muži. Rodový tvar `{O:…|…}` = vrchní vojevůdce.
- **Rozcestí šlechtice** (`n_rozcesti`, od 6. období, dokud nezačne boj o trůn): **Meč koruny** (hodnosti Hejtman → Zemský hejtman → Maršálek, sláva vojevůdce, velká válka s Markami ve čtyřech krocích `g_tazeni_1..3`, `g_mir`; vítěz může uzavřít kroniku koncem **marsalek**), **Pán země** (panství = vlastní kraje + zabrané državy; když je rod 8 období v řadě nejmocnější s aspoň 3 panstvími, přijde `m_vrchol` s koncem **magnat**; ve 3. období té řady se rody spojí v koalici `m_koalice`), nebo **cesta ke koruně** (původní příběh z main). Na cestě meče a půdy se boj o trůn (`processThroneArc`) nespouští; obě finále i `g_kralova_zarlivost` umožní přejít na cestu ke koruně. Stav ukazuje karta **Cesta rodu** nahoře v panelu Rody.
- **Korouhve** (`k_korouhve`, vynucená): jakmile je šlechtic velmož, zemský hejtman nebo má dvě panství, nabídne se výběr korouhve: koruna a každý živý rod, jako mřížka vlajek (`banners.js` kreslí látku s erbem z `crests.js`). Na kartě je jen povaha rodu, hlava a vztah; dar spojence se ukáže až po volbě v kartě Cesta rodu. Zvolený rod se stane spojencem (+15), rod, který ho nejvíc nesnáší (`rivalOf` podle `relation`), nepřítelem (−15). Dary: koruna a Brána a Přívoz 1 zlato za období, Jelenové 1 jídlo, Rudí doplňují vojsko a s Pustopolskými zlepšují šance v boji (`pactWarEdge`), Sokolové zklidní kraje, Kříž víra a stabilita, Pustopolští prestiž, Právovští nárok, Přívozští bezpečnější karavany, Brána levnější půjčky. Spojenec se vztahem < 30 korouhev stáhne. Navazují `k_spojenec_zada`, `k_dar_spojence`, `k_rival_utoci`, `k_nova_korouhev`, a pro všechny vládce `vv_spor_generalu`, `vv_kondotier`.
- Větve: `career: { path, rank, renown, war: 'start'|'end', warScore, freeGeneral }`, `gainLand: 'target'` (kraj nebo država rodu z `eventContext.house`), `loseLand: 'newest'`, `pact: <rod>|'crown'|'break'`, `declinePact`, `generalLoyalty`.

## 5. Obrázky — jak to funguje a co chybí

**Hra si obrázky hledá sama** podle názvu souboru, když chybí, použije zálohu:

- scény: `assets/events/<id>_<male|female>.jpg` → `<id>.jpg` → `event.image` → `scene_default.jpg`
- portrét vládce: `assets/portraits/ruler_<peasant|freeman|minor_noble|noble|king>_<g>[_old].jpg` (stará verze od 55 let)
- dvůr: `assets/portraits/<role>_<g>.jpg`, u sedláka `s_<role>_<g>.jpg`
- konce: `assets/endings/ending_<typ>.jpg`; karty scénářů `assets/ui/scenario_<klíč>.jpg`

**Cílové formáty:** portréty 1024 × 1280 (4:5), scény 1024 × 1024, konce 1365 × 768.
Originály se ukládají do `assets/_source/gemini/<dávka>/`.

**Typická vada generátoru:** do spodní části (≈ 59–75 % výšky) vloží tmavý
pás, někdy dokonce jiný výřez obrazu. Pás buď vede až dolů, nebo zase skončí
(dávka kariéry: 59–84 %); `detect` vypíše i řádek konce a `place` s `FIX=` opraví
jen pás (zesvětlení plynule mezi horní a dolní hranou). `tools/images/process_batch.py` ho najde
a srovná jas a barvu. Falešné poplachy (okraj stolu, prkno) je nutné
zkontrolovat okem. Ve hře spodní třetinu scény stejně kryje tmavý přechod.

```bash
# detekce, pak umístění (FIX = soubory, kde se má pruh opravit); potřebuje Pillow + numpy
python3 tools/images/process_batch.py dir1,dir2 <scratch> <repo> detect
FIX=s_drab.jpg python3 tools/images/process_batch.py dir1,dir2 <scratch> <repo> place
```

**Co chybí (vše volitelné, hra si zatím půjčuje podobné scény):** viz stav v
`docs/gemini-prompts.md`:
- 28 scén sedláka (sekce 14.4, „dávky“ 5–7)
- 5 scén rádců a výchovy (14.5) a 6 scén obchodu (15)
- 24 scén krizí a ozvěn (13)
- případně znovu `s_krupobiti` a `s_trh` (vložený spodní pruh jen zmírněný)

---

## 6. Vyvážení (výsledky simulací)

| Scénář | Bot | Výsledek |
|---|---|---|
| Panovník | náhodné volby | medián ~33 let; zlatý věk ~38 %, kolaps ~38 %, zbytek přežije 100 let |
| Sedlák, rozumný hráč (`smart.mjs`) | práce na gruntu jen z příběhu (podzimní událost `s_prace_na_gruntu`), 35 % chybných voleb | zkrachovalý grunt ~2 % (bez podzimní události 23 %), erb medián rok ~21 |
| Sedlák, napůl chybující hráč | 60 % chybných voleb | zkrachovalý grunt ~23 % (bez podzimní události ~50 %) |
| Celá kronika, rozumný hráč | `SMART=0.4 sim_career.mjs 300 0.7` (po druhém kole) | svobodník 100 % (r. 7), erb 100 % (r. 20), velmož (r. 22), koruna ~91 % (r. 42), poprava ~2 % |
| Sedlák podle povahy pána | `natures.mjs` (scratch), 60 % / 100 % náhodných voleb | spravedlivý 1 % / 30 %, krutý 2 % / 52 %, chamtivý 7 % / 65 % zpustlých gruntů |
| Celá kronika | `sim_career.mjs`, ambice 0,7 (náhodné volby) | svobodník ~90 % (rok ~10), erb ~50 % (rok ~25), významný šlechtic ~48 %, koruna ~30–34 % (rok ~65); nejčastější konec je zpustlý grunt (~45 %) |
| Šlechtic | cílí na trůn (ambice 1), neobchoduje | trůn ~42–55 %, poprava ~35 % (noví králové teď mívají dospělé dědice, nárok je těžší; povstání bot nepoužívá) |
| Sedlák | ambice 0,5 | šlechtický stav ~45–50 %, svoboda kolem 10. roku, medián ~25 let; zbytek hlavně zpustlý grunt |
| všechny | s obchodováním | mírné zlepšení, obchod hru nerozbíjí |
| Panovník | staví všechno, co jde (bot ve scratchpadu) | zlatý věk ~49 %, kolaps ~25 % (bez stavění ~39 % / ~40 %) |
| Šlechtic | staví všechno, co jde (náhodné volby) | trůn ~25 % → ~42 %, poprav ubude |
| Sedlák | staví všechno, co jde (ambice 0) | šlechtický stav ~9 % → ~31 %, zpustlý grunt 84 % → 60 % |

Hlavní páky: šance u `n_smrt_krale` (Šlechtic), ceny `s_vykup` a `s_zemansky_statek`
a šance rytířské bitvy (Sedlák), ekonomika v `processPeasantEconomy` a `processTurnEconomy`.

Velké rody (osm, vztahy mezi nimi, 17 nových událostí; viz kap. 4): `sim_noble.mjs 400 1` ~310/400 korunováno (před: ~305–310), kolaps ~8 % (jako dřív), `sim_career` koruna ~92 % (před 89 %), svobodník medián r. 6; `sim.mjs`, `sim_peasant.mjs`, `sim_regency.mjs`, `sim_empire.mjs` a `sim_trade.mjs` bez chyb a beze změny mimo šum. Pozor: roční dar rodu smí být jídlo, víra, zlato, prestiž, stabilita nebo legitimita, **vojsko ne** (zkouška s +3 vojska ročně zdvojnásobila kolaps šlechtice).

Pokladna, doba, vojevůdci a cesty šlechtice (kap. 4): `sim_noble.mjs 400 1` (náhodné volby) korunováno ~200/400, **maršálek ~8 %**, **nejmocnější rod ~9 %**, kolaps ~14 % (main bez nich ~8 %; hry jsou ale delší, protože část rodů jde jinou cestou než ke koruně — na 1000 tahů je špatných konců méně než v main: 1,44 proti 1,73); `SMART=0.4 sim_career.mjs 300 0.7 150` koruna ~92 % (beze změny), zlatý věk ~57 % (main ~62 %: situace jsou zkouška navíc); `sim.mjs`, `sim_peasant.mjs`, `sim_war.mjs` (0 porušení), `test_houses.mjs`, `test_extinct.mjs`, `sim_trade.mjs`, `sim_empire.mjs`, `sim_regency.mjs` bez chyb. Páky: `SITUATION_CHANCE` (0,1), `TAX_LEVELS`, `LENDERS`, `MAGNATE_LANDS`/`MAGNATE_SEASONS`, prahy slávy v `g_zemsky_hejtman` (16) a `g_marsalek` (34), `generalEdge`.

---

## 7. Pracovní pravidla a přání uživatele

- **Komunikace česky**, krátce a srozumitelně; po práci říct, co se změnilo a co je potřeba od uživatele.
- **Obrázky zapracovat hned**, jakmile přijdou (zip i jednotlivé soubory); názvy nemusí sedět, třídit podle obsahu.
- **Prompty dávkově** a samostatné (uživatel je posílá do AI bez přístupu k repozitáři).
- **Hlavní menu = původní rytina**, nic na něm neměnit; žádné červené zvýraznění klikacích míst.
- **Důsledky voleb skryté** (žádné náhledy efektů ani růstu vlastností u voleb).
- **Žádné tutoriálové rady** ani vyskakovací nápovědy — uživatel je nechce.
- Hudba: hlavní téma běží celou hru, bitevní jen při bojích.
- Git: vyvíjet a pushovat jen na větev `claude/insanity-kingdom-html-game-dccy50`; **PR nevytvářet**, pokud o to uživatel výslovně nepožádá; commity končí atribučními řádky podle pokynů prostředí.
- Testovací screenshoty nikdy neukládat do repozitáře (jednou se to stalo a bylo odstraněno).

---

## 8. Nápady na další práci

- Doplnit zbývající volitelné scény (kap. 5).
- Víc ozvěn a událostí pro Sedláka (zatím 2 ozvěny), víc obchodních událostí.
- Jedinečná jména i u nové generace dvora (při nástupnictví se mohou opakovat).
- Rada zatím nezná budoucí důsledky kromě dluhů (příznaky jako `loan_taken`); šlo by ji naučit víc.
- Případně ukládání do více slotů s přehledem scénáře a přídomku vládce.
- Válka: ztráta kraje může přijít i jako protiútok po porážce; spojenci, kteří pošlou posily; obrázky válečných scén (sekce 19 promptů).
- Vojsko: drag&dropu na obrazovce rozestavení (dnes jen steppery), zbrojnice jako vlastní budova, nepřátelské obléhací stroje a lodě, žoldnéři najímaní z cizích zemí, cena verbování v jídle, ikony slotů a obrázek bitevního pole.
- Ambice: víc cílů a ambice pro dědice a rádce; úspěchy za konkrétní rozhodnutí v událostech.
- Stavění: rada, která doporučuje stavby, další události o stavbách (hlavně pro Sedláka), ozvěny navázané na stavby a obrázky budov (sekce 16 promptů).
