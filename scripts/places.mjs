// Where each sample house is: area, city, state or region, country, currency, floor unit, and any changes.
const US = 'United States', UK = 'United Kingdom', AU = 'Australia', DE = 'Germany', ft = 'sq ft', m = 'm²';
export const PLACES = {
'41-tamarack-lane':['Hawthorn','Melbourne','Victoria',AU,'AUD',m],'9-saltmarsh-road':['Palm Beach','Sydney','New South Wales',AU,'AUD',m],
'112-orchard-street':['Rondout','Kingston','New York',US,'USD',ft],'3-millrace-close':['Slad Valley','Stroud','England',UK,'GBP',ft],
'27-porter-avenue':['Laurelhurst','Portland','Oregon',US,'USD',ft],'1-heron-point':['Cape Elizabeth','Portland','Maine',US,'USD',ft],
'58-copper-beech-drive':['Madrona','Seattle','Washington',US,'USD',ft],'16-quarry-hill':['Grünwald','Munich','Bavaria',DE,'EUR',m,{street:'Am Steinbruch'}],
'204-cannery-row-west':['Jordaan','Amsterdam','North Holland','Netherlands','EUR',m,{street:'Brouwerskade'}],'8-fennel-walk':['Willow Bend','Dallas','Texas',US,'USD',ft],
'33-cedar-fork-road':['Stowe Hollow','Stowe','Vermont',US,'USD',ft],'72-marlowe-street':['Old Village','Charleston','South Carolina',US,'USD',ft],
'5-bishops-garden':['Fiesole','Florence','Tuscany','Italy','EUR',m,{street:'Via del Vescovo'}],'19-sandpiper-way':['Venetian Islands','Miami','Florida',US,'USD',ft],
'250-palisade-drive':['Vista Las Palmas','Palm Springs','California',US,'USD',ft],'64-hollis-farm-lane':['Leiper’s Fork','Franklin','Tennessee',US,'USD',ft],
'6-kirkstile':['Bishopthorpe','York','England',UK,'GBP',ft],'88-ridgeline-court':['Foothills','Boulder','Colorado',US,'USD',ft],
'14-chestnut-rise':['Muswell Hill','London','England',UK,'GBP',ft],'2-vista-encina':['Nueva Andalucía','Marbella','Andalusia','Spain','EUR',m,{street:'Calle Encina'}],
'31-whitegate-crescent':['Blankenese','Hamburg','Hamburg',DE,'EUR',m,{street:'Birkenallee'}],'77-lantern-hill':['Ornos','Mykonos','South Aegean','Greece','EUR',m,{street:'Odos Faros'}],
'46-wren-court':['Arcadia','Phoenix','Arizona',US,'USD',ft],'120-regent-terrace':['Morningside','Edinburgh','Scotland',UK,'GBP',ft],
'11-upper-sluice':['Alta Vista','Whistler','British Columbia','Canada','CAD',ft],'4-skerry-view':['Giske','Ålesund','Møre og Romsdal','Norway','NOK',m,{street:'Fjordveien',price:4380000}],
'21-emerald-lake-road':['Whitefish Lake','Whitefish','Montana',US,'USD',ft],'39-bellflower-street':['Seminole Heights','Tampa','Florida',US,'USD',ft],
'17-calle-larga':['Monte Vista','San Antonio','Texas',US,'USD',ft],'52-fairholt-lane':['Winnetka','Chicago','Illinois',US,'USD',ft],
'7-dunes-track':['Kampen','Sylt','Schleswig-Holstein',DE,'EUR',m,{street:'Dünenweg'}],'90-foxglove-meadow':['Kirchzarten','Freiburg','Baden-Württemberg',DE,'EUR',m,{street:'Wiesenweg'}],
'150-harbourmasters-row':['West Cliff','Whitby','England',UK,'GBP',ft],'23-rosehip-lane':['Battery Point','Hobart','Tasmania',AU,'AUD',m],
'60-tudor-close':['Merrow','Guildford','England',UK,'GBP',ft],'12-glasshouse-mews':['Wannsee','Berlin','Berlin',DE,'EUR',m,{street:'Seestraße'}],
'45-sundown-avenue':['Noosa Heads','Sunshine Coast','Queensland',AU,'AUD',m],'10-drovers-rest':['Hahnenkamm','Kitzbühel','Tyrol','Austria','EUR',m,{street:'Alpenweg'}],
};
export const slug = s => s.normalize('NFKD').toLowerCase().replace(/ß/g, 'ss').replace(/[’'\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export function relocate(h) {
  const [area, city, region, country, currency, unit, o = {}] = PLACES[h.id], out = { ...h, area, city, region, country, currency, unit, ...o };
  if (unit === m) { out.sqft = Math.round(h.sqft * .0929); out.lot = h.lot.replace(/([\d.]+) acres?/, (_, a) => `${(Math.round(a * 4047 / 10) * 10).toLocaleString("en-US")} m²`); }
  if (![US, 'Canada'].includes(country)) out.tax = 0;
  if (o.street) { out.id = slug(`${h.number} ${o.street}`); out.photos = h.photos.map((p, i) => i ? p : { ...p, alt: `Front of ${h.number} ${o.street}` }); }
  return out;
}
