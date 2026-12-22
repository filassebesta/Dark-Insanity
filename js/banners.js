// Banners (korouhve) of the great houses and the crown: a swallow-tailed cloth on a pole with the
// house's coat of arms (crests.js). Drawn for the banner choice (k_korouhve) and the houses panel.
// No game logic here.

import { NOBLE_HOUSES } from './data.js';
import { crestInner } from './crests.js';

const CROWN = ['#6d1f1a', '#d9b25c'];
const crownCharge = (c) => `<path d="M9 30l-2-14 7 6 6-10 6 10 7-6-2 14z" fill="${c}"/><rect x="9" y="31" width="22" height="4" fill="${c}"/>
  <circle cx="7" cy="15" r="1.8" fill="${c}"/><circle cx="20" cy="11" r="1.8" fill="${c}"/><circle cx="33" cy="15" r="1.8" fill="${c}"/>`;

/** A banner as a standalone <svg> (viewBox 0 0 60 96). */
export function bannerSvg(id, cls = '') {
  const def = NOBLE_HOUSES.find((h) => h.id === id);
  const [field, charge] = id === 'crown' ? CROWN : def ? def.colors : ['#555', '#ddd'];
  const cloth = 'M8 10h46v62l-11.5-9L31 72l-11.5-9L8 72z';
  const emblem = id === 'crown'
    ? `<g transform="translate(11 16) scale(1)">${crownCharge(charge)}</g>`
    : `<g transform="translate(15 18) scale(.8)">${crestInner(id)}</g>`;
  return `<svg class="banner ${cls}" viewBox="0 0 60 96" role="img" aria-hidden="true" focusable="false">
    <path d="M6 4v90" stroke="#5a4127" stroke-width="2.6" stroke-linecap="round"/>
    <circle cx="6" cy="4" r="2.6" fill="#c8a46a"/>
    <path d="M6 9h50" stroke="#5a4127" stroke-width="2" stroke-linecap="round"/>
    <path d="${cloth}" fill="${field}"/>
    <path d="M8 14h46" stroke="${charge}" stroke-width="1.4" opacity=".55"/>
    ${emblem}
    <path d="${cloth}" fill="none" stroke="#c8a46a" stroke-width="1.2" stroke-linejoin="round"/>
  </svg>`;
}
