// Banners drawn in SVG: a hanging, swallow-tailed cloth with a field, an
// optional division and a simple charge. A painted banner image in
// assets/banners/<id>.png (if it exists) is laid over the drawn one.

const TINCTURES = {
  or: '#c9a23a', argent: '#e9e3d2', gules: '#9d2b22', azure: '#2c4c7c', vert: '#3e6b3a',
  sable: '#27221f', purpure: '#5d3566', teal: '#2d6161',
};

const tint = (t) => TINCTURES[t] || t || TINCTURES.argent;

// charges in a 100 x 100 box centred on 50,50
const CHARGES = {
  gate: '<path d="M22 88V34h8v-9h10v9h7v-9h6v9h7v-9h10v9h8v54H58V64a8 8 0 0 0-16 0v24z"/>',
  hammers: '<g transform="rotate(40 50 50)"><rect x="46" y="22" width="8" height="64" rx="2"/><rect x="34" y="14" width="32" height="16" rx="3"/></g><g transform="rotate(-40 50 50)"><rect x="46" y="22" width="8" height="64" rx="2"/><rect x="34" y="14" width="32" height="16" rx="3"/></g>',
  falcon: '<path d="M50 20c6 0 9 5 9 10l8 6-8 1c8 6 20 10 30 8-8 10-22 14-30 12l4 22-8-6-5 9-5-9-8 6 4-22c-8 2-22-2-30-12 10 2 22-2 30-8l-8-1 8-6c0-5 3-10 9-10z"/>',
  eagle: '<path d="M50 14l6 8 7-2-2 8c10-6 20-6 30-2-8 4-14 10-16 18 6-2 10 0 12 4-8-1-14 2-18 8l6 18-10-6-5 14-5-14-10 6 6-18c-4-6-10-9-18-8 2-4 6-6 12-4-2-8-8-14-16-18 10-4 20-4 30 2l-2-8 7 2z"/>',
  peaks: '<path d="M8 82l24-40 12 18 14-30 34 52z"/><path d="M58 30l6 12-6-3-6 3z" fill-opacity=".5"/>',
  grapes: '<circle cx="40" cy="38" r="8"/><circle cx="58" cy="38" r="8"/><circle cx="31" cy="52" r="8"/><circle cx="49" cy="52" r="8"/><circle cx="67" cy="52" r="8"/><circle cx="40" cy="66" r="8"/><circle cx="58" cy="66" r="8"/><circle cx="49" cy="80" r="8"/><path d="M50 30c0-8 4-14 12-16-2 6-6 10-12 16z"/>',
  fish: '<path d="M14 50c14-18 40-22 58-6l14-12v36L72 56c-18 16-44 12-58-6z"/><circle cx="28" cy="47" r="3" fill-opacity=".35"/>',
  crown: '<path d="M18 74l-4-42 18 18 18-28 18 28 18-18-4 42z"/><rect x="18" y="76" width="64" height="9" rx="2"/>',
  star: '<path d="M50 12l10 27h28L65 56l9 28-24-17-24 17 9-28-23-17h28z"/>',
  lily: '<path d="M50 14c8 10 10 22 4 36h16c4-10 14-12 18-6-8 0-12 6-12 14H24c0-8-4-14-12-14 4-6 14-4 18 6h16c-6-14-4-26 4-36z"/><rect x="26" y="64" width="48" height="7" rx="2"/><path d="M44 71h12l-2 16h-8z"/>',
  key: '<circle cx="50" cy="28" r="14"/><circle cx="50" cy="28" r="6" fill-opacity=".35"/><rect x="46" y="40" width="8" height="46"/><rect x="54" y="66" width="12" height="7"/><rect x="54" y="78" width="9" height="7"/>',
  wheel: '<circle cx="50" cy="50" r="32" fill="none" stroke-width="8"/><circle cx="50" cy="50" r="8"/><path d="M50 18v64M18 50h64M27 27l46 46M73 27L27 73" stroke-width="6"/>',
  cross: '<path d="M42 14h16v28h28v16H58v28H42V58H14V42h28z"/>',
  sword: '<path d="M47 10h6v58h-6z"/><path d="M30 66h40v7H30z"/><path d="M46 73h8v14h-8z"/><circle cx="50" cy="91" r="5"/>',
};

// the cloth: a crossbar on a cord, swallow-tailed bottom
const CLOTH = 'M12 16H108V150L60 128L12 150Z';

function division(spec, id) {
  const f2 = tint(spec.field2);
  switch (spec.division) {
    case 'fess': return `<rect x="0" y="83" width="120" height="80" fill="${f2}" clip-path="url(#${id})"/>`;
    case 'chief': return `<rect x="0" y="0" width="120" height="48" fill="${f2}" clip-path="url(#${id})"/>`;
    case 'base': return `<path d="M0 110L30 98 60 112 90 96 120 108V170H0z" fill="${f2}" clip-path="url(#${id})"/>`;
    case 'pale': return `<rect x="60" y="0" width="60" height="170" fill="${f2}" clip-path="url(#${id})"/>`;
    case 'bend': return `<path d="M0 30L30 0H54L0 86z M120 60V110L64 170H40z" fill="${f2}" clip-path="url(#${id})"/>`;
    case 'chevron': return `<path d="M0 120L60 70 120 120V140L60 92 0 140z" fill="${f2}" clip-path="url(#${id})"/>`;
    case 'border': return `<path d="${CLOTH}" fill="none" stroke="${f2}" stroke-width="10" clip-path="url(#${id})"/>`;
    default: return '';
  }
}

let seq = 0;

/** SVG markup of a banner. opts: { size, image, label } */
export function bannerSVG(spec, opts = {}) {
  const id = `bn${++seq}`;
  const charge = CHARGES[spec.charge] || CHARGES.star;
  const c = tint(spec.tint);
  const stroked = spec.charge === 'wheel';
  return `<svg class="banner-svg" viewBox="0 0 120 170" width="${opts.size || 96}" height="${Math.round((opts.size || 96) * 170 / 120)}" role="img" aria-label="${opts.label || 'korouhev'}">
    <defs>
      <clipPath id="${id}"><path d="${CLOTH}"/></clipPath>
      <linearGradient id="${id}s" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".28"/><stop offset=".22" stop-color="#fff" stop-opacity=".08"/><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset=".8" stop-color="#000" stop-opacity=".2"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></linearGradient>
    </defs>
    <path d="M60 2L44 14M60 2L76 14" stroke="#5a4a36" stroke-width="2" fill="none"/>
    <path d="${CLOTH}" fill="${tint(spec.field)}"/>
    ${division(spec, id)}
    <g transform="translate(20 34) scale(.8)" fill="${c}" stroke="${stroked ? c : 'none'}">${charge}</g>
    <path d="${CLOTH}" fill="url(#${id}s)"/>
    <path d="${CLOTH}" fill="none" stroke="#1a1410" stroke-opacity=".55" stroke-width="2"/>
    <rect x="4" y="10" width="112" height="7" rx="3" fill="#6b5236"/><circle cx="4" cy="13.5" r="4.5" fill="#c9a23a"/><circle cx="116" cy="13.5" r="4.5" fill="#c9a23a"/>
    ${opts.image ? `<image href="${opts.image}" x="12" y="16" width="96" height="134" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id})" onerror="this.remove()"/>` : ''}
  </svg>`;
}

/** A small round shield-like badge of the banner, for lists and the map. */
export function bannerBadge(spec, size = 28) {
  return bannerSVG(spec, { size });
}
