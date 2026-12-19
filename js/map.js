// Interactive kingdom map: a painted map image (assets/map/realm_map.jpg, 3600x2400)
// with clickable SVG overlays. Map units are 1800x1200; the original 1264x848
// painting sits in the south-west (shifted down by 352), the five new lands ring
// it to the north and east. Zoom/pan works by animating the SVG viewBox.

import { TERRAIN_DEFS, NOBLE_HOUSES, SEASONS } from './data.js';
import { attitudeLabel, decreeList, decreeAvailable, canAffordDecree, issueDecree, interpolate } from './engine.js';
import {
  GOODS, MARKETS, MAX_STOCK, ESCORT_ARMY, ensureTrade, routeFor, originPoint, marketAccess, price, riskOf,
  caravanFee, canSend, sendCaravan, sellAtHome, buyAtHome, convertFood, loadText,
} from './trade.js';
import { esc } from './ui.js';
import { REGION, CROWN_BANNER } from './regions.js';
import { bannerSVG } from './heraldry.js';
import { landSummary, SITUATIONS, activeSituations, situationText } from './economy.js';

const W = 1800;
const H = 1200;
const MIN_VIEW_W = 520;
const MAP_IMAGE = 'assets/map/realm_map.jpg';

// ---------- geography (traced from the painting) ----------

const PROVINCES = {
  'pobrezni-mark': {
    label: 'Pobřežní Mark',
    subtitle: 'Přímořské marky',
    color: '#7f9097',
    points: [[60, 372], [330, 372], [340, 452], [430, 547], [480, 602], [485, 682], [470, 762], [430, 822], [360, 872], [345, 912], [340, 992], [330, 1067], [270, 1052], [235, 1027], [197, 1007], [185, 962], [200, 932], [235, 892], [265, 822], [285, 772], [280, 747], [290, 707], [265, 692], [200, 632], [170, 592], [125, 527], [95, 472]],
    labelAt: [262, 590], smokeAt: [345, 724], garrisonAt: [400, 652],
    text: 'Větrné pobřeží s jediným námořním přístavem. Kupci sem přivážejí sůl, víno a zprávy z ciziny — a s nimi i cizí nemoci.',
  },
  'zelezny-hreben': {
    label: 'Železný Hřeben',
    subtitle: 'Hornické panství',
    color: '#8c8378',
    points: [[330, 372], [600, 377], [760, 392], [900, 417], [935, 462], [930, 522], [870, 552], [800, 557], [700, 557], [640, 557], [560, 552], [480, 552], [430, 547], [340, 452]],
    labelAt: [790, 520], smokeAt: [660, 492], garrisonAt: [540, 502],
    text: 'Horský hřbet bohatý na železnou rudu. Odsud pochází železo pro meče královského vojska. Horníci jsou hrdí a snadno se bouří.',
  },
  'sokoli-hvozd': {
    label: 'Sokolí Hvozd',
    subtitle: 'Hraniční prales',
    color: '#6f7f55',
    points: [[930, 522], [1000, 537], [1060, 574], [1110, 620], [1170, 672], [1200, 752], [1185, 852], [1120, 912], [1080, 952], [1000, 964], [900, 954], [850, 912], [845, 792], [840, 732], [845, 652], [880, 577]],
    labelAt: [972, 872], smokeAt: [985, 724], garrisonAt: [1060, 822],
    text: 'Hluboký prales na východní hranici. Žijí tu myslivci a uhlíři — a lapkové, kteří na lesních stezkách číhají na pocestné.',
  },
  capital: {
    label: 'Vlčí Úděl',
    subtitle: 'Korunní země',
    color: '#c9a76a',
    points: [[430, 547], [480, 552], [560, 552], [640, 557], [700, 557], [800, 557], [870, 552], [930, 522], [880, 577], [845, 652], [840, 732], [845, 792], [800, 822], [740, 852], [660, 862], [560, 852], [470, 822], [430, 822], [470, 762], [485, 682], [480, 602]],
    labelAt: [540, 604], smokeAt: [585, 652], garrisonAt: [710, 652],
    text: 'Srdce království. Úrodné pláně kolem královského hradu, odkud vede Královská cesta na všechny strany. Kdo drží Vlčí Úděl, drží korunu.',
  },
  brodna: {
    label: 'Brodná',
    subtitle: 'Obilnice království',
    color: '#a7a86a',
    points: [[360, 872], [430, 822], [470, 822], [560, 852], [660, 862], [740, 852], [800, 822], [845, 792], [850, 912], [900, 954], [1000, 964], [1080, 952], [1095, 979], [1000, 1002], [900, 999], [850, 1017], [820, 1037], [795, 1077], [770, 1077], [725, 1052], [712, 1097], [640, 1112], [575, 1122], [525, 1142], [480, 1112], [465, 1082], [380, 1087], [330, 1067], [340, 992], [345, 912]],
    labelAt: [505, 940], smokeAt: [700, 974], garrisonAt: [600, 1002],
    text: 'Obilnice království. Řeka Brodnice tu tvoří jediný bezpečný brod a trhové město Brod žije z obchodu se zrnem.',
  },
  'mlzna-blata': {
    label: 'Mlžná Blata',
    subtitle: 'Bažiny na severozápadě',
    color: '#6f8574',
    points: [[70, 30], [360, 30], [390, 150], [370, 290], [330, 372], [60, 372], [50, 330], [70, 200]],
    labelAt: [205, 215], smokeAt: [230, 120], garrisonAt: [160, 300],
  },
  'severni-vysocina': {
    label: 'Severní Vysočina',
    subtitle: 'Pastviny a kamenné hrady',
    color: '#8d8a6c',
    points: [[360, 30], [1010, 26], [1060, 150], [1030, 300], [960, 400], [935, 462], [900, 417], [760, 392], [600, 377], [330, 372], [370, 290], [390, 150]],
    labelAt: [640, 300], smokeAt: [560, 200], garrisonAt: [820, 260],
  },
  'orli-straz': {
    label: 'Orlí Stráž',
    subtitle: 'Severovýchodní marka',
    color: '#8a7a5c',
    points: [[1010, 26], [1600, 26], [1660, 200], [1620, 420], [1520, 540], [1300, 560], [1220, 600], [1170, 672], [1110, 620], [1060, 574], [1000, 537], [930, 522], [935, 462], [960, 400], [1030, 300], [1060, 150]],
    labelAt: [1330, 170], smokeAt: [1380, 360], garrisonAt: [1240, 300],
  },
  'stribrna-kotlina': {
    label: 'Stříbrná Kotlina',
    subtitle: 'Doly a mincovna',
    color: '#8f8f96',
    points: [[1220, 600], [1300, 560], [1520, 540], [1700, 560], [1780, 680], [1770, 880], [1560, 900], [1300, 890], [1120, 912], [1185, 852], [1200, 752], [1170, 672]],
    labelAt: [1480, 660], smokeAt: [1520, 820], garrisonAt: [1330, 760],
  },
  vinorecko: {
    label: 'Vinořecko',
    subtitle: 'Vinice u moře',
    color: '#8e6f78',
    points: [[1080, 952], [1120, 912], [1300, 890], [1560, 900], [1770, 880], [1795, 1020], [1700, 1040], [1600, 1064], [1500, 1044], [1400, 1070], [1300, 1050], [1240, 1046], [1160, 1030], [1095, 979]],
    labelAt: [1420, 960], smokeAt: [1550, 975], garrisonAt: [1260, 990],
  },
};

// the new lands take their description from regions.js
for (const [id, p] of Object.entries(PROVINCES)) if (!p.text && REGION[id]) p.text = REGION[id].text;

// river centre line — only carries the "Brodnice" label, the river itself is painted
const RIVER = [[628, 520], [648, 557], [658, 597], [692, 630], [716, 682], [740, 714], [744, 754], [700, 807], [728, 867], [740, 912], [722, 952], [712, 992]];

