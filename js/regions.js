// The realm's ten kraje (lands) and the houses that hold them.
//
// The five old lands sit in the south-west of the map; the five new ones
// (Mlžná Blata, Severní Vysočina, Orlí Stráž, Stříbrná Kotlina, Vinořecko)
// ring them to the north and east. Every land has one thing it makes (good),
// a kind of terrain that decides which buildings it allows, and a lord with a
// banner. A noble who rises high enough picks one banner to stand with (pact).

export const REGIONS = [
  {
    id: 'capital', name: 'Vlčí Úděl', full: 'Vlčí Úděl (hlavní město)', isCapital: true,
    subtitle: 'Korunní země', good: 'cloth', terrain: 'plains', river: true,
    text: 'Srdce království. Úrodné pláně kolem královského hradu, odkud vede Královská cesta na všechny strany. Kdo drží Vlčí Úděl, drží korunu.',
  },
  {
    id: 'brodna', name: 'Brodná', subtitle: 'Obilnice království', good: 'grain', terrain: 'plains', river: true, coastal: true,
    text: 'Obilnice království. Řeka Brodnice tu tvoří jediný bezpečný brod a trhové město Brod žije z obchodu se zrnem.',
  },
  {
    id: 'zelezny-hreben', name: 'Železný Hřeben', subtitle: 'Hornické panství', good: 'iron', terrain: 'mountains',
    text: 'Horský hřbet bohatý na železnou rudu. Odsud pochází železo pro meče královského vojska. Horníci jsou hrdí a snadno se bouří.',
  },
  {
    id: 'sokoli-hvozd', name: 'Sokolí Hvozd', subtitle: 'Hraniční prales', good: 'furs', terrain: 'forest',
    text: 'Hluboký prales mezi královstvím a východními kraji. Žijí tu myslivci a uhlíři — a lapkové, kteří na lesních stezkách číhají na pocestné.',
  },
  {
    id: 'pobrezni-mark', name: 'Pobřežní Mark', subtitle: 'Přímořské marky', good: 'salt', terrain: 'coast', coastal: true,
    text: 'Větrné pobřeží s námořním přístavem. Kupci sem přivážejí sůl, víno a zprávy z ciziny — a s nimi i cizí nemoci.',
  },
  {
    id: 'mlzna-blata', name: 'Mlžná Blata', subtitle: 'Rašeliniště a pašerácké zátoky', good: 'amber', terrain: 'marsh', coastal: true,
    text: 'Mlhavé močály na severozápadním pobřeží. Rybáři tu po bouřích sbírají jantar a v zátokách, kam se výběrčí neodváží, přistávají lodě bez vlajky.',
  },
  {
    id: 'severni-vysocina', name: 'Severní Vysočina', subtitle: 'Horské pastviny', good: 'wool', terrain: 'highland',
    text: 'Větrné pláně za Železným Hřebenem. Horalé tu pasou ovce, tkají hrubé sukno a hlídají jediný průsmyk do Severních pustin. Králi se klaní, když musí.',
  },
  {
    id: 'orli-straz', name: 'Orlí Stráž', subtitle: 'Severovýchodní marka', good: 'horses', terrain: 'plains',
    text: 'Pohraniční marka s hradem Orlí Stráž. Na zdejších pláních se chovají nejlepší koně království a markraběcí jízda je postrachem Východních marek.',
  },
  {
    id: 'stribrna-kotlina', name: 'Stříbrná Kotlina', subtitle: 'Stříbrné doly a mincovna', good: 'silver', terrain: 'mountains',
    text: 'Kotlina sevřená horami za hvozdem. Ze zdejších dolů jde stříbro do královské mincovny ve Stříbrníku. Kdo ovládá mincovnu, ovládá cenu peněz.',
  },
  {
    id: 'vinorecko', name: 'Vinořecko', subtitle: 'Vinice a druhý přístav', good: 'wine', terrain: 'coast', coastal: true,
    text: 'Slunné stráně na jihovýchodním pobřeží. Víno z Vinořecka pije celý dvůr a přístav Ústí soupeří s Pobřežní markou o každou loď z Jihu.',
  },
];

export const REGION = Object.fromEntries(REGIONS.map((r) => [r.id, r]));

export function regionName(id) {
  return REGION[id] ? REGION[id].name : id;
}

