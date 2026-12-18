// The economy: a ledger of where every coin and every sack of grain comes from.
//
// Every season the treasury collects taxes from the lands (how much depends on
// their wealth, their loyalty and the tax policy), pays the soldiers, the court,
// the generals and the interest on loans, and takes in what the buildings yield.
// Lands grow richer or poorer over time: buildings raise what a land can
// become, heavy taxes and unrest wear it down. Situations (a failed harvest, a
// war in the east, a debased coin...) come and go and push prices, harvests
// and taxes for a few seasons; the bigger ones ask for a decision (events_economy.js).
// No DOM here — ui.js draws the treasury, engine.js runs processEconomy each season.

import { clamp, randInt } from './data.js';
import { REGION, regionName, NOBLE_HOUSES } from './regions.js';
import { makeChronicleEntry } from './state.js';
import { addTradeMod, ensureTrade, GOODS } from './trade.js';

// ---------- tax policy ----------

export const TAX_LEVELS = {
  low: { label: 'Nízké', text: 'Lidé si oddechnou, kraje bohatnou a jsou věrnější, ale pokladna je hubenější.', mult: 0.7, loyalty: 6, unrest: -5, wealth: 5 },
  normal: { label: 'Obvyklé', text: 'Co se vybíralo vždycky. Nikdo nejásá, nikdo se nebouří.', mult: 1, loyalty: 0, unrest: 0, wealth: 0 },
  high: { label: 'Vysoké', text: 'Pokladna se plní, ale kraje chudnou, reptají a nepokoje rostou.', mult: 1.4, loyalty: -7, unrest: 9, wealth: -7 },
};

// ---------- buildings ----------
// where: terrain kinds (or 'coastal'), any when missing; peasant: farm improvements instead
export const BUILDINGS = {
  mill: { name: 'Mlýn', cost: 14, time: 2, text: 'Mele obilí celého kraje. Víc jídla každé období.', where: ['plains', 'coast', 'marsh', 'forest', 'highland'] },
  market: { name: 'Tržiště', cost: 18, time: 3, text: 'Trhové právo a kamenné krámy. Daně z trhu a rostoucí bohatství.' },
  mine: { name: 'Důl', cost: 24, time: 4, text: 'Nové šachty. Kraj vyrábí víc svého zboží a platí víc.', where: ['mountains', 'highland'] },
  harbor: { name: 'Přístav', cost: 26, time: 4, text: 'Molo a sklady. Clo z lodí a bezpečnější plavba.', where: ['coastal'] },
  road: { name: 'Kamenná cesta', cost: 16, time: 3, text: 'Dlážděná cesta přes kraj. Karavany jsou rychlejší a bezpečnější, kraj klidnější.' },
  fort: { name: 'Hradby', cost: 22, time: 4, text: 'Kamenné hradby a strážní věže. Méně nepokojů, silnější posádka.' },
  church: { name: 'Kostel', cost: 15, time: 3, text: 'Kostel s farou. Víra roste, kraj je věrnější.' },
  workshop: { name: 'Dílny', cost: 20, time: 3, text: 'Řemeslníci, kteří zpracují, co kraj dává. Víc zboží do skladu.' },
  stud: { name: 'Hřebčín', cost: 22, time: 4, text: 'Chov válečných koní. Koně do skladu a jízda pro vojsko.', where: ['plains', 'highland'] },
  vineyard: { name: 'Vinice', cost: 18, time: 4, text: 'Vinice na osluněných stráních. Víno do skladu.', where: ['coast', 'plains'] },
};
export const MINT = { name: 'Královská mincovna', text: 'Razí mince ze stříbra z Kotliny. Kdo drží Kotlinu, má zlato navíc.' };

export const FARM_BUILDINGS = {
  barn: { name: 'Nová stodola', cost: 9, time: 2, text: 'Suchá stodola. V zimě se tolik nezkazí.' },
  cowshed: { name: 'Chlév pro krávy', cost: 12, time: 2, text: 'Mléko a sýry na jaře a v létě.' },
  beehive: { name: 'Včelín', cost: 7, time: 2, text: 'Med a vosk na prodej každý podzim.' },
  orchard: { name: 'Ovocný sad', cost: 10, time: 4, text: 'Jablka a švestky. Zásoby na podzim, ale roste pomalu.' },
  pond: { name: 'Rybníček', cost: 14, time: 3, text: 'Kapři pro postní dny. Trochu jídla každé období.' },
};

const SLOTS = (state, prov) => (prov.isCapital ? 4 : 3) + (state.scenario === 'slechtic' && state.ruler.statusTier >= 4 ? 1 : 0);

