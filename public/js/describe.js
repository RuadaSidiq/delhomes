// Writes a title and a description from the facts of a house, for when nobody has written one.
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const word = n => WORDS[n] ?? String(n);
const many = (n, one) => `${word(n)} ${one}${n === 1 ? '' : 's'}`;
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const low = s => /^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s;
const list = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`;
const kind = h => /apartment|flat/i.test(h.style) ? 'apartment' : 'house';
const where = h => h.city || h.area;

export const autoTitle = h => {
  const s = (h.style || '').toLowerCase(), what = /house|villa|manor|bungalow|cottage|lodge|cabin|ranch|estate|queenslander|apartment|penthouse|flat/.test(s) ? s : s ? `${/^(victorian|colonial|tudor|mediterranean|cape cod)$/.test(s) ? h.style : s} house` : 'house';
  return cap(`${h.beds ? `${word(h.beds)}-bedroom ` : ''}${what}${where(h) ? ` in ${where(h)}` : ''}`);
};
export function autoFacts(h, unit = 'sq ft') {
  const out = [], rooms = [h.beds && many(h.beds, 'bedroom'), h.baths && (Number.isInteger(h.baths) ? many(h.baths, 'bathroom') : `${h.baths} bathrooms`)].filter(Boolean);
  const size = h.sqft && `${new Intl.NumberFormat('en-US').format(h.sqft)} ${h.unit || unit}`;
  if (rooms.length) out.push(`The ${kind(h)} has ${list(rooms)}${size ? `, with ${size} inside` : ''}.`); else if (size) out.push(`There is ${size} inside.`);
  if (h.year) out.push(`It was built in ${h.year}.`);
  if (h.lot) out.push(/^\d/.test(h.lot) ? /terrace|garden/i.test(h.lot) ? `Outside there is a ${h.lot}.` : `The plot is ${h.lot}.` : `Outside there is a ${low(h.lot)}.`);
  return out.join(' ');
}
export const autoPlace = h => {
  const near = [...new Set([h.region, h.country])].filter(x => x && x !== h.city), spot = h.area && h.area !== h.city ? h.area : '';
  const a = spot && h.city ? `${spot} is in ${h.city}${near.length ? `, ${near.join(', ')}` : ''}.` : where(h) ? `The ${kind(h)} is in ${[where(h), ...near].join(', ')}.` : '';
  return [a, h.status === 'sold' ? '' : 'Viewings can be in person or by video call.'].filter(Boolean).join(' ');
};
export function autoText(h, unit) {
  const f = h.features?.length ? `Features include ${list(h.features.slice(0, 4).map(low))}.` : '';
  return [[autoFacts(h, unit), f].filter(Boolean).join(' '), autoPlace(h)].filter(Boolean).join('\n');
}
