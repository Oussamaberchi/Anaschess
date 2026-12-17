'use client';

import React, { useEffect, useState } from 'react';

export interface IllustratedAssetProps {
  /** Static artwork path under public/images/ (e.g. "/images/characters/coach.webp") */
  src: string;
  /** Accessible Arabic alt text */
  alt: string;
  /** Crisp vector SVG fallback rendered seamlessly whenever static artwork is not yet uploaded */
  fallbackSvg: React.ReactNode;
  /** Wrapper container classes */
  className?: string;
  /** Optional classes applied to the loaded <img> element */
  imgClassName?: string;
  /** Optional data-testid attribute */
  testId?: string;
}

// Module-level probe cache so missing files are only checked once per browser session,
// while dropped-in .webp/.png artwork loads immediately on fresh page loads.
const resolvedSrcCache = new Map<string, string | null>();
const inflightProbes = new Map<string, Promise<string | null>>();

function probeImageUrl(url: string): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') {
      resolve(false);
      return;
    }
    const img = new window.Image();
    img.referrerPolicy = 'no-referrer';
    img.onload = () => {
      resolve(img.naturalWidth > 0 && img.naturalHeight > 0);
    };
    img.onerror = () => {
      resolve(false);
    };
    img.src = url;
  });
}

async function resolveArtworkSrc(primarySrc: string): Promise<string | null> {
  if (resolvedSrcCache.has(primarySrc)) {
    return resolvedSrcCache.get(primarySrc) ?? null;
  }
  const existing = inflightProbes.get(primarySrc);
  if (existing) return existing;

  const probePromise = (async () => {
    const candidates = [primarySrc];
    if (/\.webp$/i.test(primarySrc)) {
      candidates.push(primarySrc.replace(/\.webp$/i, '.png'));
    } else if (/\.png$/i.test(primarySrc)) {
      candidates.push(primarySrc.replace(/\.png$/i, '.webp'));
    }

    for (const candidate of candidates) {
      const ok = await probeImageUrl(candidate);
      if (ok) {
        resolvedSrcCache.set(primarySrc, candidate);
        inflightProbes.delete(primarySrc);
        return candidate;
      }
    }

    resolvedSrcCache.set(primarySrc, null);
    inflightProbes.delete(primarySrc);
    return null;
  })();

  inflightProbes.set(primarySrc, probePromise);
  return probePromise;
}

/**
 * Future-proof static illustration slot ready for Nano Banana 3 (.webp / .png) artwork.
 * Renders the crisp vector SVG fallback immediately and swaps smoothly to the high-res
 * static image only after confirming it loads cleanly — guaranteeing ZERO broken image icons.
 */
export const IllustratedAsset: React.FC<IllustratedAssetProps> = ({
  src,
  alt,
  fallbackSvg,
  className = '',
  imgClassName = 'w-full h-full object-cover',
  testId,
}) => {
  const [probeState, setProbeState] = useState<{ src: string; resolved: string | null }>(() => ({
    src,
    resolved: resolvedSrcCache.get(src) ?? null,
  }));

  useEffect(() => {
    let active = true;
    const cached = resolvedSrcCache.get(src);
    if (cached !== undefined) {
      return () => {
        active = false;
      };
    }

    void resolveArtworkSrc(src).then((resolved) => {
      if (active) {
        setProbeState({ src, resolved });
      }
    });

    return () => {
      active = false;
    };
  }, [src]);

  const cachedNow = resolvedSrcCache.get(src);
  const loadedSrc =
    cachedNow !== undefined ? cachedNow : probeState.src === src ? probeState.resolved : null;

  return (
    <div
      data-testid={testId}
      data-asset-src={src}
      data-asset-mode={loadedSrc ? 'image' : 'svg'}
      className={`relative overflow-hidden ${className}`}
    >
      {loadedSrc ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={loadedSrc}
          alt={alt}
          referrerPolicy="no-referrer"
          decoding="async"
          onError={() => {
            resolvedSrcCache.set(src, null);
            setProbeState({ src, resolved: null });
          }}
          className={imgClassName}
        />
      ) : (
        <div
          role="img"
          aria-label={alt}
          className="w-full h-full flex items-center justify-center"
        >
          {fallbackSvg}
        </div>
      )}
    </div>
  );
};