export function buildingCost(state, key) {
  if (state.scenario === 'sedlak') return FARM_BUILDINGS[key].cost;
  const b = BUILDINGS[key];
  return state.scenario === 'panovnik' ? Math.round(b.cost * 1.5) : b.cost;
}

// ---------- loans ----------

export const LENDERS = {
  banka: { name: 'Bankéři z Bílé Brány', rate: 0.05, house: 'brana', sizes: { panovnik: [25, 50], slechtic: [15, 35], sedlak: [5, 10] } },
  gilda: { name: 'Kupecká gilda z Ústí', rate: 0.06, house: 'vinoreci', sizes: { panovnik: [20, 40], slechtic: [12, 25], sedlak: [4, 8] } },
  lichvar: { name: 'Lichvář z Brodu', rate: 0.09, sizes: { panovnik: [15, 30], slechtic: [10, 20], sedlak: [3, 6] } },
};
const LOAN_TERM = 8;
const MAX_LOANS = 2;

// ---------- situations: what the times bring ----------
// fx are applied per season while a situation lasts; mods go to trade (prices, risk).
export const SITUATIONS = {
  neuroda: { title: 'Neúroda', province: true, turns: [3, 4], text: 'V kraji {p} zrno na polích zplanulo. Obilí zdražuje po celé zemi.', food: -2, wealthOnce: -4, price: { good: 'grain', mult: 1.45 }, event: 'e_neuroda', eventS: 's_e_neuroda' },
  hojnost: { title: 'Hojný rok', turns: [3, 4], text: 'Klasy se ohýbají pod zrnem po celé zemi. Sýpky se plní, obilí zlevňuje.', food: 2, price: { good: 'grain', mult: 0.75 } },
  sucho: { title: 'Sucho', turns: [2, 3], seasons: [1], text: 'Celé léto nezapršelo. Studny vysychají a úroda je hubená.', food: -2, event: 'e_sucho', eventS: 's_e_sucho' },
  mor_dobytka: { title: 'Mor dobytka', province: true, turns: [3, 4], text: 'V kraji {p} padá dobytek po stovkách.', food: -1, wealthOnce: -5, halt: true, event: 'e_mor_dobytka', eventS: 's_e_mor_dobytka' },
  lozisko: { title: 'Nové ložisko', province: true, terrain: ['mountains', 'highland'], turns: [6, 8], text: 'Horníci v kraji {p} narazili na bohatou žílu.', boost: 0.35, wealthOnce: 4, event: 'e_lozisko' },
  valka_vychod: { title: 'Válka ve Východních markách', turns: [4, 6], text: 'Markrabata na východě se pobila mezi sebou. Za železo a koně platí zlatem, cesty přes hvozd jsou nebezpečné.', price: { dest: 'east', mult: 1.45 }, risk: { dest: 'east', add: 0.12 } },
  pirati: { title: 'Piráti na Šedém moři', turns: [3, 5], text: 'Pod černými plachtami se na moři objevily cizí lodě. Žádná loď není v bezpečí.', risk: { sea: true, add: 0.14 }, event: 'e_pirati' },
  mince: { title: 'Znehodnocená mince', turns: [4, 6], text: 'V zemi koluje mince s víc mědí než stříbra. Ceny rostou a daně ztrácejí cenu.', tax: -0.2, price: { mult: 1.15 }, event: 'e_mince', eventS: 's_e_mince' },
  jarmark: { title: 'Velký jarmark v Brodu', turns: [2, 2], seasons: [2], text: 'Do Brodu se sjeli kupci z celé země i z ciziny. Na trhu se platí víc než jindy.', price: { dest: 'brod', mult: 1.3 } },
  stavka: { title: 'Stávka cechů', province: true, provinces: ['capital', 'vinorecko', 'pobrezni-mark'], turns: [2, 3], text: 'Cechy v kraji {p} zavřely dílny a nepracují, dokud nedostanou svá práva.', halt: true, tax: -0.15, event: 'e_cechy' },
  boom_jih: { title: 'Hlad po zboží na Jihu', turns: [3, 4], text: 'Jižní říše staví nové paláce a lodě. Za kožešiny, železo a jantar platí, co si kdo řekne.', price: { dest: 'south', mult: 1.4 } },
  povoden: { title: 'Povodeň na Brodnici', provinces: ['brodna', 'capital'], province: true, turns: [2, 2], seasons: [0], text: 'Jarní tání zvedlo Brodnici z koryta. Kraj {p} je pod vodou.', food: -1, wealthOnce: -6, event: 'e_povoden', eventS: 's_e_povoden' },
  lichva: { title: 'Drahé peníze', turns: [4, 6], text: 'Banky a lichváři zdražili půjčky. Kdo je dlužen, platí víc.', interest: 0.03 },
  stribrna_horecka: { title: 'Stříbrná horečka', turns: [4, 5], text: 'Ve Stříbrné Kotlině se našlo stříbro i v potocích. Lidé se tam hrnou ze všech krajů.', fixed: 'stribrna-kotlina', boost: 0.3, wealthOnce: 6, event: 'e_horecka' },
};

