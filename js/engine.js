import { SEASONS, TERRAIN_DEFS, NOBLE_HOUSES, PEASANT_HOME, clamp, randomName, randInt, tierTitle } from './data.js';
import { makeChronicleEntry, inheritTraits, ensureWorld } from './state.js';
import { processEconomy, ensureEconomy, applyEconomyEffects, economyTokens, provinceTargets } from './economy.js';
import {
  ensureMilitary, processMilitary, generalBonus, pactBattleBonus, afterBattle, applyMilitaryEffects, militaryTokens,
  generalGenderOf, yearlyPact, pactReady, pactIncome, updateMagnate, choosePact, MAGNATE_SEASONS, refreshCandidates, rankTitle,
} from './military.js';
import { EVENTS, QUIET_EVENTS } from './events.js';
import { roleLabel, roleCases, QUIRK_ROLES, randomQuirk, quirkLabel } from './court.js';
import { ageFamily, ensureFamily, successor, rebuildHousehold, marryRuler, marryHeir, relationWord, yearsText, ADULT_AGE } from './family.js';
import { processTrade, resolveIncident, resolveOffer, addTradeMod, ensureTrade, cargoTokens, GOODS, MAX_STOCK } from './trade.js';

const TRAIT_MIN = 1;
const TRAIT_MAX = 10;
const GOLDEN_AGE_TARGET = 12; // consecutive seasons (three years) of prosperity needed

export function interpolate(state, text) {
  const ctx = state.eventContext || {};
  const province = ctx.province && state.provinces.find((p) => p.id === ctx.province);
  const target = ctx.role && state[ctx.role];
  const house = ctx.house && houseOf(state, ctx.house);
  const king = state.king;
  const own = ownProvinces(state)[0];
  const dict = {
    'ruler.name': state.ruler.name,
    'heir.name': state.heir.alive ? state.heir.name : 'nikdo',
    'spouse.name': state.spouse.alive ? state.spouse.name : 'nikdo',
    'chancellor.name': state.chancellor.name,
    'marshal.name': state.marshal.name,
    'spymaster.name': state.spymaster.name,
    'dynastyName': state.dynastyName,
    'province.name': province ? province.name.replace(/ \(.*\)$/, '') : 'provincie',
    'target.name': target ? target.name : '',
    'target.role': target ? roleLabel(ctx.role, target.gender, state.scenario).toLowerCase() : '',
    'target.age': target ? String(target.age) : '',
    'target.Old': target && target.gender === 'female' ? 'Stará' : 'Starý',
    'target.died': target && target.gender === 'female' ? 'zemřela' : 'zemřel',
    'target.your': target && target.gender === 'female' ? 'tvoje' : 'tvůj',
    'ruler.title': tierTitle(state.ruler.statusTier, state.ruler.gender).toLowerCase(),
    'own.name': own ? own.name.replace(/ \(.*\)$/, '') : '',
  };
  if (house) {
    Object.assign(dict, {
      'house.name': house.def.name, 'house.short': house.def.short,
      'house.head': house.head.name, 'house.headTitle': house.head.gender === 'female' ? 'paní' : 'pán',
      'house.HeadTitle': house.head.gender === 'female' ? 'Paní' : 'Pán',
      'house.seat': state.provinces.find((p) => p.id === house.def.seat).name,
    });
  }
  const dead = ctx.dead;
  if (dead) {
    Object.assign(dict, {
      'dead.name': dead.name, 'dead.age': String(dead.age),
      'dead.rel': relationWord(dead.relation, dead), 'dead.cause': dead.cause || '',
      'dead.ageText': yearsText(dead.age), 'dead.your': dead.gender === 'female' ? 'tvoje' : 'tvůj',
    });
  }
  const born = state.newborn;
  if (born) Object.assign(dict, { 'newborn.name': born.name, 'newborn.word': born.gender === 'female' ? 'dcera' : 'syn', 'newborn.Word': born.gender === 'female' ? 'Dcera' : 'Syn' });
  const hs = state.heir && state.heir.spouse;
  dict['heir.spouseName'] = hs ? hs.name : '';
  const reg = state.regent === 'parent' ? state.parent : state.regent === 'chancellor' ? state.chancellor : null;
  dict['regent.name'] = reg ? reg.name : '';
  dict['parent.name'] = state.parent ? state.parent.name : '';
  dict['parent.word'] = state.parent ? (state.parent.gender === 'female' ? 'matka' : 'otec') : '';
  Object.assign(dict, cargoTokens(state));
  Object.assign(dict, economyTokens(state));
  Object.assign(dict, militaryTokens(state));
  const lord = lordOf(state);
  if (lord) {
    Object.assign(dict, {
      'lord.name': lord.name, 'lord.title': lord.gender === 'female' ? 'paní' : 'pán',
      'lord.Title': lord.gender === 'female' ? 'Paní' : 'Pán',
      'lord.house': NOBLE_HOUSES.find((d) => d.id === PEASANT_HOME.house).name,
      village: PEASANT_HOME.village,
    });
  }
  if (king) {
    const kh = king.heir || {};
    Object.assign(dict, {
      'king.name': king.name, 'king.age': String(king.age),
      'king.heirName': kh.name || '', 'king.heirTitle': kh.gender === 'female' ? 'princezna' : 'princ',
      'king.heirTitleGen': kh.gender === 'female' ? 'princezny' : 'prince',
    });
  }
  // gendered titles: {chancellor.Title} = Kancléř / Kancléřka, {chancellor.title} = lower case
  for (const role of ['chancellor', 'marshal', 'spymaster']) {
    const t = roleLabel(role, state[role].gender, state.scenario);
    dict[`${role}.Title`] = t;
    dict[`${role}.title`] = t.toLowerCase();
    for (const [k, v] of Object.entries(roleCases(role, state[role].gender, state.scenario))) dict[`${role}.title${k}`] = v;
  }
  // gendered word forms: {R:přijel|přijela} follows the ruler, {H:...} the house head in context
  const genderOf = {
    R: state.ruler.gender, H: house ? house.head.gender : 'male',
    T: target ? target.gender : 'male', D: state.heir ? state.heir.gender : 'male',
    L: lord ? lord.gender : 'male', M: state.spouse ? state.spouse.gender : 'male',
    X: dead ? dead.gender : 'male', N: born ? born.gender : 'male',
    P: state.parent ? state.parent.gender : 'male',
    C: state.chancellor.gender, A: state.marshal.gender, Q: state.spymaster.gender,
    G: generalGenderOf(state), K: king ? king.gender : 'male',
  };
  return text
    .replace(/\{([RHTDLMXNPCAQGK]):([^|{}]*)\|([^|{}]*)\}/g, (m, who, male, female) => (genderOf[who] === 'female' ? female : male))
    .replace(/\{([\w.]+)\}/g, (m, key) => (key in dict ? dict[key] : m));
}

// ---------- scenario helpers ----------

export function isNoble(state) {
  return state.scenario === 'slechtic';
}

export function isPeasant(state) {
  return state.scenario === 'sedlak';
}

/** The peasant's lord: the head of the house that owns the village. */
export function lordOf(state) {
  if (!isPeasant(state) || !state.houses) return null;
  const h = state.houses.find((x) => x.id === PEASANT_HOME.house);
  return h ? h.head : null;
}

/** Provinces the player actually rules (all of them as king, the home estate as a noble). */
export function ownProvinces(state) {
  return state.provinces.filter((p) => !p.lost && (!p.owner || p.owner === 'player'));
}

