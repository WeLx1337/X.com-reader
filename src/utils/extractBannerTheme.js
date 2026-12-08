export function toDisplayImageUrl(url) {
  if (!url) return '';
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    if (
      parsed.protocol === 'https:' &&
      (host === 'pbs.twimg.com' ||
        host === 'abs.twimg.com' ||
        host.endsWith('.twimg.com'))
    ) {
      return `/api/image-proxy?url=${encodeURIComponent(url)}`;
    }
  } catch {
    // Non-URL or relative path
  }
  return url;
}

function rgbToHsl(r, g, b) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
        break;
    }
    h *= 60;
  }
  return [h, s * 100, l * 100];
}

/**
 * Samples an article banner image and produces a calm, high-contrast
 * Spotify-style ambient theme derived from the banner's colors.
 */
export function extractBannerTheme(imageUrl) {
  return new Promise((resolve) => {
    if (!imageUrl) return resolve(null);

    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      try {
        const size = 48;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return resolve(null);

        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);

        // 12 hue buckets (30 degrees each)
        const buckets = Array.from({ length: 12 }, () => ({
          weight: 0,
          hSum: 0,
          sSum: 0,
          lSum: 0,
          count: 0,
        }));

        let totalR = 0;
        let totalG = 0;
        let totalB = 0;
        let totalCount = 0;

        for (let i = 0; i < data.length; i += 4) {
          const a = data[i + 3];
          if (a < 180) continue;
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];

          totalR += r;
          totalG += g;
          totalB += b;
          totalCount += 1;

          const [h, s, l] = rgbToHsl(r, g, b);
          // Skip extreme near-black / near-white / flat gray pixels
          if (l < 10 || l > 92 || s < 14) continue;

          const bucketIdx = Math.floor(((h % 360) + 360) % 360 / 30) % 12;
          // Prefer rich, mid-tone colors for ambient extraction
          const weight = (s / 100) * (1 - Math.abs(l - 50) / 60) + 0.15;
          const bucket = buckets[bucketIdx];
          bucket.weight += weight;
          bucket.hSum += h * weight;
          bucket.sSum += s * weight;
          bucket.lSum += l * weight;
          bucket.count += 1;
        }

        const sorted = [...buckets]
          .filter((b) => b.count > 0)
          .sort((a, b) => b.weight - a.weight);

        let primaryH = 200;
        let primaryS = 35;
        let accentH = 200;
        let accentS = 68;

        if (sorted.length > 0) {
          const top = sorted[0];
          primaryH = Math.round(top.hSum / top.weight);
          primaryS = Math.min(52, Math.max(22, Math.round(top.sSum / top.weight)));

          // Look for a distinct secondary hue for the glow & accent if strongly present
          const second = sorted.find((b) => {
            const h2 = b.hSum / b.weight;
            const diff = Math.min(Math.abs(h2 - primaryH), 360 - Math.abs(h2 - primaryH));
            return diff >= 35 && b.weight >= top.weight * 0.25;
          });

          if (second) {
            accentH = Math.round(second.hSum / second.weight);
            accentS = Math.min(82, Math.max(52, Math.round(second.sSum / second.weight)));
          } else {
            accentH = (primaryH + 14) % 360;
            accentS = Math.min(82, Math.max(54, primaryS + 26));
          }
        } else if (totalCount > 0) {
          // Monochrome / muted banner fallback
          const [h, s] = rgbToHsl(
            totalR / totalCount,
            totalG / totalCount,
            totalB / totalCount
          );
          primaryH = Math.round(h);
          primaryS = Math.min(24, Math.max(8, Math.round(s)));
          accentH = primaryH;
          accentS = Math.min(45, primaryS + 18);
        }

        const glow2H = (primaryH + 26) % 360;

        resolve({
          swatch: `hsl(${accentH}, ${accentS}%, 64%)`,
          vars: {
            '--bg-base': `hsl(${primaryH}, ${Math.round(primaryS * 0.78)}%, 9%)`,
            '--bg-glow-1': `hsla(${primaryH}, ${Math.min(72, primaryS + 18)}%, 38%, 0.44)`,
            '--bg-glow-2': `hsla(${glow2H}, ${Math.min(64, primaryS + 10)}%, 26%, 0.46)`,
            '--surface': `hsla(${primaryH}, 22%, 96%, 0.058)`,
            '--surface-hover': `hsla(${primaryH}, 22%, 96%, 0.105)`,
            '--surface-strong': `hsla(${primaryH}, ${Math.round(primaryS * 0.75)}%, 11%, 0.87)`,
            '--border': `hsla(${primaryH}, 24%, 95%, 0.11)`,
            '--border-strong': `hsla(${primaryH}, 24%, 95%, 0.21)`,
            '--text-active': `hsl(${primaryH}, 18%, 96%)`,
            '--text-muted': `hsla(${primaryH}, 16%, 91%, 0.68)`,
            '--text-dim': `hsla(${primaryH}, 14%, 89%, 0.35)`,
            '--accent': `hsl(${accentH}, ${accentS}%, 74%)`,
            '--accent-soft': `hsla(${accentH}, ${accentS}%, 74%, 0.18)`,
            '--accent-text': `hsl(${accentH}, 48%, 10%)`,
          },
        });
      } catch {
        resolve(null);
      }
    };

    img.onerror = () => resolve(null);
    img.src = toDisplayImageUrl(imageUrl);
  });
}