export const SITUATION_CHANCE = 0.2;

// ---------- state ----------

export function ensureEconomy(state) {
  if (!state.economy) {
    state.economy = { tax: 'normal', buildings: {}, construction: [], loans: [], situations: [], ledger: null, nextId: 1, taxYear: null };
  }
  const e = state.economy;
  if (state.scenario !== 'sedlak' && state.provinces.some((p) => p.id === 'stribrna-kotlina')) {
    e.buildings['stribrna-kotlina'] = e.buildings['stribrna-kotlina'] || [];
  }
  return e;
}

export function builtIn(state, provId) {
  return (ensureEconomy(state).buildings[provId] || []);
}

export function hasBuilding(state, provId, key) {
  return builtIn(state, provId).includes(key);
}

function ownLands(state) {
  return state.provinces.filter((p) => !p.lost && (!p.owner || p.owner === 'player'));
}

/** Buildings a land allows, with the reason a building is not possible. */
export function buildOptions(state, provId) {
  const e = ensureEconomy(state);
  if (state.scenario === 'sedlak') {
    const done = e.buildings.farm || [];
    return Object.entries(FARM_BUILDINGS).map(([key, b]) => ({
      key, ...b, cost: b.cost,
      why: done.includes(key) ? 'Už stojí.'
        : e.construction.some((c) => c.key === key) ? 'Staví se.'
          : e.construction.length ? 'Na gruntu se už jedna stavba dělá.'
            : state.resources.gold < b.cost ? `Potřebuješ ${b.cost} grošů.` : null,
    }));
  }
  const prov = state.provinces.find((p) => p.id === provId);
  const region = REGION[provId] || {};
  const list = builtIn(state, provId);
  const slots = SLOTS(state, prov);
  const busy = e.construction.some((c) => c.prov === provId);
  return Object.entries(BUILDINGS).map(([key, b]) => {
    const fits = !b.where || b.where.includes(region.terrain) || (b.where.includes('coastal') && region.coastal);
    const cost = buildingCost(state, key);
    let why = null;
    if (!fits) why = 'Sem se nehodí.';
    else if (list.includes(key)) why = 'Už stojí.';
    else if (busy) why = 'V kraji se už staví.';
    else if (list.length >= slots) why = `Kraj unese nejvýš ${slots} stavby.`;
    else if (state.resources.gold < cost) why = `Potřebuješ ${cost} zlata.`;
    return { key, ...b, cost, fits, why };
  }).filter((o) => o.fits);
}

export function startBuilding(state, provId, key) {
  const e = ensureEconomy(state);
  const opt = buildOptions(state, provId).find((o) => o.key === key);
  if (!opt || opt.why) return { error: opt ? opt.why : 'Tohle se postavit nedá.' };
  const def = state.scenario === 'sedlak' ? FARM_BUILDINGS[key] : BUILDINGS[key];
  state.resources.gold = clamp(state.resources.gold - opt.cost);
  e.construction.push({ prov: state.scenario === 'sedlak' ? 'farm' : provId, key, done: state.turn + def.time });
  const where = state.scenario === 'sedlak' ? 'na gruntu' : `v kraji ${regionName(provId)}`;
  return { message: `Začala stavba: ${def.name} ${where}. Hotovo za ${def.time} ${def.time < 5 ? 'období' : 'období'}.` };
}

// ---------- loans ----------

export function loanOffers(state) {
  const e = ensureEconomy(state);
  const sc = state.scenario;
  return Object.entries(LENDERS).map(([key, l]) => {
    const rate = lenderRate(state, key);
    const hostile = l.house && (state.houses || []).find((h) => h.id === l.house && h.attitude < 30);
    return {
      key, name: sc === 'sedlak' && key === 'lichvar' ? 'Lichvář v krčmě' : l.name, rate, sizes: l.sizes[sc] || l.sizes.slechtic,
      why: e.loans.length >= MAX_LOANS ? 'Víc než dva dluhy ti nikdo nepůjčí.'
        : hostile ? 'Tenhle rod ti nepůjčí ani zlámaný groš.' : null,
    };
  });
}

function lenderRate(state, key) {
  let rate = LENDERS[key].rate;
  if (key === 'banka' && state.pact === 'brana') rate -= 0.02;
  for (const s of ensureEconomy(state).situations) if (SITUATIONS[s.key]?.interest) rate += SITUATIONS[s.key].interest;
  return Math.round(rate * 100) / 100;
}

