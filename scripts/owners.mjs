// The owner shown on each starting house, by house id. Phone and email are left empty,
// so the website shows the business phone and email until the owner's own are entered.
const NAMES = {
  '41-tamarack-lane': 'Oliver Grant', '9-saltmarsh-road': 'Chloe Harding', '112-orchard-street': 'Margaret Ellis', '3-millrace-close': 'Edward Langley', '27-porter-avenue': 'David Morales',
  '1-heron-point': 'Susan Whitfield', '58-copper-beech-drive': 'Kevin Tran', '16-am-steinbruch': 'Katharina Vogel', '204-brouwerskade': 'Daan Visser', '8-fennel-walk': 'Brian Coleman',
  '33-cedar-fork-road': 'Peter Lindqvist', '72-marlowe-street': 'Caroline Pruitt', '5-via-del-vescovo': 'Lorenzo Bianchi', '19-sandpiper-way': 'Gabriela Santos', '250-palisade-drive': 'Alan Whitaker',
  '64-hollis-farm-lane': 'Rebecca Sutton', '6-kirkstile': 'Joan Hargreaves', '88-ridgeline-court': 'Mark Jensen', '14-chestnut-rise': 'Priya Shah', '2-calle-encina': 'Carmen Ruiz',
  '31-birkenallee': 'Henrik Petersen', '77-odos-faros': 'Nikos Andreou', '46-wren-court': 'Linda Ramirez', '120-regent-terrace': 'Fiona MacLeod', '11-upper-sluice': 'Jacob Tremblay',
  '4-fjordveien': 'Ingrid Solberg', '21-emerald-lake-road': 'Thomas Reed', '39-bellflower-street': 'Rosa Delgado', '17-calle-larga': 'Miguel Herrera', '52-fairholt-lane': 'Nancy Kowalski',
  '7-dunenweg': 'Jens Carstensen', '90-wiesenweg': 'Sabine Keller', '150-harbourmasters-row': 'George Pickering', '23-rosehip-lane': 'Hannah Doyle', '60-tudor-close': 'Richard Ashworth',
  '12-seestrasse': 'Lukas Brandt', '45-sundown-avenue': 'Greg Nolan', '10-alpenweg': 'Stefan Huber', '214-juniper-ridge': 'Amy Fletcher', '36-parkway-mews': 'Daniel Okafor',
  '8-tallowwood-avenue': 'Megan Clarke', '17-heideweg': 'Ursula Hartmann', '5-impasse-des-pins': 'Camille Laurent', '92-magnolia-bend': 'Marcus Hayes', '11-frond-lane': 'Omar Al Farsi',
  '41-harrowdene-lane': 'Charlotte Pembroke', '23-wattlebird-crescent': 'Simon Yeo', '7-rua-do-farol': 'Inês Carvalho', '305-alder-stone-court': 'Angela Brooks', '18-protea-road': 'Pieter van Wyk',
  '64-spring-creek-trail': 'Heather MacKay', '1120-cypress-hollow': 'Frank Russo', '29-lindenhof': 'Miriam Schulz', '4-vineyard-point-road': 'Tane Walker', '58-farmstead-row': 'Julie Carver',
  '12-calle-marina': 'Javier Molina', '77-minuteman-lane': 'Eleanor Whitcomb', '31-skogsvagen': 'Anders Nyström', '640-champions-drive': 'Victoria Langston', '215-prairie-clover-way': 'Jason Miller',
  '6-carrer-de-la-cala': 'Marta Ferrer', '2-ness-of-sound': 'Magnus Isbister', '88-lakeshore-terrace': 'Karen Olson', '53-shagbark-road': 'Tyler Emerson', '1904-desert-willow-drive': 'Denise Park',
  '470-quail-hollow': 'Robert Haines', '19-live-oak-lane': 'Claire Boudreaux',
};
const NOTES = [
  'I know this house well, so ask me anything about it. I can show you round in person or by video call.',
  'Call or write and I will answer you myself. Evenings and Saturdays are best for viewings.',
  'If you would like more photos or a measurement, ask me and I will send it.',
  'Tell me what matters most to you in a house and I will make sure you see it when you visit.',
];
// Descriptions that were too short to be useful.
export const TEXT = {
  '45-sundown-avenue': 'A single-storey 1958 house with a garden on both sides. The living room runs from front to back, so there is light in it all day. The high windows under the roofline are original.',
  '10-alpenweg': 'An alpine house with a balcony on each side, one for the morning and one for the evening. The main room has exposed beams and space for a long table. There is a separate room for skis and boots by the side door.',
  '23-rosehip-lane': 'A country house with two gables and a front door that stays open all summer. The glass porch is the warmest place to sit in winter. A dry cellar runs under half the house.',
  '60-tudor-close': 'Six bedrooms beneath a steep tiled roof, with leaded windows on the garden side. The oak staircase climbs through the middle of the house. The lawn is level and runs right round to the front.',
  '12-seestrasse': 'A neat contemporary house on a corner plot. The ground floor is mostly glass, and the timber box above holds four bedrooms. The study has its own door to the street.',
};
export const owner = id => ({ name: NAMES[id] || '', role: 'Owner', phone: '', email: '', note: NOTES[[...id].reduce((t, c) => t + c.charCodeAt(0), 0) % NOTES.length] });
