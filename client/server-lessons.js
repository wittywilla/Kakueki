import { lessonsPage } from './maker.js';
import { call, ask } from './server-ui.js';
export const lessons = (d, again, page, arg) => lessonsPage(d, again, page, arg, { call, ask });
