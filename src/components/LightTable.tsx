import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { gsap } from 'gsap';
import { projects } from '../data/projects';
import { useLanguage } from '../contexts/LanguageContext';
import { prefersReducedMotion, onAppReady } from '../lib/scroll';

/**
 * "Light table": every real frame from the portfolio laid out on an endless,
 * seamlessly tiled surface. Drag (or swipe) to pan with inertia; the board
 * also drifts on its own and leans toward the pointer. Clicking a frame opens
 * its project.
 *
 * Drawn on ONE canvas (2026-12-05): only the 40–60 frames actually on screen
 * are painted each frame. The previous version put ~480 <img> elements in the
 * page, and Chrome spent 13 ms+ per frame just re-layering them while
 * scrolling (28 fps on desktop, 7 fps on phones).
 */

interface Frame {
  src: string; // small 320px copy made for the board
  alt: string; // fallback if the small copy is missing
  projectId: string;
  n: number;
}
interface Placed extends Frame {
  x: number;
  y: number;
  w: number;
  h: number;
  delay: number;
}

// Deterministic pseudo-random so the layout is identical on every visit.
const rand = (i: number) => {
  const x = Math.sin(i * 9301 + 49297) * 233280;
  return x - Math.floor(x);
};

function layout(frames: Frame[], cell: number, cols: number) {
  const placed: Placed[] = [];
  const colH = new Array(cols).fill(0);
  frames.forEach((f, i) => {
    const c = colH.indexOf(Math.min(...colH));
    const ratio = [1.25, 0.8, 1, 1.4, 0.75][Math.floor(rand(i) * 5)];
    const w = cell * (0.62 + rand(i + 7) * 0.22);
    const h = w * ratio;
    const gap = cell * 0.18;
    const x = c * cell + (cell - w) / 2 + (rand(i + 3) - 0.5) * cell * 0.12;
    const y = colH[c] + gap * (0.6 + rand(i + 11));
    colH[c] = y + h;
    placed.push({ ...f, x, y, w, h, delay: 0 });
  });
  const W = cols * cell;
  const H = Math.max(...colH) + cell * 0.2;
  // Entrance order: frames develop from the centre of the tile outwards.
  const order = placed.map((p, i) => [Math.hypot(p.x + p.w / 2 - W / 2, p.y + p.h / 2 - H / 2), i]).sort((a, b) => a[0] - b[0]);
  order.forEach(([, i], k) => (placed[i].delay = k * 0.005));
  return { placed, W, H };
}

type Img = { el: HTMLImageElement; ready: boolean };
const cache = new Map<string, Img>();
function getImg(f: Frame): Img {
  let it = cache.get(f.src);
  if (!it) {
    const el = new Image();
    el.decoding = 'async';
    const entry: Img = { el, ready: false };
    el.onload = () => (el.decode ? el.decode() : Promise.resolve()).catch(() => {}).then(() => (entry.ready = true));
    el.onerror = () => {
      if (el.dataset.f) return;
      el.dataset.f = '1';
      el.src = f.alt;
    };
    el.src = f.src;
    it = entry;
    cache.set(f.src, it);
  }
  return it;
}

const expoOut = (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));

