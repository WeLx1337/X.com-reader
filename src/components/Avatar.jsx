import React, { useEffect, useState } from 'react';

function buildAvatarSrc(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  let normalized = rawUrl.trim();
  if (!normalized) return '';
  if (normalized.startsWith('http://')) {
    normalized = `https://${normalized.slice(7)}`;
  }
  try {
    const parsed = new URL(normalized);
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'pbs.twimg.com' ||
      host === 'abs.twimg.com' ||
      host.endsWith('.twimg.com')
    ) {
      return `/api/image-proxy?url=${encodeURIComponent(parsed.toString())}`;
    }
    return parsed.toString();
  } catch {
    return '';
  }
}

export default function Avatar({ src, name = 'X', className = 'avatar', fallbackIcon = null }) {
  const [stage, setStage] = useState(0);

  useEffect(() => {
    setStage(0);
  }, [src]);

  const candidates = [];
  if (src) {
    const primary = buildAvatarSrc(src);
    if (primary) candidates.push(primary);
    // If a sized variant (_bigger / _200x200 / _400x400) 404s, try _normal
    if (/_(bigger|200x200|400x400)\./i.test(src)) {
      const normalVariant = buildAvatarSrc(
        src.replace(/_(bigger|200x200|400x400)\./i, '_normal.')
      );
      if (normalVariant && !candidates.includes(normalVariant)) {
        candidates.push(normalVariant);
      }
    }
    // Also try direct HTTPS URL as a last image fallback before initial letter
    const directHttps = src.startsWith('http://') ? `https://${src.slice(7)}` : src;
    if (directHttps.startsWith('https://') && !candidates.includes(directHttps)) {
      candidates.push(directHttps);
    }
  }

  const activeSrc = candidates[stage];

  if (!activeSrc) {
    if (fallbackIcon) return fallbackIcon;
    return (
      <div className={className} aria-hidden="true">
        {(name || 'X').slice(0, 1).toUpperCase()}
      </div>
    );
  }

  return (
    <img
      src={activeSrc}
      alt={name}
      className={className}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setStage((s) => s + 1)}
    />
  );
}