export function takeLoan(state, lender, amount) {
  const e = ensureEconomy(state);
  const offer = loanOffers(state).find((o) => o.key === lender);
  if (!offer || offer.why || !offer.sizes.includes(amount)) return { error: offer ? offer.why : 'Nikdo nepůjčí.' };
  e.loans.push({ id: e.nextId++, lender, name: offer.name, principal: amount, rate: offer.rate, due: state.turn + LOAN_TERM, taken: state.turn });
  state.resources.gold = clamp(state.resources.gold + amount);
  state.flags.loan_taken = true;
  state.chronicle.push(makeChronicleEntry(state, `Rod si vypůjčil ${amount} ${coin(state)} od ${offer.name.replace(/^Bankéři/, 'bankéřů').replace(/^Kupecká gilda/, 'kupecké gildy').replace(/^Lichvář/, 'lichváře')}.`));
  return { message: `Půjčeno ${amount} ${coin(state)} na ${LOAN_TERM} období, úrok ${Math.ceil(amount * offer.rate)} za období.` };
}

export function repayLoan(state, id) {
  const e = ensureEconomy(state);
  const loan = e.loans.find((l) => l.id === id);
  if (!loan) return { error: 'Takový dluh nemáš.' };
  if (state.resources.gold < loan.principal) return { error: `Na splacení potřebuješ ${loan.principal} ${coin(state)}.` };
  state.resources.gold = clamp(state.resources.gold - loan.principal);
  e.loans = e.loans.filter((l) => l.id !== id);
  return { message: `Dluh u ${loan.name} je splacen.` };
}

export const coin = (state) => (state.scenario === 'sedlak' ? 'grošů' : 'zlata');

// ---------- situations ----------

export function activeSituations(state) {
  return ensureEconomy(state).situations;
}

function situationApplies(state, key) {
  const s = SITUATIONS[key];
  if (s.seasons && !s.seasons.includes(state.seasonIndex)) return false;
  if (ensureEconomy(state).situations.some((x) => x.key === key)) return false;
  if (s.fixed && !state.provinces.some((p) => p.id === s.fixed)) return false;
  return true;
}

function situationProvince(state, s) {
  if (s.fixed) return s.fixed;
  if (!s.province) return null;
  let list = state.provinces.filter((p) => !p.lost);
  if (s.provinces) list = list.filter((p) => s.provinces.includes(p.id));
  if (s.terrain) list = list.filter((p) => s.terrain.includes(REGION[p.id]?.terrain));
  // a peasant hears about what happens at home far more often
  if (state.scenario === 'sedlak' && Math.random() < 0.55) {
    const home = list.find((p) => p.id === (state.peasant?.province || 'brodna'));
    if (home) return home.id;
  }
  // rulers mostly about their own lands
  const own = list.filter((p) => !p.owner || p.owner === 'player');
  if (own.length && Math.random() < 0.6) list = own;
  return list.length ? list[randInt(0, list.length - 1)].id : null;
}

/** Starts a situation (randomly, or a given one); returns it or null. */
export function startSituation(state, key = null) {
  const e = ensureEconomy(state);
  if (!key) {
    const keys = Object.keys(SITUATIONS).filter((k) => situationApplies(state, k));
    if (!keys.length) return null;
    key = keys[randInt(0, keys.length - 1)];
  }
  const s = SITUATIONS[key];
  const prov = situationProvince(state, s);
  if (s.province && !prov) return null;
  const [a, b] = s.turns;
  const sit = { key, prov, until: state.turn + randInt(a, b), started: state.turn };
  e.situations.push(sit);
  if (s.wealthOnce && prov) {
    const p = state.provinces.find((x) => x.id === prov);
    if (p) p.wealth = clamp(p.wealth + s.wealthOnce);
  }
  if (s.price) {
    const turns = sit.until - state.turn;
    const dests = s.price.dest ? [s.price.dest] : ['brod', 'east', 'south', 'north', 'court', 'manor', 'stribrnik', 'usti'];
    for (const dest of dests) addTradeMod(state, { dest, good: s.price.good || null, mult: s.price.mult, turns });
  }
  const text = situationText(state, sit);
  state.chronicle.push(makeChronicleEntry(state, `${s.title}: ${text}`));
  // the bigger times ask for a decision, if they touch the player's own land (or the whole realm)
  const ev = state.scenario === 'sedlak' ? s.eventS : s.event;
  const home = state.scenario === 'sedlak' ? [state.peasant?.province || 'brodna'] : ownLands(state).map((p) => p.id);
  const relevant = !prov || home.includes(prov) || (state.scenario === 'panovnik');
  if (ev && relevant && !state.pendingEvent && Math.random() < 0.85) {
    state.pendingEvent = ev;
    state.situationCtx = { key, prov };
  }
  return sit;
}

