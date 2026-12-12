import { useEffect, useState, type ImgHTMLAttributes, type ReactNode } from 'react';
import { ImageOff } from 'lucide-react';

type SafeImageProps = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'onError' | 'onLoad'> & {
  src?: string | null;
  /** Optional backup image if the main one fails to load */
  fallbackSrc?: string;
  /** Custom element shown when no image can be loaded */
  fallback?: ReactNode;
};

/**
 * Image that fades in smoothly, never shows broken-image icons or alt text overflow,
 * and falls back gracefully when the photo cannot be loaded.
 */
export function SafeImage({ src, fallbackSrc, fallback, className = '', alt = '', ...rest }: SafeImageProps) {
  const [currentSrc, setCurrentSrc] = useState(src || fallbackSrc || '');
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setCurrentSrc(src || fallbackSrc || '');
    setLoaded(false);
    setFailed(false);
  }, [src, fallbackSrc]);

  if (!currentSrc || failed) {
    return (
      <>
        {fallback ?? (
          <div className="w-full h-full flex items-center justify-center bg-[#EFF3F0] text-[#9AA59F]">
            <ImageOff className="w-6 h-6" />
          </div>
        )}
      </>
    );
  }

  return (
    <img
      {...rest}
      src={currentSrc}
      alt={alt}
      decoding="async"
      onLoad={() => setLoaded(true)}
      onError={() => {
        if (fallbackSrc && currentSrc !== fallbackSrc) {
          setCurrentSrc(fallbackSrc);
        } else {
          setFailed(true);
        }
      }}
      className={`${className} transition-opacity duration-300 ${loaded ? 'opacity-100' : 'opacity-0'} text-transparent`}
    />
  );
}