// Banners: field tincture, optional division with a second tincture, and a charge (see heraldry.js).
// rival = the house that takes offence when you side with this one.
// perk = what standing with this banner brings (see military.js pactPerks).
export const NOBLE_HOUSES = [
  {
    id: 'brana', name: 'páni z Bílé Brány', short: 'Bílá Brána', seat: 'brodna', rival: 'rudi',
    banner: { field: 'vert', charge: 'gate', tint: 'argent' },
    motto: 'Zlato otvírá brány.',
    text: 'Nejbohatší rod v zemi. Drží obilnici Brodnou, půjčují králi peníze a za úsměvem skrývají nůž.',
    perk: 'Bankéři: levnější půjčky a obilí ze sýpek Brodné každé období.',
  },
  {
    id: 'rudi', name: 'Rudí páni z Hřebene', short: 'Rudí', seat: 'zelezny-hreben', rival: 'brana',
    banner: { field: 'gules', division: 'chief', field2: 'sable', charge: 'hammers', tint: 'or' },
    motto: 'Železo nemluví.',
    text: 'Válečnický rod z hor. Jejich kovárny zbrojí půl království a jejich trpělivost je krátká jako jejich meče.',
    perk: 'Zbrojíři: vojsko se doplňuje rychleji a v bitvě máš lepší zbroj.',
  },
  {
    id: 'sokolove', name: 'Sokolové', short: 'Sokolové', seat: 'sokoli-hvozd', rival: 'orlove',
    banner: { field: 'azure', charge: 'falcon', tint: 'argent' },
    motto: 'Vidíme dřív, než nás vidí.',
    text: 'Hrdý lesní rod, který stráží hvozd mezi královstvím a východem. Věrní, prchliví a nebezpeční, když se cítí uraženi.',
    perk: 'Zvědové: karavany ve hvozdu jsou bezpečnější a dozvíš se tajemství.',
  },
  {
    id: 'orlove', name: 'markrabata z Orlí Stráže', short: 'Orlové', seat: 'orli-straz', rival: 'sokolove',
    banner: { field: 'or', charge: 'eagle', tint: 'sable' },
    motto: 'Nad hranicí jen nebe.',
    text: 'Pohraniční markrabata s nejlepší jízdou v zemi. Králi slouží, dokud je potřebuje, a se Sokoly se hádají o každý strom na hranici.',
    perk: 'Jízda: koně do stáje a výrazně lepší šance v bitvách.',
  },
  {
    id: 'vrchovci', name: 'Vrchovci z Kamenné Brány', short: 'Vrchovci', seat: 'severni-vysocina', rival: 'rudi',
    banner: { field: 'argent', division: 'base', field2: 'sable', charge: 'peaks', tint: 'sable' },
    motto: 'Hory nepřestěhuješ.',
    text: 'Horský rod ze Severní Vysočiny. Pasou ovce, hlídají průsmyk na sever a Rudé pány z Hřebene nenávidí od doby, kdy jim vzali doly.',
    perk: 'Horalé: levní a houževnatí vojáci, bezpečnější cesta na sever.',
  },
  {
    id: 'vinoreci', name: 'páni z Vinořece', short: 'Vinořečtí', seat: 'vinorecko', rival: 'blatni',
    banner: { field: 'purpure', division: 'bend', field2: 'or', charge: 'grapes', tint: 'or' },
    motto: 'Kdo nalévá, ten vládne.',
    text: 'Rod vinařů a kupců z jihovýchodního pobřeží. Jejich víno otevírá dveře u dvora a jejich přístav Ústí krade lodě Pobřežní marce.',
    perk: 'Kupci: lepší ceny na trzích a sláva z hostin.',
  },
  {
    id: 'blatni', name: 'Blatní z Mlžných Blat', short: 'Blatní', seat: 'mlzna-blata', rival: 'vinoreci',
    banner: { field: 'teal', division: 'fess', field2: 'sable', charge: 'fish', tint: 'argent' },
    motto: 'Mlha nemá jména.',
    text: 'Starý a podivný rod z močálů. Výběrčí k nim nejezdí, pašeráci ano. O každém u dvora vědí víc, než by měli.',
    perk: 'Pašeráci: zboží bez cla, levnější lodě a tajemství z mlhy.',
  },
];

/** The crown's own banner and the lands it keeps for itself. */
export const CROWN_BANNER = { field: 'sable', charge: 'crown', tint: 'or', division: 'border', field2: 'or' };
export const CROWN_LANDS = ['capital', 'stribrna-kotlina'];

export function houseDef(id) {
  return NOBLE_HOUSES.find((h) => h.id === id);
}

/** The player's own banner, made up once from the dynasty's name. */
export function dynastyBanner(state) {
  if (state.banner) return state.banner;
  const fields = ['gules', 'azure', 'vert', 'sable', 'purpure', 'teal'];
  const charges = ['star', 'lily', 'key', 'wheel', 'cross', 'sword'];
  const tints = ['or', 'argent'];
  const divisions = ['plain', 'pale', 'chevron', 'plain', 'fess'];
  let h = 0;
  for (const ch of String(state.dynastyName || 'rod')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const field = fields[h % fields.length];
  const division = divisions[(h >> 4) % divisions.length];
  return {
    field, division, field2: division === 'plain' ? undefined : (field === 'sable' ? 'gules' : 'sable'),
    charge: charges[(h >> 8) % charges.length], tint: tints[(h >> 12) % tints.length],
  };
}