export function situationText(state, sit) {
  return SITUATIONS[sit.key].text.replace('{p}', sit.prov ? regionName(sit.prov) : '');
}

export function endSituation(state, key) {
  const e = ensureEconomy(state);
  e.situations = e.situations.filter((s) => s.key !== key);
}

/** Extra caravan risk from situations, roads and harbours (trade.js asks for it). */
export function riskModifier(state, dest, market) {
  let add = 0;
  for (const s of ensureEconomy(state).situations) {
    const r = SITUATIONS[s.key].risk;
    if (!r) continue;
    if ((r.sea && market.sea) || r.dest === dest) add += r.add;
  }
  const own = ownLands(state);
  if (market.sea && own.some((p) => hasBuilding(state, p.id, 'harbor'))) add -= 0.05;
  if (!market.sea && own.some((p) => hasBuilding(state, p.id, 'road'))) add -= 0.03;
  return add;
}

/** Production bonus of a land this season (buildings, situations). */
export function productionBonus(state, provId) {
  let bonus = 0;
  if (hasBuilding(state, provId, 'workshop')) bonus += 0.2;
  if (hasBuilding(state, provId, 'mine')) bonus += 0.25;
  for (const s of ensureEconomy(state).situations) {
    if (s.prov !== provId) continue;
    const def = SITUATIONS[s.key];
    if (def.halt) return -1;
    if (def.boost) bonus += def.boost;
  }
  return bonus;
}

/** Extra goods buildings make (horses from a stud, wine from vineyards). */
export function extraGoods(state, provId) {
  const out = [];
  if (hasBuilding(state, provId, 'stud') && Math.random() < 0.35) out.push('horses');
  if (hasBuilding(state, provId, 'vineyard') && (state.seasonIndex === 2 || Math.random() < 0.15)) out.push('wine');
  return out;
}

// ---------- the season's books ----------

/**
 * Runs the treasury for one season and returns { goldIncome, foodIncome, ledger, news }.
 * ctx = { traits, chancellor } from the engine (trait bonuses, a capable chancellor).
 */
export function processEconomy(state, ctx) {
  const e = ensureEconomy(state);
  const news = [];
  finishConstruction(state, news);
  const ledger = state.scenario === 'sedlak' ? farmLedger(state, ctx) : realmLedger(state, ctx);
  payLoans(state, ledger, news);
  const goldIncome = ledger.gold.reduce((s, l) => s + l.value, 0);
  const foodIncome = ledger.food.reduce((s, l) => s + l.value, 0);
  state.resources.gold = clamp(state.resources.gold + goldIncome);
  state.resources.food = clamp(state.resources.food + foodIncome);
  if (state.scenario !== 'sedlak') driftWealth(state);
  // situations end, new ones come
  const before = e.situations.length;
  e.situations = e.situations.filter((s) => s.until > state.turn);
  if (e.situations.length < before) news.push('Jedna z těžkých dob pominula.');
  if (e.situations.length < 2 && state.turn > 2 && Math.random() < SITUATION_CHANCE) {
    const sit = startSituation(state);
    if (sit) news.push(`${SITUATIONS[sit.key].title}: ${situationText(state, sit)}`);
  }
  e.ledger = { turn: state.turn, ...ledger, goldIncome, foodIncome };
  return { goldIncome, foodIncome, news };
}

function line(list, label, value, hint) {
  if (value) list.push({ label, value, hint });
}

function situationFood(state, provIds) {
  let food = 0;
  for (const s of ensureEconomy(state).situations) {
    const def = SITUATIONS[s.key];
    if (!def.food) continue;
    if (!def.province || provIds.includes(s.prov)) food += def.food;
  }
  return food;
}

function situationTax(state) {
  let t = 0;
  for (const s of ensureEconomy(state).situations) if (SITUATIONS[s.key].tax && (!s.prov || ownLands(state).some((p) => p.id === s.prov))) t += SITUATIONS[s.key].tax;
  return t;
}

