// The noble's road (career.js): the crossroads, the king's sword (general), the master of the
// land (magnate), the banner the house stands under (pact), and the generals' own troubles.
// Branch extras (engine → career.js applyCareerEffects):
//   career: { path, rank: n|'+1'|'-1', renown, war: 'start'|'end', warScore, freeGeneral }
//   gainLand: 'target'   loseLand: 'newest'   pact: <house>|'crown'|'break'   declinePact   generalLoyalty: n
// Tokens: {general.name} {general.trait} {O:on|ona} (the lead general) {rank.title} {pact.*} {rival.short}

import { NOBLE_HOUSES } from './data.js';
import { careerOf, pathOf, landCount, weakestLandedHouse, pactRival } from './career.js';

const S = 'slechtic';
const RULERS = ['panovnik', 'slechtic'];
const c = (s) => careerOf(s);
const kingAlive = (s) => s.king && s.king.alive;
const generals = (s) => (s.generals ? s.generals.list.length : 0);
const allyHouse = (s) => (s.pact && s.pact !== 'crown' && (s.houses || []).some((h) => h.id === s.pact) ? s.pact : null);
const houseAlive = (id) => (s) => (s.houses || []).some((h) => h.id === id);

// one banner choice per house (the event card draws each as a banner, ui.js)
const BANNER_HOUSES = ['brana', 'rudi', 'sokolove', 'jelenove', 'kriz', 'ricane', 'pustopolci', 'soudci'];