export function houseOf(state, id) {
  const h = (state.houses || []).find((x) => x.id === id);
  return h ? { ...h, def: NOBLE_HOUSES.find((d) => d.id === id) } : null;
}

export function attitudeLabel(attitude) {
  if (attitude >= 75) return 'Přátelský';
  if (attitude >= 55) return 'Vstřícný';
  if (attitude >= 40) return 'Neutrální';
  if (attitude >= 25) return 'Chladný';
  return 'Nepřátelský';
}

function clampTrait(value) {
  return Math.max(TRAIT_MIN, Math.min(TRAIT_MAX, value));
}

export function applyEffects(state, effects) {
  if (!effects) return;
  for (const key of Object.keys(effects)) {
    if (state.resources[key] === undefined) continue;
    state.resources[key] = clamp(state.resources[key] + effects[key]);
  }
}

function applyHiddenEffects(state, hidden) {
  if (!hidden) return;
  if (hidden.setFlag) state.flags[hidden.setFlag] = true;
  if (hidden.clearFlag) delete state.flags[hidden.clearFlag];
}

const PROVINCE_STAT_LABELS = { loyalty: 'věrnost', unrest: 'nepokoje', wealth: 'bohatství', garrison: 'posádka' };

// provinceEffects: { <provinceId> | 'target' | '*': { loyalty, unrest, wealth, garrison, lost } }
function applyProvinceEffects(state, provinceEffects, notes) {
  if (!provinceEffects) return;
  for (const [key, fx] of Object.entries(provinceEffects)) {
    const ids = (key === '*' || key === 'own') ? ownProvinces(state).map((p) => p.id)
      : [key === 'target' ? state.eventContext?.province : key];
    for (const id of ids) {
      const prov = state.provinces.find((p) => p.id === id);
      if (!prov || prov.lost) continue;
      const shortName = prov.name.replace(/ \(.*\)$/, '');
      if (fx.lost) {
        prov.lost = true;
        notes.push({ text: `Ztracena provincie ${shortName}`, tone: 'neg' });
        continue;
      }
      for (const stat of Object.keys(PROVINCE_STAT_LABELS)) {
        if (!fx[stat]) continue;
        prov[stat] = clamp(prov[stat] + fx[stat]);
        if (key !== '*' || isNoble(state)) {
          const good = stat === 'unrest' ? fx[stat] < 0 : fx[stat] > 0;
          notes.push({ text: `${shortName}: ${PROVINCE_STAT_LABELS[stat]} ${fx[stat] > 0 ? '+' : ''}${fx[stat]}`, tone: good ? 'pos' : 'neg' });
        }
      }
    }
    if (key === '*' && !isNoble(state)) {
      const [stat, val] = Object.entries(fx)[0] || [];
      if (stat) notes.push({ text: `Všechny provincie: ${PROVINCE_STAT_LABELS[stat]} ${val > 0 ? '+' : ''}${val}`, tone: (stat === 'unrest' ? val < 0 : val > 0) ? 'pos' : 'neg' });
    }
  }
}

// courtEffects: { <role> | 'target': { loyalty } }
function applyCourtEffects(state, courtEffects, notes, touched) {
  if (!courtEffects) return;
  for (const [key, fx] of Object.entries(courtEffects)) {
    const role = key === 'target' ? state.eventContext?.role : key;
    const c = state[role];
    if (!c || c.alive === false || !fx.loyalty) continue;
    c.loyalty = clamp(c.loyalty + fx.loyalty);
    touched[role] = (touched[role] || 0) + fx.loyalty;
    notes.push({ text: `${c.name}: věrnost ${fx.loyalty > 0 ? '+' : ''}${fx.loyalty}`, tone: fx.loyalty > 0 ? 'pos' : 'neg' });
  }
}

const COURT_ROLES = ['heir', 'spouse', 'chancellor', 'marshal', 'spymaster'];

// Every decision that involved a court member (named in the event, targeted by it
// or changing their loyalty) goes into that person's own history.
function recordCourtHistory(state, meta, touched, outcome) {
  if (!meta || !meta.event) return;
  const involved = new Set(Object.keys(touched));
  for (const role of COURT_ROLES) {
    if (meta.event.text.includes(`{${role}.name}`)) involved.add(role);
  }
  if (state.eventContext?.role && !meta.replaced) involved.add(state.eventContext.role);
  for (const role of involved) {
    const c = state[role];
    if (!c || c.alive === false) continue;
    c.history = c.history || [];
    c.history.push({
      year: state.year, season: state.seasonIndex,
      title: meta.title || meta.event.title, choice: meta.label, outcome,
      delta: touched[role] ?? null,
    });
    if (c.history.length > 40) c.history.shift();
  }
}

// replaceCourt: { loyalty, minAge, maxAge } — the targeted adviser is replaced by a new one
function applyCourtReplacement(state, spec, notes, meta) {
  if (!spec) return;
  const role = state.eventContext?.role;
  if (!role || !state[role]) return;
  const gender = Math.random() < 0.5 ? 'male' : 'female';
  state[role] = {
    role, name: randomName(gender), gender,
    age: randInt(spec.minAge ?? 30, spec.maxAge ?? 50),
    loyalty: clamp((spec.loyalty ?? 60) + randInt(-5, 5)), alive: true,
    ...(QUIRK_ROLES.includes(role) ? { quirk: randomQuirk() } : {}),
    history: [{ year: state.year, season: state.seasonIndex, title: 'Jmenování do úřadu', choice: meta?.label || '', outcome: 'normal', delta: null }],
  };
  if (meta) meta.replaced = true;
  const fem = state[role].gender === 'female';
  const quirk = quirkLabel(state[role]);
  notes.push({ text: `${fem ? 'Nová' : 'Nový'} ${roleLabel(role, state[role].gender, state.scenario).toLowerCase()}: ${state[role].name}${quirk ? ` (${quirk.toLowerCase()})` : ''}`, tone: 'pos' });
}

const TRAIT_NAMES = { strength: 'síla', eloquence: 'výřečnost', intelligence: 'inteligence', patience: 'trpělivost' };

// heirTraits: { strength: 2, ... } — upbringing shapes the next ruler
function applyHeirTraits(state, fx, notes) {
  if (!fx || !state.heir || state.heir.alive === false) return;
  state.heir.traits = state.heir.traits || inheritTraits();
  for (const [k, v] of Object.entries(fx)) {
    state.heir.traits[k] = clampTrait(state.heir.traits[k] + v);
    notes.push({ text: `${state.heir.name}: ${TRAIT_NAMES[k]} ${v > 0 ? '+' : ''}${v}`, tone: v > 0 ? 'pos' : 'neg' });
  }
}

// marry: { loyalty, minAge, maxAge, origin } — the ruler takes a husband or wife
// heirMarry: true | 'king' — the heir marries (the king's child, or someone found for them)
// regent: 'parent' | 'chancellor' | 'self' — who governs for a child ruler
function applyFamilyEffects(state, branch, notes) {
  if (branch.marry) {
    const sp = marryRuler(state, branch.marry);
    notes.push({ text: `${sp.gender === 'female' ? 'Manželka' : 'Manžel'}: ${sp.name} (${sp.age} let)`, tone: 'pos' });
  }
  if (branch.heirMarry) {
    const k = state.king && state.king.heir;
    const who = branch.heirMarry === 'king' && k ? { name: k.name, age: k.age, origin: 'koruna' } : { origin: typeof branch.heirMarry === 'string' ? branch.heirMarry : '' };
    const sp = marryHeir(state, who);
    if (sp) notes.push({ text: `${state.heir.name} ${state.heir.gender === 'female' ? 'se vdává' : 'se žení'}: ${sp.name}`, tone: 'pos' });
  }
  if (branch.regent) {
    state.regent = state.ruler.age < ADULT_AGE ? branch.regent : null;
  }
  if (branch.noRemarry) state.flags.no_remarry = true;
}

