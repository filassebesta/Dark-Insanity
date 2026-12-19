# Insanity Kingdom — předávací dokument (handoff)

Shrnutí všeho, co vzniklo v dlouhé pracovní konverzaci nad touto hrou: co hra umí,
jak je postavená, jak se s ní pracuje, co je hotové a co zbývá. Je určený pro
kohokoli, kdo na projekt naváže (člověka i další AI session).

**Větev:** `claude/insanity-kingdom-html-game-dccy50` · **Jazyk hry i komunikace:** čeština

---

## 1. Co je to za hru

Textová rozhodovací středověká strategie v prohlížeči ve stylu *The Life and
Suffering of Sir Brante*. Každé období (jaro, léto, podzim, zima) přijde
událost s textem, obrázkem a 2–4 volbami; volby mění zdroje, provincie, dvůr
a vztahy. Vládce stárne, umírá a vládu přebírá dědic. Hra se ukládá do
`localStorage`.

**Tři scénáře (tři obtížnosti), které na sebe navazují:**

| Scénář | Start | Cíl | Po vítězství |
|---|---|---|---|
| **Sedlák** (těžké) | poddaný na gruntu ve vsi Lipnice | svoboda (svobodník) → erb (drobný šlechtic) | tlačítko „Pokračovat jako šlechtic“ |
| **Šlechtic** (střední) | drobný šlechtic s tvrzí v Pobřežní marce | trůn (nárok, povstání, převrat) | tlačítko „Vládnout jako panovník“ |
| **Panovník** (snadné) | král hotového království | zlatý věk (12 období prosperity) | konec |

Jedna uložená hra tak může projít celou cestou od pluhu až ke koruně.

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
node tools/sim/sim.mjs                     # Panovník, 400 her
node tools/sim/sim_noble.mjs 400 1         # Šlechtic; 2. argument = ambice (0–1), jak často bot volí cestu k trůnu
node tools/sim/sim_peasant.mjs 400 0.5     # Sedlák; 2. argument = ambice
node tools/sim/sim_trade.mjs sedlak 200    # libovolný scénář s botem, který obchoduje (3. arg "notrade" = bez obchodu)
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
| `js/regions.js` | 10 krajů (zboží, terén, text), 7 velkých rodů s korouhví, heslem a výhodou spojenectví, korunní země |
| `js/heraldry.js` | kreslení korouhví v SVG (barvy, dělení štítu, znamení) |
| `js/economy.js` | kniha příjmů a výdajů (každá položka zvlášť), daně (3 úrovně, změna 1× za rok), stavby v krajích (sloty, doba stavby), stavby na gruntu sedláka, půjčky (3 věřitelé, úrok, nesplacení), doba = náhodné situace (neúroda, mor, piráti, horečka…) |
| `js/military.js` | vojevůdci (najímání, povahy, věrnost, velení v bitvě), kariéra šlechtice (meč koruny / pán země / koruna), hodnosti, válka v 4 fázích, magnát, moc rodů, spojenectví pod korouhví (výhody, roční příjmy, rozpad) |
| `js/panels.js` | panely Pokladna (Hospodářství u sedláka) a Vojsko, výběr korouhví |
| `js/events_economy.js` | 20 událostí doby a peněz (vynucené ze situací + běžné) |
| `js/events_career.js` | 25 událostí: rozcestí rodu, linie maršálka a magnáta, korouhve, spojenci, vojevůdci |
| `js/map.js` | interaktivní malovaná mapa (SVG nad obrázkem), vrstvy, výnosy, obchodní vrstva |
| `js/ui.js` | vykreslení karty události, výsledků, panelů, konce |
| `js/family.js` | rodina v čase: stárnutí, narození, úmrtí (i rádců), sňatky, vnoučata, nástupnictví (dítě → sourozenec), poručnictví; fronta rodinných událostí |
| `js/character.js` | list postavy (celá rodina s věkem), Síň předků, detail člena dvora, portréty podle věku |
| `js/audio.js` | hlavní téma a bitevní hudba s prolínáním, hlasitost |
| `js/events.js` | sestavuje `EVENTS` ze všech souborů níže; základní události Panovníka + klidné období |
| `js/events_more.js` | dalších 55 událostí Panovníka |
| `js/events_noble.js` | 32 událostí Šlechtice |
| `js/events_peasant.js` | 32 událostí Sedláka + krize, ozvěny a klidné období sedláka |
| `js/events_echoes.js` | krize (vyčerpané zdroje) a ozvěny rozhodnutí + tabulka `ECHO_HOOKS` |
| `js/events_court.js` | události podle povah rádců + výchova dědice u šlechtice |
| `js/events_trade.js` | přepadení karavany, piráti, cizí kupec, clo, hlad na severu, vlastní loď |
| `js/events_family.js` | rodinné události všech scénářů: smutek, poručnictví, nový sňatek vládce, křtiny a námluvy sedláka, uprázdněný úřad |
| `docs/gemini-prompts.md` | objednávkový list obrázků (prompty, stav, dávkový prompt) |
| `docs/udalosti.md` | čitelný přehled všech událostí a voleb |
| `tools/sim/` | simulace (viz výše) |
| `tools/map/compose_realm.py` | skládá dočasnou velkou mapu `realm_map.jpg` z původní malby (do doby, než přijde malba z Gemini, sekce 17.1) |
| `tools/images/process_batch.py` | zpracování dávky obrázků (detekce a oprava tmavého pruhu, ořez a změna velikosti) |

