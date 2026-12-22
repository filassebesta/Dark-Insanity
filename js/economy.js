// The treasury: the ledger (where every coin and sack of grain came from), the tax policy,
// loans, and the times (situations: a bad harvest, cattle plague, pirates, debased coin…).
// The engine keeps its own income formula (engine.js processTurnEconomy); this module adds
// what the policy, the debts and the times change, and records the season's books.

import { clamp, clampRes, randInt } from './data.js';
import { makeChronicleEntry } from './state.js';
import { addTradeMod } from './trade.js';

// ---------- taxes (lord and king only) ----------

export const TAX_LEVELS = {
  low: { label: 'Nízké', text: 'Lidé si oddechnou, kraje jsou věrnější a klidnější, ale pokladna je hubenější.', mult: 0.7, loyalty: 6, unrest: -5 },
  normal: { label: 'Obvyklé', text: 'Co se vybíralo vždycky. Nikdo nejásá, nikdo se nebouří.', mult: 1, loyalty: 0, unrest: 0 },
  high: { label: 'Vysoké', text: 'Pokladna se plní, ale kraje reptají a nepokoje rostou.', mult: 1.4, loyalty: -7, unrest: 9 },
};

// ---------- lenders ----------

export const LENDERS = {
  banka: { name: 'Bankéři z Bílé Brány', rate: 0.05, house: 'brana', sizes: { sedlak: [5, 10], slechtic: [20, 40], panovnik: [40, 80] } },
  gilda: { name: 'Kupecká gilda z Brodu', rate: 0.06, house: 'ricane', sizes: { sedlak: [4, 8], slechtic: [15, 30], panovnik: [30, 60] } },
  lichvar: { name: 'Lichvář', rate: 0.09, sizes: { sedlak: [3, 6], slechtic: [10, 20], panovnik: [20, 40] } },
};
export const LOAN_TERM = 8;
const MAX_LOANS = 2;

