import { Sparkles } from 'lucide-react';
import { C, FONT } from '../theme';
import { useTypes } from './TypesProvider';

export function YellowHighlight({ children }: { children: React.ReactNode }) {
  return (
    <span className="relative inline-block">
      <span
        className="absolute left-0 right-0 bottom-0"
        style={{ height: '40%', background: C.yellow, opacity: 0.7, zIndex: 0 }}
      />
      <span className="relative" style={{ zIndex: 1 }}>
        {children}
      </span>
    </span>
  );
}

export function TypeBadge({
  type,
  emoji,
  size = 'sm',
}: {
  type: string;
  emoji?: string;
  size?: 'sm' | 'lg';
}) {
  const { cfg: cfgOf } = useTypes();
  const cfg = cfgOf(type);
  const Icon = cfg.icon || Sparkles;
  const glyph = emoji || cfg.emoji || '';
  const dims =
    size === 'lg'
      ? { box: '36px', icon: 18, text: '13px', emoji: '20px' }
      : { box: '26px', icon: 13, text: '11px', emoji: '15px' };
  return (
    <div className="inline-flex items-center gap-1.5">
      <div
        className="flex items-center justify-center shrink-0"
        style={{
          width: dims.box,
          height: dims.box,
          background: cfg.color,
          color: 'white',
          borderRadius: '4px',
        }}
      >
        {glyph ? (
          <span style={{ fontSize: dims.emoji, lineHeight: 1 }}>{glyph}</span>
        ) : (
          <Icon size={dims.icon} strokeWidth={2.25} />
        )}
      </div>
      {size === 'lg' && (
        <span
          style={{
            color: cfg.color,
            fontFamily: FONT.body,
            fontSize: dims.text,
            fontWeight: 700,
          }}
        >
          {cfg.label}
        </span>
      )}
    </div>
  );
}

export function DescriptionText({ text }: { text: string }) {
  if (!text) return null;
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  const parts = text.split(urlRegex);
  return (
    <div
      className="whitespace-pre-wrap break-words"
      style={{
        color: C.inkSoft,
        fontFamily: FONT.body,
        fontSize: '14.5px',
        lineHeight: '1.8',
      }}
    >
      {parts.map((p, i) =>
        /^https?:\/\//.test(p) ? (
          <a
            key={i}
            href={p}
            target="_blank"
            rel="noopener noreferrer"
            className="underline break-all"
            style={{ color: C.navy }}
          >
            {p}
          </a>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </div>
  );
}
