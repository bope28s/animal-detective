import type { SuspectId } from '../types';

interface Props {
  id: SuspectId;
  color?: string;
  size?: number;
  blur?: boolean;
  className?: string;
}

/** 용의자마다 다른 발자국 모양(흔적 대조용). */
export function Footprint({ id, color = '#5b4632', size = 64, blur = false, className }: Props) {
  const style = {
    width: size,
    height: size,
    filter: blur ? 'blur(3.2px)' : undefined,
    opacity: blur ? 0.72 : 1,
  } as const;
  return (
    <svg viewBox="0 0 120 120" style={style} className={className} aria-hidden="true">
      <g fill={color}>
        {id === 'leo' && (
          <>
            <ellipse cx="30" cy="34" rx="7" ry="13" transform="rotate(-16 30 34)" />
            <ellipse cx="47" cy="26" rx="7" ry="14" transform="rotate(-6 47 26)" />
            <ellipse cx="65" cy="26" rx="7" ry="14" transform="rotate(6 65 26)" />
            <ellipse cx="82" cy="34" rx="7" ry="13" transform="rotate(16 82 34)" />
            <path d="M56 52c14 0 26 12 26 26 0 13-11 22-26 22s-26-9-26-22c0-14 12-26 26-26z" />
          </>
        )}
        {id === 'bruno' && (
          <>
            <circle cx="26" cy="38" r="9" />
            <circle cx="44" cy="25" r="9" />
            <circle cx="64" cy="25" r="9" />
            <circle cx="81" cy="36" r="9" />
            <circle cx="95" cy="52" r="8" />
            <path d="M58 55c16 0 28 13 28 27 0 14-12 24-28 24S30 96 30 82c0-14 12-27 28-27z" />
            <circle cx="45" cy="74" r="5" fill="#fff" fillOpacity=".35" />
            <circle cx="72" cy="72" r="5" fill="#fff" fillOpacity=".35" />
          </>
        )}
        {id === 'ruby' && (
          <>
            <ellipse cx="40" cy="46" rx="12" ry="32" transform="rotate(-8 40 46)" />
            <ellipse cx="82" cy="46" rx="12" ry="32" transform="rotate(8 82 46)" />
            <ellipse cx="46" cy="96" rx="7" ry="9" />
            <ellipse cx="76" cy="96" rx="7" ry="9" />
          </>
        )}
        {id === 'ollie' && (
          <>
            <path d="M34 26c6-6 9 6 8 20-1 10-4 16-8 16s-6-6-6-18c0-9 2-15 6-18z" />
            <path d="M60 22c6-6 9 8 8 24-1 11-4 17-8 17s-7-6-7-19c0-10 3-19 7-22z" />
            <path d="M85 26c6-6 9 6 8 20-1 10-4 16-8 16s-6-6-6-18c0-9 2-15 6-18z" />
            <path d="M42 78c6-2 12-2 18 0M60 92c6-2 12-2 18 0" stroke={color} strokeWidth="6" strokeLinecap="round" fill="none" />
            <path d="M58 74c8 0 14 6 14 14s-6 14-14 14-14-6-14-14 6-14 14-14z" opacity=".55" />
          </>
        )}
        {id === 'mimi' && (
          <>
            <circle cx="34" cy="38" r="10" />
            <circle cx="53" cy="29" r="10" />
            <circle cx="72" cy="30" r="10" />
            <circle cx="90" cy="42" r="9" />
            <ellipse cx="62" cy="80" rx="27" ry="23" />
            <ellipse cx="62" cy="60" rx="14" ry="9" opacity=".45" />
          </>
        )}
      </g>
    </svg>
  );
}