// ---------- the times ----------
// food: per season (realm); tax: share of taxes; price: trade mod; risk: caravan risk; halt: the land makes nothing
export const SITUATIONS = {
  neuroda: { title: 'Neúroda', province: true, turns: [3, 4], text: 'V kraji {p} zrno na polích zplanulo. Obilí zdražuje po celé zemi.', food: -2, wealthOnce: -4, price: { good: 'grain', mult: 1.45 }, event: 'e_neuroda', eventS: 's_e_neuroda' },
  hojnost: { title: 'Hojný rok', turns: [3, 4], text: 'Klasy se ohýbají pod zrnem po celé zemi. Sýpky se plní, obilí zlevňuje.', food: 2, price: { good: 'grain', mult: 0.75 } },
  sucho: { title: 'Sucho', turns: [2, 3], seasons: [1], text: 'Celé léto nezapršelo. Studny vysychají a úroda je hubená.', food: -2, event: 'e_sucho', eventS: 's_e_sucho' },
  mor_dobytka: { title: 'Mor dobytka', province: true, turns: [3, 4], text: 'V kraji {p} padá dobytek po stovkách.', food: -1, wealthOnce: -5, halt: true, event: 'e_mor_dobytka', eventS: 's_e_mor_dobytka' },
  lozisko: { title: 'Nové ložisko', province: true, provinces: ['zelezny-hreben'], turns: [6, 8], text: 'Horníci v kraji {p} narazili na bohatou žílu.', boost: true, wealthOnce: 4, event: 'e_lozisko' },
  valka_vychod: { title: 'Válka ve Východních markách', turns: [4, 6], text: 'Markrabata na východě se pobila mezi sebou. Za železo a sukno platí zlatem, cesta přes hvozd je nebezpečná.', price: { dest: 'east', mult: 1.45 }, risk: { dest: 'east', add: 0.12 } },
  pirati: { title: 'Piráti na Šedém moři', turns: [3, 5], text: 'Pod černými plachtami se na moři objevily cizí lodě. Žádná loď není v bezpečí.', risk: { sea: true, add: 0.14 }, event: 'e_pirati' },
  mince: { title: 'Znehodnocená mince', turns: [4, 6], text: 'V zemi koluje mince s víc mědí než stříbra. Ceny rostou a daně ztrácejí cenu.', tax: -0.2, price: { mult: 1.15 }, event: 'e_mince', eventS: 's_e_mince' },
  jarmark: { title: 'Velký jarmark v Brodu', turns: [2, 2], seasons: [2], text: 'Do Brodu se sjeli kupci z celé země i z ciziny. Na trhu se platí víc než jindy.', price: { dest: 'brod', mult: 1.3 } },
  stavka: { title: 'Stávka cechů', province: true, provinces: ['capital', 'pobrezni-mark'], turns: [2, 3], text: 'Cechy v kraji {p} zavřely dílny a nepracují, dokud nedostanou svá práva.', halt: true, tax: -0.15, event: 'e_cechy' },
  boom_jih: { title: 'Hlad po zboží na Jihu', turns: [3, 4], text: 'Jižní říše staví nové paláce a lodě. Za kožešiny a železo platí, co si kdo řekne.', price: { dest: 'south', mult: 1.4 } },
  povoden: { title: 'Povodeň na Brodnici', provinces: ['brodna', 'capital'], province: true, turns: [2, 2], seasons: [0], text: 'Jarní tání zvedlo Brodnici z koryta. Kraj {p} je pod vodou.', food: -1, wealthOnce: -6, event: 'e_povoden', eventS: 's_e_povoden' },
  lichva: { title: 'Drahé peníze', turns: [4, 6], text: 'Banky a lichváři zdražili půjčky. Kdo je dlužen, platí víc.', interest: 0.03 },
  horecka: { title: 'Železná horečka', turns: [4, 5], fixed: 'zelezny-hreben', text: 'V Železném Hřebeni se našla ruda i v potocích. Lidé se tam hrnou ze všech krajů.', boost: true, wealthOnce: 6, event: 'e_horecka', eventKingOnly: true },
};
export const SITUATION_CHANCE = 0.1;

// ---------- state ----------

export function ensureEconomy(state) {
  if (!state.economy) state.economy = {};
  const e = state.economy;
  e.tax = e.tax || 'normal';
  e.loans = e.loans || [];
  e.situations = e.situations || [];
  e.nextId = e.nextId || 1;
  if (e.taxYear === undefined) e.taxYear = null;
  if (e.ledger === undefined) e.ledger = null;
  return e;
}

export const coin = (state) => (state.scenario === 'sedlak' ? 'grošů' : 'zlata');

export function provName(state, id) {
  const p = state.provinces.find((x) => x.id === id);
  return p ? p.name.replace(/\s*\(.*\)$/, '') : id;
}

const ownLands = (state) => state.provinces.filter((p) => !p.lost && (!p.owner || p.owner === 'player'));

// ---------- taxes ----------

export function taxLevel(state) {
  if (state.scenario === 'sedlak') return TAX_LEVELS.normal;
  return TAX_LEVELS[ensureEconomy(state).tax] || TAX_LEVELS.normal;
}

export function setTax(state, level) {
  const e = ensureEconomy(state);
  if (state.scenario === 'sedlak') return { error: 'Daně vybírá pán, ne sedlák.' };
  if (!TAX_LEVELS[level] || e.tax === level) return null;
  if (e.taxYear === state.year) return { error: 'Daně se letos už měnily. Kraje by to nesnesly dvakrát.' };
  e.tax = level;
  e.taxYear = state.year;
  state.chronicle.push(makeChronicleEntry(state, `Daně v roce ${state.year}: ${TAX_LEVELS[level].label.toLowerCase()}.`));
  return { message: `Daně: ${TAX_LEVELS[level].label.toLowerCase()}.` };
}

