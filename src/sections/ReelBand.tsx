import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Play, Volume2 } from 'lucide-react';
import { VideoModal } from '../components/VideoModal';
import { Marquee } from '../components/motion/Primitives';
import { useLanguage } from '../contexts/LanguageContext';
import { prefersReducedMotion } from '../lib/scroll';
import { SITE } from '../data/site';

gsap.registerPlugin(ScrollTrigger);

const WORDS_EN = ['Video Editing', 'Motion Design', 'Brand Identity', 'Showreel 2026'];
const WORDS_AR = ['مونتاج فيديو', 'موشن جرافيك', 'هوية بصرية', 'ريل ٢٠٢٦'];

/**
 * Right under the hero: a giant two-font marquee, then the showreel playing
 * muted and full-bleed. It starts when it scrolls into view, pauses when it
 * leaves, and the button opens the same reel with sound.
 */
export function ReelBand() {
  const { t, language } = useLanguage();
  const isAr = language === 'ar';
  const frame = useRef<HTMLDivElement>(null);
  const vid = useRef<HTMLVideoElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const v = vid.current;
    const box = frame.current;
    if (!v || !box) return;
    const reduced = prefersReducedMotion();
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && !reduced) v.play().catch(() => {});
        else v.pause();
      },
      { threshold: 0.35 },
    );
    io.observe(box);
    // The frame opens up from a letterbox as it reaches the screen.
    let st: ScrollTrigger | undefined;
    if (!reduced) {
      st = ScrollTrigger.create({
        trigger: box,
        start: 'top 90%',
        end: 'top 20%',
        scrub: true,
        animation: gsap.fromTo(box, { clipPath: 'inset(14% 12% 14% 12% round 18px)' }, { clipPath: 'inset(0% 0% 0% 0% round 0px)', ease: 'none' }),
      });
    }
    return () => {
      io.disconnect();
      st?.kill();
    };
  }, []);

  const words = isAr ? WORDS_AR : WORDS_EN;

  return (
    <section id="reel" className="relative bg-background pt-10 sm:pt-16" aria-label="Showreel">
      <div className="reel-marquee">
        <Marquee items={words} />
        <Marquee items={[...words].reverse()} reverse className="marquee-outline" />
      </div>

      <div ref={frame} className="relative mt-10 sm:mt-14 h-[70svh] min-h-[380px] overflow-hidden bg-black">
        <video
          ref={vid}
          src={SITE.showreel}
          muted
          loop
          playsInline
          preload="metadata"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/30 pointer-events-none" />
        <div className="absolute bottom-0 inset-x-0 wrap pb-6 sm:pb-9 flex items-end justify-between gap-4" dir={isAr ? 'rtl' : 'ltr'}>
          <div className="text-white">
            <p className="font-oswald uppercase tracking-[0.3em] text-[11px] text-gold">{isAr ? 'الريل' : 'Showreel'}</p>
            <p className="t-serif text-3xl sm:text-5xl leading-none mt-1">{isAr ? 'شغل بيتحرك' : 'Work in motion'}</p>
          </div>
          <button onClick={() => setOpen(true)} data-cursor="Play" className="btn btn-gold pointer-events-auto">
            <span className="btn-icon">
              <Play size={12} className="fill-current ms-0.5" />
            </span>
            {t('hero.viewShowreel')}
            <Volume2 size={14} className="opacity-70" />
          </button>
        </div>
      </div>

      <VideoModal isOpen={open} onClose={() => setOpen(false)} videoUrl={SITE.showreel} title={t('hero.viewShowreel')} />
    </section>
  );
}