function realmLedger(state, ctx) {
  const r = state.resources;
  const noble = state.scenario === 'slechtic';
  const lands = ownLands(state);
  const n = Math.max(1, lands.length);
  const tax = TAX_LEVELS[ensureEconomy(state).tax] || TAX_LEVELS.normal;
  const gold = [];
  const food = [];
  // taxes: a noble lives off every village he holds, a king's realm averages out over its lands
  const per = noble ? 11 : 10 * state.provinces.length;
  const loyalW = (p) => 0.75 + p.loyalty / 200; // a loyal land pays what it owes
  const rawTax = lands.reduce((s, p) => s + p.wealth * loyalW(p), 0) / per;
  const taxValue = Math.round(rawTax * tax.mult * (1 + situationTax(state)));
  line(gold, `Daně z ${noble ? (n === 1 ? 'panství' : `${n} panství`) : `${n} krajů`}`, taxValue, `${tax.label} daně`);
  // the court and the army
  const armyDiv = noble ? 14 : 15;
  const upkeepMult = state.pact === 'vrchovci' ? 0.7 : 1;
  line(gold, 'Žold vojsku', -Math.round(r.army / armyDiv * upkeepMult));
  line(gold, noble ? 'Dvůr a služebnictvo' : 'Královský dvůr', noble ? -1 : -2);
  if (ctx.chancellor) line(gold, 'Schopný správce financí', 1);
  if (ctx.traits.gold) line(gold, 'Vládcova bystrost', ctx.traits.gold);
  if (noble && state.ruler.statusTier >= 4) line(gold, 'Důchody velmože', 2);
  // buildings
  let mills = 0; let markets = 0; let harbors = 0;
  for (const p of lands) {
    const b = builtIn(state, p.id);
    if (b.includes('mill')) mills += 1;
    if (b.includes('market')) markets += 1;
    if (b.includes('harbor')) harbors += 1;
    if (b.includes('mine')) markets += 1;
  }
  line(gold, 'Trhy a doly', markets);
  line(gold, 'Clo z přístavů', harbors);
  if (lands.some((p) => p.id === 'stribrna-kotlina')) line(gold, MINT.name, noble ? 2 : 1);
  // the king takes his due from great estates (each land beyond the first)
  if (noble && state.seasonIndex === 2 && n > 1) line(gold, 'Královská berně', -2 * (n - 1));
  // generals and pacts are paid elsewhere (military.js) and added here by the engine
  if (ctx.generals) line(gold, 'Platy vojevůdců', -ctx.generals);
  if (ctx.pactGold) line(gold, 'Od spojence', ctx.pactGold);

  // food: the lands feed themselves, the harvest comes in autumn and winter eats into the stores
  const SEASON_FOOD = noble ? [-2, 0, 6, -5] : [-3, 0, 8, -7];
  const foodDiv = noble ? 16 : 16 * state.provinces.length;
  line(food, 'Úroda z krajů', Math.round(lands.reduce((s, p) => s + p.wealth, 0) / foodDiv));
  line(food, ['Jarní hlad', 'Léto', 'Žně', 'Zimní zásoby'][state.seasonIndex], SEASON_FOOD[state.seasonIndex]);
  line(food, 'Vojsko jí', -Math.round(r.army / (noble ? 20 : 25)));
  line(food, 'Mlýny', mills + (state.seasonIndex === 2 ? mills : 0));
  line(food, 'Doba', situationFood(state, lands.map((p) => p.id)));
  if (ctx.pactFood) line(food, 'Obilí od spojence', ctx.pactFood);
  return { gold, food };
}

function farmLedger(state, ctx) {
  const r = state.resources;
  const free = state.ruler.statusTier >= 2;
  const done = ensureEconomy(state).buildings.farm || [];
  const has = (k) => done.includes(k);
  const gold = [];
  const food = [];
  line(gold, 'Výdělek gruntu', Math.round(r.stability / 35) - 1);
  if (ctx.traits.gold) line(gold, 'Hospodářova bystrost', ctx.traits.gold);
  if (ctx.chancellor) line(gold, 'Rada od rychtáře', 1);
  if (state.flags.s_rychtar) line(gold, 'Rychtářský úřad', 1);
  const SEASON_FOOD = [-2, 1, 7, -6];
  line(food, 'Pole a dobytek', Math.round((r.stability + r.army) / 35) - 2);
  line(food, ['Jarní hlad', 'Léto', 'Žně', 'Zima'][state.seasonIndex], SEASON_FOOD[state.seasonIndex]);
  if (state.seasonIndex === 3) {
    const kids = [state.heir, ...(state.children || [])].filter((c) => c && c.alive !== false && !c.none);
    line(food, 'Malé děti', -Math.max(0, kids.filter((c) => c.age < 12).length - 1));
    line(food, 'Odrostlé děti pomáhají', kids.filter((c) => c.age >= 16).length);
    if (has('barn')) line(food, 'Stodola', 1);
  }
  if (state.seasonIndex === 2) {
    line(food, free ? 'Dávka pánovi' : 'Robota a dávky pánovi', free ? -2 : -5);
    line(gold, free ? 'Plat pánovi' : 'Úrok pánovi', free ? -3 : -1);
    if (has('beehive')) line(gold, 'Med a vosk', 2);
    if (has('orchard')) line(food, 'Sad', 3);
  }
  if (has('cowshed') && state.seasonIndex <= 1) line(food, 'Mléko a sýry', 1);
  if (has('pond') && state.seasonIndex !== 3) line(food, 'Rybníček', 1);
  line(food, 'Doba', situationFood(state, [state.peasant?.province || 'brodna']));
  return { gold, food };
}