/** How the tax policy moves a land's loyalty and unrest targets (engine drift). */
export function taxTargets(state) {
  const t = taxLevel(state);
  return { loyalty: t.loyalty, unrest: t.unrest - (state.pact === 'sokolove' ? 4 : 0) }; // the border wardens keep an ally's lands quiet
}

// a scene waiting in the queue (a chapter card, a regent to choose) goes first (engine.js queueEvent)
function raise(state, id) {
  if (!state.pendingEvent) state.pendingEvent = id;
  else (state.eventQueue = state.eventQueue || []).push(id);
}

// ---------- loans ----------

function lenderRate(state, key) {
  let rate = LENDERS[key].rate;
  if (key === 'banka' && state.pact === 'brana') rate -= 0.02;
  for (const s of ensureEconomy(state).situations) if (SITUATIONS[s.key]?.interest) rate += SITUATIONS[s.key].interest;
  return Math.round(rate * 100) / 100;
}

const houseRel = (h) => (h.attitude ?? 50); // how the house stands to the player (houses.js)

export function loanOffers(state) {
  const e = ensureEconomy(state);
  const sc = state.scenario;
  return Object.entries(LENDERS).map(([key, l]) => {
    const hostile = l.house && (state.houses || []).find((h) => h.id === l.house && houseRel(h) < 25);
    return {
      key, name: sc === 'sedlak' && key === 'lichvar' ? 'Lichvář v krčmě' : l.name, rate: lenderRate(state, key), sizes: l.sizes[sc] || l.sizes.slechtic,
      why: e.loans.length >= MAX_LOANS ? 'Víc než dva dluhy ti nikdo nepůjčí.'
        : hostile ? 'Tenhle rod ti nepůjčí ani zlámaný groš.' : null,
    };
  });
}

export function takeLoan(state, lender, amount) {
  const e = ensureEconomy(state);
  const offer = loanOffers(state).find((o) => o.key === lender);
  if (!offer || offer.why || !offer.sizes.includes(amount)) return { error: offer ? offer.why : 'Nikdo nepůjčí.' };
  e.loans.push({ id: e.nextId++, lender, name: offer.name, principal: amount, rate: offer.rate, due: state.turn + LOAN_TERM, taken: state.turn });
  state.resources.gold = clampRes('gold', state.resources.gold + amount, state.scenario);
  state.flags.loan_taken = true;
  state.chronicle.push(makeChronicleEntry(state, `${offer.name}: půjčka ${amount} ${coin(state)}.`));
  return { message: `Půjčeno ${amount} ${coin(state)} na ${LOAN_TERM} období, úrok ${Math.max(1, Math.round(amount * offer.rate))} za období.` };
}

export function repayLoan(state, id) {
  const e = ensureEconomy(state);
  const loan = e.loans.find((l) => l.id === id);
  if (!loan) return { error: 'Takový dluh nemáš.' };
  if (state.resources.gold < loan.principal) return { error: `Na splacení potřebuješ ${loan.principal} ${coin(state)}.` };
  state.resources.gold = clampRes('gold', state.resources.gold - loan.principal, state.scenario);
  e.loans = e.loans.filter((l) => l.id !== id);
  return { message: `Dluh u ${loan.name} je splacen.` };
}

