// All languages for the server, loaded up front so the host packs every file.
import { TEXT, fill } from '../public/strings.js';
import bn from '../public/lang/bn.js';
import gu from '../public/lang/gu.js';
import kn from '../public/lang/kn.js';
import ml from '../public/lang/ml.js';
import mr from '../public/lang/mr.js';
import od from '../public/lang/od.js';
import pa from '../public/lang/pa.js';
import ta from '../public/lang/ta.js';
import te from '../public/lang/te.js';

export const ALL = { ...TEXT, ...Object.fromEntries(Object.entries({ bn, gu, kn, ml, mr, od, pa, ta, te }).map(([k, v]) => [k, fill(v)])) };
// Hinglish is Hindi in Roman letters: use the Hindi script so the voice reads it properly.
export const voiceLang = (lang) => (Object.hasOwn(ALL, lang) && lang !== 'hinglish' ? lang : 'hi');