export function LightTable({ onHoverTitle, onFirstDrag }: { onHoverTitle?: (t: string | null) => void; onFirstDrag?: () => void }) {
  const firstDrag = useRef(onFirstDrag);
  const hoverCb = useRef(onHoverTitle);
  useEffect(() => {
    firstDrag.current = onFirstDrag;
    hoverCb.current = onHoverTitle;
  }, [onFirstDrag, onHoverTitle]);
  const { language } = useLanguage();
  const navigate = useNavigate();
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [vw, setVw] = useState(() => window.innerWidth);

  const frames = useMemo<Frame[]>(() => {
    const list: Frame[] = [];
    projects.forEach(p => {
      for (let i = 1; i <= p.imagesCount; i++) {
        const nn = String(i).padStart(2, '0');
        list.push({
          src: `/assets/wall/${p.folderName}-${nn}.webp`,
          alt: `/assets/portfolio/${p.category}/${p.folderName}/thumbs/${nn}.webp`,
          projectId: p.id,
          n: i,
        });
      }
    });
    // Interleave projects so neighbouring frames come from different work.
    return list.sort((a, b) => a.n - b.n || a.projectId.localeCompare(b.projectId));
  }, []);

  const mobile = vw < 768;
  const cols = mobile ? 4 : 6;
  const cell = mobile ? Math.max(150, vw / 2.6) : Math.max(230, vw / 5.2);
  // Repeat the frames until the tile is comfortably taller than the screen.
  const { placed, W, H } = useMemo(() => {
    if (!frames.length) return { placed: [] as Placed[], W: 0, H: 0 };
    const pool: Frame[] = [];
    while (pool.length < cols * 6) pool.push(...frames);
    return layout(pool.slice(0, Math.max(cols * 6, frames.length)), cell, cols);
  }, [frames, cell, cols]);

  useEffect(() => {
    const onResize = () => setVw(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const el = root.current;
    const cv = canvas.current;
    const ctx = cv?.getContext('2d', { alpha: true });
    if (!el || !cv || !ctx || !W || !H) return;
    const reduced = prefersReducedMotion();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let cw = 0;
    let ch = 0;
    const size = () => {
      cw = el.clientWidth;
      ch = el.clientHeight;
      cv.width = Math.round(cw * dpr);
      cv.height = Math.round(ch * dpr);
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(el);

    const css = () => {
      const s = getComputedStyle(document.documentElement);
      return { card: `rgb(${s.getPropertyValue('--card-rgb').trim() || '12 12 12'})`, gold: s.getPropertyValue('--gold-rgb').trim() || '212 175 55' };
    };
    let colors = css();
    // Lenis toggles classes on <html> on every scroll frame: react only to a real theme switch.
    let light = document.documentElement.classList.contains('light');
    const themeObs = new MutationObserver(() => {
      const l = document.documentElement.classList.contains('light');
      if (l !== light) {
        light = l;
        colors = css();
      }
    });
    themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

    let x = -W * 0.25;
    let y = -H * 0.2;
    let tx = x;
    let ty = y;
    let vx = 0;
    let vy = 0;
    let dragging = false;
    let moved = 0;
    let lastX = 0;
    let lastY = 0;
    let mx = 0;
    let my = 0;
    let px = -1e4; // pointer, in canvas pixels
    let py = -1e4;
    let visible = true;
    let started = -1; // entrance start time (s)
    let hovered: Placed | null = null;
    let hoverKey = '';
    const hov = new Map<Placed, number>(); // hover progress per frame, eased
    const drawn: { p: Placed; sx: number; sy: number }[] = [];
    let lastT = performance.now();

    const off = onAppReady(() => {
      started = performance.now() / 1000;
      // A gentle push on arrival shows, without words, that the table moves.
      if (!reduced) vx = -26;
    });
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(el);

    const setHover = (p: Placed | null) => {
      const key = p ? `${p.projectId}` : '';
      hovered = p;
      if (key === hoverKey) return;
      hoverKey = key;
      hoverCb.current?.(p ? p.projectId : null);
      // The custom cursor reads data-cursor on pointerover.
      el.dataset.cursor = p ? 'Open' : 'Drag';
      cv.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }));
    };

    const tick = () => {
      if (!visible || document.hidden) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;
      if (!dragging && !reduced) {
        tx += vx;
        ty += vy;
        vx *= 0.94;
        vy *= 0.94;
        tx -= 0.25; // slow drift
        ty -= 0.12;
      }
      x += (tx + mx - x) * 0.08;
      y += (ty + my - y) * 0.08;
      const ox = ((x % W) + W) % W;
      const oy = ((y % H) + H) % H;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cw, ch);
      drawn.length = 0;
      const t = started < 0 ? -1 : now / 1000 - started;
      let top: (typeof drawn)[number] | null = null;
      for (let cy = 0; cy <= H; cy += H) {
        for (let cx = 0; cx <= W; cx += W) {
          for (const p of placed) {
            const sx = p.x + cx - ox;
            const sy = p.y + cy - oy;
            if (sx > cw || sx + p.w < 0 || sy > ch || sy + p.h < 0) continue;
            const d = { p, sx, sy };
            drawn.push(d);
            if (p === hovered && !dragging) {
              top = d;
              continue;
            }
            drawFrame(d, t, 0);
          }
        }
      }
      // Ease hover in/out; the hovered frame is drawn last, on top.
      for (const [p, v] of hov) {
        const target = p === hovered && !dragging ? 1 : 0;
        const nv = v + (target - v) * Math.min(1, dt * 9);
        if (nv < 0.01 && target === 0) hov.delete(p);
        else hov.set(p, nv);
      }
      if (hovered && !dragging && !hov.has(hovered)) hov.set(hovered, 0);
      if (top) drawFrame(top, t, hov.get(top.p) || 0);
    };

    const drawFrame = ({ p, sx, sy }: { p: Placed; sx: number; sy: number }, t: number, hp: number) => {
      const e = t < 0 ? 0 : reduced ? 1 : expoOut(Math.max(0, (t - p.delay) / 0.8));
      if (e <= 0.001) return;
      const s = (0.7 + 0.3 * e) * (1 + 0.06 * hp);
      const cxp = sx + p.w / 2;
      const cyp = sy + p.h / 2 - 4 * hp;
      ctx.save();
      ctx.globalAlpha = e;
      ctx.translate(cxp, cyp);
      ctx.scale(s, s);
      const hw = p.w / 2;
      const hh = p.h / 2;
      if (hp > 0.01) {
        ctx.shadowColor = `rgba(0,0,0,${0.8 * hp})`;
        ctx.shadowBlur = 50 * hp;
        ctx.shadowOffsetY = 20 * hp;
      }
      ctx.fillStyle = colors.card;
      ctx.fillRect(-hw, -hh, p.w, p.h);
      ctx.shadowColor = 'transparent';
      const im = getImg(p);
      if (im.ready) {
        // object-fit: cover
        const iw = im.el.naturalWidth;
        const ih = im.el.naturalHeight;
        const k = Math.max(p.w / iw, p.h / ih);
        const sw = p.w / k;
        const sh = p.h / k;
        ctx.drawImage(im.el, (iw - sw) / 2, (ih - sh) / 2, sw, sh, -hw, -hh, p.w, p.h);
      }
      if (hp > 0.01) {
        ctx.strokeStyle = `rgba(${colors.gold.split(/\s+/).join(',')},${0.7 * hp})`;
        ctx.lineWidth = 1;
        ctx.strokeRect(-hw + 0.5, -hh + 0.5, p.w - 1, p.h - 1);
        // Tag: "SM-01 · 03"
        const label = `${p.projectId} · ${String(p.n).padStart(2, '0')}`;
        ctx.font = "500 9px Oswald, sans-serif";
        (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '1.8px';
        const tw = ctx.measureText(label).width + 12;
        ctx.globalAlpha = e * hp;
        ctx.fillStyle = 'rgba(0,0,0,.55)';
        ctx.fillRect(-hw + 8, hh - 8 - 17 + 4 * (1 - hp), tw, 17);
        ctx.fillStyle = '#fff';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, -hw + 14, hh - 8 - 8.5 + 4 * (1 - hp));
      }
      ctx.restore();
    };

    const hit = () => {
      for (let i = drawn.length - 1; i >= 0; i--) {
        const d = drawn[i];
        if (px >= d.sx && px <= d.sx + d.p.w && py >= d.sy && py <= d.sy + d.p.h) return d.p;
      }
      return null;
    };
    gsap.ticker.add(tick);

    const down = (e: PointerEvent) => {
      dragging = true;
      moved = 0;
      lastX = e.clientX;
      lastY = e.clientY;
      vx = vy = 0;
      el.classList.add('is-dragging');
    };
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      px = e.clientX - r.left;
      py = e.clientY - r.top;
      if (!reduced && e.pointerType === 'mouse') {
        mx = (px / r.width - 0.5) * -60;
        my = (py / r.height - 0.5) * -40;
      }
      if (e.pointerType === 'mouse') setHover(px >= 0 && py >= 0 && px <= r.width && py <= r.height && !dragging ? hit() : null);
      if (!dragging) return;
      if (moved > 30 && firstDrag.current) {
        firstDrag.current();
        firstDrag.current = undefined;
      }
      const dx = e.clientX - lastX;
      const dy = e.pointerType === 'touch' ? 0 : e.clientY - lastY;
      moved += Math.abs(dx) + Math.abs(dy);
      tx -= dx * 1.15;
      ty -= dy * 1.15;
      vx = -dx * 0.9;
      vy = -dy * 0.9;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const up = () => {
      dragging = false;
      el.classList.remove('is-dragging');
    };
    const leave = () => setHover(null);
    const click = (e: MouseEvent) => {
      if (moved > 6) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      const r = el.getBoundingClientRect();
      px = e.clientX - r.left;
      py = e.clientY - r.top;
      const p = hit();
      if (p) navigate(`/portfolio/${p.projectId}`);
    };

    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerleave', leave);
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    el.addEventListener('click', click, true);
    return () => {
      off();
      io.disconnect();
      ro.disconnect();
      themeObs.disconnect();
      gsap.ticker.remove(tick);
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointerleave', leave);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      el.removeEventListener('click', click, true);
    };
  }, [W, H, placed, navigate]);

  return (
    <div ref={root} className="light-table absolute inset-0 overflow-hidden" data-cursor="Drag" aria-hidden>
      <canvas ref={canvas} className="absolute inset-0 w-full h-full block" />
      <span className="sr-only">{language === 'ar' ? 'معرض أعمال قابل للسحب' : 'Draggable board of work'}</span>
    </div>
  );
}