// trade / tradeOffer / tradeMod / tradeStock (see events_trade.js)
function applyTradeEffects(state, branch, notes) {
  if (branch.trade) resolveIncident(state, branch.trade, notes);
  if (branch.tradeOffer !== undefined) {
    if (branch.tradeOffer > 0) resolveOffer(state, branch.tradeOffer, notes);
    else state.tradeCtx = null;
  }
  if (branch.tradeMod) addTradeMod(state, branch.tradeMod);
  if (branch.tradeStock) {
    const t = ensureTrade(state);
    for (const [g, n] of Object.entries(branch.tradeStock)) {
      t.stock[g] = Math.max(0, Math.min(MAX_STOCK, t.stock[g] + n));
      notes.push({ text: `Sklad: ${GOODS[g].name.toLowerCase()} ${n > 0 ? '+' : ''}${n}`, tone: n > 0 ? 'pos' : 'neg' });
    }
  }
}

/** Fills in what older saves lack: adviser quirks and the heir's own traits. */
export function ensureCourtData(state) {
  for (const role of QUIRK_ROLES) {
    if (state[role] && !state[role].quirk) state[role].quirk = randomQuirk();
  }
  if (state.heir && !state.heir.traits) state.heir.traits = inheritTraits(state.ruler.traits);
  ensureFamily(state);
  ensureWorld(state);
  ensureEconomy(state);
  if (!isPeasant(state)) { ensureMilitary(state); refreshCandidates(state); }
}

// Yearly weight of personalities, and the heir slowly growing up.
function applyQuirks(state) {
  const r = state.resources;
  for (const role of QUIRK_ROLES) {
    const c = state[role];
    if (!c || c.alive === false) continue;
    if (c.quirk === 'oddany') c.loyalty = Math.min(90, c.loyalty + 2);
    if (c.quirk === 'ctizadostivy' && r.prestige < 40) c.loyalty = clamp(c.loyalty - 3);
    if (c.quirk === 'chamtivy') r.gold = clamp(r.gold - 2);
    if (c.quirk === 'zbozny') r.faith = clamp(r.faith + 2);
  }
  const h = state.heir;
  if (h && h.alive !== false && h.age >= 6 && h.age <= 18 && Math.random() < 0.3) {
    h.traits = h.traits || inheritTraits();
    const keys = Object.keys(h.traits);
    const k = keys[randInt(0, keys.length - 1)];
    h.traits[k] = clampTrait(h.traits[k] + 1);
  }
}

function capable(state, role) {
  const c = state[role];
  return !!c && c.alive !== false && c.quirk === 'schopny';
}

// houseEffects: { <houseId> | 'target' | '*' | 'allies': { attitude, power, ally, married } }
function applyHouseEffects(state, houseEffects, notes) {
  if (!houseEffects || !state.houses) return;
  for (const [key, fx] of Object.entries(houseEffects)) {
    const list = key === '*' ? state.houses
      : key === 'allies' ? state.houses.filter((h) => h.ally)
        : state.houses.filter((h) => h.id === (key === 'target' ? state.eventContext?.house : key));
    for (const h of list) {
      const short = NOBLE_HOUSES.find((d) => d.id === h.id).short;
      if (fx.attitude) {
        h.attitude = clamp(h.attitude + fx.attitude);
        notes.push({ text: `${short}: vztah ${fx.attitude > 0 ? '+' : ''}${fx.attitude}`, tone: fx.attitude > 0 ? 'pos' : 'neg' });
      }
      if (fx.power) {
        h.power = clamp(h.power + fx.power);
        notes.push({ text: `${short}: moc ${fx.power > 0 ? '+' : ''}${fx.power}`, tone: fx.power < 0 ? 'pos' : 'neg' });
      }
      if (fx.ally !== undefined && h.ally !== fx.ally) {
        h.ally = fx.ally;
        notes.push({ text: fx.ally ? `Spojenectví: ${short}` : `Konec spojenectví: ${short}`, tone: fx.ally ? 'pos' : 'neg' });
      }
      if (fx.married) {
        h.married = true;
        notes.push({ text: `Sňatek s rodem: ${short}`, tone: 'pos' });
      }
    }
  }
}

// noble: { plot, secrets } — the conspiracy (0-3) and compromising secrets in hand
function applyNobleEffects(state, fx, notes) {
  if (!fx || !state.noble) return;
  if (fx.plot) {
    state.noble.plot = Math.max(0, Math.min(3, state.noble.plot + fx.plot));
    notes.push({ text: `Spiknutí: ${state.noble.plot}/3`, tone: fx.plot > 0 ? 'pos' : 'neg' });
  }
  if (fx.plotReset) {
    state.noble.plot = 0;
    notes.push({ text: 'Spiknutí rozpuštěno', tone: 'neg' });
  }
  if (fx.secrets) {
    state.noble.secrets = Math.max(0, state.noble.secrets + fx.secrets);
    notes.push({ text: `Tajemství v rukou: ${state.noble.secrets}`, tone: fx.secrets > 0 ? 'pos' : 'neg' });
  }
}

export const NOBLE_ENDINGS = {
  crowned: (s) => `${s.ruler.name} z rodu ${s.dynastyName} usedá na trůn. Rod, který začínal s jedinou tvrzí na pobřeží, teď vládne celé zemi.`,
  executed: (s) => `Spiknutí bylo odhaleno. ${s.ruler.name} končí na popravišti a jméno rodu ${s.dynastyName} je vymazáno z listin.`,
  ennobled: (s) => `${s.ruler.name} z rodu ${s.dynastyName} {R:povstal|povstala} jako {R:šlechtic|šlechtična}. Rod, který oral cizí pole, bude mít vlastní erb a vlastní tvrz.`,
  expelled: (s) => `Pán ztratil s rodem ${s.dynastyName} trpělivost. Grunt dostal jiný hospodář a ${s.ruler.name} odchází s rodinou a uzlíkem na cestu, která nikam nevede.`,
  exile: (s) => `Král ztratil s rodem ${s.dynastyName} trpělivost. Panství bylo zabaveno a ${s.ruler.name} odchází s rodinou do vyhnanství.`,
  general: (s) => `${s.ruler.name} z rodu ${s.dynastyName}, ${(rankTitle(s) || 'maršálek království').toLowerCase()}, {R:přivedl|přivedla} královské vojsko domů jako vítěz. Východní marky se sklonily a kronikáři zapíší jméno rodu vedle jména krále: meč, o který se koruna opřela.`,
  magnate: (s) => `Rod ${s.dynastyName} drží víc země než kterýkoli jiný a žádný rod se mu nevyrovná mocí. ${s.ruler.name} nemusí sedět na trůnu — král bez souhlasu rodu ${s.dynastyName} nevybere daň ani nesvolá vojsko.`,
};

// victories after which the story can go on (the house keeps playing)
export const CONTINUABLE_ENDINGS = ['general', 'magnate'];

/** The noble's career needs: the banner choice once the house has risen. */
function raiseCareer(state) {
  if (!isNoble(state) || state.pendingEvent) return;
  const since = state.flags.pact_declined;
  if (pactReady(state) && (since === undefined || state.turn - since >= 8)) state.pendingEvent = 'k_korouhve';
}

