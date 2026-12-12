import type { ReactNode } from 'react';

interface Props {
  title: ReactNode;
  subtitle?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
  className?: string;
}

export function Modal({ title, subtitle, onClose, children, footer, wide, className }: Props) {
  return (
    <div className="overlay" role="dialog" aria-modal="true">
      <div className={`sheet ${wide ? 'sheet-wide' : ''} ${className ?? ''}`}>
        <div className="sheet-head">
          <div>
            <h2>{title}</h2>
            {subtitle ? <p className="sheet-sub">{subtitle}</p> : null}
          </div>
          <button type="button" className="icon-btn" aria-label="닫기" onClick={onClose}>
            ✕
          </button>
        </div>
        <div className="sheet-body">{children}</div>
        {footer ? <div className="sheet-foot">{footer}</div> : null}
      </div>
    </div>
  );
}