/** Interest each season; on the due date repay or default. Returns the gold taken. */
function payLoans(state, lines, news) {
  const e = ensureEconomy(state);
  let paid = 0;
  for (const loan of [...e.loans]) {
    const interest = Math.max(1, Math.round(loan.principal * loan.rate));
    paid += interest;
    lines.push({ label: `Úrok: ${loan.name}`, value: -interest });
    if (state.turn < loan.due) continue;
    if (state.resources.gold - paid >= loan.principal) {
      paid += loan.principal;
      e.loans = e.loans.filter((l) => l !== loan);
      lines.push({ label: `Splátka: ${loan.name}`, value: -loan.principal });
      news.push(`Dluh u ${loan.name} je splacen.`);
    } else {
      // a default: the sum grows, the lender remembers
      loan.principal = Math.round(loan.principal * 1.25);
      loan.due = state.turn + 4;
      loan.defaults = (loan.defaults || 0) + 1;
      state.resources.prestige = clamp(state.resources.prestige - 5);
      const h = LENDERS[loan.lender].house && (state.houses || []).find((x) => x.id === LENDERS[loan.lender].house);
      if (h) h.attitude = clamp(h.attitude - 10);
      news.push(`${loan.name}: dluh nesplacen včas, vzrostl na ${loan.principal} ${coin(state)}.`);
      if (loan.defaults >= 2 && state.pendingEvent !== 'e_veritele' && !(state.eventQueue || []).includes('e_veritele')) {
        state.loanCtx = { id: loan.id };
        raise(state, 'e_veritele');
      }
    }
  }
  return paid;
}

// ---------- the times ----------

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
  if (state.scenario === 'sedlak' && Math.random() < 0.55) {
    const home = list.find((p) => p.id === 'brodna');
    if (home) return home.id;
  }
  const own = list.filter((p) => !p.owner || p.owner === 'player');
  if (own.length && Math.random() < 0.6) list = own;
  return list.length ? list[randInt(0, list.length - 1)].id : null;
}

export function situationText(state, sit) {
  return SITUATIONS[sit.key].text.replace('{p}', sit.prov ? provName(state, sit.prov) : '');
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
  const sit = { key, prov, until: state.turn + randInt(s.turns[0], s.turns[1]), started: state.turn };
  e.situations.push(sit);
  if (s.wealthOnce && prov) {
    const p = state.provinces.find((x) => x.id === prov);
    if (p) p.wealth = clamp(p.wealth + s.wealthOnce);
  }
  if (s.price) {
    const dests = s.price.dest ? [s.price.dest] : ['brod', 'east', 'south', 'north', 'court', 'manor'];
    for (const dest of dests) addTradeMod(state, { dest, good: s.price.good || null, mult: s.price.mult, turns: sit.until - state.turn });
  }
  state.chronicle.push(makeChronicleEntry(state, `${s.title}: ${situationText(state, sit)}`));
  // the bigger times ask for a decision when they touch the player's own land (or the whole realm)
  const ev = state.scenario === 'sedlak' ? s.eventS : s.eventKingOnly && state.scenario !== 'panovnik' ? null : s.event;
  const home = state.scenario === 'sedlak' ? ['brodna'] : ownLands(state).map((p) => p.id);
  const relevant = !prov || home.includes(prov) || state.scenario === 'panovnik';
  if (ev && relevant && !state.pendingEvent && !(state.eventQueue || []).length && Math.random() < 0.75) {
    state.pendingEvent = ev;
    state.situationCtx = { key, prov };
  }
  return sit;
}

export function endSituation(state, key) {
  const e = ensureEconomy(state);
  e.situations = e.situations.filter((s) => s.key !== key);
}

/** Extra caravan risk from the times (trade.js riskOf). */
export function riskModifier(state, dest, market) {
  let add = state.pact === 'ricane' ? -0.04 : 0; // the river lords escort their ally's wagons
  for (const s of ensureEconomy(state).situations) {
    const r = SITUATIONS[s.key]?.risk;
    if (!r) continue;
    if ((r.sea && market && market.sea) || (r.dest && r.dest === dest)) add += r.add;
  }
  return add;
}

/** A land the times stopped (plague, strike) makes nothing: -1; a rich vein makes more: 1 (trade.js). */
export function productionMod(state, provId) {
  let mod = 0;
  for (const s of ensureEconomy(state).situations) {
    if (s.prov !== provId) continue;
    if (SITUATIONS[s.key].halt) return -1;
    if (SITUATIONS[s.key].boost) mod = 1;
  }
  return mod;
}