/** The banner chosen in the k_korouhve event. */
export function resolveBannerChoice(state, event, id) {
  const notes = choosePact(state, id);
  markEventSeen(state, event);
  const name = id === 'crown' ? 'koruny' : (NOBLE_HOUSES.find((h) => h.id === id) || {}).name;
  const text = `Rod ${state.dynastyName} stojí pod korouhví ${name}.`;
  const reign = reignOf(state);
  reign.deeds.push({ year: state.year, title: interpolate(state, event.title), choice: `Korouhev: ${name}`, outcome: 'normal', weight: 50 });
  reign.deeds.sort((x, y) => y.weight - x.weight);
  reign.deeds.length = Math.min(reign.deeds.length, 3);
  return { outcome: 'normal', effects: {}, traitGained: null, text, notes };
}

/** A new monarch takes the throne (the old king's heir, or a stranger if there is none). */
function crownNewKing(state) {
  const old = state.king;
  const heir = old.heir && old.heir.alive ? old.heir : null;
  const g = heir ? heir.gender : 'male';
  state.king = {
    name: heir ? heir.name : randomName('male'), gender: g, age: heir ? heir.age : randInt(30, 45), alive: true,
    heir: null, reign: (old.reign || 1) + 1,
  };
  state.resources.favor = clamp(Math.round((state.resources.favor + 50) / 2));
}

function applyBranch(state, branch, meta, outcome = 'normal') {
  const notes = [];
  const touched = {};
  applyHouseEffects(state, branch.houseEffects, notes);
  applyNobleEffects(state, branch.noble, notes);
  if (branch.setTier && branch.setTier !== state.ruler.statusTier) {
    state.ruler.statusTier = branch.setTier;
    notes.push({ text: `Nový titul: ${tierTitle(branch.setTier, state.ruler.gender)}`, tone: 'pos' });
  }
  if (branch.newKing && state.king) {
    crownNewKing(state);
    notes.push({ text: `Nový panovník: ${state.king.name}`, tone: 'pos' });
  }
  if (branch.endGame && NOBLE_ENDINGS[branch.endGame]) {
    state.gameOver = { type: branch.endGame, text: interpolate(state, NOBLE_ENDINGS[branch.endGame](state)), canContinue: CONTINUABLE_ENDINGS.includes(branch.endGame) };
    if (branch.endGame === 'general') state.flags.won_general = true;
  }
  applyEffects(state, branch.effects);
  applyHiddenEffects(state, branch.hiddenEffects);
  applyProvinceEffects(state, branch.provinceEffects, notes);
  applyCourtEffects(state, branch.courtEffects, notes, touched);
  applyCourtReplacement(state, branch.replaceCourt, notes, meta);
  applyHeirTraits(state, branch.heirTraits, notes);
  applyFamilyEffects(state, branch, notes);
  applyTradeEffects(state, branch, notes);
  applyEconomyEffects(state, branch.economy, notes);
  applyMilitaryEffects(state, branch, notes);
  recordCourtHistory(state, meta, touched, outcome);
  scheduleEcho(state, branch.echo, meta);
  tallyReign(state, branch, meta, outcome);
  return notes;
}

// ---------- echoes: decisions that come back years later ----------

// branch.echo = { event: '<echo event id>', after: [minTurns, maxTurns] }
function scheduleEcho(state, spec, meta) {
  if (!spec || !meta || !meta.event) return;
  state.echoes = state.echoes || [];
  if (state.echoes.some((e) => e.event === spec.event)) return; // the same story only once at a time
  const [a, b] = spec.after || [8, 16];
  state.echoes.push({
    event: spec.event,
    due: state.turn + randInt(a, b),
    context: state.eventContext ? { ...state.eventContext } : null,
    from: { year: state.year, title: meta.title || meta.event.title, choice: meta.label, ruler: state.ruler.name, gender: state.ruler.gender },
  });
}

/** The next echo whose time has come, or null. Echoes whose story no longer fits are dropped. */
function takeDueEcho(state) {
  const list = state.echoes || [];
  for (let i = 0; i < list.length; i++) {
    const echo = list[i];
    if (echo.due > state.turn) continue;
    list.splice(i, 1);
    i -= 1;
    const event = EVENTS.find((e) => e.id === echo.event);
    if (!event || (event.scenario || 'panovnik') !== state.scenario) continue;
    state.eventContext = echo.context;
    if (event.requires && !event.requires(state)) { state.eventContext = null; continue; }
    state.echoOrigin = echo.from;
    return event;
  }
  return null;
}

// ---------- decrees: one deliberate act a year, issued from the map ----------

// prov = effects on the chosen province; effects = on the realm's resources
export const DECREES = {
  garrison: { label: 'Posílit posádku', text: 'Naverbovat a vyzbrojit muže pro místní posádku.', effects: { gold: -10 }, prov: { garrison: 15, unrest: -4 } },
  relief: { label: 'Odpustit dávky', text: 'Na rok odpustit kraji část dávek.', effects: { gold: -8 }, prov: { loyalty: 10, unrest: -10 } },
  develop: { label: 'Zvelebit kraj', text: 'Cesty, mlýny a tržiště. Vyplatí se až časem.', effects: { gold: -15 }, prov: { wealth: 8 } },
  shrine: { label: 'Postavit kapli', text: 'Kaple a kněz pro kraj, který po nich volá.', effects: { gold: -8, faith: 4 }, prov: { loyalty: 4 } },
  levy: { label: 'Vybrat mimořádnou daň', text: 'Zlato hned, nevole na dlouho.', effects: { gold: 12 }, prov: { loyalty: -8, unrest: 10 } },
  muster: { label: 'Odvést muže do vojska', text: 'Mladí muži z kraje půjdou pod korouhev.', effects: { army: 6 }, prov: { wealth: -4, unrest: 6 } },
};

// a peasant has no province to command, only the farm and the village
export const FARM_DECREES = {
  clear: { label: 'Vyklučit kus lesa', text: 'Nové pole za cenu potu a jedné zimy.', effects: { stability: 6, food: 3, army: -2 } },
  market: { label: 'Prodat přebytky na trhu', text: 'Obilí a sýry na trh do Brodné.', effects: { food: -10, gold: 6 } },
  cattle: { label: 'Přikoupit dobytek', text: 'Kráva navíc znamená mléko i tah.', effects: { gold: -10, food: 4, stability: 5 } },
  neighbours: { label: 'Pomoci sousedům', text: 'Půjčit ruce a sdílet zásoby.', effects: { food: -5, prestige: 6 } },
  lord: { label: 'Přilepšit pánovi', text: 'Dar navíc pro panský dvůr.', effects: { gold: -6, favor: 8 } },
};

export function decreeList(state) {
  return state.scenario === 'sedlak' ? FARM_DECREES : DECREES;
}

/** True when this year's decree has not yet been issued. */
export function decreeAvailable(state) {
  return !state.gameOver && state.decreeYear !== state.year;
}

export function canAffordDecree(state, key) {
  const d = decreeList(state)[key];
  if (!d) return false;
  return Object.entries(d.effects || {}).every(([k, v]) => v >= 0 || (state.resources[k] ?? 0) + v >= 0);
}

