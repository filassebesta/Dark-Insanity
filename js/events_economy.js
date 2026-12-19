// Economic events: the decisions that hard times ask for (situations in
// economy.js raise them through state.pendingEvent, with the land in
// {province.name}) and everyday business of the treasury.
// Branch extra (engine → economy.js applyEconomyEffects):
//   economy: { endSituation: 'ctx'|key, situation: key, situationWealth, freeBuild, forgiveLoan, stretchLoan, tax }

const RULERS = ['panovnik', 'slechtic'];
const king = (s) => s.scenario === 'panovnik';
const noble = (s) => s.scenario === 'slechtic';
const ownLand = (s) => s.provinces.find((p) => !p.lost && (!p.owner || p.owner === 'player'));
const hasLoans = (s) => (s.economy?.loans || []).length > 0;

export const ECONOMY_EVENTS = [
  // ===================== HARD TIMES (situations) =====================
  {
    id: 'e_neuroda', image: 'assets/events/n_spatna_uroda.jpg', scenarios: RULERS, forced: true, situation: true,
    title: 'Neúroda v kraji {province.name}',
    text: 'Zrno zplanulo na polích a v kraji {province.name} se mele kůra s otrubami. Obilí po celé zemi zdražuje a kupci v Brodu si mnou ruce. Lidé se dívají k {R:pánovi|paní}, který má sýpky.',
    choices: [
      {
        label: 'Otevřít sýpky a rozdat obilí',
        hintType: 'resource', hintKey: 'food',
        effects: { food: -9, prestige: 4 },
        provinceEffects: { target: { loyalty: 8, unrest: -8 } },
        economy: { endSituation: 'ctx' },
        chronicle: 'Sýpky se otevřely. V kraji {province.name} se ten rok nehladovělo a lidé si to pamatují.',
      },
      {
        label: 'Nakoupit obilí v cizině',
        hintType: 'resource', hintKey: 'gold',
        effects: { gold: -12 },
        provinceEffects: { target: { loyalty: 4, unrest: -6 } },
        economy: { endSituation: 'ctx' },
        chronicle: 'Vozy s cizím obilím přijely do kraje {province.name} dřív, než přišel hlad.',
      },
      {
        label: 'Prodávat obilí ze sýpek za vysokou cenu',
        hintType: 'resource', hintKey: 'gold',
        effects: { gold: 12, food: -5, prestige: -3 },
        provinceEffects: { target: { loyalty: -9, unrest: 12 } },
        chronicle: 'Kdo měl na zaplacení, najedl se. Kdo neměl, proklíná jméno rodu {dynastyName}.',
      },
      {
        label: 'Odpustit kraji letošní dávky',
        hintType: 'resource', hintKey: 'stability',
        effects: { gold: -6 },
        provinceEffects: { target: { loyalty: 6, unrest: -4, wealth: 2 } },
        chronicle: 'Výběrčí se letos kraji {province.name} vyhnuli. Hlad to nezahnalo, ale vděk ano.',
      },
    ],
  },
  {
    id: 'e_sucho', image: 'assets/events/sucho.jpg', scenarios: RULERS, forced: true, situation: true,
    title: 'Sucho',
    text: 'Od jara nespadla kapka. Brodnice je mělká, že se dá přejít suchou nohou, studny ve vsích vysychají a dobytek bučí žízní. Kněží volají k modlitbám, stavitelé ke studnám.',
    choices: [
      {
        label: 'Dát kopat nové studny a náhony',
        hintType: 'resource', hintKey: 'gold',
        effects: { gold: -10, stability: 3 },
        economy: { endSituation: 'sucho' },
        chronicle: 'Nové studny a náhony zachránily úrodu, kterou ještě zachránit šlo.',
      },
      {
        label: 'Uspořádat procesí za déšť',
        hintType: 'resource', hintKey: 'faith',
        isRoll: true, baseChance: 0.35, traitKey: 'patience', traitScale: 0.03, resourceKey: 'faith', resourceScale: 0.4,
        onSuccess: { effects: { faith: 8, prestige: 4 }, economy: { endSituation: 'sucho' }, chronicle: 'Třetí den procesí se přihnala bouře. Lidé padali na kolena v blátě a děkovali.' },
        onFailure: { effects: { faith: -4 }, chronicle: 'Procesí prošlo zemí třikrát. Nebe zůstalo modré a lidé si začali šeptat, že Bůh se odvrátil.' },
      },
      {
        label: 'Šetřit zásoby a čekat',
        hintType: 'trait', hintKey: 'patience',
        effects: { food: -3 },
        chronicle: 'Dvůr utáhl opasky a čekal na podzimní deště.',
      },
    ],
  },
  {
    id: 'e_mor_dobytka', image: 'assets/events/hladomor.jpg', scenarios: RULERS, forced: true, situation: true,
    title: 'Mor dobytka',
    text: 'V kraji {province.name} padají krávy a ovce, jako by je kosil neviditelný sedlák. Pastýři pálí mršiny na hranicích a sousední kraje zavírají cesty pro dobytek.',
    choices: [
      {
        label: 'Dát vybít nakažená stáda',
        hintType: 'trait', hintKey: 'strength',
        effects: { food: -4 },
        provinceEffects: { target: { wealth: -3, unrest: 5 } },
        economy: { endSituation: 'ctx' },
        traitGain: 'strength',
        chronicle: 'Stáda v kraji {province.name} šla pod nůž. Mor se zastavil, sedláci plakali.',
      },
      {
        label: 'Povolat zvěrolékaře z Jižní říše',
        hintType: 'trait', hintKey: 'intelligence',
        isRoll: true, baseChance: 0.4, traitKey: 'intelligence', traitScale: 0.04,
        effects: { gold: -6 },
        onSuccess: { effects: { gold: -6, prestige: 3 }, economy: { endSituation: 'ctx' }, traitGain: 'intelligence', chronicle: 'Cizí zvěrolékař poradil oddělit stáda a kouřit chlévy jalovcem. Mor ustal.' },
        onFailure: { effects: { gold: -6 }, provinceEffects: { target: { wealth: -3 } }, chronicle: 'Cizí zvěrolékař vzal zlato a odjel. Dobytek padal dál.' },
      },
      {
        label: 'Uzavřít kraj a nechat mor dohořet',
        hintType: 'resource', hintKey: 'stability',
        provinceEffects: { target: { loyalty: -5, wealth: -4 } },
        chronicle: 'Kraj {province.name} byl uzavřen. Mor se nikam nerozšířil, ale v kraji nezbylo skoro nic.',
      },
    ],
  },
  {
    id: 'e_lozisko', image: 'assets/events/stribrna_zila.jpg', scenarios: RULERS, forced: true, situation: true,
    title: 'Nová žíla v kraji {province.name}',
    text: 'Horníci v kraji {province.name} narazili na žílu tak bohatou, že se kámen leskne i ve tmě. Na místo se už sjíždějí kupci, dobrodruzi a lidé, kteří s krumpáčem nikdy nepracovali.',
    choices: [
      {
        label: 'Postavit tu důl na vlastní náklady',
        hintType: 'resource', hintKey: 'gold',
        effects: { gold: -12 },
        economy: { freeBuild: 'mine' },
        provinceEffects: { target: { wealth: 4 } },
        chronicle: 'Nad novou žílou vyrostl důl rodu {dynastyName}. Ruda jde do vlastních pecí.',
      },
      {
        label: 'Prodat těžební právo kupcům',
        hintType: 'resource', hintKey: 'gold',
        effects: { gold: 16 },
        economy: { endSituation: 'ctx' },
        chronicle: 'Těžební právo koupili kupci z Ústí. Zlato je v truhle, žíla v cizích rukou.',
      },
      {
        label: 'Nechat lidi kopat a vybírat desátek',
        hintType: 'resource', hintKey: 'stability',
        effects: { gold: 5 },
        provinceEffects: { target: { wealth: 3, unrest: 6 } },
        chronicle: 'Kolem žíly vyrostlo hornické městečko plné krčem a rvaček. Desátek chodí, klid ne.',
      },
    ],
  },
  {
    id: 'e_pirati', image: 'assets/events/pirati.jpg', scenarios: RULERS, forced: true,
    title: 'Černé plachty',
    text: 'Na Šedém moři se objevily lodě bez vlajky. Přepadly dvě kupecké lodě u Pobřežní marky a třetí odvlekly i s posádkou. Kapitáni odmítají vyplout a clo z přístavů vysychá.',
    choices: [
      {
        label: 'Vyzbrojit lodě a vyhnat piráty',
        hintType: 'resource', hintKey: 'army', war: true,
        isRoll: true, baseChance: 0.4, traitKey: 'strength', traitScale: 0.03, resourceKey: 'army', resourceScale: 0.5,
        onSuccess: { effects: { army: -3, gold: 6, prestige: 8 }, economy: { endSituation: 'pirati' }, chronicle: 'Pirátské lodě hoří u Mlžných Blat. Moře je zase volné a kapitáni pijí na zdraví rodu {dynastyName}.' },
        onFailure: { effects: { army: -8, prestige: -4 }, chronicle: 'Piráti znali každou mělčinu. Dvě lodě se nevrátily.' },
      },
      {
        label: 'Zaplatit pirátům, ať táhnou jinam',
        hintType: 'resource', hintKey: 'gold',
        effects: { gold: -10, prestige: -3 },
        economy: { endSituation: 'pirati' },
        chronicle: 'Piráti vzali truhlu zlata a odpluli k cizím břehům. Pro tentokrát.',
      },
      {
        label: 'Najmout pirátského kapitána proti ostatním',
        hintType: 'trait', hintKey: 'eloquence',
        isRoll: true, baseChance: 0.4, traitKey: 'eloquence', traitScale: 0.04,
        onSuccess: { effects: { gold: -4, prestige: 3 }, economy: { endSituation: 'pirati' }, traitGain: 'eloquence', chronicle: 'Kapitán Rybí Oko vzal patent a vyčistil moře od svých bývalých druhů.' },
        onFailure: { effects: { gold: -6, prestige: -5 }, chronicle: 'Pirát vzal zálohu, vypil ji v Ústí a zmizel.' },
      },
      {
        label: 'Přečkat to, piráti zase odplují',
        hintType: 'trait', hintKey: 'patience',
        effects: {},
        chronicle: 'Rod nechal moře mořem. Lodě stojí v přístavech a čekají.',
      },
    ],
  },
  {
    id: 'e_mince', image: 'assets/events/zlodej_v_pokladne.jpg', scenarios: RULERS, forced: true,
    title: 'Lehká mince',
    text: 'Po zemi koluje mince, ve které je víc mědi než stříbra. Kupci zdražují, sedláci nechtějí brát peníze za zrno a {chancellor.title} {chancellor.name} hlásí, že daně sice přicházejí, ale nejsou nic platné.',
    choices: [
      {
        label: 'Přerazit všechnu minci na poctivou',
        requires: king,
        hintType: 'resource', hintKey: 'gold',
        effects: { gold: -16, legitimacy: 6, stability: 3 },
        economy: { endSituation: 'mince' },
        chronicle: 'Královská mincovna přerazila minci. Stálo to celou truhlu, ale peníze mají zase cenu.',
      },
      {
        label: 'Razit ještě lehčí mince a vydělat na tom',
        requires: king,
        hintType: 'resource', hintKey: 'gold',
        effects: { gold: 16, stability: -6, prestige: -4 },
        provinceEffects: { '*': { loyalty: -3 } },
        chronicle: 'Mincovna razí groše, které se ohnou v prstech. Pokladna je plná, důvěra prázdná.',
      },
      {
        label: 'Chtít platby ve stříbře a v naturáliích',
        requires: noble,
        hintType: 'resource', hintKey: 'food',
        effects: { food: 6, gold: 2 },
        provinceEffects: { own: { loyalty: -4 } },
        chronicle: 'Rod {dynastyName} bere od sedláků zrno a vejce místo lehkých grošů.',
      },
      {
        label: 'Vypátrat penězokazy',
        hintType: 'trait', hintKey: 'intelligence',
        isRoll: true, baseChance: 0.35, traitKey: 'intelligence', traitScale: 0.04,
        onSuccess: { effects: { gold: 8, prestige: 4 }, economy: { endSituation: 'mince' }, traitGain: 'intelligence', chronicle: 'Penězokazecká dílna v Ústí byla vykouřena. Mistr visí na bráně a jeho stříbro je v pokladně.' },
        onFailure: { effects: { gold: -4 }, chronicle: 'Stopy vedly do Mlžných Blat a tam se ztratily v mlze.' },
      },
      {
        label: 'Přijmout ztrátu, časem se to srovná',
        hintType: 'trait', hintKey: 'patience',
        effects: {},
        chronicle: 'Dvůr počítal ztráty a čekal, až se lehká mince ztratí sama.',
      },
    ],
  },
  {
    id: 'e_cechy', image: 'assets/events/stavka_cechu.jpg', scenarios: RULERS, forced: true, situation: true,
    title: 'Cechy zavřely dílny',
    text: 'Tkalci, kováři a soukeníci v kraji {province.name} zavřeli dílny. Mistři cechů chtějí právo volit radu, nižší poplatky a zákaz cizích řemeslníků. Dokud to nedostanou, nikdo v kraji nic nevyrobí.',
    choices: [
      {
        label: 'Dát cechům jejich práva',
        hintType: 'resource', hintKey: 'stability',
        effects: { gold: -4, prestige: 2 },
        provinceEffects: { target: { loyalty: 7, wealth: 3 } },
        economy: { endSituation: 'ctx', freeBuild: 'workshop' },
        chronicle: 'Cechy dostaly svá práva a na oslavu otevřely nové dílny. Kraj {province.name} je bohatší a hlasitější.',
      },
      {
        label: 'Rozehnat stávku vojáky',
        hintType: 'resource', hintKey: 'army',
        effects: { army: -2, prestige: -2 },
        provinceEffects: { target: { unrest: 14, loyalty: -8 } },
        economy: { endSituation: 'ctx' },
        traitGain: 'strength',
        chronicle: 'Vojáci vyrazili dveře dílen a mistry odvlekli do věže. Stávka skončila, nenávist ne.',
      },
      {
        label: 'Vyjednat kompromis',
        hintType: 'trait', hintKey: 'eloquence',
        isRoll: true, baseChance: 0.45, traitKey: 'eloquence', traitScale: 0.04,
        onSuccess: { effects: { prestige: 4 }, provinceEffects: { target: { loyalty: 4 } }, economy: { endSituation: 'ctx' }, traitGain: 'eloquence', chronicle: 'Po třech dnech řečí se cechy spokojily s polovinou. Dílny se otevřely.' },
        onFailure: { provinceEffects: { target: { unrest: 6 } }, chronicle: 'Mistři cechů vyjednávání opustili s kletbou na rtech.' },
      },
    ],
  },
  {
    id: 'e_povoden', image: 'assets/events/povoden.jpg', scenarios: RULERS, forced: true, situation: true,
    title: 'Velká voda',
    text: 'Jarní tání zvedlo Brodnici z koryta. Kraj {province.name} je pod vodou, mosty odneslo a lidé sedí na střechách s tím, co stihli zachránit.',
    choices: [
      {
        label: 'Poslat vojsko na pomoc a dát lidem střechu',
        hintType: 'resource', hintKey: 'food',
        effects: { food: -6, army: -1, prestige: 5 },
        provinceEffects: { target: { loyalty: 10, unrest: -6 } },
        chronicle: 'Vojáci vytahovali lidi ze střech a dvůr živil celé vsi. Kraj {province.name} na to nezapomene.',
      },
      {
        label: 'Postavit hráze, ať se to neopakuje',
        hintType: 'resource', hintKey: 'gold',
        effects: { gold: -14 },
        provinceEffects: { target: { wealth: 5, loyalty: 3 } },
        economy: { endSituation: 'ctx' },
        chronicle: 'Podél Brodnice vyrostly hráze. Příští velká voda se o ně zarazí.',
      },
      {
        label: 'Ať si kraj poradí sám',
        hintType: 'resource', hintKey: 'gold',
        provinceEffects: { target: { loyalty: -8, unrest: 8, wealth: -3 } },
        chronicle: 'Pomoc nepřišla. V kraji {province.name} se o rodu {dynastyName} od té doby mluví jen šeptem a se zaťatými pěstmi.',
      },
    ],
  },
  {
    id: 'e_horecka', image: 'assets/events/stribrna_zila.jpg', scenarios: ['panovnik'], forced: true,
    title: 'Stříbrná horečka',
    text: 'Ve Stříbrné Kotlině se našlo stříbro v potocích. Ze všech krajů se tam hrnou lidé s rýči a pánvemi, pole zůstávají neoraná a ve Stříbrníku se za noc postaví víc krčem než za rok kostelů.',
    choices: [
      {
        label: 'Vyhlásit stříbro majetkem koruny',
        hintType: 'resource', hintKey: 'legitimacy',
        effects: { gold: 14, legitimacy: 3 },
        provinceEffects: { 'stribrna-kotlina': { unrest: 12 } },
        chronicle: 'Královští výběrčí stojí u každého potoka. Stříbro teče do mincovny a hněv do krčem.',
      },
      {
        label: 'Vybírat poplatek z každé pánve',
        hintType: 'resource', hintKey: 'gold',
        effects: { gold: 8 },
        provinceEffects: { 'stribrna-kotlina': { wealth: 6, unrest: 4 } },
        chronicle: 'Každý zlatokop platí groš za den. Stříbrník roste jako houba po dešti.',
      },
      {
        label: 'Zakázat to a poslat lidi zpět na pole',
        hintType: 'resource', hintKey: 'food',
        effects: { food: 4, prestige: -3 },
        economy: { endSituation: 'stribrna_horecka' },
        chronicle: 'Vojáci zahnali zlatokopy domů. Pole jsou zoraná, potoky plné stříbra, které nikdo nesmí brát.',
      },
    ],
  },
  {
    id: 'e_veritele', image: 'assets/events/lichvar_splatka.jpg', scenarios: RULERS, forced: true,
    requires: hasLoans,
    title: 'Věřitelé u brány',
    text: 'Posel {loan.name} přijel s listinou a s ozbrojenou družinou. Dluh narostl na {loan.sum} a věřitelé už nechtějí sliby. Buď peníze, nebo zástava — a zástavou bývá půda.',
    choices: [
      {
        label: 'Splatit, co se dá, a zbytek odpustit za ústupky',
        hintType: 'resource', hintKey: 'gold',
        effects: { gold: -18, prestige: -3 },
        economy: { forgiveLoan: true },
        chronicle: 'Pokladna se vyprázdnila, ale dluh je pryč. Věřitelé odjeli s úsměvem.',
      },
      {
        label: 'Vyjednat odklad',
        hintType: 'trait', hintKey: 'eloquence',
        isRoll: true, baseChance: 0.45, traitKey: 'eloquence', traitScale: 0.04,
        onSuccess: { economy: { stretchLoan: true }, traitGain: 'eloquence', chronicle: 'Věřitelé dali odklad. Za vyšší úrok, ale dali.' },
        onFailure: { effects: { prestige: -6, gold: -6 }, economy: { stretchLoan: true }, chronicle: 'Věřitelé zabavili stříbro z hradní kaple a dali odklad, jen aby bylo co brát i příště.' },
      },
      {
        label: 'Vyhnat věřitele a dluh neuznat',
        hintType: 'trait', hintKey: 'strength',
        effects: { prestige: -10, stability: -3 },
        economy: { forgiveLoan: true },
        houseEffects: { brana: { attitude: -20 }, vinoreci: { attitude: -10 } },
        chronicle: 'Posel věřitelů odjel bez peněz a bez klobouku. Žádný bankéř v zemi už rodu {dynastyName} nepůjčí rád.',
      },
    ],
  },

  // ===================== EVERYDAY BUSINESS =====================
  {
    id: 'e_mestska_prava', image: 'assets/events/n_trzni_pravo.jpg', scenarios: RULERS, cooldown: 14, minTurn: 4,
    target: (s) => ownLand(s)?.id,
    title: 'Městská práva',
    text: 'Konšelé z největšího města v kraji {province.name} přišli s měšcem a s prosbou: chtějí městská práva, vlastní soud, trh a hradby. Za to nabízejí stříbro hned a poslušnost navždy.',
    choices: [
      {
        label: 'Udělit městská práva',
        hintType: 'resource', hintKey: 'gold',
        effects: { gold: 12, prestige: 3 },
        provinceEffects: { target: { wealth: 4, loyalty: 4 } },
        economy: { freeBuild: 'market' },
        chronicle: 'Město v kraji {province.name} dostalo práva, trh a pečeť. Konšelé platí a chválí.',
      },
      {
        label: 'Udělit je, ale za dvojnásobek',
        hintType: 'trait', hintKey: 'eloquence',
        isRoll: true, baseChance: 0.45, traitKey: 'eloquence', traitScale: 0.04,
        onSuccess: { effects: { gold: 22 }, economy: { freeBuild: 'market' }, traitGain: 'eloquence', chronicle: 'Konšelé zaplatili dvakrát tolik a ještě děkovali.' },
        onFailure: { effects: { prestige: -3 }, provinceEffects: { target: { loyalty: -5 } }, chronicle: 'Konšelé odešli uraženi. Město ví, kdo si cení jeho stříbra víc než jeho věrnosti.' },
      },
      {
        label: 'Odmítnout, měšťané by brzy chtěli víc',
        hintType: 'resource', hintKey: 'stability',
        provinceEffects: { target: { loyalty: -3 } },
        chronicle: 'Město zůstalo městem bez práv. Měšťané si to zapsali.',
      },
    ],
  },
  {
    id: 'e_stavitel', image: 'assets/events/katedrala.jpg', scenarios: RULERS, cooldown: 16, minTurn: 3,
    title: 'Mistr stavitel',
    text: 'Ke dvoru dorazil mistr stavitel Kryštof z Jižní říše, který stavěl mosty přes moře a věže do mraků. Za poloviční cenu nabízí postavit, co {R:pán|paní} bude chtít. Jen musí začít hned.',
    choices: [
      {
        label: 'Postavit nové tržiště',
        hintType: 'resource', hintKey: 'gold',
        effects: { gold: -9 },
        economy: { freeBuild: 'market' },
        chronicle: 'Mistr Kryštof postavil tržiště s kamennými podloubími. Kupci se tam hádají o místa.',
      },
      {
        label: 'Postavit kamennou cestu',
        hintType: 'resource', hintKey: 'gold',
        effects: { gold: -8 },
        economy: { freeBuild: 'road' },
        chronicle: 'Kamenná cesta mistra Kryštofa vede přes kraj rovně jako šíp.',
      },
      {
        label: 'Postavit hradby',
        hintType: 'resource', hintKey: 'gold',
        effects: { gold: -11 },
        economy: { freeBuild: 'fort' },
        chronicle: 'Hradby mistra Kryštofa jsou tak hladké, že po nich nevyleze ani kočka.',
      },
      {
        label: 'Poslat ho dál',
        hintType: 'trait', hintKey: 'patience',
        effects: {},
        chronicle: 'Mistr Kryštof odjel stavět k jinému dvoru.',
      },
    ],
  },
  {
    id: 'e_vybercich', image: 'assets/events/n_kraluv_vybirci.jpg', scenarios: RULERS, cooldown: 14, minTurn: 5,
    title: 'Výběrčí, kteří kradou',
    text: '{chancellor.Title} {chancellor.name} položil{C:|a} na stůl dvě knihy. V jedné je, kolik daní vybrali výběrčí, ve druhé, kolik jich došlo do pokladny. Čísla se neshodují ani zdaleka.',
    choices: [
      {
        label: 'Dát účty prověřit a zloděje najít',
        hintType: 'trait', hintKey: 'intelligence',
        isRoll: true, baseChance: 0.5, traitKey: 'intelligence', traitScale: 0.04,
        onSuccess: { effects: { gold: 12 }, traitGain: 'intelligence', chronicle: 'Tři výběrčí přišli o úřad i o to, co nakradli. Pokladna se vzpamatovala.' },
        onFailure: { effects: { gold: -3 }, courtEffects: { chancellor: { loyalty: -5 } }, chronicle: 'Vyšetřování nic nenašlo. Výběrčí se smáli a {chancellor.title} se urazil{C:|a}.' },
      },
      {
        label: 'Pověsit jednoho pro výstrahu ostatním',
        hintType: 'trait', hintKey: 'strength',
        effects: { gold: 5, prestige: 2 },
        provinceEffects: { '*': { loyalty: -2 } },
        chronicle: 'Na šibenici u Královské cesty visí výběrčí. Ostatní teď kradou opatrněji.',
      },
      {
        label: 'Nechat to být, každý výběrčí trochu krade',
        hintType: 'trait', hintKey: 'patience',
        effects: { gold: -4 },
        chronicle: 'Rod mávl rukou. Výběrčí si všimli.',
      },
    ],
  },
  {
    id: 'e_kupecka_spolecnost', image: 'assets/events/kupecka_gilda.jpg', scenarios: RULERS, cooldown: 18, minTurn: 6,
    requires: (s) => s.resources.gold >= 18,
    title: 'Podíl v kupecké společnosti',
    text: 'Kupci z Ústí zakládají společnost, která chce posílat lodě až za Jižní říši pro koření a hedvábí. Hledají společníky s vlastním zlatem. Kdo vloží, může zbohatnout — nebo přijít o všechno, co leží na dně moře.',
    choices: [
      {
        label: 'Vložit 15 zlatých',
        hintType: 'trait', hintKey: 'intelligence',
        isRoll: true, baseChance: 0.5, traitKey: 'intelligence', traitScale: 0.03,
        onSuccess: { effects: { gold: 18, prestige: 3 }, traitGain: 'intelligence', chronicle: 'Lodě se vrátily s kořením. Podíl rodu {dynastyName} vynesl víc než dvojnásobek.' },
        onFailure: { effects: { gold: -15 }, chronicle: 'Lodě zmizely v bouři za Jižní říší. Se zlatem rodu na palubě.' },
      },
      {
        label: 'Vložit málo, jen pro jistotu',
        hintType: 'resource', hintKey: 'gold',
        isRoll: true, baseChance: 0.55,
        onSuccess: { effects: { gold: 6 }, chronicle: 'Malý podíl, malý zisk. Ale zisk.' },
        onFailure: { effects: { gold: -5 }, chronicle: 'I malý podíl leží teď na dně moře.' },
      },
      {
        label: 'Zlato patří do truhly, ne na moře',
        hintType: 'trait', hintKey: 'patience',
        effects: {},
        chronicle: 'Rod nevložil nic. Co kdyby.',
      },
    ],
  },
  {
    id: 'e_padelatel', image: 'assets/events/ztracena_listina.jpg', scenarios: RULERS, cooldown: 20, minTurn: 6,
    title: 'Penězokaz',
    text: 'Stráže chytily muže, který v klášterním sklepě razil groše z olova potaženého stříbrem. Jsou tak dobré, že je nepoznal ani {chancellor.title}. Muž se třese a nabízí své umění.',
    choices: [
      {
        label: 'Popravit ho podle zákona',
        hintType: 'resource', hintKey: 'faith',
        effects: { prestige: 3, faith: 2 },
        chronicle: 'Penězokaz byl podle starého zákona uvařen v kotli na náměstí. Dav mlčel.',
      },
      {
        label: 'Najmout ho do vlastní mincovny',
        hintType: 'resource', hintKey: 'gold',
        effects: { gold: 14, prestige: -2 },
        economy: { situation: 'mince' },
        chronicle: 'Penězokaz razí groše pro rod {dynastyName}. Pokladna se plní a mince ztrácí váhu.',
      },
      {
        label: 'Vzít výkupné a nechat ho utéct',
        hintType: 'resource', hintKey: 'gold',
        effects: { gold: 6 },
        chronicle: 'Penězokaz zaplatil a zmizel. Za rok se jeho groše objevily ve Stříbrníku.',
      },
    ],
  },

  // ===================== THE PEASANT'S HARD TIMES =====================
  {
    id: 's_e_neuroda', image: 'assets/events/s_spatna_uroda.jpg', scenario: 'sedlak', forced: true, situation: true,
    title: 'Neúroda',
    text: 'Klasy na polích kolem vsi {village} jsou prázdné. Kupci v Brodu chtějí za měřici obilí tolik, co dřív za tři, a {lord.title} {lord.name} přesto čeká na svou dávku.',
    choices: [
      {
        label: 'Podělit se se sousedy o to, co máme',
        hintType: 'resource', hintKey: 'prestige',
        effects: { food: -6, prestige: 8 },
        courtEffects: { chancellor: { loyalty: 5 } },
        chronicle: 'Hospodářství {dynastyName} se podělilo o zrno. Ves na to nezapomene.',
      },
      {
        label: 'Prodat zrno kupcům, dokud je drahé',
        hintType: 'resource', hintKey: 'gold',
        effects: { food: -8, gold: 7, prestige: -4 },
        chronicle: 'Zrno odjelo do Brodu za dobrou cenu. Sousedé se dívali, jak vozy odjíždějí.',
      },
      {
        label: 'Poprosit pána o úlevu z dávek',
        hintType: 'trait', hintKey: 'eloquence',
        isRoll: true, baseChance: 0.35, traitKey: 'eloquence', traitScale: 0.04, resourceKey: 'favor', resourceScale: 0.4,
        onSuccess: { effects: { food: 5, favor: -2 }, traitGain: 'eloquence', chronicle: 'Pán letos odpustil polovinu dávky. Řekl, že jen tentokrát.' },
        onFailure: { effects: { favor: -6 }, chronicle: 'Pán odpověděl, že hlad je věc sedláků a dávka věc jeho.' },
      },
      {
        label: 'Utáhnout opasky a vydržet',
        hintType: 'trait', hintKey: 'patience',
        effects: { food: -2, army: -2 },
        chronicle: 'Jedlo se jednou denně. Čeleď reptala, ale vydržela.',
      },
    ],
  },
  {
    id: 's_e_sucho', image: 'assets/events/sucho.jpg', scenario: 'sedlak', forced: true, situation: true,
    title: 'Sucho na gruntu',
    text: 'Studna na dvoře vydává jen bahno a potok za stodolou se proměnil v kamenitou cestu. Dobytek bučí, žito žloutne. Bez vody nebude na podzim co sklízet.',
    choices: [
      {
        label: 'Vykopat novou studnu',
        hintType: 'resource', hintKey: 'army',
        effects: { gold: -3, army: -2, stability: 4 },
        economy: { endSituation: 'sucho' },
        chronicle: 'Celá čeleď kopala týden. Ve čtyřiceti loktech narazili na vodu.',
      },
      {
        label: 'Nosit vodu z řeky každý den',
        hintType: 'trait', hintKey: 'strength',
        effects: { army: -3 },
        traitGain: 'strength',
        chronicle: 'Vědra z řeky nosil kdo mohl. Úroda byla menší, ale byla.',
      },
      {
        label: 'Pomodlit se a čekat na déšť',
        hintType: 'resource', hintKey: 'faith',
        effects: { faith: 3, food: -3 },
        chronicle: 'Déšť přišel pozdě, ale přišel.',
      },
    ],
  },
  {
    id: 's_e_mor_dobytka', image: 'assets/events/hladomor.jpg', scenario: 'sedlak', forced: true, situation: true,
    title: 'Dobytek padá',
    text: 'Sousedovi padly dvě krávy, kovářovi kůň. Na pastvině za vsí leží mršiny a pastýři říkají, že nemoc chodí od stáda ke stádu jako mlha.',
    choices: [
      {
        label: 'Zavřít vlastní dobytek do chléva a nikoho k němu nepouštět',
        hintType: 'trait', hintKey: 'patience',
        isRoll: true, baseChance: 0.55, traitKey: 'patience', traitScale: 0.03,
        onSuccess: { effects: { food: -1 }, chronicle: 'Vlastní dobytek přežil. Celé týdny ho nikdo cizí neviděl.' },
        onFailure: { effects: { food: -6, stability: -6 }, chronicle: 'Nemoc si cestu do chléva našla. Ze tří krav zůstala jedna.' },
      },
      {
        label: 'Prodat dobytek dřív, než onemocní',
        hintType: 'resource', hintKey: 'gold',
        effects: { gold: 6, stability: -5 },
        chronicle: 'Krávy odešly na trh v Brodu. Peníze jsou v truhle, chlév prázdný.',
      },
      {
        label: 'Zavolat bylinkářku',
        hintType: 'resource', hintKey: 'gold',
        effects: { gold: -2, faith: -2 },
        isRoll: true, baseChance: 0.45,
        onSuccess: { effects: { gold: -2, faith: -2, prestige: 3 }, economy: { endSituation: 'ctx' }, chronicle: 'Bylinkářka vykouřila chlévy a nemoc ustoupila. Farář se mračí.' },
        onFailure: { effects: { gold: -2, food: -4 }, chronicle: 'Byliny nepomohly. Farář říká, že to byl trest.' },
      },
    ],
  },
  {
    id: 's_e_mince', image: 'assets/events/s_trh.jpg', scenario: 'sedlak', forced: true,
    title: 'Groše, co se ohýbají',
    text: 'Kupec, který koupil tvé zrno, zaplatil groši, které se ohýbají v prstech. Krčmář je bere jen za polovic a {lord.title} {lord.name} chce dávku jen v dobré minci.',
    choices: [
      {
        label: 'Prodávat jen za zboží, ne za peníze',
        hintType: 'trait', hintKey: 'intelligence',
        effects: { food: 4, gold: -2 },
        traitGain: 'intelligence',
        chronicle: 'Hospodář měnil zrno za sůl, železo a plátno. Lehké groše ho nezajímají.',
      },
      {
        label: 'Udat kupce rychtáři',
        hintType: 'resource', hintKey: 'favor',
        effects: { gold: 3, favor: 3 },
        courtEffects: { chancellor: { loyalty: 4 } },
        chronicle: 'Kupec skončil v kládě a musel vyplatit poctivou minci.',
      },
      {
        label: 'Utratit lehké groše rychle, než ztratí cenu',
        hintType: 'resource', hintKey: 'gold',
        effects: { gold: -3, stability: 2 },
        chronicle: 'Groše odešly za nový pluh. Lepší pluh než bezcenné peníze.',
      },
    ],
  },
  {
    id: 's_e_povoden', image: 'assets/events/povoden.jpg', scenario: 'sedlak', forced: true, situation: true,
    title: 'Velká voda',
    text: 'Brodnice se vylila z břehů. Voda stojí na polích, v chlévě je po kolena a sousedé na druhém konci vsi volají o pomoc ze střech.',
    choices: [
      {
        label: 'Nejdřív zachránit sousedy',
        hintType: 'resource', hintKey: 'prestige',
        effects: { prestige: 10, food: -4, stability: -3 },
        traitGain: 'strength',
        chronicle: 'Hospodář s čeledí převáželi sousedy na vratech od stodoly. Ves mu za to vděčí.',
      },
      {
        label: 'Zachránit dobytek a zásoby',
        hintType: 'resource', hintKey: 'food',
        effects: { food: -1, prestige: -4 },
        chronicle: 'Dobytek a zrno jsou na půdě v suchu. Sousedé si zapamatovali, kdo se nepřišel podívat.',
      },
      {
        label: 'Kopat strouhy a svést vodu z polí',
        hintType: 'resource', hintKey: 'army',
        effects: { army: -2, stability: 2 },
        economy: { endSituation: 'ctx' },
        chronicle: 'Strouhy svedly vodu do potoka. Pole se do jara vzpamatují.',
      },
    ],
  },
];