const FEATURES = {
  capital: { name: 'Hrad Vlčí Úděl', kind: 'Královské sídlo', at: [633, 720], r: 52, province: 'capital', text: 'Sídlo koruny a dvora. Tady se rozhoduje o osudu království.' },
  brod: { name: 'Brod', kind: 'Trhové město', at: [716, 1004], r: 46, province: 'brodna', text: 'Město u jediného brodu přes Brodnici. Každý podzim tu probíhá velký trh se zrnem.' },
  port: { name: 'Přístav Mark', kind: 'Námořní přístav', at: [328, 740], r: 36, province: 'pobrezni-mark', text: 'Jediný přístav království. Clo z lodí plní pokladnu, ale přístavní čtvrti jsou neklidné.' },
  mine: { name: 'Železná Huť', kind: 'Doly a hutě', at: [630, 487], r: 30, province: 'zelezny-hreben', text: 'Doly na železnou rudu a kovárny, které zásobují královské vojsko zbraněmi.' },
  lodge: { name: 'Sokolov', kind: 'Myslivecká osada', at: [985, 746], r: 38, province: 'sokoli-hvozd', text: 'Poslední osada před hlubokým hvozdem. Kdo jde lesní stezkou dál na sever, je odsud sám.' },
  toll: { name: 'Mýtnice', kind: 'Strážní věž na obchodní cestě', at: [1082, 602], r: 30, province: 'sokoli-hvozd', text: 'Strážní věž na okraji hvozdu. Bezpečný průchod k severu — za mýto a čekání.' },
  abbey: { name: 'Klášter na útesu', kind: 'Klášter', at: [297, 857], r: 40, province: 'pobrezni-mark', text: 'Starý klášter nad mořem. Opat má vliv na víru celého pobřeží.' },
  vassal: { name: 'Orlí Stráž', kind: 'Hrad markrabat', at: [1160, 440], r: 44, province: 'orli-straz', text: 'Hrad markrabat z Orlí Stráže na okraji severovýchodní marky. Vedou k němu tři cesty — každá s jiným nebezpečím.' },
  frontier: { name: 'Orlí hrad', kind: 'Hraniční pevnost', at: [1300, 260], r: 40, province: 'orli-straz', text: 'Kamenná pevnost nad stepí. Odsud jízda markrabat hlídá cesty do Východních marek.' },
  brana: { name: 'Kamenná Brána', kind: 'Horský hrad', at: [720, 190], r: 40, province: 'severni-vysocina', text: 'Hrad Vrchovců v sedle mezi dvěma vrchy. Kdo drží bránu, drží cestu na sever.' },
  fens: { name: 'Rákosná Ves', kind: 'Vesnice na kůlech', at: [240, 90], r: 34, province: 'mlzna-blata', text: 'Domy na kůlech nad černou vodou. Sbírá se tu jantar, který moře vyplaví na okraj blat.' },
  stribrnik: { name: 'Stříbrník', kind: 'Horní město', at: [1430, 790], r: 42, province: 'stribrna-kotlina', text: 'Horní město s královskou mincovnou. Kdo drží Stříbrník, razí mince celé země.' },
  silvermine: { name: 'Stříbrné doly', kind: 'Doly', at: [1610, 770], r: 32, province: 'stribrna-kotlina', text: 'Šachty hluboko pod horami. Havíři jsou bohatí a hrdí — a bouří se rychleji než kdokoli jiný.' },
  usti: { name: 'Ústí', kind: 'Přístav a vinné sklepy', at: [1700, 990], r: 36, province: 'vinorecko', text: 'Přístav v ústí řeky. Sudy vína odsud plují do celého světa.' },
};

const ROUTES = {
  forest: { points: [[633, 720], [700, 754], [780, 766], [860, 776], [985, 750], [1060, 734], [1160, 702], [1212, 607], [1190, 512], [1162, 464]], color: '#c0573a', dash: '3 7' },
  mountain: { points: [[633, 720], [612, 652], [602, 590], [626, 524], [632, 490], [700, 460], [800, 444], [905, 438], [1010, 436], [1118, 440]], color: '#d8a650', dash: '12 7' },
  traderoute: { points: [[633, 720], [692, 702], [737, 682], [802, 642], [870, 588], [930, 536], [1010, 558], [1080, 604], [1128, 534], [1158, 470]], color: '#9cbc6c', dash: '16 6 2 6' },
};
const VASSAL_VIEW = { x: 590, y: 392, w: 650, h: 400 };

const ROUTE_TEXT = {
  forest: 'Nejkratší cesta k Orlí Stráži vede hlubokým Sokolím hvozdem přes Sokolov a horskou bránu. Les je ale plný lapků.',
  mountain: 'Stezka přes Železný Hřeben kolem dolů. Kratší než obchodní cesta, ale sesuvy a mráz zdrží každého.',
  traderoute: 'Udržovaná obchodní cesta po okraji hvozdu kolem Mýtnice. Nejbezpečnější, ale pomalá — mýto a čekání na karavany.',
};

const LAYERS = [
  { key: 'loyalty', label: 'Věrnost' },
  { key: 'unrest', label: 'Nepokoje' },
  { key: 'garrison', label: 'Posádky' },
  { key: 'routes', label: 'Cesty' },
  { key: 'trade', label: 'Obchod' },
];

// ---------- helpers ----------