/** Issues a decree; returns notes, or null when it cannot be issued. */
export function issueDecree(state, key, provinceId) {
  const d = decreeList(state)[key];
  if (!d || !decreeAvailable(state) || !canAffordDecree(state, key)) return null;
  const notes = [];
  if (d.prov) {
    const prov = ownProvinces(state).find((p) => p.id === provinceId);
    if (!prov) return null;
    applyProvinceEffects(state, { [prov.id]: d.prov }, notes);
  }
  applyEffects(state, d.effects);
  state.decreeYear = state.year;
  const where = d.prov ? ` (${state.provinces.find((p) => p.id === provinceId).name.replace(/ \(.*\)$/, '')})` : '';
  state.chronicle.push(makeChronicleEntry(state, `Výnos roku ${state.year}: ${d.label}${where}.`));
  return notes;
}

// ---------- crises: what happens when a resource runs out ----------

const RULERS = ['panovnik', 'slechtic'];
const CRISES = [
  { key: 'food', max: 3, event: 'krize_hlad', scenarios: RULERS },
  { key: 'gold', max: 2, event: 'krize_pokladna', scenarios: RULERS },
  { key: 'favor', max: 10, event: 'krize_nemilost', scenarios: ['slechtic'] },
  { key: 'army', max: 5, event: 'krize_vojsko', scenarios: RULERS },
  { key: 'legitimacy', max: 8, event: 'krize_uchvatitel', scenarios: ['panovnik'] },
  { key: 'faith', max: 8, event: 'krize_vira', scenarios: RULERS },
  { key: 'prestige', max: 5, event: 'krize_posmech', scenarios: RULERS },
  // a peasant's crises: hunger, empty purse, and the lord's patience running out
  { key: 'food', max: 3, event: 'krize_s_hlad', scenarios: ['sedlak'] },
  { key: 'gold', max: 1, event: 'krize_s_bida', scenarios: ['sedlak'] },
  { key: 'favor', max: 10, event: 'krize_s_nemilost', scenarios: ['sedlak'] },
];
const CRISIS_COOLDOWN = 12;

function raiseCrisis(state) {
  if (state.pendingEvent) return;
  const history = state.eventHistory || {};
  for (const c of CRISES) {
    if (!c.scenarios.includes(state.scenario)) continue;
    const value = state.resources[c.key];
    if (value === undefined || value > c.max) continue;
    if (history[c.event] !== undefined && state.turn - history[c.event] < CRISIS_COOLDOWN) continue;
    state.pendingEvent = c.event;
    return;
  }
}

// ---------- the reign: deeds, battles and the name history will give the ruler ----------

function newReign() {
  return { rolls: { won: 0, lost: 0 }, battles: { won: 0, lost: 0 }, sums: {}, unrest: 0, deeds: [] };
}

function reignOf(state) {
  if (!state.reign) state.reign = newReign();
  return state.reign;
}

function tallyReign(state, branch, meta, outcome) {
  if (!meta || !meta.event || /^(quiet_season|n_klidne_obdobi|s_klidne_obdobi)$/.test(meta.event.id)) return;
  const reign = reignOf(state);
  let weight = 0;
  for (const [k, v] of Object.entries(branch.effects || {})) {
    reign.sums[k] = (reign.sums[k] || 0) + v;
    weight += Math.abs(v);
  }
  for (const fx of Object.values(branch.provinceEffects || {})) {
    if (fx.unrest) reign.unrest += fx.unrest;
    weight += Math.abs(fx.loyalty || 0) + Math.abs(fx.unrest || 0) + (fx.lost ? 40 : 0);
  }
  if (outcome === 'success' || outcome === 'failure') {
    reign.rolls[outcome === 'success' ? 'won' : 'lost'] += 1;
    if (meta.battle) reign.battles[outcome === 'success' ? 'won' : 'lost'] += 1;
    weight += 10;
  }
  if (branch.setTier || branch.newKing || branch.endGame) weight += 60;
  if (meta.event.forced) weight += 15;
  // the three weightiest decisions of a reign are what the chronicle remembers
  reign.deeds.push({ year: state.year, title: meta.title || meta.event.title, choice: meta.label, outcome, weight });
  reign.deeds.sort((x, y) => y.weight - x.weight);
  reign.deeds.length = Math.min(reign.deeds.length, 3);
}

// Adjective epithets [male, female, reason]; the strongest claim on the ruler's memory wins.
const EPITHETS = {
  brave: ['Udatný', 'Udatná', 'za bitvy, které vyhrál{|a}'],
  unlucky: ['Nešťastný', 'Nešťastná', 'za to, že {mu|jí} štěstí nepřálo'],
  thrifty: ['Hospodárný', 'Hospodárná', 'za plnou pokladnici'],
  generous: ['Štědrý', 'Štědrá', 'za zlato, které rozdal{|a}'],
  pious: ['Zbožný', 'Zbožná', 'za věrnost církvi'],
  godless: ['Bezbožný', 'Bezbožná', 'za spory s církví'],
  famous: ['Slavný', 'Slavná', 'za slávu rodu'],
  cruel: ['Krutý', 'Krutá', 'za tvrdou ruku'],
  good: ['Dobrý', 'Dobrá', 'za laskavost k poddaným'],
  strong: ['Silný', 'Silná', 'za sílu paže i vůle'],
  eloquent: ['Výmluvný', 'Výmluvná', 'za dar slova'],
  wise: ['Moudrý', 'Moudrá', 'za moudrost v radě'],
  patient: ['Trpělivý', 'Trpělivá', 'za klid v bouřích'],
  old: ['Starý', 'Stará', 'za dlouhý život'],
  quiet: ['Tichý', 'Tichá', 'za vládu bez velkých bouří'],
};

/** The name history gives the current ruler, judged by the reign so far. */
export function reignEpithet(state, ruler = state.ruler) {
  const reign = reignOf(state);
  const s = reign.sums;
  const t = ruler.traits;
  const years = Math.round((state.turn - (ruler.reignStartTurn || 0)) / 4);
  const scores = {
    brave: reign.battles.won >= 3 && reign.battles.won > reign.battles.lost ? 20 + reign.battles.won * 8 : 0,
    unlucky: reign.rolls.lost >= 5 && reign.rolls.lost > reign.rolls.won * 1.5 ? 15 + reign.rolls.lost * 4 : 0,
    thrifty: (s.gold || 0) / 2,
    generous: -(s.gold || 0) / 2,
    pious: s.faith || 0,
    godless: -(s.faith || 0),
    famous: s.prestige || 0,
    cruel: reign.unrest,
    good: -reign.unrest,
    strong: (t.strength - 7) * 16,
    eloquent: (t.eloquence - 7) * 16,
    wise: (t.intelligence - 7) * 16,
    patient: (t.patience - 7) * 16,
    old: ruler.age >= 72 ? 20 + (ruler.age - 72) * 3 : 0,
  };
  let best = 'quiet';
  let bestScore = 28; // anything weaker than this leaves a quiet name
  for (const [key, score] of Object.entries(scores)) {
    if (score > bestScore) { best = key; bestScore = score; }
  }
  if (best === 'quiet' && years < 2) return null; // too early to tell
  const [male, female, reason] = EPITHETS[best];
  const f = ruler.gender === 'female';
  return {
    key: best,
    word: f ? female : male,
    reason: reason.replace(/\{([^|{}]*)\|([^|{}]*)\}/g, (m, a, b) => (f ? b : a)),
  };
}

export function isBattle(choice) {
  return !!choice && (choice.war === true || (choice.war !== false && choice.resourceKey === 'army'));
}

