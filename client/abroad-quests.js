// Every quest about visiting and living in Japan, one for each topic. The quests are in files by subject.
import { HELP_QUESTS } from './abroad-help.js';
import { VISIT_QUESTS } from './abroad-visit.js';
import { TRIP_QUESTS } from './abroad-trip.js';
import { SETTLE_QUESTS } from './abroad-settle.js';
import { LIFE_QUESTS } from './abroad-life.js';
export const ABROAD_QUESTS = [...HELP_QUESTS, ...VISIT_QUESTS, ...TRIP_QUESTS, ...SETTLE_QUESTS, ...LIFE_QUESTS];
