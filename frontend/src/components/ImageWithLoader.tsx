import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';

// In-memory cache to track images that have successfully loaded or failed
const loadedImagesCache = new Set<string>();
const failedImagesCache = new Set<string>();

interface ImageWithLoaderProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  fallbackTemplate: React.ReactNode;
  containerClassName?: string;
  spinnerClassName?: string;
}

export const ImageWithLoader: React.FC<ImageWithLoaderProps> = ({
  src,
  alt,
  className = '',
  containerClassName = '',
  spinnerClassName = '',
  fallbackTemplate,
  ...props
}) => {
  const isCached = src ? loadedImagesCache.has(src) : false;
  const isFailed = src ? failedImagesCache.has(src) : false;

  const [prevSrc, setPrevSrc] = useState(src);
  const [loading, setLoading] = useState(src ? (!isCached && !isFailed) : false);
  const [error, setError] = useState(!src || isFailed);

  if (src !== prevSrc) {
    const nextCached = src ? loadedImagesCache.has(src) : false;
    const nextFailed = src ? failedImagesCache.has(src) : false;
    
    setPrevSrc(src);
    setLoading(src ? (!nextCached && !nextFailed) : false);
    setError(!src || nextFailed);
  }

  if (!src || error) {
    return <>{fallbackTemplate}</>;
  }

  return (
    <div className={`relative flex items-center justify-center overflow-hidden ${containerClassName}`}>
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-50/80 backdrop-blur-[1px] z-10">
          <Loader2 className={`animate-spin text-primary shrink-0 ${spinnerClassName}`} />
        </div>
      )}
      <img
        src={src}
        alt={alt}
        className={`${className} ${loading ? 'opacity-0' : 'opacity-100 transition-opacity duration-300'}`}
        onLoad={() => {
          if (src) loadedImagesCache.add(src);
          setLoading(false);
        }}
        onError={() => {
          if (src) failedImagesCache.add(src);
          setLoading(false);
          setError(true);
        }}
        {...props}
      />
    </div>
  );
};