export function computeSuccessChance(state, choice) {
  let chance = choice.baseChance ?? 0.5;
  if (choice.traitKey) chance += (state.ruler.traits[choice.traitKey] || 0) * (choice.traitScale ?? 0.03);
  // optional resource weight, e.g. a battle depends on the size of the army
  if (choice.resourceKey) chance += ((state.resources[choice.resourceKey] ?? 50) - 50) / 100 * (choice.resourceScale ?? 0.4);
  if (choice.chanceBonus) chance += choice.chanceBonus(state); // e.g. allies backing a claim
  // a capable adviser helps in their own field
  if (choice.resourceKey === 'army' && capable(state, 'marshal')) chance += 0.06;
  // the lead general and the banner the house stands under weigh on every battle
  if (isBattle(choice)) chance += generalBonus(state, choice) + pactBattleBonus(state);
  if (choice.traitKey === 'intelligence' && capable(state, 'spymaster')) chance += 0.06;
  if (choice.traitKey === 'eloquence' && capable(state, 'spouse')) chance += 0.06;
  return Math.max(0.05, Math.min(0.95, chance));
}

function markEventSeen(state, event) {
  state.usedEvents = state.usedEvents || [];
  if (!state.usedEvents.includes(event.id)) state.usedEvents.push(event.id);
  state.eventHistory = state.eventHistory || {};
  state.eventHistory[event.id] = state.turn;
  state.eventCounts = state.eventCounts || {};
  state.eventCounts[event.id] = (state.eventCounts[event.id] || 0) + 1;
  state.lastEventId = event.id;
  if (event.markSeen) event.markSeen(state);
}

export function resolveChoice(state, event, choiceIndex) {
  const choice = event.choices[choiceIndex];
  let outcome = 'normal';
  let branch = choice;

  if (choice.isRoll) {
    const chance = computeSuccessChance(state, choice);
    const success = Math.random() < chance;
    branch = success ? choice.onSuccess : choice.onFailure;
    outcome = success ? 'success' : 'failure';
  }

  const notes = applyBranch(state, branch, { event, title: interpolate(state, event.title), label: interpolate(state, choice.label), battle: isBattle(choice) }, outcome);
  if (choice.isRoll && isBattle(choice)) afterBattle(state, outcome === 'success', notes);
  const traitGained = branch.traitGain || null;
  if (traitGained) {
    state.ruler.traits[traitGained] = clampTrait(state.ruler.traits[traitGained] + 1);
  }
  const text = branch.chronicle ? interpolate(state, branch.chronicle) : '';
  if (text) state.chronicle.push(makeChronicleEntry(state, text));
  markEventSeen(state, event);

  return { outcome, effects: branch.effects || {}, traitGained, text, notes, music: branch.music || null };
}

export function resolveRouteChoice(state, event, terrainKey) {
  const option = event.routeOptions.find((o) => o.terrainKey === terrainKey);
  const risk = TERRAIN_DEFS[terrainKey] ? TERRAIN_DEFS[terrainKey].baseRisk : 0.3;
  const danger = Math.random() < risk;
  const branch = danger ? option.onDanger : option.onSafe;
  const notes = applyBranch(state, branch, { event, label: TERRAIN_DEFS[terrainKey]?.label || terrainKey }, danger ? 'danger' : 'safe');
  const text = branch.chronicle ? interpolate(state, branch.chronicle) : '';
  if (text) state.chronicle.push(makeChronicleEntry(state, text));
  markEventSeen(state, event);
  return { outcome: danger ? 'danger' : 'safe', effects: branch.effects || {}, traitGained: null, text, notes, terrainKey };
}

const DEFAULT_COOLDOWN = 10; // turns (two and a half years) before an event can repeat
const QUIET_CHANCE = 0.12;

function eventAvailable(state, e) {
  if (!(e.scenarios || [e.scenario || 'panovnik']).includes(state.scenario)) return false;
  if (e.forced) return false; // only ever raised by the engine (state.pendingEvent)
  if (e.oneTime && (state.usedEvents || []).includes(e.id)) return false;
  const last = (state.eventHistory || {})[e.id];
  if (last !== undefined && state.turn - last < (e.cooldown ?? DEFAULT_COOLDOWN)) return false;
  if (e.id === state.lastEventId) return false;
  if (e.minTurn && state.turn < e.minTurn) return false;
  if (e.seasons && !e.seasons.includes(state.seasonIndex)) return false;
  if (e.requires && !e.requires(state)) return false;
  if (e.target && !e.target(state)) return false;
  return true;
}

export function pickNextEvent(state) {
  state.eventContext = null;
  state.echoOrigin = null;
  if (state.pendingEvent) {
    const forced = EVENTS.find((e) => e.id === state.pendingEvent && (e.scenarios || [e.scenario || 'panovnik']).includes(state.scenario));
    state.pendingEvent = null;
    if (forced && forced.situation && state.situationCtx?.prov) state.eventContext = { province: state.situationCtx.prov };
    if (forced) return forced;
  }
  // a funeral, a regency: the family's own news comes first
  const queue = state.familyQueue || [];
  while (queue.length) {
    const item = queue.shift();
    const ev = EVENTS.find((e) => e.id === item.event && (e.scenarios || [e.scenario || 'panovnik']).includes(state.scenario));
    if (!ev) continue;
    state.eventContext = item.dead ? { dead: item.dead } : null;
    if (ev.requires && !ev.requires(state)) { state.eventContext = null; continue; }
    return ev;
  }
  // an adviser who died of old age leaves an office to fill
  const vacant = ['chancellor', 'marshal', 'spymaster'].find((r) => state[r] && state[r].alive === false);
  if (vacant) {
    const ev = EVENTS.find((e) => e.vacancy && (e.scenarios || [e.scenario || 'panovnik']).includes(state.scenario));
    if (ev) { state.eventContext = { role: vacant }; return ev; }
  }
  const echo = takeDueEcho(state);
  if (echo) return echo;
  const QUIET_EVENT = QUIET_EVENTS[state.scenario] || QUIET_EVENTS.panovnik;
  const available = EVENTS.filter((e) => eventAvailable(state, e));
  const quietAllowed = state.lastEventId !== QUIET_EVENT.id;
  if (!available.length || (quietAllowed && Math.random() < QUIET_CHANCE)) {
    return quietAllowed || !available.length ? QUIET_EVENT : available[0];
  }
  // weighted draw: consequence events (weight 3) surface sooner than ordinary ones;
  // what the player has seen many times steps back so fresh stories come first
  const counts = state.eventCounts || {};
  const freshness = (e) => (e.weight ?? 1) / (1 + 0.5 * (counts[e.id] || 0));
  const total = available.reduce((sum, e) => sum + freshness(e), 0);
  let roll = Math.random() * total;
  let event = available[available.length - 1];
  for (const e of available) {
    roll -= freshness(e);
    if (roll <= 0) { event = e; break; }
  }
  if (event.onPick) event.onPick(state); // e.g. a buyer asking for whatever fills the warehouse
  if (event.target) {
    const t = event.target(state);
    if (state.provinces.some((p) => p.id === t)) state.eventContext = { province: t };
    else if ((state.houses || []).some((h) => h.id === t)) state.eventContext = { house: t };
    else state.eventContext = { role: t };
  }
  return event;
}

// The books (gold and food) are kept by economy.js; here the land itself
// settles: stability, fame, faith and favour drift, provinces calm or boil.
// A peasant lives off the farm: the land (Grunt) and the hands that work it (Čeleď).