**Celkem:** ~15 000 řádků JS, 240 událostí (včetně 20 ekonomických a 25 kariérních).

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

**Efekty větve** (zpracovává `applyBranch` v `engine.js`): `marry` (vládce se žení/vdává), `heirMarry` (dědic), `regent`, `noRemarry`, `effects`,
`provinceEffects`, `courtEffects`, `replaceCourt`, `houseEffects`, `noble`
(spiknutí, tajemství), `setTier`, `newKing`, `endGame`, `hiddenEffects`
(příznaky), `traitGain`, `heirTraits`, `echo` (naplánuje ozvěnu), `music: 'battle'`,
obchodní `trade`, `tradeOffer`, `tradeMod`, `tradeStock`,
ekonomické `economy: { endSituation: 'ctx'|klíč, situation, situationWealth, freeBuild, forgiveLoan, stretchLoan, tax }`,
kariérní `career: { path, rank: n|'+1'|'-1', renown, war: 'start'|'end', warScore, freeGeneral }`,
`gainProvince: 'target'|id`, `loseProvince: 'newest'|id`, `pact: 'break'|'choose'`, `declinePact`,
`generalLoyalty`, `loseGeneral`. Volba s `war: true` je bitva (počítá se vojevůdce).
Událost s `banners: true` ukáže výběr korouhví (`resolveBannerChoice`), `situation: true` dostane kraj ze situace.

**Textové tokeny:** `{ruler.name}`, `{heir.name}`, `{chancellor.Title}`,
`{province.name}`, `{target.*}`, `{house.*}`, `{king.*}`, `{lord.*}`, `{village}`,
`{cargo.*}`, rodinné `{dead.*}`, `{newborn.*}`, `{parent.*}`, `{heir.spouseName}`,
pády titulů `{chancellor.titleGen|titleDat|titleAcc|titleIns}` (rychtáře, rychtáři, rychtářku, kovářem…)
a rodové tvary `{R:muž|žena}` (vládce), `{H:…}` (hlava rodu), `{T:…}` (cíl), `{D:…}` (dědic),
`{L:…}` (pán), `{M:…}` (manžel/ka), `{X:…}` (zesnulý), `{N:…}` (novorozeně), `{P:…}` (ovdovělý rodič),
`{C:…}`, `{A:…}`, `{Q:…}` (kancléř, maršál, špehmistr a jejich obdoby). Tokeny fungují i v nadpisech a popiscích voleb.
Nové: `{sit.prov}`, `{loan.name}`, `{loan.sum}`, `{general.name}`, `{general.trait}`, `{rank.title}`,
`{pact.name|short|land|head|headTitle}`, `{rival.short|name}` a rodové tvary `{G:…}` (vrchní vojevůdce), `{K:…}` (král).