function situationFood(state) {
  const home = state.scenario === 'sedlak' ? ['brodna'] : ownLands(state).map((p) => p.id);
  let food = 0;
  for (const s of ensureEconomy(state).situations) {
    const def = SITUATIONS[s.key];
    if (!def.food) continue;
    if (!s.prov || home.includes(s.prov)) food += def.food;
  }
  return food;
}

function situationTax(state) {
  let t = 0;
  for (const s of ensureEconomy(state).situations) t += SITUATIONS[s.key].tax || 0;
  return t;
}

// ---------- the season ----------

/**
 * The times, the policy and the debts for one season, after the engine's own books.
 * base = { gold: [{label, value}], food: [{label, value}], taxPart } — the engine's lines and the
 * share of gold that comes from taxes (the policy and debased coin scale it).
 * Changes the treasury and returns { gold, food, news } (what this module added).
 */
export function processEconomy(state, base) {
  const e = ensureEconomy(state);
  const news = [];
  const gold = [...(base.gold || [])];
  const food = [...(base.food || [])];
  let addGold = 0;
  let addFood = 0;
  for (const s of [...e.situations]) {
    if (s.until <= state.turn) {
      e.situations = e.situations.filter((x) => x !== s);
      news.push(`${SITUATIONS[s.key].title}: je to za námi.`);
    }
  }
  if (state.scenario !== 'sedlak' && base.taxPart > 0) {
    const mult = taxLevel(state).mult * (1 + situationTax(state));
    const delta = Math.round(base.taxPart * mult) - base.taxPart;
    if (delta) {
      gold.push({ label: `${taxLevel(state).label} daně${situationTax(state) ? ' a doba' : ''}`, value: delta });
      addGold += delta;
    }
  }
  const sf = situationFood(state);
  if (sf) { food.push({ label: 'Doba', value: sf }); addFood += sf; }
  const loanLines = [];
  const paid = payLoans(state, loanLines, news);
  gold.push(...loanLines);
  addGold -= paid;
  state.resources.gold = clampRes('gold', state.resources.gold + addGold, state.scenario);
  state.resources.food = clampRes('food', state.resources.food + addFood, state.scenario);
  if (e.situations.length < 2 && state.turn > 3 && Math.random() < SITUATION_CHANCE) {
    const sit = startSituation(state);
    if (sit) news.push(`${SITUATIONS[sit.key].title}: ${situationText(state, sit)}`);
  }
  e.ledger = { turn: state.turn, gold, food };
  return { gold: addGold, food: addFood, news };
}

// ---------- tokens and branch effects ----------

export function economyTokens(state) {
  const out = {};
  const ctx = state.situationCtx;
  out['sit.prov'] = ctx && ctx.prov ? provName(state, ctx.prov) : 'kraji';
  const loan = state.loanCtx && ensureEconomy(state).loans.find((l) => l.id === state.loanCtx.id);
  out['loan.name'] = loan ? loan.name : 'věřitelé';
  out['loan.sum'] = loan ? `${loan.principal} ${coin(state)}` : 'dluh';
  return out;
}

/** economy branch effects: { endSituation: 'ctx'|key, situation, situationWealth, forgiveLoan, stretchLoan, tax } */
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
      notes.push({ text: `${provName(state, p.id)}: bohatství ${fx.situationWealth > 0 ? '+' : ''}${fx.situationWealth}`, tone: fx.situationWealth > 0 ? 'pos' : 'neg' });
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
  if (fx.tax && TAX_LEVELS[fx.tax]) {
    e.tax = fx.tax;
    e.taxYear = state.year;
    notes.push({ text: `Daně: ${TAX_LEVELS[fx.tax].label.toLowerCase()}`, tone: fx.tax === 'high' ? 'neg' : 'pos' });
  }
}
