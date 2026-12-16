(() => {
'use strict';
const $ = id => document.getElementById(id);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const seg = (v, a, b) => clamp((v - a) / (b - a));
const eio = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const eo3 = t => 1 - Math.pow(1 - t, 3);
const ss = t => t * t * (3 - 2 * t);
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- assets (direct Higgsfield results) ----------
const HX = (u, w) => 'https://images.higgs.ai/?default=1&output=webp&url=' + encodeURIComponent(u) + '&w=' + w + '&q=85';
const CDN = 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/';
const CLIPS = {
  A: CDN + 'hf_20261212_185835_f1253cbc-996a-490c-905d-677c6da14425.mp4',   // fall + stack (plays on load)
  B: CDN + 'hf_20261212_185836_305ff7ff-0eaa-40a9-8ebd-80013923a8f3.mp4',   // sauce + explode (scroll)
  C: CDN + 'hf_20261212_185838_789c527a-dfa7-4c0e-b4c7-0dfcd9f9d5cc.mp4'    // close-up + pour (scroll)
};
const STILL = HX(CDN + 'hf_20261212_185633_233ef90f-8e7e-4053-b048-5912caa9ab42.png', 1920);
const PLATE = HX(CDN + 'hf_20261212_185641_f515eecd-aa12-4321-bd19-745355e006db.png', 1920);
const FPS = 25, C_END = 3.3;          // clip C stops on the dripping burger (its tail un-pours the sauce)

// ---------- layout units ----------
let W = innerWidth, H = innerHeight, U = 1, MOB = false, DPR = 1;
const cv = $('cv'), ctx = cv.getContext('2d'), plate = $('plate');
function layout() {
  W = innerWidth; H = $('stage').clientHeight || innerHeight;
  MOB = W <= 820;
  U = MOB ? 1 : Math.min(W / 1440, H / 810);
  document.documentElement.style.setProperty('--u', U + 'px');
  DPR = Math.min(devicePixelRatio || 1, 2);
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  $('story').style.height = (H + H * (MOB ? 5.2 : 6)) + 'px';
}
// frame (16:9 clip) placement for a given state; returns {x,y,w} in CSS px
function frameRect(k2) {                 // k2: 0 = section-1 framing, 1 = section-2 framing
  if (MOB) {
    const fw = W * 2.2, fh = fw * 9 / 16;
    const cx = lerp(W * .5, W * .385, k2), cy = lerp(H * .50, H * .53, k2);
    return { x: cx - fw * .485, y: cy - fh * .5, w: fw };
  }
  // design frame 1440x810 centred in the window. S1: compact burger, base bun 290 wide, body centred at y 410;
  // S2: exploded stack 585 tall from y 176, centred on x 704 (mockup)
  const fw = lerp(1394, 1477, k2) * U;
  const top = H / 2 + lerp(-431, -374, k2) * U;
  return { x: W / 2 + lerp(4, -16, k2) * U - lerp(.492, .48, k2) * fw, y: top, w: fw };
}
function plateRect() {
  if (MOB) {                                     // line-up centred in the space under the copy
    const pw = W * 1.04, ph = pw * 9 / 16, top = s3t.offsetTop + s3t.offsetHeight + 24, bot = H - 70;
    return { x: (W - pw) / 2, y: Math.max(top, top + (bot - top - ph) * .5), w: pw };
  }
  const pw = 1440 * U; return { x: W / 2 - pw / 2, y: H / 2 - 405 * U, w: pw };
}

// ---------- frame cache: worker demux + WebCodecs decode (MAGI clips are one keyframe) ----------
const CW = 1600, CH = 900;
const WORKER_SRC = `
importScripts('https://unpkg.com/mp4box@0.5.2/dist/mp4box.all.min.js');
onmessage = async (e) => {
  const { url, key } = e.data;
  try {
    const buf = await (await fetch(url, { mode: 'cors' })).arrayBuffer(); buf.fileStart = 0;
    const mp4 = MP4Box.createFile(); let track = null; const samples = [];
    mp4.onReady = info => { track = info.videoTracks[0]; mp4.setExtractionOptions(track.id, null, { nbSamples: 100000 }); mp4.start(); };
    mp4.onSamples = (id, u, s) => { for (const x of s) samples.push(x); };
    mp4.appendBuffer(buf); mp4.flush();
    const trak = mp4.getTrackById(track.id); const entry = trak.mdia.minf.stbl.stsd.entries[0]; const box = entry.avcC || entry.hvcC;
    const ds = new DataStream(undefined, 0, DataStream.BIG_ENDIAN); box.write(ds); const desc = new Uint8Array(ds.buffer, 8);
    const oc = new OffscreenCanvas(${CW}, ${CH}), x = oc.getContext('2d'); const jobs = [];
    const dec = new VideoDecoder({
      output: f => { const i = Math.max(0, Math.round(f.timestamp / 1e6 * ${FPS})); x.drawImage(f, 0, 0, ${CW}, ${CH}); f.close();
        jobs.push(oc.convertToBlob({ type: 'image/jpeg', quality: .9 }).then(blob => postMessage({ key, i, blob }))); },
      error: err => postMessage({ key, err: String(err) }) });
    dec.configure({ codec: track.codec, codedWidth: track.video.width, codedHeight: track.video.height, description: desc });
    for (const s of samples) dec.decode(new EncodedVideoChunk({ type: s.is_sync ? 'key' : 'delta', timestamp: s.cts * 1e6 / s.timescale, duration: s.duration * 1e6 / s.timescale, data: s.data }));
    await dec.flush(); await Promise.all(jobs); dec.close();
    postMessage({ key, done: true });
  } catch (err) { postMessage({ key, err: String(err) }); }
};`;
const clips = { A: { f: [], n: 0, done: false }, B: { f: [], n: 0, done: false }, C: { f: [], n: 0, done: false } };
const bmps = new Map();
function bitmap(key, i) {
  const id = key + i; let e = bmps.get(id);
  if (!e) {
    const b = clips[key].f[i]; if (!b) return null;
    e = { b: null }; bmps.set(id, e);
    createImageBitmap(b).then(x => {
      if (bmps.get(id) === e) e.b = x;
      else x.close();
    }).catch(err => console.warn('frame', key, i, err));
    if (bmps.size > 60) {
      for (const [oldId, oldEntry] of bmps) {
        if (oldEntry.b && Object.values(lastGood).includes(oldEntry.b)) continue;
        if (oldEntry.b) oldEntry.b.close();
        bmps.delete(oldId);
        break;
      }
    }
  }
  else { bmps.delete(id); bmps.set(id, e); }
  return e.b;
}
const lastGood = {};
let vel = 1, exact = false;
function frameAt(key, t) {                       // -> [A, B, mix]
  const c = clips[key]; if (!c.n) return [null, null, 0];
  let f = clamp(t * FPS, 0, c.n - 1); while (f > 0 && !c.f[Math.floor(f)]) f = Math.floor(f) - 1;
  const i = Math.floor(f), j = Math.min(c.n - 1, i + 1);
  for (let k = -3; k <= 8; k++) { const q = i + k * (vel >= 0 ? 1 : -1); if (q >= 0 && q < c.n) bitmap(key, q); }
  const a = bitmap(key, i), b = bitmap(key, j);
  if (a) lastGood[key] = a;
  exact = !!a && (!!b || j === i);
  if (a && b) return [a, b, f - i];
  return [a || lastGood[key] || null, null, 0];
}
function lastFrame(key, t) {                     // a held end frame (kept decoded for the seam dissolve)
  const c = clips[key]; if (!c.n) return null;
  return bitmap(key, Math.min(c.n - 1, Math.round(t * FPS)));
}
function loadClip(key, needed) {
  return new Promise(res => {
    let w, workerUrl;
    try {
      workerUrl = URL.createObjectURL(new Blob([WORKER_SRC], { type: 'text/javascript' }));
      w = new Worker(workerUrl);
    } catch (err) {
      console.warn('clip', key, err);
      clips[key].done = true;
      res();
      return;
    }
    const c = clips[key];
    let resolved = false;
    const resolve = () => { if (!resolved) { resolved = true; res(); } };
    const finish = () => {
      c.done = true;
      resolve();
      w.terminate();
      URL.revokeObjectURL(workerUrl);
    };
    w.onmessage = e => { const m = e.data;
      if (m.blob) { c.f[m.i] = m.blob; c.n = Math.max(c.n, m.i + 1); if (needed && c.f.filter(Boolean).length >= needed) resolve(); }
      else { if (m.err) console.warn('clip', key, m.err); finish(); } };
    w.onerror = e => { console.warn('clip', key, e.message || 'Worker failed to load'); finish(); };
    w.postMessage({ url: CLIPS[key], key });
  });
}

// ---------- drawing ----------
const BG = [17, 14, 9];
function feather(x, y, w, h, f) {                 // hide the frame's side and bottom edges against the page colour
  const bg = a => `rgba(${BG[0]},${BG[1]},${BG[2]},${a})`;
  const gs = [[x, y + h, x, y + h - f, 0, y + h - f, W, H - (y + h - f)], [x, y, x + f, y, 0, 0, x + f, H], [x + w, y, x + w - f, y, x + w - f, 0, W, H]];
  for (const [x0, y0, x1, y1, rx, ry, rw, rh] of gs) { const g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, bg(1)); g.addColorStop(1, bg(0)); ctx.fillStyle = g; ctx.fillRect(rx, ry, rw, rh); }
  ctx.fillStyle = bg(1);
  if (y + h < H) ctx.fillRect(0, y + h, W, H - y - h);
  if (x > 0) ctx.fillRect(0, 0, x, H); if (x + w < W) ctx.fillRect(x + w, 0, W - x - w, H);
}
let stillImg = null;
function drawFrame(A, B, m, r, mask, X = null, xa = 0) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, W, H);
  const h = r.w * 9 / 16;
  if (!mask) { ctx.fillStyle = `rgb(${BG})`; ctx.fillRect(0, 0, W, H); }
  const src = A || stillImg;
  if (src) {
    ctx.drawImage(src, r.x, r.y, r.w, h); if (A && B && m > .02) { ctx.globalAlpha = m; ctx.drawImage(B, r.x, r.y, r.w, h); ctx.globalAlpha = 1; }
    if (X && xa > .01) { ctx.globalAlpha = xa; ctx.drawImage(X, r.x, r.y, r.w, h); ctx.globalAlpha = 1; }   // seam dissolve
    // the clip's top rows are stretched up to the page top, so the sauce bottle and the pour stream run off the
    // top of the page like in the reel (where the top row is plain stage this just extends the stage colour)
    if (!mask && r.y > 0) {
      const sh = 2 * src.height / 900;
      ctx.drawImage(src, 0, 0, src.width, sh, r.x, 0, r.w, r.y + 1);
      if (A && B && m > .02) { ctx.globalAlpha = m; ctx.drawImage(B, 0, 0, B.width, sh, r.x, 0, r.w, r.y + 1); ctx.globalAlpha = 1; }
      if (X && xa > .01) { ctx.globalAlpha = xa; ctx.drawImage(X, 0, 0, X.width, sh, r.x, 0, r.w, r.y + 1); ctx.globalAlpha = 1; }
    }
  }
  if (mask > 0) {                                 // landing: keep only the burger (soft ellipse), so it can sit on the line-up
    ctx.globalCompositeOperation = 'destination-in';
    const cx = r.x + .493 * r.w, cy = r.y + .53 * h, rx = .2 * r.w, ry = .36 * h;
    ctx.save(); ctx.translate(cx, cy); ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx * lerp(3, 1, mask));
    g.addColorStop(0, '#000'); g.addColorStop(.8, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(-W * 3, -H * 6, W * 6, H * 12); ctx.restore();
    ctx.globalCompositeOperation = 'source-over';
  } else feather(r.x, r.y, r.w, h, Math.max(40, r.w * .04));
}