function economyCtx(state, extra = {}) {
  const pact = pactIncome(state);
  return {
    traits: traitBonuses(state), chancellor: capable(state, 'chancellor'),
    pactGold: pact.gold, pactFood: pact.food, ...extra,
  };
}

function processPeasantEconomy(state, books) {
  const r = state.resources;
  if (r.army < 15 && state.turn % 2 === 0) r.stability = clamp(r.stability - 1); // too few hands for the fields
  else if (r.food >= 20 && r.favor >= 40 && r.stability < 65 && state.turn % 2 === 1) r.stability = clamp(r.stability + 1);
  if (r.food <= 5) r.stability = clamp(r.stability - 5);
  if (r.prestige > 50 && state.turn % 2 === 1) r.prestige -= 1;
  if (r.faith !== 50 && state.turn % 3 === 0) r.faith += r.faith > 50 ? -1 : 1;
  // a lord forgets good service quickly and remembers nothing else
  if (r.favor > 40 && state.turn % 2 === 0) r.favor -= 1;
  driftNoble(state);
  return books;
}

function processTurnEconomy(state) {
  const military = isPeasant(state) ? { wages: 0, news: [] } : processMilitary(state);
  const books = processEconomy(state, economyCtx(state, { generals: military.wages }));
  books.news = [...military.news, ...books.news];
  if (isPeasant(state)) return processPeasantEconomy(state, books);
  const lands = ownProvinces(state);
  const totalUnrest = lands.reduce((s, p) => s + p.unrest, 0);
  // stability erodes only once the provinces are noticeably restless, and recovers under a legitimate ruler
  const held = lands.length || 1;
  const avgUnrest = totalUnrest / held - traitBonuses(state).calm;
  // a king's order rests on legitimacy, a noble's on the loyalty of his own villages
  const settled = isNoble(state)
    ? lands.every((p) => p.loyalty >= 50) || state.resources.favor >= 60
    : state.resources.legitimacy >= 55;
  if (avgUnrest > 30) state.resources.stability = clamp(state.resources.stability - Math.round((avgUnrest - 30) / 10));
  else if (settled && state.resources.stability < 70) state.resources.stability = clamp(state.resources.stability + 1);
  if (state.resources.food <= 5) state.resources.stability = clamp(state.resources.stability - 5);
  driftProvinces(state);
  if (isNoble(state)) driftNoble(state);
  return books;
}

// Passive weight of the ruler's traits (5 is average): strength keeps order in
// the provinces, eloquence wins their loyalty, intelligence fills the treasury,
// patience keeps unrest from eating into stability.
export function traitBonuses(state) {
  const t = state.ruler.traits;
  return {
    order: t.strength - 5,        // lower unrest target in every province
    loyalty: t.eloquence - 5,     // higher loyalty target in every province
    gold: Math.floor((t.intelligence - 5) / 3), // extra gold each season
    calm: t.patience - 5,         // unrest tolerated before stability erodes
  };
}

const toward = (value, target, rate, maxStep) => {
  const step = Math.max(-maxStep, Math.min(maxStep, (target - value) * rate));
  return value + Math.round(step);
};

// Provinces drift toward what the realm makes of them: stability, garrisons and
// full granaries keep the peace, legitimacy earns loyalty. Events push them away.
function driftProvinces(state) {
  const r = state.resources;
  const bonus = traitBonuses(state);
  const noble = isNoble(state);
  for (const p of ownProvinces(state)) {
    // a noble's villages answer to their lord, not to a claim on the throne
    const unrestBase = noble ? 34 : 45;
    const eco = provinceTargets(state, p);
    const unrestTarget = unrestBase - (r.stability - 50) * 0.6 - (p.garrison - 50) * 0.25 - (p.wealth - 50) * 0.15 + (r.food < 20 ? 20 : 0) - bonus.order + eco.unrest;
    p.unrest = clamp(toward(p.unrest, unrestTarget, 0.2, 4) + randInt(-3, 3));
    const standing = noble ? 55 + (r.stability - 50) * 0.4 + (r.prestige - 50) * 0.2 : 45 + (r.legitimacy - 50) * 0.7 + (r.prestige - 50) * 0.2;
    const loyaltyTarget = standing - Math.max(0, p.unrest - 50) * 0.4 + bonus.loyalty + eco.loyalty;
    p.loyalty = clamp(toward(p.loyalty, loyaltyTarget, 0.15, 3) + randInt(-2, 2));
  }
  // fame and legitimacy fade unless renewed; faith settles back toward custom
  if (r.legitimacy > 55 && state.turn % 2 === 0) r.legitimacy -= 1;
  if (r.prestige > 50 && state.turn % 2 === 1) r.prestige -= 1;
  if (r.faith !== 50 && state.turn % 3 === 0) r.faith += r.faith > 50 ? -1 : 1;
}

// The king's goodwill and the rival houses' moods slowly settle unless events stir them.
function driftNoble(state) {
  const r = state.resources;
  if (r.favor > 55 && state.turn % 2 === 0) r.favor -= 1;
  if (r.favor < 45 && state.turn % 3 === 0) r.favor += 1;
  for (const h of state.houses) {
    if (state.turn % 3 === 0) h.attitude = clamp(toward(h.attitude, h.ally ? 65 : 48, 0.15, 2));
    h.power = clamp(h.power + randInt(-1, 1));
  }
}

function ageNobleWorld(state) {
  const k = state.king;
  if (k && k.alive) {
    k.age += 1;
    if (k.heir && k.heir.alive) k.heir.age += 1;
    const chance = k.age < 60 ? 0.01 : Math.min(0.45, (k.age - 58) * 0.03);
    if (Math.random() < chance) {
      k.alive = false;
      if (isNoble(state)) state.pendingEvent = 'n_smrt_krale';
      else {
        // far from the throne, a king's death is news, not a choice
        const oldName = k.name;
        crownNewKing(state);
        state.chronicle.push(makeChronicleEntry(state, `Zemřel král ${oldName}. Na trůn usedá ${state.king.name}.`));
      }
    }
  }
  for (const h of state.houses) {
    h.head.age += 1;
    if (h.head.age > 64 && Math.random() < (h.head.age - 62) * 0.04) {
      const g = Math.random() < 0.75 ? 'male' : 'female';
      const successor = { name: randomName(g), gender: g, age: randInt(28, 45) };
      const houseName = NOBLE_HOUSES.find((d) => d.id === h.id).name;
      state.chronicle.push(makeChronicleEntry(state, `${h.head.gender === 'female' ? 'Zemřela' : 'Zemřel'} ${h.head.name}, hlava rodu ${houseName}. Rod nyní vede ${successor.name}.`));
      h.head = successor;
      h.attitude = clamp(Math.round((h.attitude + 48) / 2)); // a new head starts with a cleaner slate
    }
  }
}

function ageCharacters(state) {
  state.ruler.age += 1;
  if (state.heir.alive) state.heir.age += 1;
  if (state.spouse.alive) state.spouse.age += 1;
  for (const role of ['chancellor', 'marshal', 'spymaster']) {
    if (state[role].alive !== false) state[role].age += 1;
  }
  applyQuirks(state);
  const news = ageFamily(state);
  if (state.king && state.houses) ageNobleWorld(state);
  return news;
}

function checkNaturalDeath(state) {
  const age = state.ruler.age;
  if (age < 50) return false;
  const chance = Math.min(0.6, (age - 50) * 0.02);
  return Math.random() < chance;
}

