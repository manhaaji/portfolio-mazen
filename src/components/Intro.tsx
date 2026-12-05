import { useEffect, useMemo, useRef } from 'react';
import { projects, projectTexts } from '../data/projects';
import { getLenis } from '../lib/scroll';
import { cineIntro } from '../lib/cineIntro';

/**
 * Opening hook (once per session): "WELCOME TO MY PORTFOLIO".
 * A cinematic canvas sequence — a run of real frames, a wall of the work, then
 * the signature writing itself — drawn by lib/cineIntro on its own fixed canvas.
 * Silent, so it starts at once (no tap-to-start gate).
 * The previous character intro is kept in git history (before 2026-12-05).
 */
export function Intro({ onDone }: { onDone: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const done = useRef(false);

  const frames = useMemo(() => {
    const en = projectTexts('en');
    return projects.slice(0, 60).map(p => ({
      src: `/assets/portfolio/${p.category}/${p.folderName}/thumbs/01.webp`,
      title: (en[p.id]?.title || '').split(' - ')[0],
    }));
  }, []);

  useEffect(() => {
    getLenis()?.stop();
    document.body.style.overflow = 'hidden';
    return () => {
      getLenis()?.start();
      document.body.style.overflow = '';
    };
  }, []);

  useEffect(() => {
    if (!root.current) return;
    const finish = () => {
      if (done.current) return;
      done.current = true;
      onDone();
    };
    let kill: (() => void) | undefined;
    try {
      kill = cineIntro(root.current, frames, null, finish);
    } catch {
      finish();
    }
    // Safety net: the site always appears, even if the intro stalls (it normally ends in ~13 s).
    const guard = window.setTimeout(finish, 20000);
    // Any tap, click or key skips the intro.
    const skip = () => finish();
    window.addEventListener('pointerdown', skip);
    window.addEventListener('keydown', skip);
    return () => {
      window.clearTimeout(guard);
      window.removeEventListener('pointerdown', skip);
      window.removeEventListener('keydown', skip);
      kill?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Transparent and click-through: the intro draws on its own canvas, so this holder can never hide the site.
  return <div ref={root} className="fixed inset-0 z-[10001] pointer-events-none select-none" role="dialog" aria-label="Intro" dir="ltr" />;
}