---

## 4. Co se v konverzaci udělalo (chronologicky)

### Ekonomika, velká mapa, kariéra a korouhve (čtvrté kolo)
- **Mapa 2×:** 10 krajů místo 5 (1800 × 1200 jednotek, staré souřadnice posunuté o +352 dolů). Nové: Mlžná Blata (jantar, bažiny), Severní Vysočina (vlna), Orlí Stráž (koně, step), Stříbrná Kotlina (stříbro, mincovna, korunní země), Vinořecko (víno, přístav Ústí). Každý kraj má zboží, terén (určuje stavby) a pána s korouhví. Nové trhy Stříbrník a Ústí. Obrázek mapy je zatím složený skriptem (sekce 17.1 v gemini-prompts).
- **Ekonomika:** kniha příjmů a výdajů v panelu Pokladna (daně z krajů podle bohatství a věrnosti, žold, dvůr, trhy, doly, clo, mincovna, berně, úroky, platy vojevůdců, spojenec; jídlo: úroda, roční období, vojsko, mlýny, doba). Daně nízké/obvyklé/vysoké (1× za rok), stavby v krajích (3 sloty, hlavní město 4), půjčky (banka Bílé Brány, gilda z Ústí, lichvář; nesplacení = pokuta, vztahy, věřitelé). Bohatství krajů se pomalu přibližuje tomu, co unesou stavby.
- **Doba (náhodné situace):** 14 situací (neúroda, sucho, mor dobytka, nové ložisko, piráti, znehodnocená mince, stávka cechů, povodeň, jarmark, válka na východě, boom na Jihu, drahé peníze, stříbrná horečka, hojný rok). Mění ceny, rizika cest, jídlo, daně a výrobu; větší spustí rozhodnutí, když se týkají tvých krajů.
- **Vojevůdci:** král až 3, šlechtic 1–3 (podle titulu a hodnosti). Každý rok 3 uchazeči, najímání v panelu Vojsko, vrchní velitel přidává šanci v bitvách (umění + povaha), stárne, může zběhnout (úplatný) nebo padnout.
- **Kariéra šlechtice:** rozcestí `n_rozcesti` — Meč koruny (hejtman → zemský hejtman → maršálek → válka s Východními markami ve 4 fázích → konec „Maršálek vítězů“), Pán země (skupování panství, věna, soukromé války; konec „Pán země“ = 5 panství a nejmocnější rod 12 období v řadě; po 4 obdobích na vrcholu přijde vynucená **Koalice rodů** `m_koalice` — porážka stojí panství a cesta začíná znovu), nebo Cesta ke koruně (stávající spiknutí a nárok). Oba nové konce jdou **dohrát dál** (tlačítko „Psát kroniku dál“).
- **Korouhve:** když rod vystoupá (velmož, zemský hejtman nebo 2+ panství), přijde `k_korouhve` s výběrem z 8 korouhví (koruna + 7 rodů). Spojenec dává výhodu (např. Orlové bonus v bitvách, Blatní bezpečné moře, Bílá Brána levnější půjčky a obilí), jeho nepřítel se stane tvým. Odmítnutí → nabídka znovu za 2 roky; po 6 letech lze korouhev změnit (`k_nova_korouhev`).
- **Hratelnost (páté kolo):** události, které hráč už viděl, padají méně často (`state.eventCounts`, váha / (1 + 0,5 × počet)); povýšení na zemského hejtmana a maršálka lze zkoušet znovu (už nejsou jednorázová, každý další pokus o maršálskou hůl má +8 %); kniha Vojsko ukazuje „Další krok“ (co chybí k povýšení, k panství, ke koruně, ke korouhvi); tečka na kartách Pokladna/Vojsko, když lze stavět nebo najmout vojevůdce; značky situací na mapě; korouhve jsou nad volbou „Zatím se nepřidat“; nové události mají půjčené obrázky (`image:`), nové konce záložní pozadí.
- **Panel Rody:** korouhve všech rodů, tvůj rod a pod čí korouhví stojí; panel Vojsko ukazuje moc rodů.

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

