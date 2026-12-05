import { useCallback, type ImgHTMLAttributes } from 'react';

type Props = ImgHTMLAttributes<HTMLImageElement> & {
  /** Tried once if the main source fails (e.g. a smaller copy that may not exist yet). */
  fallback?: string;
  /** CSS transition; keep "opacity" in it. */
  fade?: string;
};

/**
 * An image that fades in only once it is decoded (no half-painted frames), and
 * recovers by itself: first the fallback source if one is given, then one
 * cache-busted retry without srcset if the network dropped the file.
 */
export function FadeImg({ fallback, fade = 'opacity .6s ease', style, onLoad, onError, ...rest }: Props) {
  const ref = useCallback((el: HTMLImageElement | null) => {
    if (el && el.complete && el.naturalWidth) el.style.opacity = '1';
  }, []);
  return (
    <img
      {...rest}
      ref={ref}
      style={{ opacity: 0, transition: fade, ...style }}
      onLoad={e => {
        const t = e.currentTarget;
        (t.decode ? t.decode() : Promise.resolve()).catch(() => {}).then(() => (t.style.opacity = '1'));
        onLoad?.(e);
      }}
      onError={e => {
        const t = e.currentTarget;
        if (fallback && !t.dataset.f) {
          t.dataset.f = '1';
          t.removeAttribute('srcset');
          t.src = fallback;
        } else if (!t.dataset.r) {
          t.dataset.r = '1';
          t.removeAttribute('srcset');
          t.src = `${t.src.split('?')[0]}?r=${Date.now()}`;
        }
        onError?.(e);
      }}
    />
  );
}