function payLoans(state, ledger, news) {
  const e = ensureEconomy(state);
  for (const loan of [...e.loans]) {
    const extra = e.situations.reduce((s, x) => s + (SITUATIONS[x.key].interest || 0), 0);
    const interest = Math.max(1, Math.ceil(loan.principal * (loan.rate + extra)));
    line(ledger.gold, `Úrok: ${loan.name}`, -interest);
    if (loan.due <= state.turn) {
      if (state.resources.gold + ledger.gold.reduce((s, l) => s + l.value, 0) >= loan.principal) {
        line(ledger.gold, `Splátka dluhu: ${loan.name}`, -loan.principal);
        e.loans = e.loans.filter((l) => l.id !== loan.id);
        news.push(`Dluh u ${loan.name} je splacen.`);
      } else {
        // cannot pay: the debt grows and the creditor remembers
        loan.principal = Math.round(loan.principal * 1.25);
        loan.due = state.turn + 4;
        loan.defaults = (loan.defaults || 0) + 1;
        state.resources.prestige = clamp(state.resources.prestige - 5);
        const h = LENDERS[loan.lender].house && (state.houses || []).find((x) => x.id === LENDERS[loan.lender].house);
        if (h) h.attitude = clamp(h.attitude - 10);
        if (state.resources.favor !== undefined) state.resources.favor = clamp(state.resources.favor - 4);
        news.push(`Dluh u ${loan.name} nebyl splacen. Narostl na ${loan.principal} ${coin(state)} a věřitelé ztrácejí trpělivost.`);
        if (loan.defaults >= 2 && !state.pendingEvent) state.pendingEvent = 'e_veritele';
        state.loanCtx = { id: loan.id };
      }
    }
  }
}

function finishConstruction(state, news) {
  const e = ensureEconomy(state);
  for (const c of [...e.construction]) {
    if (c.done > state.turn) continue;
    e.construction = e.construction.filter((x) => x !== c);
    e.buildings[c.prov] = e.buildings[c.prov] || [];
    if (!e.buildings[c.prov].includes(c.key)) e.buildings[c.prov].push(c.key);
    const def = state.scenario === 'sedlak' ? FARM_BUILDINGS[c.key] : BUILDINGS[c.key];
    if (!def) continue;
    const where = c.prov === 'farm' ? 'na gruntu' : `v kraji ${regionName(c.prov)}`;
    const text = `Dokončena stavba: ${def.name} ${where}.`;
    news.push(text);
    state.chronicle.push(makeChronicleEntry(state, text));
    const p = state.provinces.find((x) => x.id === c.prov);
    if (p) {
      if (c.key === 'fort') p.garrison = clamp(p.garrison + 10);
      if (c.key === 'church') state.resources.faith = clamp(state.resources.faith + 3);
      p.wealth = clamp(p.wealth + 2);
    }
  }
}

/** Wealth slowly follows what a land can become: buildings lift it, taxes and unrest wear it. */
function driftWealth(state) {
  if (state.turn % 2) return;
  const tax = TAX_LEVELS[ensureEconomy(state).tax] || TAX_LEVELS.normal;
  for (const p of ownLands(state)) {
    const n = builtIn(state, p.id).length;
    const target = 52 + n * 5 + (hasBuilding(state, p.id, 'market') ? 4 : 0) + tax.wealth - Math.max(0, p.unrest - 45) / 3;
    // lands grow toward what their buildings can carry; riches won in events fade only slowly
    if (p.wealth <= target - 2) p.wealth = clamp(p.wealth + 1);
    else if (p.wealth >= target + 12) p.wealth = clamp(p.wealth - 1);
  }
}

/** How the tax policy and buildings move a land's loyalty and unrest targets (engine drift). */
export function provinceTargets(state, prov) {
  const tax = TAX_LEVELS[ensureEconomy(state).tax] || TAX_LEVELS.normal;
  let loyalty = tax.loyalty;
  let unrest = tax.unrest;
  if (hasBuilding(state, prov.id, 'church')) loyalty += 3;
  if (hasBuilding(state, prov.id, 'road')) { loyalty += 2; unrest -= 2; }
  if (hasBuilding(state, prov.id, 'fort')) unrest -= 6;
  for (const s of ensureEconomy(state).situations) {
    if (s.prov === prov.id && SITUATIONS[s.key].food) unrest += 5;
  }
  return { loyalty, unrest };
}

