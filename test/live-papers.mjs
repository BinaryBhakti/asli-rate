// Turns four made-up papers into phone-style photos and reads them through the real API. Uses Sarvam credits; not part of `npm test`.
// Needs ffmpeg. Start the server first, then: node test/live-papers.mjs [http://localhost:3000]
// Costs about ₹12. The public site allows 5 papers a minute for one visitor, so run it locally.
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { calculate } from '../public/loan.js';
if (process.env.NODE_TEST_CONTEXT) process.exit(); // a plain `node --test` must not spend credits

const base = process.argv[2] ?? 'http://localhost:3000', run = promisify(execFile);
const WANT = { '1-loan-kfs': 17.1, '2-bike-loan': 22.25, '3-hindi-letter': 24.17, '4-phone-emi': 11.46 };
const desk = (pad, corners, turn, rest) => `pad=iw+${pad * 2}:ih+${pad * 2}:${pad}:${pad}:0x4a3626,perspective=${corners}:sense=destination,rotate=${turn}*PI/180:fillcolor=0x4a3626,${rest}`;
const PHOTOS = {
  careful: [desk(80, 'x0=40:y0=30:x1=W-20:y1=60:x2=20:y2=H-30:x3=W-50:y3=H-20', 1.5, 'eq=brightness=-0.04,scale=1200:-2'), 4],
  tilted: [desk(100, 'x0=120:y0=60:x1=W-60:y1=20:x2=30:y2=H-60:x3=W-20:y3=H-120', -5, 'gblur=sigma=1.2,vignette=PI/4,eq=brightness=-0.12:contrast=0.85,scale=1100:-2,noise=alls=10:allf=u'), 8],
  dark: [desk(120, 'x0=260:y0=120:x1=W-160:y1=40:x2=20:y2=H-40:x3=W-20:y3=H-160', 9, 'gblur=sigma=1.8,vignette=PI/3,eq=brightness=-0.18:contrast=0.75,scale=850:-2,noise=alls=18:allf=u'), 14],
};
const jobs = Object.keys(PHOTOS).flatMap((photo) => Object.keys(WANT).map((paper) => [photo, paper])), sum = {};
await Promise.all([0, 1, 2, 3].map(async (n) => {
  for (let job; (job = jobs.shift());) {
    const [photo, paper] = job, [filter, quality] = PHOTOS[photo], t = Date.now(), form = new FormData();
    const { stdout } = await run('ffmpeg', ['-v', 'error', '-i', fileURLToPath(new URL(`papers/${paper}.png`, import.meta.url)), '-vf', filter, '-q:v', quality, '-f', 'mjpeg', '-'], { encoding: 'buffer', maxBuffer: 1e7 });
    form.set('file', new Blob([stdout], { type: 'image/jpeg' }), 'photo.jpg'); form.set('lang', 'en');
    const d = await (await fetch(`${base}/api/read`, { method: 'POST', body: form, headers: { 'x-real-ip': `paper-${n}` } })).json(), got = d.offer && calculate(d.offer).realRate;
    const result = d.error === 'no-offer' ? 'asks for a clearer photo' : d.error ? d.error : got == null || Object.keys(d.ask).length ? 'asks' : Math.abs(got - WANT[paper]) < 0.06 ? 'right' : 'WRONG';
    (sum[photo] ??= {})[result] = (sum[photo][result] ?? 0) + 1;
    console.log(photo, paper, result, got?.toFixed(1) ?? '', `${Date.now() - t}ms`, result === 'right' ? '' : JSON.stringify(d.offer ?? {}) + JSON.stringify(d.ask ?? {}));
  }
}));
console.log(sum);