export const PATH_EVENTS = [
  // ===================== THE CROSSROADS =====================
  {
    id: 'n_rozcesti', image: 'assets/events/n_hostina_rodu.jpg', scenario: S, cooldown: 16, minTurn: 6, weight: 3, oneTime: false,
    requires: (s) => s.noble && !pathOf(s) && kingAlive(s) && !s.flags.rebellion && !s.throneArc,
    title: 'Kudy povede rod',
    text: 'Večer u krbu, víno, které nikdo nepije. {ruler.name} hledí do ohně a ptá se sám{R:|a} sebe na to, na co se ptají všichni u stolu: rod {dynastyName} má tvrz, jméno a pár let klidu. Ale co dál? Meč krále, půda, nebo koruna sama?',
    choices: [
      {
        label: 'Nabídnout králi svůj meč',
        hintType: 'resource', hintKey: 'army',
        career: { path: 'general', rank: 1 },
        effects: { favor: 6, prestige: 3 },
        chronicle: '{ruler.name} {R:odjel|odjela} ke dvoru a {R:poklekl|poklekla} před {K:králem|královnou} {king.name}. Rod {dynastyName} bude mečem koruny.',
      },
      {
        label: 'Hromadit půdu, až bude rod nejmocnější v zemi',
        hintType: 'resource', hintKey: 'gold',
        career: { path: 'magnate' },
        effects: { gold: 4 },
        chronicle: 'Rod {dynastyName} se rozhodl, že nebude sloužit ani spiklencům, ani králi. Bude kupovat, ženit a brát zemi, kus po kusu.',
      },
      {
        label: 'Hledět výš, ke koruně',
        hintType: 'resource', hintKey: 'legitimacy',
        career: { path: 'crown' },
        effects: { legitimacy: 4 },
        chronicle: 'V noci se psaly dopisy, které se ráno pálily. Rod {dynastyName} se dívá k trůnu.',
      },
      {
        label: 'Ještě se nerozhodovat',
        hintType: 'trait', hintKey: 'patience',
        chronicle: 'Oheň dohořel a otázka zůstala viset ve vzduchu.',
      },
    ],
  },

  // ===================== THE KING'S SWORD (general) =====================
  {
    id: 'g_lapkove', image: 'assets/events/lapkove_ve_hvozdu.jpg', scenario: S, cooldown: 10, weight: 2.5, music: 'battle',
    requires: (s) => pathOf(s) === 'general' && c(s).rank >= 1 && c(s).rank <= 2 && kingAlive(s),
    title: 'Trestná výprava',
    text: '{K:Král|Královna} {king.name} posílá {rank.title} s korouhví vyčistit Sokolí Hvozd od lapků, kteří přepadají karavany na cestě do Brodu. Lapků je víc, než se říkalo, a znají každou stezku.',
    choices: [
      {
        label: 'Udeřit na jejich tábor za úsvitu',
        hintType: 'resource', hintKey: 'army',
        isRoll: true, baseChance: 0.42, traitKey: 'strength', traitScale: 0.03, resourceKey: 'army', resourceScale: 0.5,
        onSuccess: { effects: { army: -3, favor: 8, prestige: 5 }, career: { renown: 8 }, chronicle: 'Tábor lapků lehl popelem. Karavany jezdí do Brodu bez strachu a král ví, komu za to děkovat.' },
        onFailure: { effects: { army: -8, favor: -4 }, chronicle: 'Lapkové o útoku věděli. Korouhev padla do léčky v rokli.' },
      },
      {
        label: 'Nastražit past s falešnou karavanou',
        hintType: 'trait', hintKey: 'intelligence', armyRoll: true,
        isRoll: true, baseChance: 0.45, traitKey: 'intelligence', traitScale: 0.04,
        onSuccess: { effects: { gold: 6, favor: 7 }, career: { renown: 8 }, traitGain: 'intelligence', chronicle: 'Lapkové přepadli vozy plné vojáků. Žádný neutekl.' },
        onFailure: { effects: { army: -4, gold: -5 }, chronicle: 'Lapkové past prohlédli a odvezli vozy i s návnadou.' },
      },
      {
        label: 'Nabídnout lapkům milost za službu ve vojsku',
        hintType: 'trait', hintKey: 'eloquence',
        effects: { army: 5, favor: -3, prestige: -2 },
        career: { renown: 2 },
        chronicle: 'Lapkové složili zbraně a vzali žold. Král se mračí, že jeho vojsko teď páchne lesem.',
      },
    ],
  },
  {
    id: 'g_zemsky_hejtman', image: 'assets/events/n_povyseni.jpg', scenario: S, cooldown: 12, weight: 5,
    requires: (s) => pathOf(s) === 'general' && c(s).rank === 1 && c(s).renown >= 16 && s.resources.favor >= 40 && kingAlive(s),
    title: 'Zemské hejtmanství',
    text: '{K:Král|Královna} {king.name} si {ruler.name} předvolal{K:|a} do zbrojnice. „Hejtmanů mám dost. Potřebuji někoho, kdo udrží celý kraj, když tam nebudu.“ Na stole leží listina zemského hejtmana s prázdným místem pro jméno.',
    choices: [
      {
        label: 'Přijmout s poděkováním',
        hintType: 'resource', hintKey: 'favor',
        career: { rank: 2, renown: 5, freeGeneral: true },
        effects: { favor: 5, prestige: 6, gold: 8 },
        chronicle: '{ruler.name} je {R:zemským hejtmanem|zemskou hejtmankou}. Pod korouhví rodu {dynastyName} teď táhnou i královští.',
      },
      {
        label: 'Přijmout, ale chtít vlastní štáb',
        hintType: 'trait', hintKey: 'eloquence',
        isRoll: true, baseChance: 0.5, traitKey: 'eloquence', traitScale: 0.04,
        onSuccess: { career: { rank: 2, renown: 5, freeGeneral: true }, effects: { favor: 2, prestige: 6, army: 6 }, traitGain: 'eloquence', chronicle: 'Král souhlasil s vlastním štábem. Zemský hejtman z rodu {dynastyName} velí lidem, které si vybral{R:|a}.' },
        onFailure: { career: { rank: 2 }, effects: { favor: -6 }, chronicle: 'Král listinu podepsal, ale řekl: „Zemský hejtman, ne zemský pán.“' },
      },
      {
        label: 'Odmítnout, rod potřebuje {R:pána|paní} doma',
        hintType: 'trait', hintKey: 'patience',
        effects: { favor: -8, stability: 3 },
        chronicle: 'Listina zůstala ležet bez jména. Král ji spálil.',
      },
    ],
  },
  {
    id: 'g_vzpoura_kraje', image: 'assets/events/zaval_v_dole.jpg', scenario: S, cooldown: 14, weight: 1.5, music: 'battle',
    requires: (s) => pathOf(s) === 'general' && c(s).rank >= 2 && kingAlive(s),
    title: 'Vzpoura v Železné Huti',
    text: 'Havíři v Železné Huti se vzbouřili proti královskému perkmistrovi, zavřeli se v šachtách a vyhrožují, že je zatopí. Král posílá {rank.title} s rozkazem: hutě musí dál dávat železo.',
    choices: [
      {
        label: 'Dobýt šachty silou',
        hintType: 'resource', hintKey: 'army',
        isRoll: true, baseChance: 0.45, traitKey: 'strength', traitScale: 0.03, resourceKey: 'army', resourceScale: 0.5,
        onSuccess: { effects: { army: -4, favor: 10 }, career: { renown: 8 }, chronicle: 'Šachty byly dobyty jedna po druhé. Hutě dýmají, havíři mlčí.' },
        onFailure: { effects: { army: -10, favor: -6 }, career: { renown: -4 }, chronicle: 'Havíři zatopili dvě šachty i s vojáky uvnitř. Král zuří.' },
      },
      {
        label: 'Vyjednat s havíři',
        hintType: 'trait', hintKey: 'eloquence',
        isRoll: true, baseChance: 0.5, traitKey: 'eloquence', traitScale: 0.04,
        onSuccess: { effects: { favor: 6, prestige: 6 }, career: { renown: 4 }, traitGain: 'eloquence', chronicle: 'Havíři dostali vyšší mzdu a perkmistr nového pána. Hutě jedou dál.' },
        onFailure: { effects: { favor: -5 }, chronicle: 'Havíři se vyjednavačům vysmáli. Vzpoura trvá.' },
      },
      {
        label: 'Postavit se na stranu havířů',
        hintType: 'resource', hintKey: 'prestige',
        effects: { favor: -10, prestige: 8, gold: 6 },
        chronicle: 'Rod {dynastyName} dal za pravdu havířům. V Huti po něm pojmenovali šachtu, u dvora po něm nepojmenují nic.',
      },
    ],
  },
  {
    id: 'g_marsalek', image: 'assets/events/n_urad_u_dvora.jpg', scenario: S, cooldown: 10, weight: 6,
    requires: (s) => pathOf(s) === 'general' && c(s).rank === 2 && c(s).renown >= 34 && s.resources.favor >= 45 && kingAlive(s),
    title: 'Maršálská hůl',
    text: 'Starý maršálek království zemřel v sedle. {K:Král|Královna} {king.name} musí vybrat nového a u dvora se o hůl perou dva: {ruler.name} z rodu {dynastyName} a mladý pán z Rudých, za kterým stojí kovárny celého Hřebene.',
    choices: [
      {
        label: 'Připomenout králi vybojovaná vítězství',
        hintType: 'resource', hintKey: 'prestige',
        isRoll: true, baseChance: 0.38, traitKey: 'eloquence', traitScale: 0.03, resourceKey: 'prestige', resourceScale: 0.5,
        chanceBonus: (s) => careerOf(s).renown / 200 + (s.resources.favor - 50) / 200 + ((s.eventHistory || {}).g_marsalek !== undefined ? 0.08 : 0),
        bonusLabel: 'Sláva vojevůdce',
        onSuccess: { career: { rank: 3, renown: 10 }, effects: { favor: 6, prestige: 10 }, houseEffects: { rudi: { attitude: -12 } }, chronicle: 'Král podal maršálskou hůl {ruler.name}. Rudí odešli ze sálu bez pozdravu.' },
        onFailure: { effects: { favor: -4, prestige: -4 }, houseEffects: { rudi: { power: 4 } }, chronicle: 'Hůl dostal Rudý. Král řekl, že příště.' },
      },
      {
        label: 'Zdiskreditovat soupeře',
        hintType: 'trait', hintKey: 'intelligence',
        requires: (s) => s.noble && s.noble.secrets >= 1,
        isRoll: true, baseChance: 0.5, traitKey: 'intelligence', traitScale: 0.04,
        onSuccess: { career: { rank: 3 }, noble: { secrets: -1 }, effects: { favor: 4 }, houseEffects: { rudi: { attitude: -20, power: -6 } }, chronicle: 'Dopis o dluzích mladého Rudého se dostal ke králi ve správnou chvíli. Maršálská hůl připadla rodu {dynastyName}.' },
        onFailure: { noble: { secrets: -1 }, effects: { favor: -12, prestige: -6 }, houseEffects: { rudi: { attitude: -25 } }, chronicle: 'Intrika se obrátila proti svému autorovi. Král se dívá na {ruler.name} jako na hada.' },
      },
      {
        label: 'Ustoupit a zůstat zemským hejtmanem',
        hintType: 'trait', hintKey: 'patience',
        effects: { favor: 4 },
        houseEffects: { rudi: { attitude: 8 } },
        chronicle: 'Rod {dynastyName} ustoupil. Rudí to ocenili, král také.',
      },
    ],
  },
  {
    id: 'g_valka', image: 'assets/events/valka_s_markami.jpg', scenario: S, cooldown: 12, weight: 6, music: 'battle',
    requires: (s) => pathOf(s) === 'general' && c(s).rank === 3 && !c(s).war && !s.flags.g_vitez && kingAlive(s) && !s.war,
    title: 'Válka s Východními markami',
    text: 'Markrabata z Východních marek překročila hory a vypálila dvě vsi pod Sokolím Hvozdem. {K:Král|Královna} {king.name} hodil{K:|a} na stůl rukavici: „Maršálku, přiveď mi jejich korouhve.“ Celé království se dívá na rod {dynastyName}.',
    choices: [
      {
        label: 'Svolat vojsko a táhnout hned',
        hintType: 'resource', hintKey: 'army',
        career: { war: 'start' },
        effects: { army: 6, gold: -6 },
        chronicle: 'Korouhve se shromáždily pod Sokolím Hvozdem. Válka s Východními markami začala.',
      },
      {
        label: 'Nejdřív sehnat spojence a zásoby',
        hintType: 'trait', hintKey: 'patience',
        career: { war: 'start' },
        effects: { food: 6, gold: -10, army: 3 },
        houseEffects: { sokolove: { attitude: 6 }, rudi: { attitude: 4 } },
        chronicle: 'Maršálek objel rody a sýpky. Vojsko vyrazilo pozdě, ale najedené.',
      },
    ],
  },
  {
    id: 'g_tazeni_1', image: 'assets/events/n_kralovska_bitva.jpg', scenario: S, weight: 9, cooldown: 1, music: 'battle',
    requires: (s) => c(s).war && c(s).war.stage === 0 && s.turn > c(s).war.since,
    title: 'Tažení: Brod přes horskou řeku',
    text: 'Vojsko markrabat drží jediný brod přes horskou řeku za Sokolím Hvozdem. Za ním leží celé východní údolí. {general.name}, {general.trait} {O:vojevůdce|vojevůdkyně}, čeká na rozkaz.',
    choices: [
      {
        label: 'Prorazit brodem čelně',
        hintType: 'resource', hintKey: 'army',
        isRoll: true, baseChance: 0.4, traitKey: 'strength', traitScale: 0.03, resourceKey: 'army', resourceScale: 0.6,
        onSuccess: { effects: { army: -5, prestige: 6 }, career: { warScore: 1, renown: 6 }, chronicle: 'Brod byl dobyt. Voda byla rudá až k Brodné.' },
        onFailure: { effects: { army: -10 }, career: { warScore: -1 }, chronicle: 'Útok přes brod ztroskotal. Řeka odnesla stovky mužů.' },
      },
      {
        label: 'Obejít je horskou stezkou',
        hintType: 'trait', hintKey: 'intelligence', armyRoll: true,
        isRoll: true, baseChance: 0.44, traitKey: 'intelligence', traitScale: 0.04,
        onSuccess: { effects: { army: -2, prestige: 4 }, career: { warScore: 1, renown: 8 }, traitGain: 'intelligence', chronicle: 'Vojsko se objevilo markrabatům v zádech. Brod padl skoro bez boje.' },
        onFailure: { effects: { army: -6, food: -4 }, career: { warScore: -1 }, chronicle: 'Horská stezka skončila u propasti. Vojsko se vracelo týden.' },
      },
    ],
  },
  {
    id: 'g_tazeni_2', image: 'assets/events/obleheni.jpg', scenario: S, weight: 9, cooldown: 1, music: 'battle',
    requires: (s) => c(s).war && c(s).war.stage === 1,
    title: 'Tažení: Obležení Kamence',
    text: 'Markraběcí pevnost Kamenec stojí na skále a v jejích sklepích je obilí na rok. Vojáci reptají, zima se blíží a ode dvora přicházejí dopisy, kdy bude konec.',
    choices: [
      {
        label: 'Vyhladovět je',
        hintType: 'trait', hintKey: 'patience', armyRoll: true,
        isRoll: true, baseChance: 0.47, traitKey: 'patience', traitScale: 0.04, resourceKey: 'food', resourceScale: 0.4,
        onSuccess: { effects: { food: -8, prestige: 4 }, career: { warScore: 1, renown: 6 }, chronicle: 'Po čtyřech měsících se Kamenec vzdal. Obránci vyšli kostliví, ale živí.' },
        onFailure: { effects: { food: -12, army: -5 }, career: { warScore: -1 }, chronicle: 'Zima přišla dřív než hlad v pevnosti. Obléhání muselo být zrušeno.' },
      },
      {
        label: 'Zteč za svítání',
        hintType: 'resource', hintKey: 'army',
        isRoll: true, baseChance: 0.35, traitKey: 'strength', traitScale: 0.03, resourceKey: 'army', resourceScale: 0.6,
        onSuccess: { effects: { army: -7, prestige: 8 }, career: { warScore: 1, renown: 10 }, traitGain: 'strength', chronicle: 'Žebříky, oheň a křik. Za svítání vlála na Kamenci korouhev rodu {dynastyName}.' },
        onFailure: { effects: { army: -12 }, career: { warScore: -1, renown: -4 }, chronicle: 'Zteč se rozbila o hradby. Pod Kamencem je nový hřbitov.' },
      },
      {
        label: 'Podplatit velitele posádky',
        hintType: 'resource', hintKey: 'gold', armyRoll: true,
        requires: (s) => s.resources.gold >= 15,
        isRoll: true, baseChance: 0.5, traitKey: 'eloquence', traitScale: 0.03,
        onSuccess: { effects: { gold: -15 }, career: { warScore: 1, renown: 3 }, chronicle: 'Brána Kamence se v noci otevřela. Velitel posádky odjel na jih s měšcem.' },
        onFailure: { effects: { gold: -15, prestige: -4 }, career: { warScore: -1 }, chronicle: 'Velitel vzal zlato a pak ukázal z hradeb hlavu posla.' },
      },
    ],
  },
  {
    id: 'g_tazeni_3', image: 'assets/events/valka_s_markami.jpg', scenario: S, weight: 9, cooldown: 1, music: 'battle',
    requires: (s) => c(s).war && c(s).war.stage === 2,
    title: 'Tažení: Bitva na Vraní pláni',
    text: 'Markrabata sebrala všechno, co jim zbylo, a postavila se na Vraní pláni. Je jich víc, mají jízdu a za zády domov. Kdo tady vyhraje, vyhrál válku.',
    choices: [
      {
        label: 'Postavit se jim čelem',
        hintType: 'resource', hintKey: 'army',
        isRoll: true, baseChance: 0.38, traitKey: 'strength', traitScale: 0.03, resourceKey: 'army', resourceScale: 0.7,
        onSuccess: { effects: { army: -8, prestige: 12, legitimacy: 6 }, career: { warScore: 2, renown: 14 }, chronicle: 'Na Vraní pláni padla markraběcí jízda. Vítěz se jmenuje {ruler.name}.' },
        onFailure: { effects: { army: -15, prestige: -6 }, career: { warScore: -2, renown: -6 }, chronicle: 'Markraběcí jízda rozdrtila královské křídlo. Vraní pláň dostala své jméno znovu.' },
      },
      {
        label: 'Předstíraný ústup a léčka v lese',
        hintType: 'trait', hintKey: 'intelligence', armyRoll: true,
        isRoll: true, baseChance: 0.4, traitKey: 'intelligence', traitScale: 0.04,
        onSuccess: { effects: { army: -4, prestige: 10 }, career: { warScore: 2, renown: 16 }, traitGain: 'intelligence', chronicle: 'Markrabata hnala „prchající“ vojsko přímo do lesa plného lučištníků. Nikdo z nich nedojel domů.' },
        onFailure: { effects: { army: -10 }, career: { warScore: -2 }, chronicle: 'Ústup přestal být předstíraný. Vojsko se rozuteklo do lesů.' },
      },
      {
        label: 'Nabídnout markrabatům čestný mír',
        hintType: 'trait', hintKey: 'eloquence',
        effects: { prestige: 2 },
        career: { warScore: 0 },
        chronicle: 'Maršálek vyjel mezi vojska s bílou korouhví. Markrabata souhlasila s jednáním.',
      },
    ],
  },
  {
    id: 'g_mir', image: 'assets/events/zajaty_syn_markrabiho.jpg', scenario: S, weight: 10, cooldown: 1,
    requires: (s) => c(s).war && c(s).war.stage >= 3,
    title: 'Konec války',
    text: 'Posel markrabat přijel do tábora s otevřeným hledím. Válka skončila tak, jak skončila: {R:maršálek|maršálka} {ruler.name} teď rozhodne, co si koruna odnese domů.',
    choices: [
      {
        label: 'Přijmout kapitulaci a uzavřít kroniku jako vítěz',
        requires: (s) => (c(s).war?.score ?? 0) >= 2,
        hintType: 'resource', hintKey: 'prestige',
        career: { war: 'end', renown: 10 },
        effects: { prestige: 12, favor: 15, gold: 25, legitimacy: 8 },
        hiddenEffects: { setFlag: 'g_vitez' },
        endGame: 'marsalek',
        chronicle: 'Markrabata složila korouhve k nohám krále {king.name}. Kdo je přinesl, ví celá země.',
      },
      {
        label: 'Přijmout kapitulaci a hledět ještě výš',
        requires: (s) => (c(s).war?.score ?? 0) >= 2,
        hintType: 'resource', hintKey: 'legitimacy',
        career: { war: 'end', renown: 10, path: 'crown' },
        effects: { prestige: 12, favor: 15, gold: 25, legitimacy: 8 },
        hiddenEffects: { setFlag: 'g_vitez' },
        chronicle: 'Markrabata složila korouhve k nohám krále {king.name}. Maršálek se vrátil domů jako nejslavnější muž v zemi. Vojáci provolávají jeho jméno hlasitěji než královo.',
      },
      {
        label: 'Uzavřít mír a vyměnit zajatce',
        requires: (s) => (c(s).war?.score ?? 0) >= 0 && (c(s).war?.score ?? 0) < 2,
        hintType: 'trait', hintKey: 'patience',
        career: { war: 'end', renown: 4 },
        effects: { prestige: 4, favor: 4 },
        chronicle: 'Mír bez vítěze. Hranice zůstala, kde byla, a král říká, že čekal víc.',
      },
      {
        label: 'Přijmout potupný mír',
        requires: (s) => (c(s).war?.score ?? 0) < 0,
        hintType: 'resource', hintKey: 'favor',
        career: { war: 'end', rank: '-1', renown: -15 },
        effects: { favor: -15, prestige: -10, gold: -10 },
        chronicle: 'Koruna musela zaplatit výkupné. Maršálská hůl připadla jinému.',
      },
    ],
  },
  {
    id: 'g_kralova_zarlivost', image: 'assets/events/n_kralova_navsteva.jpg', scenario: S, cooldown: 20, weight: 2,
    requires: (s) => pathOf(s) === 'general' && c(s).rank >= 2 && c(s).renown >= 55 && kingAlive(s) && !c(s).war,
    title: 'Král se bojí svého meče',
    text: 'Na hostině připili vojáci {ruler.name} dřív než {K:králi|královně}. {K:Král|Královna} {king.name} se usmál{K:|a} a pak dlouho mlčel{K:|a}. Druhý den přišel list: „Vojsko je koruny, ne tvoje.“',
    choices: [
      {
        label: 'Vrátit část velení a přísahat věrnost',
        hintType: 'resource', hintKey: 'favor',
        career: { renown: -10 },
        effects: { favor: 10 },
        chronicle: '{ruler.name} {R:vrátil|vrátila} králi tři korouhve a {R:přísahal|přísahala} znovu. Král se uklidnil.',
      },
      {
        label: 'Ujistit krále slovy a nic nevracet',
        hintType: 'trait', hintKey: 'eloquence',
        isRoll: true, baseChance: 0.5, traitKey: 'eloquence', traitScale: 0.04,
        onSuccess: { effects: { favor: 3 }, traitGain: 'eloquence', chronicle: 'Král uvěřil. Prozatím.' },
        onFailure: { effects: { favor: -12 }, career: { rank: '-1' }, chronicle: 'Král neuvěřil a vzal si zpátky, co dal.' },
      },
      {
        label: 'Pochopit, že vojsko je opravdu tvoje',
        hintType: 'resource', hintKey: 'army',
        career: { path: 'crown' },
        noble: { plot: 1 },
        effects: { favor: -6, legitimacy: 6 },
        chronicle: 'Vojáci zůstali s {ruler.name}. V táboře se začalo šeptat o jiné koruně.',
      },
    ],
  },

  // ===================== MASTER OF THE LAND (magnate) =====================
  {
    id: 'm_zadluzeny_rod', image: 'assets/events/n_pujcka_rodu.jpg', scenario: S, cooldown: 12, weight: 2.5,
    requires: (s) => pathOf(s) === 'magnate' && s.resources.gold >= 25,
    target: (s) => weakestLandedHouse(s),
    title: 'Rod na mizině',
    text: '{house.HeadTitle} {house.head} z rodu {house.gen} přijel{H:|a} potají, bez družiny. Rod je zadlužený u bankéřů až po komín a věřitelé chtějí půdu. „Raději ji prodám vám než lichvářům,“ říká a dívá se do země.',
    choices: [
      {
        label: 'Koupit jejich panství',
        hintType: 'resource', hintKey: 'gold',
        requires: (s) => s.resources.gold >= 40,
        effects: { gold: -40, prestige: 4 },
        gainLand: 'target',
        chronicle: 'Panství rodu {house.gen} přešlo za čtyřicet zlatých na rod {dynastyName}. Starý rod si ponechal jméno a nic víc.',
      },
      {
        label: 'Smlouvat o cenu',
        hintType: 'trait', hintKey: 'eloquence',
        isRoll: true, baseChance: 0.45, traitKey: 'eloquence', traitScale: 0.04,
        onSuccess: { effects: { gold: -25 }, gainLand: 'target', traitGain: 'eloquence', chronicle: 'Panství rodu {house.gen} je za pětadvacet zlatých rodu {dynastyName}. Prodávající se na podpis díval se slzami v očích.' },
        onFailure: { houseEffects: { target: { attitude: -12 } }, chronicle: 'Rod se cítil uražen nabídkou a raději šel k lichvářům.' },
      },
      {
        label: 'Půjčit jim, ať jsou zavázaní',
        hintType: 'resource', hintKey: 'gold',
        effects: { gold: -15 },
        houseEffects: { target: { attitude: 18, power: 4 } },
        chronicle: 'Rod {dynastyName} půjčil sousedům. Dlužník, který tě má rád, je lepší než nepřítel bez půdy.',
      },
      {
        label: 'Odmítnout a počkat, až padnou sami',
        hintType: 'trait', hintKey: 'patience',
        houseEffects: { target: { attitude: -6, power: -6 } },
        chronicle: 'Rod {dynastyName} poslal posla domů s prázdnou. Lichváři jsou trpěliví, ale ne tak jako rod {dynastyName}.',
      },
    ],
  },
  {
    id: 'm_kralovske_leno', image: 'assets/events/n_koupe_titulu.jpg', scenario: S, cooldown: 14, weight: 2,
    requires: (s) => pathOf(s) === 'magnate' && s.resources.favor >= 62 && kingAlive(s),
    target: (s) => weakestLandedHouse(s, -1, 45),
    title: 'Králův dar',
    text: '{K:Král|Královna} {king.name} je nespokojen{K:|a} s rodem {house.gen}, který neplatí berni a neposílá muže. Na radě nahlas uvažuje, komu by jejich panství svěřil{K:|a}. Všechny oči se obrátí k {ruler.name}.',
    choices: [
      {
        label: 'Přijmout léno s pokorou',
        hintType: 'resource', hintKey: 'favor',
        gainLand: 'target',
        effects: { favor: -6, prestige: 6 },
        houseEffects: { '*': { attitude: -4 } },
        chronicle: 'Král udělil rodu {dynastyName} panství rodu {house.gen}. Staré rody si šeptají, kdo bude další.',
      },
      {
        label: 'Přimluvit se za ně a získat jejich vděk',
        hintType: 'trait', hintKey: 'eloquence',
        effects: { favor: -4 },
        houseEffects: { target: { attitude: 25, ally: true } },
        chronicle: 'Rod {dynastyName} se přimluvil za rod {house.gen}. Zůstali na své půdě a za to jsou spojenci.',
      },
    ],
  },
  {
    id: 'm_zarlivost_rodu', image: 'assets/events/hostina_slechty.jpg', scenario: S, cooldown: 14, weight: 2.5,
    requires: (s) => pathOf(s) === 'magnate' && landCount(s) >= 2,
    title: 'Rody se spojily',
    text: 'Velké rody se sjely na hostinu, na kterou rod {dynastyName} pozván nebyl. Ráno odjížděly s listinou, pod kterou je pět pečetí. Chtějí od krále, aby rod {dynastyName} vrátil, co si vzal.',
    choices: [
      {
        label: 'Rozbít jejich spolek úplatky',
        hintType: 'resource', hintKey: 'gold',
        requires: (s) => s.resources.gold >= 20,
        isRoll: true, baseChance: 0.5, traitKey: 'intelligence', traitScale: 0.03,
        onSuccess: { effects: { gold: -20 }, houseEffects: { '*': { attitude: 3 } }, traitGain: 'intelligence', chronicle: 'Dva rody svou pečeť stáhly. Spolek se rozpadl dřív, než listina došla ke králi.' },
        onFailure: { effects: { gold: -20, favor: -8 }, loseLand: 'newest', chronicle: 'Úplatky nepomohly. Král nařídil vrátit poslední panství.' },
      },
      {
        label: 'Postavit se jim s vojskem za zády',
        hintType: 'resource', hintKey: 'army',
        isRoll: true, baseChance: 0.4, traitKey: 'strength', traitScale: 0.03, resourceKey: 'army', resourceScale: 0.6,
        onSuccess: { effects: { prestige: 10, favor: -6 }, houseEffects: { '*': { attitude: -6, power: -4 } }, chronicle: 'Rody viděly korouhve rodu {dynastyName} a od listiny ustoupily.' },
        onFailure: { effects: { army: -8, favor: -10 }, loseLand: 'newest', chronicle: 'Rody se nezalekly. Král stál na jejich straně a rod {dynastyName} přišel o panství.' },
      },
      {
        label: 'Vrátit jedno panství a koupit si klid',
        hintType: 'trait', hintKey: 'patience',
        loseLand: 'newest',
        effects: { favor: 6 },
        houseEffects: { '*': { attitude: 8 } },
        chronicle: 'Rod {dynastyName} vrátil jedno panství. Rody se uklidnily, král také.',
      },
    ],
  },
  {
    id: 'm_koalice', image: 'assets/events/n_najezd_rodu.jpg', scenario: S, forced: true, music: 'battle',
    title: 'Koalice rodů',
    text: 'Stalo se, čeho se rod {dynastyName} bál. Velké rody zapomněly na staré spory a táhnou spolu: korouhve z hor, z lesů i od řeky stojí na hranici tvých panství. Posel nese jediný požadavek — vrať, co sis vzal{R:|a}, nebo o to přijdeš i se jménem.',
    choices: [
      {
        label: 'Postavit se koalici v poli',
        hintType: 'resource', hintKey: 'army', armyRoll: true,
        isRoll: true, baseChance: 0.36, traitKey: 'strength', traitScale: 0.03, resourceKey: 'army', resourceScale: 0.6,
        onSuccess: { effects: { army: -10, prestige: 14 }, hiddenEffects: { setFlag: 'coalition_faced' }, houseEffects: { '*': { power: -8, attitude: -6 } }, chronicle: 'Koalice se rozbila o korouhve rodu {dynastyName}. Od toho dne nikdo nepochybuje, kdo je v zemi nejmocnější.' },
        onFailure: { effects: { army: -14, prestige: -8 }, hiddenEffects: { setFlag: 'coalition_faced' }, loseLand: 'newest', chronicle: 'Koalice zvítězila. Rod {dynastyName} musel vydat panství a začít znovu.' },
      },
      {
        label: 'Rozbít koalici zlatem a sliby',
        hintType: 'resource', hintKey: 'gold',
        requires: (s) => s.resources.gold >= 30,
        isRoll: true, baseChance: 0.5, traitKey: 'intelligence', traitScale: 0.04,
        onSuccess: { effects: { gold: -30 }, hiddenEffects: { setFlag: 'coalition_faced' }, houseEffects: { '*': { attitude: 4 } }, traitGain: 'intelligence', chronicle: 'Za týden táhly korouhve koalice každá jiným směrem. Zlato rodu {dynastyName} umí víc než meče.' },
        onFailure: { effects: { gold: -30, prestige: -4 }, hiddenEffects: { setFlag: 'coalition_faced' }, loseLand: 'newest', chronicle: 'Rody zlato vzaly a stejně udeřily. Rod {dynastyName} přišel o panství i o pokladnu.' },
      },
      {
        label: 'Svolat spojence pod korouhví',
        hintType: 'resource', hintKey: 'prestige',
        requires: (s) => !!allyHouse(s),
        isRoll: true, baseChance: 0.55, traitKey: 'eloquence', traitScale: 0.03,
        onSuccess: { effects: { army: -4, prestige: 8 }, hiddenEffects: { setFlag: 'coalition_faced' }, houseEffects: { allies: { attitude: 6, power: 4 }, '*': { power: -4 } }, chronicle: 'Spojenec přitáhl včas. Koalice se nechtěla bít se dvěma korouhvemi a rozešla se.' },
        onFailure: { hiddenEffects: { setFlag: 'coalition_faced' }, houseEffects: { allies: { attitude: -10 } }, loseLand: 'newest', chronicle: 'Spojenec nepřišel. Rod {dynastyName} stál sám a prohrál.' },
      },
      {
        label: 'Prosit krále o ochranu',
        hintType: 'resource', hintKey: 'favor',
        requires: (s) => s.resources.favor >= 55 && kingAlive(s),
        effects: { favor: -22, legitimacy: -4 },
        hiddenEffects: { setFlag: 'coalition_faced' },
        chronicle: 'Král {king.name} zakázal rodům válku. Rod {dynastyName} je v bezpečí, ale teď ví, komu za to vděčí.',
      },
      {
        label: 'Vrátit poslední panství a uzavřít mír',
        hintType: 'trait', hintKey: 'patience',
        loseLand: 'newest',
        effects: { prestige: -6 },
        hiddenEffects: { setFlag: 'coalition_faced' },
        houseEffects: { '*': { attitude: 10 } },
        chronicle: 'Rod {dynastyName} vrátil panství bez boje. Rody se rozjely domů, ale zapamatovaly si, jak blízko byl.',
      },
    ],
  },
  {
    id: 'm_vrchol', image: 'assets/events/hostina_slechty.jpg', scenario: S, forced: true,
    title: 'Nejmocnější rod v zemi',
    text: 'Dva roky už žádný rod nepřevýšil rod {dynastyName} mocí ani půdou. Když se na sněmu hlasuje, všichni se nejdřív podívají, jak zvedne ruku {ruler.name}. Bez rodu {dynastyName} král nevybere daň ani nesvolá vojsko. Na trůnu sedět nemusíš — stačí, že ti patří země pod ním.',
    choices: [
      {
        label: 'Uzavřít kroniku na vrcholu moci',
        hintType: 'resource', hintKey: 'prestige',
        hiddenEffects: { setFlag: 'm_vrchol' },
        endGame: 'magnat',
        chronicle: 'Kronika rodu {dynastyName} končí: nejmocnější rod v zemi, i bez koruny.',
      },
      {
        label: 'Moc je jen začátek — sáhnout po koruně',
        hintType: 'trait', hintKey: 'strength',
        hiddenEffects: { setFlag: 'm_vrchol' },
        career: { path: 'crown' },
        effects: { prestige: 6, legitimacy: 4 },
        chronicle: 'Rod {dynastyName} je nejmocnější v zemi. A dívá se k trůnu.',
      },
    ],
  },

  // ===================== THE BANNER (pact) =====================
  {
    id: 'k_korouhve', image: 'assets/events/vojenska_prehlidka.jpg', scenario: S, forced: true, banners: true,
    title: 'Korouhve rodů',
    text: 'Rod {dynastyName} vystoupal tak vysoko, že ho už nikdo nepřehlíží. Na nádvoří čekají poslové koruny i velkých rodů, každý s korouhví svého pána. Kdo se postaví vedle tebe, bude tvým spojencem a jeho nejhorší nepřítel tvým nepřítelem. Vyber korouhev.',
    choices: [
      {
        label: 'Korouhev koruny', banner: 'crown',
        requires: kingAlive,
        hintType: 'resource', hintKey: 'favor',
        pact: 'crown',
        chronicle: 'Vedle korouhve rodu {dynastyName} vlaje královská.',
      },
      ...BANNER_HOUSES.map((id) => ({
        label: `Korouhev: ${NOBLE_HOUSES.find((d) => d.id === id).short}`, banner: id,
        requires: houseAlive(id),
        hintType: 'resource', hintKey: 'prestige',
        pact: id,
      })),
      {
        label: 'Zatím se k nikomu nepřidat',
        hintType: 'trait', hintKey: 'patience',
        declinePact: true,
        chronicle: 'Poslové odjeli bez odpovědi. Rod {dynastyName} zatím stojí sám.',
      },
    ],
  },
  {
    id: 'k_spojenec_zada', image: 'assets/events/n_nabidka_spojenectvi.jpg', scenario: S, cooldown: 16, weight: 1.5,
    requires: (s) => !!allyHouse(s) && !!pactRival(s),
    title: 'Spojenec volá',
    text: '{pact.HeadTitle} {pact.head} z rodu {pact.gen} posílá posla s krví na plášti. {rival.short} táhnou na jeho pozemky a spojenec připomíná přísahu pod korouhvemi.',
    choices: [
      {
        label: 'Poslat vojsko na pomoc',
        hintType: 'resource', hintKey: 'army',
        isRoll: true, baseChance: 0.5, traitKey: 'strength', traitScale: 0.03, resourceKey: 'army', resourceScale: 0.4,
        onSuccess: { effects: { army: -5, prestige: 8 }, houseEffects: { allies: { attitude: 12, power: 4 } }, chronicle: 'Korouhve rodu {dynastyName} dorazily včas. {rival.short} se stáhli s krvavými hlavami.' },
        onFailure: { effects: { army: -10 }, houseEffects: { allies: { attitude: 4 } }, chronicle: 'Pomoc dorazila pozdě a krvácela s ostatními.' },
      },
      {
        label: 'Poslat zlato místo mužů',
        hintType: 'resource', hintKey: 'gold',
        effects: { gold: -12 },
        houseEffects: { allies: { attitude: 5 } },
        chronicle: 'Spojenec dostal zlato na žoldnéře. Poděkoval, ale chladně.',
      },
      {
        label: 'Vymluvit se',
        hintType: 'trait', hintKey: 'eloquence',
        houseEffects: { allies: { attitude: -18 } },
        chronicle: 'Posel odjel s výmluvami. U spojence si zapsali, co přísaha rodu {dynastyName} stojí.',
      },
    ],
  },
  {
    id: 'k_dar_spojence', image: 'assets/events/n_hostina_rodu.jpg', scenario: S, cooldown: 18,
    requires: (s) => !!allyHouse(s) && s.houses.some((h) => h.id === allyHouse(s) && h.attitude >= 60),
    title: 'Dar pod korouhví',
    text: 'Přijel vůz s dary od rodu {pact.gen}. {pact.HeadTitle} {pact.head} vzkazuje, že přátelství se má zalévat jako vinice.',
    choices: [
      {
        label: 'Přijmout dar a uspořádat hostinu',
        hintType: 'resource', hintKey: 'prestige',
        effects: { gold: 8, prestige: 4, food: -3 },
        houseEffects: { allies: { attitude: 4 } },
        chronicle: 'Hostina na počest spojenců trvala tři dny.',
      },
      {
        label: 'Požádat místo darů o vojevůdce',
        hintType: 'resource', hintKey: 'army',
        career: { freeGeneral: true },
        chronicle: 'Spojenec poslal jednoho ze svých nejlepších velitelů.',
      },
    ],
  },
  {
    id: 'k_rival_utoci', image: 'assets/events/n_najezd_rodu.jpg', scenario: S, cooldown: 16, weight: 1.5, music: 'battle',
    requires: (s) => !!pactRival(s) && s.houses.some((h) => h.id === pactRival(s) && h.attitude < 45),
    target: (s) => pactRival(s),
    title: 'Nepřítel tvého spojence',
    text: 'Rod {house.gen} nezapomněl, pod čí korouhev se rod {dynastyName} postavil. Jejich jízda přepadla tvé vsi, odehnala dobytek a zapálila mlýn.',
    choices: [
      {
        label: 'Pronásledovat je',
        hintType: 'resource', hintKey: 'army',
        isRoll: true, baseChance: 0.45, traitKey: 'strength', traitScale: 0.03, resourceKey: 'army', resourceScale: 0.5,
        onSuccess: { effects: { army: -3, prestige: 6, food: 4 }, houseEffects: { target: { power: -6 }, allies: { attitude: 6 } }, chronicle: 'Jízda rodu {house.gen} byla dostižena u brodu. Dobytek se vrátil domů.' },
        onFailure: { effects: { army: -7, food: -4 }, chronicle: 'Nepřítel zmizel v lesích. Zůstal popel.' },
      },
      {
        label: 'Zavolat spojence na pomoc',
        hintType: 'resource', hintKey: 'prestige',
        effects: { prestige: -2 },
        houseEffects: { target: { attitude: -5, power: -4 }, allies: { attitude: -3 } },
        chronicle: 'Spojenec přitáhl a nepřítele vyhnal. Rod {dynastyName} mu to bude splácet.',
      },
      {
        label: 'Nabídnout náhradu a smír',
        hintType: 'trait', hintKey: 'eloquence',
        effects: { gold: -6 },
        houseEffects: { target: { attitude: 10 }, allies: { attitude: -6 } },
        chronicle: 'Rod {dynastyName} zaplatil za smír. Spojenec se dívá podezíravě.',
      },
    ],
  },
  {
    id: 'k_nova_korouhev', image: 'assets/events/n_nabidka_spojenectvi.jpg', scenario: S, cooldown: 40, minTurn: 30, weight: 0.5,
    requires: (s) => !!s.pact && s.turn - (s.pactSince || 0) >= 24,
    title: 'Pod jinou korouhví?',
    text: 'Je to už šest let, co rod {dynastyName} vztyčil korouhev vedle korouhve {pact.gen}. Časy se změnily a poslové jiných rodů se ptají, jestli je přísaha pořád svatá.',
    choices: [
      {
        label: 'Zůstat věrn{R:ý|á} spojenectví',
        hintType: 'resource', hintKey: 'prestige',
        effects: { prestige: 4 },
        houseEffects: { allies: { attitude: 8 } },
        chronicle: 'Rod {dynastyName} potvrdil starou přísahu.',
      },
      {
        label: 'Spojenectví rozvázat',
        hintType: 'trait', hintKey: 'intelligence',
        pact: 'break',
        effects: { prestige: -4 },
        chronicle: 'Rod {dynastyName} stáhl korouhev. Poslové ostatních rodů si to zapsali.',
      },
    ],
  },

  // ===================== GENERALS (king and noble) =====================
  {
    id: 'vv_spor_generalu', image: 'assets/events/souboj_slechticu.jpg', scenarios: RULERS, cooldown: 22,
    requires: (s) => generals(s) >= 2,
    title: 'Dva vojevůdci, jeden stan',
    text: '{general.name} a druhý z vojevůdců se v táboře pohádali tak, že tasili. Jde o to, kdo povede předvoj — a o věc z Brodu, o které nikdo nemluví nahlas. Vojáci uzavírají sázky.',
    choices: [
      {
        label: 'Podpořit vrchního velitele',
        hintType: 'resource', hintKey: 'army',
        generalLoyalty: 10,
        effects: { army: -2 },
        chronicle: 'Vrchní velitel dostal za pravdu. Druhý odešel ze stanu s rudým obličejem.',
      },
      {
        label: 'Potrestat oba stejně',
        hintType: 'trait', hintKey: 'strength',
        generalLoyalty: -6,
        effects: { prestige: 3 },
        chronicle: 'Oba vojevůdci dostali stejný trest. Vojáci to pochopili: tady velí jen jeden.',
      },
      {
        label: 'Uspořádat turnaj a nechat je to vybojovat',
        hintType: 'resource', hintKey: 'prestige',
        effects: { prestige: 6, gold: -5 },
        chronicle: 'Turnaj vyhrál{O:|a} {general.name}. Hádka skončila smíchem a pivem.',
      },
    ],
  },
  {
    id: 'vv_kondotier', image: 'assets/events/potulny_rytir.jpg', scenarios: RULERS, cooldown: 40, minTurn: 6, weight: 0.6,
    requires: (s) => s.resources.gold >= 20 && !s.war,
    title: 'Slavný kondotiér',
    text: 'Do síně vstoupil muž v plátové zbroji z Jižní říše. Vyhrál dvanáct bitev ve třech zemích a teď hledá nového pána. Jeho cena je vysoká a jeho věrnost — jak se říká — trvá, dokud teče zlato.',
    choices: [
      {
        label: 'Najmout ho za každou cenu',
        hintType: 'resource', hintKey: 'gold',
        effects: { gold: -18 },
        career: { freeGeneral: true },
        chronicle: 'Kondotiér z Jihu přijal žold. Vojáci si o něm šeptají legendy.',
      },
      {
        label: 'Nechat ho vycvičit důstojníky',
        hintType: 'resource', hintKey: 'army',
        effects: { gold: -8, army: 5 },
        chronicle: 'Kondotiér zůstal jen na jednu zimu, ale naučil vojsko víc než deset let míru.',
      },
      {
        label: 'Poslat ho pryč',
        hintType: 'trait', hintKey: 'patience',
        chronicle: 'Kondotiér odjel. Prý k Východním markám.',
      },
    ],
  },
];