// ---------- story timeline (scroll progress s, 0..1) ----------
// Reel (s): 3.0-4.6 bottle + piping (S1 UI dissolves into S2 at 3.4-3.8), 4.6-5.0 explode + labels,
// 5.0-6.2 hold, 6.2-7.0 close-up + pour (headline scrolls away), 7.2-7.6 line-up dissolves in, 7.6-8.3 the burger lands on its plinth.
const T = { b1: [0, .30], b2: [.30, .40], hold: [.40, .55], c: [.55, .75], land: [.75, .90] };
function clipState(s) {
  if (s <= 0) return null;
  if (s < T.b2[1]) {
    // ease-out: fastest right at 2.0-2.2 s, where the clip cross-dissolves into the exploded stack
    const t = s < T.b1[1] ? lerp(0, 2.0, seg(s, ...T.b1)) : lerp(2.0, 4.2, eo3(seg(s, ...T.b2)));
    return ['B', t];
  }
  if (s < T.c[0]) return ['B', 4.2];
  return ['C', lerp(0, C_END, seg(s, T.c[0], T.c[1]))];
}

// ---------- intro (time based on load, like the reel) ----------
let introStart = -1, introT = 0, introDone = false;
const INTRO_LEN = 4.2;

// ---------- smooth scroll ----------
const lenis = typeof window.Lenis === 'function' && !RM
  ? new window.Lenis({ duration: 1.35, easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true, autoRaf: false })
  : null;

