import { useEffect } from 'react';

// Instagram's embed.js scans the page for `blockquote.instagram-media`
// elements and swaps each one for the real rendered post. The giant HTML
// Instagram hands you is just a loading placeholder — only the permalink
// matters, so we render the minimal blockquote and let the script do the
// rest. Swapping posts is therefore just a different `url`.
declare global {
  interface Window {
    instgrm?: { Embeds: { process: () => void } };
  }
}

const SCRIPT_SRC = 'https://www.instagram.com/embed.js';

function ensureScript(): Promise<void> {
  return new Promise((resolve) => {
    if (window.instgrm) return resolve();
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${SCRIPT_SRC}"]`,
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      return;
    }
    const s = document.createElement('script');
    s.src = SCRIPT_SRC;
    s.async = true;
    s.addEventListener('load', () => resolve(), { once: true });
    document.body.appendChild(s);
  });
}

export function InstagramEmbed({ url }: { url: string }) {
  useEffect(() => {
    if (!url) return;
    let alive = true;
    ensureScript().then(() => {
      if (alive) window.instgrm?.Embeds.process();
    });
    return () => {
      alive = false;
    };
  }, [url]);

  if (!url) return null;
  return (
    <div className="flex justify-center">
      <blockquote
        key={url}
        className="instagram-media"
        data-instgrm-permalink={url}
        data-instgrm-version="14"
        style={{
          background: '#FFF',
          border: 0,
          borderRadius: '3px',
          boxShadow: '0 0 1px 0 rgba(0,0,0,0.5),0 1px 10px 0 rgba(0,0,0,0.15)',
          margin: '1px',
          maxWidth: '540px',
          minWidth: '326px',
          padding: 0,
          width: '100%',
        }}
      />
    </div>
  );
}