/** Changing the tax policy: once a year. */
export function setTax(state, level) {
  const e = ensureEconomy(state);
  if (!TAX_LEVELS[level] || e.tax === level) return null;
  if (e.taxYear === state.year) return { error: 'Daně se letos už měnily. Kraje by to nesnesly dvakrát.' };
  e.tax = level;
  e.taxYear = state.year;
  state.chronicle.push(makeChronicleEntry(state, `Daně v roce ${state.year}: ${TAX_LEVELS[level].label.toLowerCase()}.`));
  return { message: `Daně: ${TAX_LEVELS[level].label.toLowerCase()}.` };
}

/** Text tokens for economy events: {sit.prov}, {loan.name}, {loan.sum}. */
export function economyTokens(state) {
  const out = {};
  const ctx = state.situationCtx;
  if (ctx && ctx.prov) out['sit.prov'] = regionName(ctx.prov);
  const loan = state.loanCtx && ensureEconomy(state).loans.find((l) => l.id === state.loanCtx.id);
  if (loan) Object.assign(out, { 'loan.name': loan.name, 'loan.sum': `${loan.principal} ${coin(state)}` });
  return out;
}

/** economy branch effects: { endSituation, situation, wealth: {prov, n}, build, clearLoan, tax } */
export function applyEconomyEffects(state, fx, notes) {
  if (!fx) return;
  const e = ensureEconomy(state);
  if (fx.endSituation) {
    const key = fx.endSituation === 'ctx' ? state.situationCtx?.key : fx.endSituation;
    if (key && e.situations.some((s) => s.key === key)) {
      endSituation(state, key);
      notes.push({ text: `Konec: ${SITUATIONS[key].title.toLowerCase()}`, tone: 'pos' });
    }
  }
  if (fx.situation) {
    const sit = startSituation(state, fx.situation);
    if (sit) notes.push({ text: SITUATIONS[sit.key].title, tone: 'neg' });
  }
  if (fx.situationWealth && state.situationCtx?.prov) {
    const p = state.provinces.find((x) => x.id === state.situationCtx.prov);
    if (p) {
      p.wealth = clamp(p.wealth + fx.situationWealth);
      notes.push({ text: `${regionName(p.id)}: bohatství ${fx.situationWealth > 0 ? '+' : ''}${fx.situationWealth}`, tone: fx.situationWealth > 0 ? 'pos' : 'neg' });
    }
  }
  if (fx.freeBuild) {
    // a building given (a guild's gift, a grateful town): in the situation's land, or the first own land
    const prov = state.situationCtx?.prov && ownLands(state).some((p) => p.id === state.situationCtx.prov) ? state.situationCtx.prov : ownLands(state)[0]?.id;
    const key = fx.freeBuild;
    if (state.scenario === 'sedlak') {
      e.buildings.farm = e.buildings.farm || [];
      if (!e.buildings.farm.includes(key)) e.buildings.farm.push(key);
      notes.push({ text: `Nová stavba: ${FARM_BUILDINGS[key].name}`, tone: 'pos' });
    } else if (prov) {
      e.buildings[prov] = e.buildings[prov] || [];
      if (!e.buildings[prov].includes(key)) e.buildings[prov].push(key);
      notes.push({ text: `${regionName(prov)}: ${BUILDINGS[key].name}`, tone: 'pos' });
    }
  }
  if (fx.forgiveLoan && state.loanCtx) {
    e.loans = e.loans.filter((l) => l.id !== state.loanCtx.id);
    notes.push({ text: 'Dluh je smazán', tone: 'pos' });
    state.loanCtx = null;
  }
  if (fx.stretchLoan && state.loanCtx) {
    const l = e.loans.find((x) => x.id === state.loanCtx.id);
    if (l) { l.due = state.turn + 8; l.rate += 0.02; notes.push({ text: 'Dluh odložen, úrok vyšší', tone: 'neg' }); }
  }
  if (fx.tax) {
    e.tax = fx.tax;
    e.taxYear = state.year;
    notes.push({ text: `Daně: ${TAX_LEVELS[fx.tax].label.toLowerCase()}`, tone: fx.tax === 'high' ? 'neg' : 'pos' });
  }
}

/** For the ledger panel: the land's buildings and what is being built. */
export function landSummary(state, provId) {
  const e = ensureEconomy(state);
  return {
    built: builtIn(state, provId).map((k) => (BUILDINGS[k] || FARM_BUILDINGS[k] || {}).name).filter(Boolean),
    building: e.construction.filter((c) => c.prov === provId).map((c) => ({ name: (BUILDINGS[c.key] || FARM_BUILDINGS[c.key]).name, done: c.done })),
    mint: provId === 'stribrna-kotlina',
  };
}

export { GOODS, NOBLE_HOUSES };
