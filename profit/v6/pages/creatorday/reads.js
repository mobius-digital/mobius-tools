/* Creator report: the reads (GET only, through reads.js load()).
     readWeek     the programs (which brands run Trybe) + Lucky's row      account-health /api/trybe/week
     readToday    one brand's questions, videos, three people            account-health /api/trybe/today?act=
     readCards    every brand's week card                                profit /api/amb/week?act=all
     readRace     Monday's race, every brand (names only on this page)   account-health /api/trybe/race?act=all
     readLucky    Lucky's creator card (the Lucky app)                   account-health /api/trybe/scorecard
     readVideo    a pending video's play link (signed, short lived)     account-health /api/trybe/video?act=&sub=
   Owner only. The sample world answers from sample.js and sends nothing. */
import { isSample } from '../../data.js';
import { load } from '../../reads.js';
import { sampleWeek, sampleToday, sampleCards, sampleRace, sampleLucky, sampleVideo } from './sample.js';

const wait = (ms = 40) => new Promise(r => setTimeout(r, ms));
const enc = encodeURIComponent;
const sample = async (fn, ms) => { await wait(ms); return { data: fn(), error: null }; };
const get = (path, w, maxAge, fresh) => load(path + (fresh ? (path.includes('?') ? '&' : '?') + 'fresh=1' : ''), w, { maxAge: fresh ? 0 : maxAge, fresh });

export const readWeek = ({ fresh } = {}) => isSample() ? sample(sampleWeek) : get('/api/trybe/week', 'ah', 5 * 60e3, fresh);
export const readToday = (act, { fresh } = {}) => isSample() ? sample(() => sampleToday(act), 120) : get('/api/trybe/today?act=' + enc(act), 'ah', 2 * 60e3, fresh);
export const readCards = ({ fresh } = {}) => isSample() ? sample(sampleCards, 80) : get('/api/amb/week?act=all', 'profit', 5 * 60e3, fresh);
export const readRace = ({ fresh } = {}) => isSample() ? sample(sampleRace, 90) : get('/api/trybe/race?act=all', 'ah', 5 * 60e3, fresh);
export const readLucky = ({ fresh } = {}) => isSample() ? sample(sampleLucky, 140) : get('/api/trybe/scorecard', 'ah', 10 * 60e3, fresh);
export const readVideo = (act, sub) => isSample() ? sample(() => sampleVideo(sub), 60) : get('/api/trybe/video?act=' + enc(act) + '&sub=' + enc(sub), 'ah', 0, true);
