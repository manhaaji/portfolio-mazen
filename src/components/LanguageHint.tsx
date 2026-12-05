import { useEffect, useState } from 'react';
import { Languages, X } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';

/**
 * The site carries its own hand-written Arabic and English, so the browser's
 * automatic translation is switched off (index.html: translate="no" — Chrome
 * rewriting the page under React froze it on a black screen). Instead, a visitor
 * whose browser speaks the other language gets a small offer to switch.
 * Once per visit; it also appears if a browser translates the page anyway.
 */
export function LanguageHint() {
  const { language, setLanguage } = useLanguage();
  const [show, setShow] = useState(false);
  const other = language === 'ar' ? 'en' : 'ar';

  useEffect(() => {
    let seen = false;
    try {
      seen = sessionStorage.getItem('langHint') === '1' || !!localStorage.getItem('language-picked');
    } catch {
      /* private mode */
    }
    const prefersOther = (navigator.languages || [navigator.language]).slice(0, 2).some(l => l?.toLowerCase().startsWith(other));
    const t = !seen && prefersOther ? window.setTimeout(() => setShow(true), 2500) : 0;
    // A browser that translates anyway marks <html> (Chrome: translated-ltr / translated-rtl).
    const html = document.documentElement;
    const obs = new MutationObserver(() => {
      if (/\btranslated-(ltr|rtl)\b/.test(html.className)) setShow(true);
    });
    obs.observe(html, { attributes: true, attributeFilter: ['class'] });
    return () => {
      window.clearTimeout(t);
      obs.disconnect();
    };
  }, [other]);

  if (!show) return null;
  const close = () => {
    setShow(false);
    try {
      sessionStorage.setItem('langHint', '1');
    } catch {
      /* private mode */
    }
  };
  const pick = () => {
    setLanguage(other);
    try {
      localStorage.setItem('language-picked', '1');
    } catch {
      /* private mode */
    }
    close();
  };
  const toAr = other === 'ar';

  return (
    <div
      className="fixed bottom-14 start-4 z-[9000] flex items-center gap-3 ps-3 pe-2 py-2 rounded-full bg-[#0d0d0d]/95 ring-1 ring-[#D4AF37]/40 text-[#f4f1ea] shadow-[0_20px_50px_-15px_rgba(0,0,0,.8)] animate-[toastIn_.6s_cubic-bezier(.16,1,.3,1)]"
      dir={toAr ? 'rtl' : 'ltr'}
      role="status"
      translate="no"
    >
      <Languages size={16} className="text-[#D4AF37] shrink-0" />
      <span className="text-[13px]">{toAr ? 'الموقع متاح بالعربي، ترجمته أدق من الترجمة التلقائية' : 'This site has its own English version'}</span>
      <button onClick={pick} className="h-8 px-3.5 rounded-full bg-[#D4AF37] text-black text-xs font-semibold hover:brightness-110 transition">
        {toAr ? 'اعرضه بالعربي' : 'View in English'}
      </button>
      <button onClick={close} className="w-7 h-7 rounded-full grid place-items-center text-white/50 hover:text-white hover:bg-white/10" aria-label={toAr ? 'اقفل' : 'Close'}>
        <X size={14} />
      </button>
    </div>
  );
}