### Obrázky pro Sedláka
- Zapracováno 31 obrázků: 8 portrétů sedláka, 10 portrétů rodiny a vsi, 3 konce, 10 scén.

---

### Rodina v čase (třetí kolo)
- **Stárnutí a smrt všech:** manžel/ka, děti, dědic i rádci stárnou a umírají (děti častěji u sedláka). Zemřelý rádce uvolní úřad a přijde vynucená událost (Panovník `smrt_radce`, Šlechtic `n_smrt_sluzebnika`, Sedlák `s_smrt_souseda`).
- **Děti a vnoučata:** vládci se rodí děti (nejstarší = dědic, ostatní v `state.children`), dědic se kolem 19–25 let sám ožení/vdá (nebo přes události) a má vlastní děti. Narození a úmrtí jsou v souhrnu období a v kronice.
- **Nástupnictví:** dědic přebírá i svou rodinu (choť, děti), ovdovělý rodič zůstává (`state.parent`), sourozenci jsou záloha, když žádné dítě nežije. Dítě na trůně dostane poručníka (`rodina_porucnictvi`) do 16 let.
- **Nový sňatek:** ovdovělý nebo svobodný vládce dostane nabídky sňatku (`rodina_snatek`, `n_snatek`, `s_snatek`).
- **Portréty podle věku:** dětský vládce má dětskou tvář, dospělý dědic dospělou (`heir_adult_*`, jinak portrét vládce stejného stavu), starý manžel/ka starou.
- **Sedlák a rodina:** v zimě malé děti ujídají zásoby a odrostlé (16+) pomáhají, první malé dítě se uživí vždy (`processPeasantEconomy`).
- **Nová hra:** nejdřív výběr scénáře, pak jméno s popisky podle scénáře (Král/Královna, Pán/Paní, Hospodář/Hospodyně).
- **Volby sedláka:** každá událost má teď 3–5 voleb; přibyly podmíněné volby podle rychtářského úřadu, svobody, rodiny a vztahů s rychtářem, kovářem a krčmářem; prázdné volby mají důsledky.

## 5. Obrázky — jak to funguje a co chybí

**Hra si obrázky hledá sama** podle názvu souboru, když chybí, použije zálohu:

- scény: `assets/events/<id>_<male|female>.jpg` → `<id>.jpg` → `event.image` → `scene_default.jpg`
- portrét vládce: `assets/portraits/ruler_<peasant|freeman|minor_noble|noble|king>_<g>[_old].jpg` (stará verze od 55 let)
- dvůr: `assets/portraits/<role>_<g>.jpg`, u sedláka `s_<role>_<g>.jpg`
- konce: `assets/endings/ending_<typ>.jpg`; karty scénářů `assets/ui/scenario_<klíč>.jpg`

**Cílové formáty:** portréty 1024 × 1280 (4:5), scény 1024 × 1024, konce 1365 × 768.
Originály se ukládají do `assets/_source/gemini/<dávka>/`.

**Typická vada generátoru:** do spodní části (≈ 67–75 % výšky) vloží tmavý
pás, někdy dokonce jiný výřez obrazu. `tools/images/process_batch.py` ho najde
a srovná jas a barvu. Falešné poplachy (okraj stolu, prkno) je nutné
zkontrolovat okem. Ve hře spodní třetinu scény stejně kryje tmavý přechod.