// ---------- UI refs ----------
const s1a = $('s1a'), s1b = $('s1b'), s2t = $('s2t'), s3t = $('s3t');
const labs = [...document.querySelectorAll('.lab')], tags = [...document.querySelectorAll('.tag')];
const arrs = [$('al'), $('ar')], dash = [...$('dash').children];
function setO(el, o, y = 0) { el.style.opacity = o.toFixed(3); if (y !== null) el.style.translate = `0 ${y.toFixed(1)}px`; el.style.visibility = o > .002 ? 'visible' : 'hidden'; }

let lastScroll = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const R = window.__REC;
  if (!R && lenis) lenis.raf(now);
  const sc = R && R.scroll != null ? R.scroll : (lenis ? lenis.scroll : window.scrollY);
  vel = sc >= lastScroll ? 1 : -1; lastScroll = sc;
  const s = clamp(sc / (H * (MOB ? 5.2 : 6)));

  // intro: clip A by time; scrolling on skips straight to its last frame (A ends where B starts)
  if (R && R.intro != null && introStart >= 0) { introT = R.intro; introDone = introT >= INTRO_LEN || s > 0; }
  else if (introStart >= 0 && !introDone) {
    introT = R && R.intro != null ? R.intro : (now - introStart) / 1000;
    if (RM || introT >= INTRO_LEN || s > 0) introDone = true;
  }
  let A = null, B = null, m = 0, mask = 0;
  const st = clipState(s);
  if (!st) { if (introStart >= 0) [A, B, m] = frameAt('A', introDone ? 4.24 : introT); }
  else { [A, B, m] = frameAt(st[0], st[1]); if (!A) [A] = frameAt('A', 4.24); }
  // each clip's first frame differs slightly from the previous clip's last one: dissolve the old frame out over 0.5 s
  let X = null, xa = 0;
  if (st && st[1] < .5) { xa = 1 - ss(st[1] / .5); X = st[0] === 'B' ? lastFrame('A', 4.24) : lastFrame('B', 4.2); }

  // product placement: section-1 framing -> section-2 framing -> flies onto the Truffle plinth
  const k2 = eio(seg(s, .02, .14));
  let r = frameRect(k2);
  const land = eio(seg(s, T.land[0], T.land[0] + .1));
  const pr = plateRect(), ph = pr.w * 9 / 16;
  if (land > 0) {
    const fh = r.w * 9 / 16, hx = r.x + .493 * r.w, hy = r.y + .53 * fh;          // hero centre in the clip
    const k = (.151 * pr.w) / (.346 * r.w), tx = pr.x + .4155 * pr.w, ty = pr.y + .808 * ph - (.833 - .53) * fh * k;   // bottom bun on the plinth top
    const kk = lerp(1, k, land), nx = lerp(hx, tx, land), ny = lerp(hy, ty, land);
    r = { x: nx - .493 * r.w * kk, y: ny - .53 * fh * kk, w: r.w * kk };
    mask = clamp(land * 3);
  }
  // the line-up dissolves in around the landing burger; the burger stays on the Truffle plinth (it covers the plate's own)
  const plO = ss(seg(s, .765, .845));
  plate.style.left = pr.x + 'px'; plate.style.top = pr.y + 'px'; plate.style.width = pr.w + 'px'; plate.style.height = ph + 'px';
  plate.style.opacity = plO.toFixed(3);
  drawFrame(A, B, m, r, mask, X, xa);

  // section 1 UI: drifts up + dissolves (reel 3.4-3.8)
  const o1 = 1 - ss(seg(s, .02, .085));
  setO(s1a, o1, -seg(s, 0, .1) * 60 * (MOB ? .6 : U)); setO(s1b, o1, -seg(s, 0, .1) * 60 * (MOB ? .6 : U));
  // section 2 title: in (reel 3.6-3.9), scrolls away during the close-up (reel 6.4-7.0)
  const i2 = ss(seg(s, .06, .12)), out2 = seg(s, .60, .72);
  setO(s2t, i2 * (1 - ss(out2)), (1 - eo3(seg(s, .06, .13))) * 26 * U - eio(out2) * H * .28);
  // labels + leader lines (reel 4.6-5.0), gone as the layers close (reel 6.2)
  const rf = frameRect(1), fh = rf.w * 9 / 16;
  labs.forEach((el, i) => {
    const li = ss(seg(s, .36 + i * .012, .40 + i * .012)), lo = 1 - ss(seg(s, .555, .585));
    const x0 = MOB ? rf.x + (+el.dataset.x) * rf.w + 7 : W / 2 + (+el.dataset.dx) * U, x1 = MOB ? W * .655 : W / 2 + 240 * U;
    const y = MOB ? rf.y + (+el.dataset.y) * fh : H / 2 + (+el.dataset.dy) * U;
    el.firstChild.style.width = Math.max(10, x1 - x0) * lerp(.2, 1, eo3(li)) + 'px';
    el.style.transform = `translate3d(${x0.toFixed(1)}px,${(y - el.offsetHeight / 2).toFixed(1)}px,0)`;
    el.style.opacity = (li * lo).toFixed(3);
  });
  const ao = ss(seg(s, .10, .14)) * (1 - ss(seg(s, .58, .66)));
  arrs.forEach(a => { a.style.opacity = ao.toFixed(3); a.style.transform = 'translateY(-50%)'; });
  // dashes: 1 on section 1, 2 on section 2, gone on the line-up (as in the mockup)
  const di = s < .08 ? 0 : 1;
  dash.forEach((d, i) => d.classList.toggle('on', i === di));
  $('dash').style.opacity = (1 - ss(seg(s, .68, .76))).toFixed(3);
  // section 3 copy + tags (reel 7.4-8.0)
  const i3 = seg(s, .80, .88);
  setO(s3t, ss(i3), (1 - eo3(i3)) * 30 * U);
  tags.forEach((el, i) => {
    const ti = ss(seg(s, .83 + i * .01, .89 + i * .01));
    // label centred over its burger (mockup); its tick hangs below
    const x = pr.x + (+el.dataset.x) * pr.w, ly = pr.y + (+el.dataset.ly) * ph;
    const tick = MOB ? 8 : 20 * U;
    el.lastChild.style.height = tick + 'px';
    const lh = el.firstChild.nodeType === 3 ? el.offsetHeight - tick - (MOB ? 8 : 8 * U) : 0;
    el.style.transform = `translate3d(${(x - el.offsetWidth / 2).toFixed(1)}px,${(ly - lh / 2 + (1 - eo3(ti)) * 10).toFixed(1)}px,0)`;
    el.style.opacity = ti.toFixed(3);
  });
}