function smoothPath(pts) {
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0]} ${p2[1]}`;
  }
  return d;
}

const polyPoints = (pts) => pts.map((p) => p.join(',')).join(' ');

function bounds(pts) {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
}

function mix(a, b, t) {
  const pa = a.match(/\w\w/g).map((h) => parseInt(h, 16));
  const pb = b.match(/\w\w/g).map((h) => parseInt(h, 16));
  return '#' + pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, '0')).join('');
}

// ---------- ownership (Šlechtic) ----------

function provState(id) {
  return state.provinces.find((x) => x.id === id);
}

/** null for the player's own land (and always in the king scenario), otherwise who holds it. */
function foreignOwner(id) {
  const prov = provState(id);
  if (!prov || !prov.owner || prov.owner === 'player') return null;
  if (prov.owner === 'crown') return { kind: 'crown', label: 'Koruna', name: `Korunní země krále ${state.king ? state.king.name : ''}` };
  const def = NOBLE_HOUSES.find((d) => d.id === prov.owner);
  const house = (state.houses || []).find((h) => h.id === prov.owner);
  return { kind: 'house', label: def.short, name: def.name, def, house };
}

// ---------- runtime state ----------

let host = null;
let svg = null;
let state = null;
let options = {};
let view = { x: 0, y: 0, w: W, h: H };
let animFrame = null;
let selected = null;
const layers = { loyalty: false, unrest: true, garrison: false, routes: false, trade: false };
let tradeForm = { dest: null, good: null, qty: 1, escort: false };
let drag = null;
let suppressClick = false;

export function isMapOpen() {
  return host && host.classList.contains('open');
}

export function openMap(gameState, opts = {}) {
  state = gameState;
  options = opts;
  host = document.getElementById('map-view');
  if (opts.layer) layers[opts.layer] = true;
  render();
  host.classList.add('open');
  host.setAttribute('aria-hidden', 'false');
  selected = null;
  view = { x: 0, y: 0, w: W, h: H };
  applyView();
  if (opts.focusRoutes) {
    selectThing({ type: 'feature', id: 'vassal' });
    animateTo(fitBox(VASSAL_VIEW));
  } else {
    showOverview();
  }
}

export function closeMap() {
  if (host) {
    host.classList.remove('open');
    host.setAttribute('aria-hidden', 'true');
  }
  hideTooltip();
}

// ---------- rendering ----------

function render() {
  host.querySelector('.map-layer-toggles').innerHTML = LAYERS.map((l) =>
    `<button class="map-toggle${layers[l.key] ? ' on' : ''}" data-layer="${l.key}">${l.label}</button>`).join('');

  const canvas = host.querySelector('.map-canvas');
  canvas.innerHTML = `
    <svg class="map-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Mapa království">
      <defs>
        <filter id="map-blur" x="-150%" y="-150%" width="400%" height="400%"><feGaussianBlur stdDeviation="9"/></filter>
      </defs>
      <image class="map-image" href="${MAP_IMAGE}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="none"/>

      <g class="map-land">${Object.entries(PROVINCES).map(([id, p]) => provincePolygon(id, p)).join('')}</g>
      <path class="map-river-guide" d="${smoothPath(RIVER)}" id="map-river-path"/>
      <text class="map-natural river-label"><textPath href="#map-river-path" startOffset="30%">Brodnice</textPath></text>

      <g class="map-routes${layers.routes ? ' show' : ''}">${Object.entries(ROUTES).map(([key, r]) => routePath(key, r)).join('')}</g>
      <g class="map-trade${layers.trade ? ' show' : ''}">${tradeLayer()}</g>
      <g class="map-overlays">${overlays()}</g>
      <g class="map-situations">${situationMarkers()}</g>
      <g class="map-labels">${Object.entries(PROVINCES).map(([id, p]) => provinceLabel(id, p)).join('')}</g>
      <g class="map-features">${Object.entries(FEATURES).map(([id, f]) => featureMarker(id, f)).join('')}</g>
      <g class="map-markets${layers.trade ? ' show' : ''}">${marketMarkers()}</g>

      <text class="map-natural sea-label" x="128" y="872" transform="rotate(-84 128 872)">Šedé moře</text>
      <text class="map-natural sea-label" x="900" y="1120">Šedé moře</text>
      <text class="map-foreign" x="1740" y="300" transform="rotate(90 1740 300)">Východní marky</text>
      <text class="map-foreign" x="1700" y="1160">Jižní říše</text>
      <text class="map-foreign" x="700" y="18">Severní pustiny</text>
      ${compass(118, 1110)}
    </svg>
    <div class="map-tooltip" hidden></div>
    <div class="map-zoom">
      <button class="icon-button" data-zoom="in" aria-label="Přiblížit">+</button>
      <button class="icon-button" data-zoom="out" aria-label="Oddálit">−</button>
      <button class="icon-button" data-zoom="reset" aria-label="Celá mapa">⤢</button>
    </div>
    <div class="map-hint">Kolečkem přibližuj · táhni pro posun · klikni na místo</div>
  `;
  svg = canvas.querySelector('svg');
  wireInteractions(canvas);
}

function provinceFill(id, p) {
  const prov = state.provinces.find((x) => x.id === id);
  if (layers.loyalty && prov) return mix('b8402c', '5f8a3a', prov.loyalty / 100);
  return p.color;
}

function provincePolygon(id, p) {
  const prov = state.provinces.find((x) => x.id === id);
  const lost = prov && prov.lost;
  const foreign = foreignOwner(id);
  const own = state.scenario === 'slechtic' && !foreign;
  return `<polygon class="map-province${lost ? ' lost' : ''}${layers.loyalty && !foreign ? ' tinted' : ''}${foreign ? ' foreign' : ''}${own ? ' own' : ''}${selected && selected.id === id ? ' selected' : ''}" data-province="${id}"
    points="${polyPoints(p.points)}" style="--pf:${provinceFill(id, p)}"/>`;
}

function provinceLabel(id, p) {
  const prov = state.provinces.find((x) => x.id === id);
  const [x, y] = p.labelAt;
  const foreign = foreignOwner(id);
  const status = prov && prov.lost ? 'ztracena'
    : foreign ? (foreign.kind === 'crown' ? 'korunní země' : `panství: ${foreign.label}`)
      : state.scenario === 'slechtic' ? 'tvé panství'
        : (id === 'capital' ? 'hlavní město' : p.subtitle.toLowerCase());
  return `<g class="map-label" data-province="${id}">
    <text class="pl-name" x="${x}" y="${y}">${esc(p.label)}</text>
    <text class="pl-sub" x="${x}" y="${y + 18}">${esc(status)}</text>
  </g>`;
}

function routePath(key, r) {
  const d = smoothPath(r.points);
  const active = selected && selected.type === 'route' && selected.id === key;
  return `<g class="map-route${active ? ' active' : ''}" data-route="${key}">
    <path class="r-hit" d="${d}"/>
    <path class="r-line" d="${d}" style="--rc:${r.color}" stroke-dasharray="${r.dash}"/>
  </g>`;
}

function featureMarker(id, f) {
  const [x, y] = f.at;
  const active = selected && selected.type === 'feature' && selected.id === id;
  return `<g class="map-feature${active ? ' active' : ''}" data-feature="${id}" transform="translate(${x} ${y})">
    <circle class="f-hit" r="${f.r}"/>
    <circle class="f-dot" r="5"/>
    <circle class="f-ring" r="${f.r}"/>
    <text class="f-label" y="${f.r + 15}">${esc(f.name)}</text>
  </g>`;
}

function overlays() {
  return state.provinces.map((prov) => {
    const p = PROVINCES[prov.id];
    if (!p) return '';
    let out = '';
    if (prov.lost || foreignOwner(prov.id)) return ''; // only your own lands show unrest and garrisons
    const showSmoke = prov.unrest >= 70 || (layers.unrest && prov.unrest >= 30);
    if (showSmoke) {
      const k = Math.min(1, prov.unrest / 100);
      const [sx, sy] = p.smokeAt;
      out += `<g class="smoke" style="--k:${k.toFixed(2)}" transform="translate(${sx} ${sy}) scale(1.25)">
        ${prov.unrest >= 60 ? '<circle class="ember" r="9"/>' : ''}
        <circle class="puff p1" r="${(14 + 14 * k).toFixed(0)}" filter="url(#map-blur)"/>
        <circle class="puff p2" r="${(10 + 12 * k).toFixed(0)}" cx="12" filter="url(#map-blur)"/>
        <circle class="puff p3" r="${(8 + 10 * k).toFixed(0)}" cx="-10" filter="url(#map-blur)"/>
      </g>`;
    }
    if (layers.garrison) {
      const [gx, gy] = p.garrisonAt;
      out += `<g class="garrison-badge" transform="translate(${gx} ${gy}) scale(1.25)">
        <path d="M-13 -14h26v10c0 9-7 15-13 18-6-3-13-9-13-18z"/>
        <text y="4">${prov.garrison}</text>
      </g>`;
    }
    return out;
  }).join('');
}

const SIT_ICON = { neuroda: '🌾', sucho: '☀', mor_dobytka: '☠', lozisko: '⛏', stavka: '⚒', povoden: '≈', stribrna_horecka: '✦' };

/** A wax-seal marker on every land where something is happening right now. */
function situationMarkers() {
  return activeSituations(state).filter((x) => x.prov && PROVINCES[x.prov]).map((x) => {
    const [lx, ly] = PROVINCES[x.prov].labelAt;
    const good = ['lozisko', 'stribrna_horecka'].includes(x.key);
    return `<g class="map-sit ${good ? 'good' : 'bad'}" data-province="${x.prov}" transform="translate(${lx} ${ly + 50})">
      <title>${esc(SITUATIONS[x.key].title)}: ${esc(situationText(state, x))}</title>
      <circle r="20"/><text y="6">${SIT_ICON[x.key] || '!'}</text>
      <text class="sit-label" y="40">${esc(SITUATIONS[x.key].title)}</text>
    </g>`;
  }).join('');
}

function compass(x, y) {
  return `<g class="map-compass" transform="translate(${x} ${y})">
    <circle r="34"/><circle r="27" class="c-inner"/>
    <path d="M0 -42L6 0 0 42-6 0z" class="c-needle"/><path d="M-42 0L0 5 42 0 0-5z" class="c-needle light"/>
    <path d="M0 -42L6 0H0z" class="c-dark"/>
    <text y="-48">S</text>
  </g>`;
}

// ---------- decrees (one a year) ----------

const RES_SHORT = { gold: 'zlato', food: 'jídlo', army: 'vojsko', stability: 'stabilita', faith: 'víra', prestige: 'prestiž', favor: 'přízeň', legitimacy: 'legitimita' };
const PROV_SHORT = { garrison: 'posádka', loyalty: 'věrnost', unrest: 'nepokoje', wealth: 'bohatství' };
const PEASANT_RES = { gold: 'groše', food: 'zásoby', army: 'čeleď', stability: 'grunt', prestige: 'pověst', favor: 'přízeň pána' };

function decreeChips(d) {
  const sign = (v) => (v > 0 ? `+${v}` : `${v}`);
  const names = state.scenario === 'sedlak' ? { ...RES_SHORT, ...PEASANT_RES } : RES_SHORT;
  const chips = [
    ...Object.entries(d.effects || {}).map(([k, v]) => [`${names[k] || k} ${sign(v)}`, k === 'unrest' ? v < 0 : v > 0]),
    ...Object.entries(d.prov || {}).map(([k, v]) => [`${PROV_SHORT[k]} ${sign(v)}`, k === 'unrest' ? v < 0 : v > 0]),
  ];
  return chips.map(([t, good]) => `<i class="${good ? 'pos' : 'neg'}">${esc(t)}</i>`).join('');
}

function decreeBlock(provinceId = '') {
  if (!decreeAvailable(state)) {
    return state.scenario === 'sedlak'
      ? `<h4 class="map-sub">Práce na gruntu</h4><p class="map-desc">Letošní práce už je naplánovaná. Další můžeš naplánovat v roce ${state.year + 1}.</p>`
      : `<h4 class="map-sub">Výnos</h4><p class="map-desc">Letošní výnos už byl vydán. Další můžeš vydat v roce ${state.year + 1}.</p>`;
  }
  const list = decreeList(state);
  return `<h4 class="map-sub">${state.scenario === 'sedlak' ? 'Práce na gruntu' : 'Výnos'} <small>· jednou za rok</small></h4>
    <div class="decree-list">${Object.entries(list).map(([k, d]) => `
      <button class="decree" data-decree="${k}" data-decree-prov="${provinceId}"${canAffordDecree(state, k) ? '' : ' disabled title="Na tohle nemáš."'}>
        <b>${esc(d.label)}</b><span>${esc(d.text)}</span><em>${decreeChips(d)}</em>
      </button>`).join('')}
    </div>`;
}

// ---------- trade layer (see trade.js) ----------

function marketsShown() {
  return Object.entries(MARKETS).filter(([, m]) => !m.scenarios || m.scenarios.includes(state.scenario));
}

function pointAlong(pts, f) {
  const seg = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const d = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    seg.push(d);
    total += d;
  }
  let left = total * f;
  for (let i = 0; i < seg.length; i++) {
    if (left <= seg[i]) {
      const k = seg[i] ? left / seg[i] : 0;
      return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k];
    }
    left -= seg[i];
  }
  return pts[pts.length - 1];
}

// 'loc' = "v zimě roku 3" (when it comes back), 'gen' = "zimy roku 3" (until when)
const SEASON_LOC = ['na jaře', 'v létě', 'na podzim', 'v zimě'];
const SEASON_GEN = ['jara', 'léta', 'podzimu', 'zimy'];
function etaText(turn, form = 'loc') {
  const ahead = turn - state.turn;
  const year = state.year + Math.floor((state.seasonIndex + ahead) / 4);
  return `${(form === 'gen' ? SEASON_GEN : SEASON_LOC)[turn % 4]} roku ${year}`;
}

function tradeLayer() {
  const t = ensureTrade(state);
  const routes = marketsShown().filter(([, m]) => !m.home).map(([id, m]) => {
    const blocked = marketAccess(state, id);
    return `<path class="trade-route${m.sea ? ' sea' : ''}${blocked ? ' blocked' : ''}" d="${smoothPath(routeFor(state, id))}"/>`;
  }).join('');
  const caravans = t.caravans.map((c) => {
    const span = Math.max(1, c.arrive - c.depart);
    const f = c.held ? 0.8 : Math.max(0.12, Math.min(0.9, (state.turn - c.depart + 0.5) / span));
    const [x, y] = pointAlong(routeFor(state, c.dest), f);
    const shape = c.sea
      ? '<path d="M-14 0h28l-6 8h-16z"/><path d="M0 -18v18M0 -18l11 14H0" class="sail"/>'
      : '<rect x="-13" y="-9" width="26" height="12" rx="2"/><circle cx="-7" cy="6" r="4.5"/><circle cx="7" cy="6" r="4.5"/>';
    return `<g class="map-caravan${c.held ? ' held' : ''}" data-caravan="${c.id}" transform="translate(${x.toFixed(0)} ${y.toFixed(0)})"><circle class="c-hit" r="22"/>${shape}</g>`;
  }).join('');
  const [ox, oy] = originPoint(state);
  const origin = `<g class="trade-origin" transform="translate(${ox} ${oy})"><rect x="-9" y="-9" width="18" height="18" transform="rotate(45)"/></g>`;
  return routes + origin + caravans;
}

function marketMarkers() {
  return marketsShown().map(([id, m]) => {
    const [x, y] = m.at;
    const blocked = marketAccess(state, id);
    return `<g class="map-market${blocked ? ' blocked' : ''}${selected && selected.type === 'market' && selected.id === id ? ' active' : ''}" data-market="${id}" transform="translate(${x} ${y})">
      <circle class="m-hit" r="30"/><circle class="m-ring" r="15"/><path class="m-coin" d="M-6 -3h12M-6 3h12M0 -8v16"/>
      <text class="m-label" y="${y < 80 ? 36 : -24}" x="${x > 1650 ? 12 : x < 200 ? -12 : 0}" style="text-anchor:${x > 1650 ? 'end' : x < 200 ? 'start' : 'middle'}">${esc(m.name)}</text>
    </g>`;
  }).join('');
}

function stockRows() {
  const t = ensureTrade(state);
  return Object.entries(GOODS).map(([g, def]) =>
    `<div class="trade-stock-row${t.stock[g] ? '' : ' empty'}"><span>${esc(def.name)}</span><div class="stat-bar"><div class="stat-bar-fill wealth" style="width:${(t.stock[g] / MAX_STOCK) * 100}%"></div></div><b>${t.stock[g]}</b></div>`).join('');
}

function contractList(filterDest) {
  const t = ensureTrade(state);
  const list = t.contracts.filter((c) => !filterDest || c.dest === filterDest);
  if (!list.length) return '';
  const coin = state.scenario === 'sedlak' ? 'grošů' : 'zlata';
  return `<h4 class="map-sub">Zakázky</h4><ul class="trade-contracts">${list.map((c) => `
    <li class="${c.obligation ? 'obligation' : ''}">
      <b>${esc(interpolate(state, c.giver))} ${esc(loadText(c.qty, c.good))}</b>
      <span>${esc(MARKETS[c.dest].to)} do ${etaText(c.until, 'gen')} · odměna ${c.reward} ${coin}${c.favor ? ` a přízeň +${c.favor}` : ''}${c.prestige ? ` a prestiž +${c.prestige}` : ''}</span>
      <em>${c.taken ? 'Náklad je na cestě.' : c.obligation ? 'Nesplnění stojí přízeň.' : 'Nabídka bez závazku.'}</em>
    </li>`).join('')}</ul>`;
}

function showTradeOverview() {
  const t = ensureTrade(state);
  sidebar(`
    <span class="panel-overline">Obchod</span>
    <h3 class="panel-title">Sklad a karavany</h3>
    <p class="map-desc">${state.scenario === 'sedlak' ? 'Co grunt vypěstuje navíc, můžeš prodat v Brodu nebo odvézt pánovi. Svobodný sedlák si může koupit místo v kupecké karavaně do ciziny.' : 'Tvé země plní sklad zbožím. Prodej ho hned v Brodu, nebo ho pošli karavanou či lodí do ciziny, kde platí víc, ale cesta trvá a hrozí přepadení.'} Klikni na trh na mapě.</p>
    <h4 class="map-sub">Sklad <small>· nejvýš ${MAX_STOCK} vozů od každého</small></h4>
    <div class="trade-stock">${stockRows()}</div>
    <h4 class="map-sub">Na cestě</h4>
    ${t.caravans.length ? `<ul class="trade-caravans">${t.caravans.map((c) => `
      <li data-goto-market="${c.dest}"><b>${c.sea ? 'Loď' : 'Karavana'} · ${esc(loadText(c.qty, c.good))}</b><span>${esc(MARKETS[c.dest].to)}${c.escort ? ' · s doprovodem' : ''} · ${c.held ? '<em class="bad">přepadena!</em>' : `návrat ${etaText(c.arrive)}`}</span></li>`).join('')}</ul>`
      : '<p class="map-desc">Žádná karavana není na cestě.</p>'}
    ${contractList()}
    <h4 class="map-sub">Trhy</h4>
    <div class="map-chip-list">${marketsShown().map(([id, m]) => {
      const blocked = marketAccess(state, id);
      return `<button class="map-chip" data-goto-market="${id}"><span>${esc(m.name)}</span><em class="${blocked ? 'bad' : 'good'}">${m.home ? 'prodej hned' : blocked ? 'nedostupné' : `${m.days} obd. · riziko ${Math.round(riskOf(state, id, false) * 100)} %`}</em></button>`;
    }).join('')}</div>
    ${t.log.length ? `<h4 class="map-sub">Z obchodní knihy</h4><ul class="trade-log">${t.log.slice(0, 4).map((l) => `<li>${esc(l.text)}</li>`).join('')}</ul>` : ''}
    <p class="map-desc trade-coin">V pokladně: <b>${state.resources.gold}</b> ${state.scenario === 'sedlak' ? 'grošů' : 'zlata'}</p>
  `);
}

function showMarket(dest) {
  const t = ensureTrade(state);
  const m = MARKETS[dest];
  const blocked = marketAccess(state, dest);
  const coin = state.scenario === 'sedlak' ? 'grošů' : 'zlata';
  const rows = Object.keys(GOODS).filter((g) => m.sell[g] || m.buy?.[g]).map((g) => {
    const sell = m.sell[g] ? price(state, dest, g) : null;
    const buy = m.buy?.[g] ? price(state, dest, g, 'buy') : null;
    const trend = m.sell[g] ? (t.drift[dest]?.[g] || 1) : 1;
    const arrow = trend > 1.1 ? '<i class="up">▲</i>' : trend < 0.9 ? '<i class="down">▼</i>' : '';
    const actions = m.home && !blocked ? `
      <button class="trade-mini" data-trade="sell" data-good="${g}" data-n="1"${t.stock[g] && sell ? '' : ' disabled'}>Prodat 1</button>
      <button class="trade-mini" data-trade="sell" data-good="${g}" data-n="${t.stock[g]}"${t.stock[g] > 1 && sell ? '' : ' disabled'}>Vše</button>
      ${buy ? `<button class="trade-mini" data-trade="buy" data-good="${g}" data-dest="${dest}"${state.resources.gold >= buy && t.stock[g] < MAX_STOCK ? '' : ' disabled'}>Koupit</button>` : ''}`
      : buy && !blocked ? `<button class="trade-mini" data-trade="buy" data-good="${g}" data-dest="${dest}"${state.resources.gold >= buy && t.stock[g] < MAX_STOCK ? '' : ' disabled'}>Koupit</button>` : '';
    return `<tr><td>${esc(GOODS[g].name)}</td><td>${sell ? `${sell}${arrow}` : '–'}</td><td>${buy || '–'}</td><td>${t.stock[g]}</td><td class="trade-act">${actions}</td></tr>`;
  }).join('');
  let form = '';
  if (!m.home && !blocked) {
    const goods = Object.keys(GOODS).filter((g) => m.sell[g] && t.stock[g] > 0);
    if (tradeForm.dest !== dest || !goods.includes(tradeForm.good)) tradeForm = { dest, good: goods[0] || null, qty: Math.min(3, t.stock[goods[0]] || 1), escort: false };
    const f = tradeForm;
    if (!goods.length) {
      form = `<p class="map-desc">Ve skladu nemáš nic, co by se tu dalo prodat.</p>`;
    } else {
      f.qty = Math.max(1, Math.min(f.qty, t.stock[f.good]));
      const value = f.qty * price(state, dest, f.good);
      const fee = caravanFee(state, dest, f.qty) + (f.escort ? 1 : 0);
      const contract = t.contracts.find((c) => c.dest === dest && c.good === f.good && c.qty <= f.qty && !c.taken);
      const why = canSend(state, dest, f.good, f.qty, f.escort);
      form = `
        <h4 class="map-sub">Vypravit ${m.sea ? 'loď' : 'karavanu'}</h4>
        <div class="trade-form">
          <div class="trade-goods">${goods.map((g) => `<button class="trade-chip${g === f.good ? ' on' : ''}" data-trade="good" data-good="${g}">${esc(GOODS[g].name)} <small>${t.stock[g]}</small></button>`).join('')}</div>
          <div class="trade-qty">
            <button class="trade-mini" data-trade="qty" data-n="-1">−</button>
            <b>${esc(loadText(f.qty, f.good))}</b>
            <button class="trade-mini" data-trade="qty" data-n="1">+</button>
          </div>
          <label class="trade-escort"><button class="trade-chip${f.escort ? ' on' : ''}" data-trade="escort">${f.escort ? '✓ ' : ''}Ozbrojený doprovod</button><span>${ESCORT_ARMY} muži na cestu, poloviční riziko</span></label>
          <div class="trade-estimate">
            <span>Odhad výnosu <b>${contract ? contract.reward : value} ${coin}</b>${contract ? ' (zakázka)' : ''}${m.favor && !contract ? (f.qty >= 3 ? ` a přízeň +${Math.min(6, Math.floor(f.qty / 2))}` : ' · přízeň až od 3 vozů') : ''}</span>
            <span>Poplatky <b>${fee}</b> · riziko <b>${Math.round(riskOf(state, dest, f.escort) * 100)} %</b> · návrat <b>${etaText(state.turn + m.days)}</b></span>
          </div>
          ${why ? `<p class="map-warning">${esc(why)}</p>` : ''}
          <button class="seal-button primary map-choose" data-trade="send"${why ? ' disabled' : ''}>Vyslat ${m.sea ? 'loď' : 'karavanu'}</button>
        </div>`;
    }
  }
  const convert = m.home ? `
    <h4 class="map-sub">Sýpky a sklad</h4>
    <div class="trade-convert">
      <button class="trade-mini" data-trade="convert-in"${state.resources.food >= 6 && t.stock.grain < MAX_STOCK ? '' : ' disabled'}>Vymlátit vůz obilí ze zásob (−6 jídla)</button>
      <button class="trade-mini" data-trade="convert-out"${t.stock.grain ? '' : ' disabled'}>Vrátit vůz do sýpek (+4 jídla)</button>
    </div>` : '';
  sidebar(`
    <span class="panel-overline">${m.home ? 'Domácí trh' : `${m.sea ? 'Přes moře' : 'Po souši'} · ${m.days} ${m.days === 1 ? 'období' : 'období'} cesty`}</span>
    <h3 class="panel-title">${esc(m.name)}</h3>
    ${!m.home ? `<span class="map-verdict ${m.risk > 0.2 ? 'bad' : m.risk > 0.1 ? 'warn' : 'good'}">Nebezpečí: ${esc(m.danger)} · ${Math.round(riskOf(state, dest, false) * 100)} %</span>` : ''}
    <p class="map-desc">${esc(m.text)}</p>
    ${blocked ? `<p class="map-warning">${esc(blocked)}</p>` : ''}
    <table class="trade-table"><thead><tr><th>Zboží</th><th title="Kolik tu zaplatí za vůz">Platí</th><th title="Kolik tu stojí vůz">Stojí</th><th>Sklad</th><th></th></tr></thead><tbody>${rows}</tbody></table>
    ${convert}
    ${form}
    ${contractList(dest)}
    <button class="map-back" data-overview>← Přehled obchodu</button>
  `);
}

function refreshTradeView(message) {
  const keepView = { ...view };
  const keep = selected;
  render();
  view = keepView;
  applyView();
  selected = null;
  if (keep) selectThing(keep);
  else showOverview();
  document.dispatchEvent(new CustomEvent('kingdom:trade', { detail: { message } }));
}

function handleTrade(btn) {
  const kind = btn.dataset.trade;
  const t = ensureTrade(state);
  let message = null;
  if (kind === 'sell') message = sellAtHome(state, btn.dataset.good, Number(btn.dataset.n));
  else if (kind === 'buy') message = buyAtHome(state, btn.dataset.good, 1, btn.dataset.dest || 'brod');
  else if (kind === 'convert-in') message = convertFood(state, true);
  else if (kind === 'convert-out') message = convertFood(state, false);
  else if (kind === 'good') { tradeForm.good = btn.dataset.good; tradeForm.qty = Math.min(tradeForm.qty, t.stock[tradeForm.good]) || 1; }
  else if (kind === 'qty') tradeForm.qty = Math.max(1, Math.min(10, tradeForm.qty + Number(btn.dataset.n)));
  else if (kind === 'escort') tradeForm.escort = !tradeForm.escort;
  else if (kind === 'send') {
    const res = sendCaravan(state, tradeForm.dest, tradeForm.good, tradeForm.qty, tradeForm.escort);
    message = res.error || `${MARKETS[tradeForm.dest].sea ? 'Loď vyplula' : 'Karavana vyrazila'} ${MARKETS[tradeForm.dest].to}.`;
    tradeForm.dest = null;
  }
  if (['good', 'qty', 'escort'].includes(kind)) { showMarket(tradeForm.dest); return; }
  refreshTradeView(message);
}

// ---------- sidebar ----------

function sidebar(html) {
  const el = host.querySelector('.map-sidebar');
  el.innerHTML = html;
  el.scrollTop = 0;
}

function statRow(label, value, cls) {
  return `<div class="stat-bar-row"><span class="label">${label}</span><div class="stat-bar"><div class="stat-bar-fill ${cls}" style="width:${value}%"></div></div><span>${value}</span></div>`;
}

function verdict(prov) {
  if (prov.lost) return ['Ztracena', 'bad'];
  if (prov.unrest >= 70) return ['Na pokraji vzpoury', 'bad'];
  if (prov.loyalty <= 30) return ['Nevěrná koruně', 'bad'];
  if (prov.unrest >= 45) return ['Neklidná', 'warn'];
  if (prov.loyalty >= 70) return ['Věrná koruně', 'good'];
  return ['Klidná', 'good'];
}

function showOverview() {
  if (layers.trade) return showTradeOverview();
  if (state.scenario === 'slechtic') return showNobleOverview();
  if (state.scenario === 'sedlak') return showPeasantOverview();
  const provs = state.provinces.filter((p) => PROVINCES[p.id]);
  const avg = (k) => Math.round(provs.reduce((s, p) => s + p[k], 0) / provs.length);
  const worst = [...provs].sort((a, b) => b.unrest - a.unrest)[0];
  sidebar(`
    <span class="panel-overline">Přehled</span>
    <h3 class="panel-title">Království</h3>
    <p class="map-desc">Deset krajů koruny. Klikni na provincii, město nebo cestu a dozvíš se víc.</p>
    ${statRow('Ø věrnost', avg('loyalty'), 'loyalty')}
    ${statRow('Ø nepokoje', avg('unrest'), 'unrest')}
    ${statRow('Ø bohatství', avg('wealth'), 'wealth')}
    ${statRow('Ø posádky', avg('garrison'), 'garrison')}
    <h4 class="map-sub">Provincie</h4>
    <div class="map-chip-list">
      ${provs.map((p) => {
        const [v, cls] = verdict(p);
        return `<button class="map-chip" data-goto-province="${p.id}"><span>${esc(PROVINCES[p.id].label)}</span><em class="${cls}">${v}</em></button>`;
      }).join('')}
    </div>
    ${decreeAvailable(state) ? '<p class="map-decree-hint">Letos můžeš vydat jeden výnos. Klikni na provincii.</p>' : ''}
    ${worst && worst.unrest >= 45 ? `<p class="map-warning">Nejvíc to vře v provincii <strong>${esc(PROVINCES[worst.id].label)}</strong> (nepokoje ${worst.unrest}).</p>` : ''}
    <h4 class="map-sub">Legenda</h4>
    <ul class="map-legend">
      <li><span class="lg-dot"></span>Zlatý bod = místo, na které jde kliknout</li>
      <li><span class="lg-smoke"></span>Kouř = nepokoje v provincii</li>
      <li><span class="lg-shield"></span>Štít = posádka (vrstva Posádky)</li>
      <li><span class="lg-line route"></span>Čárkované cesty k Orlí Stráži (vrstva Cesty)</li>
    </ul>
  `);
}

function showNobleOverview() {
  const own = state.provinces.find((p) => p.owner === 'player');
  sidebar(`
    <span class="panel-overline">Země koruny</span>
    <h3 class="panel-title">Kdo drží zemi</h3>
    <p class="map-desc">Zemi drží král a sedm velkých rodů, každý pod svou korouhví. Klikni na provincii a uvidíš, kdo v ní vládne.</p>
    <h4 class="map-sub">Panství</h4>
    <div class="map-chip-list">
      ${state.provinces.map((p) => {
        const f = foreignOwner(p.id);
        const att = f && f.house ? attitudeLabel(f.house.attitude) : '';
        const tone = f && f.house ? (f.house.attitude >= 55 ? 'good' : f.house.attitude < 40 ? 'bad' : 'warn') : '';
        return `<button class="map-chip" data-goto-province="${p.id}"><span>${esc(PROVINCES[p.id].label)}</span><em class="${tone}">${f ? esc(f.label) + (att ? ` · ${att}` : '') : 'tvé panství'}</em></button>`;
      }).join('')}
    </div>
    ${own ? `<h4 class="map-sub">Tvé panství</h4>
      ${statRow('Věrnost', own.loyalty, 'loyalty')}${statRow('Nepokoje', own.unrest, 'unrest')}
      ${statRow('Bohatství', own.wealth, 'wealth')}${statRow('Posádka', own.garrison, 'garrison')}
      ${decreeBlock(own.id)}` : ''}
    <h4 class="map-sub">Legenda</h4>
    <ul class="map-legend">
      <li><span class="lg-dot"></span>Zlatý bod = místo, na které jde kliknout</li>
      <li><span class="lg-own"></span>Zlatý okraj = tvé panství</li>
      <li><span class="lg-smoke"></span>Kouř = nepokoje na tvém panství</li>
    </ul>
  `);
}

function showPeasantOverview() {
  const home = state.peasant || { village: 'Lipnice', province: 'brodna' };
  const r = state.resources;
  sidebar(`
    <span class="panel-overline">Kraj ${esc(PROVINCES[home.province].label)}</span>
    <h3 class="panel-title">Ves ${esc(home.village)}</h3>
    <p class="map-desc">Tvůj grunt stojí ve vsi ${esc(home.village)} v kraji Brodná, na panství pánů z Bílé Brány. Zbytek země drží král a velké rody. Klikni na kraj a uvidíš, komu patří.</p>
    ${statRow('Grunt', r.stability, 'wealth')}
    ${statRow('Přízeň pána', r.favor, 'loyalty')}
    ${statRow('Pověst ve vsi', r.prestige, 'garrison')}
    ${decreeBlock()}
    <h4 class="map-sub">Země</h4>
    <div class="map-chip-list">
      ${state.provinces.map((p) => {
        const f = foreignOwner(p.id);
        return `<button class="map-chip" data-goto-province="${p.id}"><span>${esc(PROVINCES[p.id].label)}</span><em>${p.id === home.province ? 'tvůj kraj' : f ? esc(f.label) : ''}</em></button>`;
      }).join('')}
    </div>
  `);
}

function showForeignProvince(id, f) {
  if (state.scenario === 'sedlak') return showPeasantProvince(id, f);
  const p = PROVINCES[id];
  const features = Object.entries(FEATURES).filter(([, x]) => x.province === id);
  const h = f.house;
  sidebar(`
    <span class="panel-overline">${f.kind === 'crown' ? 'Korunní země' : 'Panství soupeřícího rodu'}</span>
    <h3 class="panel-title">${esc(p.label)}</h3>
    <div class="map-owner">${bannerSVG(h ? f.def.banner : CROWN_BANNER, { size: 44 })}
    <span class="map-verdict ${h ? (h.attitude >= 55 ? 'good' : h.attitude < 40 ? 'bad' : 'warn') : 'warn'}">${esc(f.name)}</span></div>
    ${h && f.def.motto ? `<p class="house-motto">„${esc(f.def.motto)}“</p>` : ''}
    <p class="map-desc">${esc(h ? f.def.text : p.text)}</p>
    ${h ? `<p class="map-desc"><strong>${h.head.gender === 'female' ? 'Paní' : 'Pán'} ${esc(h.head.name)}</strong>, ${h.head.age} let${h.ally ? ' · spojenec tvého rodu' : ''}${h.married ? ' · spřízněni sňatkem' : ''}</p>
      ${statRow('Vztah k tobě', h.attitude, 'loyalty')}${statRow('Moc rodu', h.power, 'garrison')}`
      : `${statRow('Přízeň krále', state.resources.favor, 'loyalty')}`}
    ${features.length ? `<h4 class="map-sub">Místa</h4><div class="map-chip-list">
      ${features.map(([fid, x]) => `<button class="map-chip" data-goto-feature="${fid}"><span>${esc(x.name)}</span><em>${esc(x.kind)}</em></button>`).join('')}
    </div>` : ''}
    <button class="map-back" data-overview>← Celá země</button>
  `);
}

// a peasant sees who rules a land, not its politics
function showPeasantProvince(id, f) {
  const p = PROVINCES[id];
  const home = state.peasant || { village: 'Lipnice', province: 'brodna' };
  const h = f.house;
  sidebar(`
    <span class="panel-overline">${f.kind === 'crown' ? 'Korunní země' : 'Panství velkého rodu'}</span>
    <h3 class="panel-title">${esc(p.label)}</h3>
    <span class="map-verdict ${id === home.province ? 'good' : 'warn'}">${esc(f.name)}</span>
    <p class="map-desc">${esc(h ? f.def.text : p.text)}</p>
    ${h ? `<p class="map-desc"><strong>${h.head.gender === 'female' ? 'Paní' : 'Pán'} ${esc(h.head.name)}</strong>, ${h.head.age} let</p>` : `<p class="map-desc">Vládne tu král ${esc(state.king ? state.king.name : '')}.</p>`}
    ${id === home.province ? `<p class="map-decree-hint">Tady, ve vsi ${esc(home.village)}, stojí tvůj grunt.</p>` : ''}
    <button class="map-back" data-overview>← Celá země</button>
  `);
}

const GOOD_NAMES = { grain: 'obilí', iron: 'železo', furs: 'kožešiny', salt: 'sůl', cloth: 'sukno', wine: 'víno', wool: 'vlna', horses: 'koně', silver: 'stříbro', amber: 'jantar' };

/** What a land makes, what stands in it and what troubles it now. */
function landBlock(id) {
  const r = REGION[id] || {};
  const sum = state.scenario === 'sedlak' ? { built: [], building: [] } : landSummary(state, id);
  const sits = activeSituations(state).filter((x) => x.prov === id);
  return `<h4 class="map-sub">Kraj</h4>
    <p class="map-desc">${r.good ? `Dává: <strong>${GOOD_NAMES[r.good] || r.good}</strong>. ` : ''}${sum.built.length ? `Stavby: ${esc(sum.built.join(', '))}.` : 'Zatím bez větších staveb.'}${sum.mint ? ' Královská mincovna.' : ''}${sum.building.length ? ` Staví se: ${esc(sum.building.map((b) => b.name).join(', '))}.` : ''}</p>
    ${sits.map((x) => `<p class="map-warning"><strong>${esc(SITUATIONS[x.key].title)}</strong> — ${esc(situationText(state, x))}</p>`).join('')}
    ${state.scenario !== 'sedlak' ? '<p class="map-decree-hint">Stavby, daně a půjčky najdeš v knize Pokladna.</p>' : ''}`;
}

function showProvince(id) {
  const foreign = foreignOwner(id);
  if (foreign) return showForeignProvince(id, foreign);
  const p = PROVINCES[id];
  const prov = state.provinces.find((x) => x.id === id);
  const [v, cls] = verdict(prov);
  const features = Object.entries(FEATURES).filter(([, f]) => f.province === id);
  sidebar(`
    <span class="panel-overline">${esc(p.subtitle)}</span>
    <h3 class="panel-title">${esc(p.label)}</h3>
    <span class="map-verdict ${cls}">${v}${id === 'capital' ? ' · hlavní město' : ''}</span>
    <p class="map-desc">${esc(p.text)}</p>
    ${statRow('Věrnost', prov.loyalty, 'loyalty')}
    ${statRow('Nepokoje', prov.unrest, 'unrest')}
    ${statRow('Bohatství', prov.wealth, 'wealth')}
    ${statRow('Posádka', prov.garrison, 'garrison')}
    ${landBlock(id)}
    ${prov.lost ? '' : decreeBlock(id)}
    ${features.length ? `<h4 class="map-sub">Místa</h4><div class="map-chip-list">
      ${features.map(([fid, f]) => `<button class="map-chip" data-goto-feature="${fid}"><span>${esc(f.name)}</span><em>${esc(f.kind)}</em></button>`).join('')}
    </div>` : ''}
    <button class="map-back" data-overview>← Celé království</button>
  `);
}

function showFeature(id) {
  const f = FEATURES[id];
  const routes = id === 'vassal' ? Object.keys(ROUTES) : [];
  sidebar(`
    <span class="panel-overline">${esc(f.kind)}</span>
    <h3 class="panel-title">${esc(f.name)}</h3>
    <p class="map-desc">${esc(f.text)}</p>
    ${f.province ? `<button class="map-chip" data-goto-province="${f.province}"><span>Provincie</span><em>${esc(PROVINCES[f.province].label)}</em></button>` : ''}
    ${routes.length ? `<h4 class="map-sub">Cesty k Orlí Stráži</h4><div class="map-chip-list">
      ${routes.map((k) => `<button class="map-chip route-chip" data-goto-route="${k}" style="--rc:${ROUTES[k].color}">${TERRAIN_DEFS[k].icon}<span>${TERRAIN_DEFS[k].label}</span><em>${Math.round(TERRAIN_DEFS[k].baseRisk * 100)} % ${TERRAIN_DEFS[k].riskLabel}</em></button>`).join('')}
    </div>` : ''}
    <button class="map-back" data-overview>← Celé království</button>
  `);
}

function showRoute(key) {
  const t = TERRAIN_DEFS[key];
  const pct = Math.round(t.baseRisk * 100);
  const canChoose = typeof options.onChooseRoute === 'function'
    && (!options.allowedRoutes || options.allowedRoutes.includes(key));
  sidebar(`
    <span class="panel-overline">Cesta k Orlí Stráži</span>
    <h3 class="panel-title">${t.label}</h3>
    <div class="map-risk" style="--rc:${ROUTES[key].color}">
      <span class="risk-num">${pct} %</span><span class="risk-label">riziko: ${t.riskLabel}</span>
      <div class="risk-bar"><div style="width:${pct}%"></div></div>
    </div>
    <p class="map-desc">${ROUTE_TEXT[key]}</p>
    ${canChoose ? `<button class="seal-button primary map-choose" data-choose-route="${key}">Vyslat posla touto cestou</button>` : ''}
    <button class="map-back" data-goto-feature="vassal">← Všechny cesty</button>
  `);
}

// ---------- selection + view ----------

function selectThing(sel) {
  selected = sel;
  svg.querySelectorAll('.map-province.selected, .map-feature.active, .map-route.active, .map-market.active').forEach((el) => el.classList.remove('selected', 'active'));
  if (!sel) {
    showOverview();
    return;
  }
  if (sel.type === 'province') {
    svg.querySelector(`.map-province[data-province="${sel.id}"]`).classList.add('selected');
    showProvince(sel.id);
  } else if (sel.type === 'feature') {
    svg.querySelector(`.map-feature[data-feature="${sel.id}"]`).classList.add('active');
    if (sel.id === 'vassal') svg.querySelector('.map-routes').classList.add('show');
    showFeature(sel.id);
  } else if (sel.type === 'market') {
    svg.querySelector(`.map-market[data-market="${sel.id}"]`)?.classList.add('active');
    showMarket(sel.id);
  } else if (sel.type === 'route') {
    svg.querySelector('.map-routes').classList.add('show');
    svg.querySelector(`.map-route[data-route="${sel.id}"]`).classList.add('active');
    showRoute(sel.id);
  }
}

function fitBox(b, pad = 0.18) {
  const cw = b.w * (1 + pad * 2);
  const ch = b.h * (1 + pad * 2);
  let w = Math.max(cw, ch / (H / W), MIN_VIEW_W);
  w = Math.min(w, W);
  const h = w * (H / W);
  return clampView({ x: b.x + b.w / 2 - w / 2, y: b.y + b.h / 2 - h / 2, w, h });
}

function clampView(v) {
  const w = Math.min(Math.max(v.w, MIN_VIEW_W), W);
  const h = w * (H / W);
  const x = Math.min(Math.max(v.x, -60), W + 60 - w);
  const y = Math.min(Math.max(v.y, -40), H + 40 - h);
  return { x, y, w, h };
}

function applyView() {
  if (!svg) return;
  svg.setAttribute('viewBox', `${view.x} ${view.y} ${view.w} ${view.h}`);
  svg.classList.toggle('zoomed', view.w < W * 0.62); // place names appear once zoomed in
}

function animateTo(target, ms = 600) {
  cancelAnimationFrame(animFrame);
  const from = { ...view };
  const start = performance.now();
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const step = (now) => {
    const t = Math.min(1, (now - start) / ms);
    const e = ease(t);
    view = {
      x: from.x + (target.x - from.x) * e,
      y: from.y + (target.y - from.y) * e,
      w: from.w + (target.w - from.w) * e,
      h: from.h + (target.h - from.h) * e,
    };
    applyView();
    if (t < 1) animFrame = requestAnimationFrame(step);
  };
  animFrame = requestAnimationFrame(step);
}

function zoomAt(point, factor) {
  cancelAnimationFrame(animFrame);
  const w = Math.min(Math.max(view.w * factor, MIN_VIEW_W), W);
  const s = w / view.w;
  view = clampView({ x: point.x - (point.x - view.x) * s, y: point.y - (point.y - view.y) * s, w, h: view.h * s });
  applyView();
}

function toSvgPoint(clientX, clientY) {
  const pt = svg.createSVGPoint();
  pt.x = clientX;
  pt.y = clientY;
  return pt.matrixTransform(svg.getScreenCTM().inverse());
}

// ---------- tooltip ----------

function showTooltip(e, html) {
  const tip = host.querySelector('.map-tooltip');
  const rect = host.querySelector('.map-canvas').getBoundingClientRect();
  tip.innerHTML = html;
  tip.hidden = false;
  tip.style.left = `${e.clientX - rect.left + 16}px`;
  tip.style.top = `${e.clientY - rect.top + 16}px`;
}

function hideTooltip() {
  const tip = host && host.querySelector('.map-tooltip');
  if (tip) tip.hidden = true;
}

function tooltipFor(target) {
  const marketEl = target.closest('[data-market]');
  const caravanEl = target.closest('[data-caravan]');
  if (caravanEl) {
    const c = ensureTrade(state).caravans.find((x) => String(x.id) === caravanEl.dataset.caravan);
    if (c) return `<strong>${c.sea ? 'Loď' : 'Karavana'} · ${esc(loadText(c.qty, c.good))}</strong><span>${esc(MARKETS[c.dest].to)} · ${c.held ? 'přepadena!' : `návrat ${etaText(c.arrive)}`}</span>`;
  }
  if (marketEl) {
    const m = MARKETS[marketEl.dataset.market];
    return `<strong>${esc(m.name)}</strong><span>${m.home ? 'domácí trh, prodej hned' : `${m.days} ${m.days === 1 ? 'období' : 'období'} cesty · riziko ${Math.round(m.risk * 100)} %`}</span>`;
  }
  const provEl = target.closest('[data-province]');
  const featEl = target.closest('[data-feature]');
  const routeEl = target.closest('[data-route]');
  if (featEl) {
    const f = FEATURES[featEl.dataset.feature];
    return `<strong>${esc(f.name)}</strong><span>${esc(f.kind)}</span>`;
  }
  if (routeEl) {
    const t = TERRAIN_DEFS[routeEl.dataset.route];
    return `<strong>${t.label}</strong><span>${Math.round(t.baseRisk * 100)} % ${t.riskLabel}</span>`;
  }
  if (provEl) {
    const prov = state.provinces.find((x) => x.id === provEl.dataset.province);
    const f = foreignOwner(prov.id);
    if (f) return `<strong>${esc(PROVINCES[prov.id].label)}</strong><span>${esc(f.name)}${f.house ? ` · ${attitudeLabel(f.house.attitude)}` : ''}</span>`;
    return `<strong>${esc(PROVINCES[prov.id].label)}</strong><span>Věrnost ${prov.loyalty} · Nepokoje ${prov.unrest}</span>`;
  }
  return null;
}

// ---------- interactions ----------

function wireInteractions(canvas) {
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    zoomAt(toSvgPoint(e.clientX, e.clientY), e.deltaY < 0 ? 1 / 1.18 : 1.18);
  }, { passive: false });

  svg.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    cancelAnimationFrame(animFrame);
    drag = { x: e.clientX, y: e.clientY, view: { ...view }, scale: 1 / svg.getScreenCTM().a, moved: false, id: e.pointerId };
  });
  svg.addEventListener('pointermove', (e) => {
    if (drag) {
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) > 5) {
        drag.moved = true;
        svg.setPointerCapture(drag.id);
        svg.classList.add('dragging');
        hideTooltip();
      }
      if (drag.moved) {
        view = clampView({ ...drag.view, x: drag.view.x - dx * drag.scale, y: drag.view.y - dy * drag.scale });
        applyView();
      }
      return;
    }
    const html = tooltipFor(e.target);
    if (html) showTooltip(e, html);
    else hideTooltip();
  });
  const endDrag = () => {
    if (drag && drag.moved) {
      suppressClick = true;
      setTimeout(() => { suppressClick = false; }, 0);
    }
    drag = null;
    svg.classList.remove('dragging');
  };
  svg.addEventListener('pointerup', endDrag);
  svg.addEventListener('pointercancel', endDrag);
  svg.addEventListener('pointerleave', hideTooltip);

  svg.addEventListener('click', (e) => {
    if (suppressClick) return;
    const marketEl = e.target.closest('[data-market]');
    const caravanEl = e.target.closest('[data-caravan]');
    if (caravanEl) {
      const c = ensureTrade(state).caravans.find((x) => String(x.id) === caravanEl.dataset.caravan);
      if (c) return selectThing({ type: 'market', id: c.dest });
    }
    if (marketEl) return selectThing({ type: 'market', id: marketEl.dataset.market });
    const featEl = e.target.closest('[data-feature]');
    const routeEl = e.target.closest('[data-route]');
    const provEl = e.target.closest('[data-province]');
    if (featEl) return focusFeature(featEl.dataset.feature);
    if (routeEl) return focusRoute(routeEl.dataset.route);
    if (provEl) return focusProvince(provEl.dataset.province);
    selectThing(null);
  });

  canvas.querySelector('.map-zoom').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-zoom]');
    if (!btn) return;
    const center = { x: view.x + view.w / 2, y: view.y + view.h / 2 };
    if (btn.dataset.zoom === 'in') animateTo(clampView(scaleAround(center, 1 / 1.5)), 350);
    if (btn.dataset.zoom === 'out') animateTo(clampView(scaleAround(center, 1.5)), 350);
    if (btn.dataset.zoom === 'reset') { animateTo({ x: 0, y: 0, w: W, h: H }); selectThing(null); }
  });
}

function scaleAround(c, f) {
  const w = Math.min(Math.max(view.w * f, MIN_VIEW_W), W);
  const h = w * (H / W);
  return { x: c.x - w / 2, y: c.y - h / 2, w, h };
}

function focusProvince(id) {
  selectThing({ type: 'province', id });
  animateTo(fitBox(bounds(PROVINCES[id].points), 0.12));
}

function focusFeature(id) {
  selectThing({ type: 'feature', id });
  const [x, y] = FEATURES[id].at;
  animateTo(id === 'vassal' ? fitBox(VASSAL_VIEW) : fitBox({ x: x - 210, y: y - 150, w: 420, h: 300 }));
}

function focusRoute(key) {
  selectThing({ type: 'route', id: key });
  animateTo(fitBox(bounds(ROUTES[key].points), 0.1));
}

// Sidebar + header controls (wired once from main.js)
export function wireMapChrome() {
  document.getElementById('map-view').addEventListener('click', (e) => {
    const t = e.target;
    const layerBtn = t.closest('[data-layer]');
    if (layerBtn) {
      layers[layerBtn.dataset.layer] = !layers[layerBtn.dataset.layer];
      const keep = selected;
      const keepView = { ...view };
      render();
      view = keepView;
      applyView();
      selected = null;
      if (keep) selectThing(keep);
      else showOverview();
      return;
    }
    const tradeBtn = t.closest('[data-trade]');
    if (tradeBtn && !tradeBtn.disabled) return handleTrade(tradeBtn);
    const gotoMarket = t.closest('[data-goto-market]');
    if (gotoMarket) return selectThing({ type: 'market', id: gotoMarket.dataset.gotoMarket });
    const prov = t.closest('[data-goto-province]');
    if (prov) return focusProvince(prov.dataset.gotoProvince);
    const feat = t.closest('[data-goto-feature]');
    if (feat) return focusFeature(feat.dataset.gotoFeature);
    const route = t.closest('[data-goto-route]');
    if (route) return focusRoute(route.dataset.gotoRoute);
    if (t.closest('[data-overview]')) {
      selectThing(null);
      animateTo({ x: 0, y: 0, w: W, h: H });
      return;
    }
    const decree = t.closest('[data-decree]');
    if (decree && !decree.disabled) {
      const notes = issueDecree(state, decree.dataset.decree, decree.dataset.decreeProv);
      if (notes) {
        document.dispatchEvent(new CustomEvent('kingdom:decree', { detail: { label: decreeList(state)[decree.dataset.decree].label, notes } }));
        const keep = selected;
        selected = null;
        if (keep) selectThing(keep);
        else showOverview();
      }
      return;
    }
    const choose = t.closest('[data-choose-route]');
    if (choose && options.onChooseRoute) {
      const key = choose.dataset.chooseRoute;
      closeMap();
      options.onChooseRoute(key);
    }
  });
}
