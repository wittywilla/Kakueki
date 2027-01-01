// Every topic about visiting and living in Japan: who it's for, where its phrases are, and which quest practises it.
// for: v visiting, m moving there, l living there. stop: the phrase lesson, as line and English name. see: other topics, quests or stops that go with it.
import { ABROAD_QUESTS } from './abroad-quests.js';
export const GROUPS = { help: 'Getting help', stay: 'Places to stay', eat: 'Food and shopping', out: 'Out and about', health: 'Health', home: 'Your home', paper: 'Paperwork', money: 'Money and phone', work: 'Work', family: 'Family', you: 'You and your rights' };
export const WHO = { v: 'Visiting', m: 'Moving there', l: 'Living there' };
const T = (id, group, who, jp, en, about, line, words = '', see = []) => ({ id, group, for: who, jp, en, about, stop: [line, en], words, see, quest: ABROAD_QUESTS.find(q => q.id === 'v-' + id) });
export const TOPICS = [
  T('emergency', 'help', 'vml', '緊急[きんきゅう]のとき', 'Emergencies', 'Ambulance, fire, police, and helping someone in the street', 'VI', '119 110 118 7119 ambulance fire police accident crime injured aed help danger', ['a-koban', 'a-clinic']),
  T('disaster', 'help', 'vml', '地震[じしん] と 台風[たいふう]', 'Earthquakes and storms', 'What to do, what the warnings say, and shelters', 'VI', 'earthquake tsunami typhoon disaster evacuation shelter warning flood heavy rain 171 emergency kit', ['emergency']),
  T('understand', 'help', 'vml', '分[わ]からない とき', 'When you don\'t understand', 'Ask again, ask for it in writing, and check you got it right', 'VI', 'slowly repeat english translate interpreter write down plain japanese help'),
  T('hotel', 'stay', 'vm', 'ホテル', 'Hotels', 'Check in, sort out a problem, and change your plans', 'VI', 'hotel check in check out booking reservation room key towel breakfast luggage passport', ['inn']),
  T('food', 'eat', 'vml', '食[た]べられない もの', 'Food you can\'t eat', 'Allergies, vegetarian and vegan, halal, and reading labels', 'VI', 'allergy allergies vegetarian vegan halal kosher gluten wheat egg milk peanut pork alcohol restaurant ingredients label', ['a-diner', 'emergency']),
  T('shopping', 'eat', 'vml', '買[か]い物[もの] と 免税[めんぜい]', 'Shopping and tax-free', 'Sizes, returns, presents and buying tax-free', 'VI', 'shop tax free refund return receipt size try on fitting room present gift passport', ['konbini']),
  T('clinic', 'health', 'vml', '病院[びょういん] と 薬[くすり]', 'Clinics and medicine', 'Explain what\'s wrong, fill in the form, and take the right medicine', 'VI', 'doctor hospital clinic pharmacy medicine dentist fever pain sick symptoms insurance pregnant allergy', ['a-clinic', 'emergency']),
];
export const topic = id => TOPICS.find(t => t.id === id);
export const levelsOf = t => { const all = new Set([t.stop[0] === 'VI' ? 'N5' : 'N4', ...(t.quest ? Object.values(t.quest.parts).map(p => p.level) : [])]); return ['N5', 'N4', 'N3', 'N2', 'N1'].filter(l => all.has(l)); };