addEventListener('resize', () => { layout(); });
layout();
requestAnimationFrame(frame);
document.querySelectorAll('a[href="/"]').forEach(a => a.addEventListener('click', e => e.preventDefault()));
const scrollTo = progress => {
  const top = H * (MOB ? 5.2 : 6) * progress;
  if (lenis) lenis.scrollTo(top, { duration: 1.2 });
  else window.scrollTo({ top, behavior: RM ? 'auto' : 'smooth' });
};
$('ar').onclick = () => scrollTo(T.hold[0]);
$('al').onclick = () => scrollTo(T.b2[0]);

// ---------- boot ----------
window.__exact = () => exact;   // recorder: the frame drawn is the exact one asked for
window.__state = () => ({ s: clamp((lenis ? lenis.scroll : window.scrollY) / (H * (MOB ? 5.2 : 6))), introDone, A: clips.A.n, B: clips.B.n, C: clips.C.n, done: [clips.A.done, clips.B.done, clips.C.done] });
window.__lenis = lenis;
(async () => {
  plate.src = PLATE;
  const img = new Image(); img.crossOrigin = 'anonymous'; img.src = STILL;
  img.decode().then(() => { stillImg = img; }).catch(() => {});
  await document.fonts.ready;
  const rv = [...document.querySelectorAll('.reveal')];
  if (!RM) rv.forEach((el, i) => el.animate([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 1000, delay: 150 + i * 80, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'forwards' }));
  setTimeout(() => rv.forEach(el => el.style.opacity = 1), 2600);   // failsafe
  const fail = new Promise(r => setTimeout(r, 15000));
  await Promise.race([loadClip('A', 106), fail]);
  introStart = performance.now();
  if (!clips.A.n) introDone = true;
  loadClip('B'); loadClip('C');
})();
})();