function handleSuccession(state) {
  const from = successor(state);
  if (from) {
    const heir = from.person;
    const oldName = state.ruler.name;
    const newRulerName = heir.name;
    const oldSpouse = state.spouse;
    state.pastRulers = state.pastRulers || [];
    state.ruler.alive = false;
    const epithet = reignEpithet(state);
    state.pastRulers.push({
      name: oldName,
      gender: state.ruler.gender,
      generation: state.generation,
      years: Math.max(1, Math.round((state.turn - (state.ruler.reignStartTurn || 0)) / 4)),
      diedAt: state.ruler.age,
      epithet: epithet ? epithet.word : null,
      epithetReason: epithet ? epithet.reason : null,
      deeds: reignOf(state).deeds,
    });
    state.reign = newReign();
    const what = isPeasant(state) ? 'Grunt' : isNoble(state) ? 'Panství' : 'Korunu';
    const who = from.relation === 'sibling' ? `${heir.gender === 'female' ? 'sestra' : 'bratr'} ${newRulerName}, protože žádné dítě nepřežilo` : newRulerName;
    state.chronicle.push(makeChronicleEntry(state, `${oldName}${state.pastRulers.at(-1).epithet ? ` ${state.pastRulers.at(-1).epithet}` : ''} umírá stářím. ${what} přebírá ${who}${heir.age < ADULT_AGE ? `, teprve ${heir.age}leté dítě` : ''}.`));
    state.ruler = {
      name: newRulerName,
      gender: heir.gender,
      age: heir.age,
      // the heir brings the traits their upbringing gave them
      traits: heir.traits ? { ...heir.traits } : { strength: 5, eloquence: 5, intelligence: 5, patience: 5 },
      statusTier: state.ruler.statusTier,
      alive: true,
      reignStartTurn: state.turn,
    };
    state.generation += 1;
    rebuildHousehold(state, from, oldSpouse);
    state.pendingSuccessionCeremony = true;
    return true;
  }
  state.gameOver = {
    type: isPeasant(state) ? 'ruined' : 'collapse',
    reason: 'dynasty-extinct',
    text: isPeasant(state)
      ? `${state.ruler.name} umírá bez žijícího dědice. Rod ${state.dynastyName} vymírá a grunt dostane pán někomu jinému.`
      : isNoble(state)
      ? `${state.ruler.name} umírá bez žijícího dědice. Rod ${state.dynastyName} vymírá a jeho panství připadá koruně.`
      : `${state.ruler.name} umírá bez žijícího dědice. Dynastie ${state.dynastyName} vymírá a království se hroutí do chaosu.`,
  };
  return false;
}

function updateGoldenAgeStreak(state) {
  if (state.scenario !== 'panovnik') return; // a noble wins by taking the throne, a peasant by nobility
  const r = state.resources;
  const held = state.provinces.filter((p) => !p.lost);
  const avgUnrest = held.reduce((sum, p) => sum + p.unrest, 0) / (held.length || 1);
  const prosperous = r.stability >= 75 && r.gold >= 55 && r.food >= 50 && r.legitimacy >= 70
    && r.prestige >= 60 && avgUnrest <= 25 && held.length === state.provinces.length;
  state.goldenAgeStreak = prosperous ? state.goldenAgeStreak + 1 : 0;
}

export function checkEndConditions(state) {
  if (state.gameOver) return state.gameOver;
  if (isPeasant(state)) {
    if (state.resources.favor <= 0) return { type: 'expelled', text: NOBLE_ENDINGS.expelled(state) };
    if (state.resources.stability <= 0) {
      return { type: 'ruined', reason: 'stability', text: `Grunt zpustl. Pole zarostla, dobytek pošel a rod ${state.dynastyName} odchází žebrat po cestách.` };
    }
    return null;
  }
  if (isNoble(state)) {
    if (state.resources.favor <= 0) return { type: 'exile', text: NOBLE_ENDINGS.exile(state) };
    if (!state.flags.won_magnate && (state.military?.magnateStreak || 0) >= MAGNATE_SEASONS) {
      state.flags.won_magnate = true;
      return { type: 'magnate', text: interpolate(state, NOBLE_ENDINGS.magnate(state)), canContinue: true };
    }
    if (!ownProvinces(state).length) {
      return { type: 'exile', text: `Panství rodu ${state.dynastyName} padlo do cizích rukou. ${state.ruler.name} odchází do vyhnanství bez půdy a bez jména.` };
    }
    if (state.resources.stability <= 0) {
      return { type: 'collapse', reason: 'stability', text: 'Panství se vzbouřilo. Sedláci vypálili tvrz a král odmítl pomoci rodu, který neudrží ani vlastní vesnice.' };
    }
    return null;
  }
  if (state.resources.stability <= 0) {
    return { type: 'collapse', reason: 'stability', text: 'Království se propadá do chaosu. Vaše vláda ztratila veškerou oporu a rozpadá se zevnitř.' };
  }
  const capital = state.provinces.find((p) => p.isCapital);
  const provincesLeft = state.provinces.filter((p) => !p.lost).length;
  if ((capital && capital.lost) || provincesLeft === 0) {
    return { type: 'conquest', text: 'Nepřátelská vojska obsadila vaše hlavní město. Vaše království padlo.' };
  }
  if (state.goldenAgeStreak >= GOLDEN_AGE_TARGET) {
    return { type: 'golden_age', text: 'Vaše vláda přinesla království dlouhotrvající prosperitu a mír — zlatý věk, na který budou kronikáři vzpomínat po staletí.' };
  }
  return null;
}

// Advances one round (season). Returns { turnSummary, event, successionOccurred, gameOver }.
export function advanceTurn(state) {
  ensureCourtData(state);
  state.turn += 1;
  state.seasonIndex = state.turn % SEASONS.length;
  if (state.seasonIndex === 0) state.year += 1;

  const { goldIncome, foodIncome, news: economyNews } = processTurnEconomy(state);
  let successionOccurred = false;
  let deathCheckText = '';
  let familyNews = [];

  if (state.seasonIndex === 0) {
    familyNews = ageCharacters(state);
    if (checkNaturalDeath(state)) {
      successionOccurred = handleSuccession(state);
      deathCheckText = isPeasant(state) ? ' Starý hospodář zemřel.' : ' Vládce zemřel přirozenou smrtí.';
    }
  }

  updateGoldenAgeStreak(state);
  if (state.seasonIndex === 0) yearlyPact(state);
  updateMagnate(state);
  const tradeNews = [...economyNews, ...processTrade(state)];

  const seasonLabel = SEASONS[state.seasonIndex];
  const [goldWord, foodWord] = isPeasant(state) ? ['grošů', 'zásob'] : ['zlata', 'jídla'];
  const familyText = familyNews.length ? ` ${familyNews.join(' ')}` : '';
  const turnSummary = `${seasonLabel} roku ${state.year}. Příjem: ${goldIncome >= 0 ? '+' : ''}${goldIncome} ${goldWord}, ${foodIncome >= 0 ? '+' : ''}${foodIncome} ${foodWord}.${deathCheckText}${familyText}`;
  state.chronicle.push(makeChronicleEntry(state, turnSummary));

  const gameOver = checkEndConditions(state);
  if (gameOver) {
    state.gameOver = gameOver;
    return { turnSummary, event: null, successionOccurred, gameOver };
  }

  raiseCrisis(state);
  raiseCareer(state);
  const event = pickNextEvent(state);
  state.currentEvent = event ? event.id : null;
  return { turnSummary, event, successionOccurred, gameOver: null, tradeNews };
}