```bash
# detekce, pak umístění (FIX = soubory, kde se má pruh opravit); potřebuje Pillow + numpy
python3 tools/images/process_batch.py dir1,dir2 <scratch> <repo> detect
FIX=s_drab.jpg python3 tools/images/process_batch.py dir1,dir2 <scratch> <repo> place
# pruh jen přes část šířky detektor nenajde: řádek se zadá ručně (zkontrolovat náhled bandfix_*.png)
ROW=rodina_porucnictvi.jpg:692 python3 tools/images/process_batch.py dir <scratch> <repo> place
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
| Šlechtic | cílí na trůn (ambice 1), neobchoduje | trůn ~45–49 %, poprava ~38 %, vyhnanství ~7 % |
| Sedlák | ambice 0,5 | šlechtický stav ~60–65 %, svoboda kolem 9. roku, medián ~23 let; zbytek hlavně zpustlý grunt (náhodný bot bez plánování ~7 %) |
| všechny | s obchodováním | mírné zlepšení, obchod hru nerozbíjí |
| Panovník (po ekonomice, 10 krajů) | náhodné volby | zlatý věk ~35 %, kolaps ~34 %, přežije ~31 % |
| Šlechtic (po kariéře) | ambice 1, náhodná korouhev | trůn ~45 %, Maršálek ~10 %, Pán země ~6 %, poprava ~25 % |
| Šlechtic, cílený hráč (`tools/sim/sim_career.mjs <cesta>`) | drží se cesty, staví, najímá | Meč koruny: Maršálek ~50 %; Pán země: ~70 %; Koruna: trůn ~59 % |

Hlavní páky: šance u `n_smrt_krale` (Šlechtic), ceny `s_vykup` a `s_zemansky_statek`
a šance rytířské bitvy (Sedlák), ekonomika v `processPeasantEconomy` a `processTurnEconomy`.

---

## 7. Pracovní pravidla a přání uživatele

- **Komunikace česky**, krátce a srozumitelně; po práci říct, co se změnilo a co je potřeba od uživatele.
- **Obrázky zapracovat hned**, jakmile přijdou (zip i jednotlivé soubory); názvy nemusí sedět, třídit podle obsahu.
- **Prompty dávkově** a samostatné (uživatel je posílá do AI bez přístupu k repozitáři).
- **Hlavní menu = původní rytina**, nic na něm neměnit; žádné červené zvýraznění klikacích míst.
- **Důsledky voleb skryté** (žádné náhledy efektů ani růstu vlastností u voleb).
- Hudba: hlavní téma běží celou hru, bitevní jen při bojích.
- Git: vyvíjet a pushovat jen na větev zadanou prostředím (naposledy `claude/sharp-wozniak-q8utab`); **PR nevytvářet**, pokud o to uživatel výslovně nepožádá; commity končí atribučními řádky podle pokynů prostředí.
- Testovací screenshoty nikdy neukládat do repozitáře (jednou se to stalo a bylo odstraněno).

---

## 8. Nápady na další práci

- Doplnit zbývající volitelné scény (kap. 5).
- Víc ozvěn a událostí pro Sedláka (zatím 2 ozvěny), víc obchodních událostí.
- Jedinečná jména i u nové generace dvora (při nástupnictví se mohou opakovat).
- Rada zatím nezná budoucí důsledky kromě dluhů (příznaky jako `loan_taken`); šlo by ji naučit víc.
- Případně ukládání do více slotů s přehledem scénáře a přídomku vládce.
- Mapa: nahradit složenou `realm_map.jpg` malbou z Gemini (sekce 17.1), pak případně doladit polygony nových krajů v `js/map.js`.
- Sedlák by si mohl vybrat kraj, kde začíná (zatím vždy Lipnice v Brodné).
- Král by mohl mít „privilegovaný kraj“ (obdoba korouhve pro panovníka).
