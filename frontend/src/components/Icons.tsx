import { useId } from 'react';

/** UI補助アイコン／オリジナルSVGイラスト。色だけに依存しないようラベルと併用する。 */

type IconProps = { className?: string };

const base = {
  width: '1.15em',
  height: '1.15em',
  viewBox: '0 0 24 24',
  fill: 'none' as const,
  'aria-hidden': true as const,
};

export function MicIcon({ className }: IconProps) {
  return (
    <svg className={className} {...base}>
      <rect x="9" y="2" width="6" height="11" rx="3" stroke="currentColor" strokeWidth="2" />
      <path d="M5 11a7 7 0 0 0 14 0" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M12 18v3M8 21h8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function BookIcon({ className }: IconProps) {
  return (
    <svg className={className} {...base}>
      <path
        d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5V5.5z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

export function GearIcon({ className }: IconProps) {
  return (
    <svg className={className} {...base}>
      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="2" />
      <path
        d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.1 5.1l1.6 1.6M17.3 17.3l1.6 1.6M5.1 18.9l1.6-1.6M17.3 6.7l1.6-1.6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function PlayIcon({ className }: IconProps) {
  return (
    <svg className={className} {...base}>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
      <path d="M10 8.5v7l6-3.5-6-3.5z" fill="currentColor" />
    </svg>
  );
}

export function HomeIcon({ className }: IconProps) {
  return (
    <svg className={className} {...base}>
      <path
        d="M4 11.5 12 4l8 7.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-8.5z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ShareIcon({ className }: IconProps) {
  return (
    <svg className={className} {...base}>
      <path
        d="M12 3v10M8 7l4-4 4 4"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M5 13v6a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function RetryIcon({ className }: IconProps) {
  return (
    <svg className={className} {...base}>
      <path
        d="M20 12a8 8 0 1 1-2.2-5.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path d="M20 4v5h-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function CheckIcon({ className }: IconProps) {
  return (
    <svg className={className} {...base}>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
      <path d="M8 12.5l2.5 2.5L16 9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** シンプルなブランドマーク（キャンバス＋丸1つ）。 */
export function BrandMark({ className }: IconProps) {
  return (
    <svg
      className={className}
      width="1.6em"
      height="1.6em"
      viewBox="0 0 48 48"
      aria-hidden="true"
    >
      <rect x="5" y="7" width="38" height="34" rx="8" fill="#fff" stroke="#3979d8" strokeWidth="3" />
      <circle cx="24" cy="24" r="8" fill="#3979d8" />
    </svg>
  );
}

/** Home 用の小さなキービジュアル（マイク→隠したキャンバス）。 */
export function HomeHeroArt({ className }: IconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 360 72"
      role="img"
      aria-label="声で指示して、作品は結果まで隠すイメージ"
    >
      <rect width="360" height="72" rx="12" fill="#eaf1fa" />
      {/* マイク */}
      <g transform="translate(28 14)">
        <rect x="14" y="2" width="16" height="28" rx="8" fill="#3979d8" />
        <path d="M8 22a14 14 0 0 0 28 0" fill="none" stroke="#1b4fa3" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M22 38v10M14 48h16" stroke="#1b4fa3" strokeWidth="2.5" strokeLinecap="round" />
      </g>
      <path d="M88 36h36" stroke="#8b93a1" strokeWidth="2" strokeLinecap="round" strokeDasharray="4 4" />
      {/* お題のミニキャンバス */}
      <g transform="translate(140 12)">
        <rect width="48" height="48" rx="8" fill="#fff" stroke="#8b93a1" strokeWidth="1.5" />
        <circle cx="24" cy="22" r="8" fill="#E5484D" />
        <rect x="12" y="34" width="24" height="8" rx="2" fill="#30A46C" />
      </g>
      <path d="M204 36h36" stroke="#8b93a1" strokeWidth="2" strokeLinecap="round" strokeDasharray="4 4" />
      {/* 隠した作品 */}
      <g transform="translate(256 12)">
        <rect width="48" height="48" rx="8" fill="#dfe5ee" stroke="#8b93a1" strokeWidth="1.5" strokeDasharray="4 3" />
        <text x="24" y="28" textAnchor="middle" fontSize="11" fontFamily="system-ui,sans-serif" fill="#555" fontWeight="700">
          ?
        </text>
      </g>
    </svg>
  );
}

/**
 * Blind 中のプレースホルダ。
 * 作品の実形・座標は出さない（AC-UI-002-01）。マイクは付けない（入力UIと誤解されるため）。
 */
export function BlindPanelArt({ label }: { label: string }) {
  const patId = useId().replace(/:/g, '');
  return (
    <div className="hidden-canvas hidden-canvas-pulse blind-panel" title="プレイ中は作品を隠し、結果で公開します">
      <svg className="blind-panel-art" viewBox="0 0 200 200" aria-hidden="true">
        <defs>
          <pattern
            id={patId}
            width="16"
            height="16"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <rect width="8" height="16" fill="#d9dee6" />
            <rect x="8" width="8" height="16" fill="#e9edf3" />
          </pattern>
        </defs>
        <rect width="200" height="200" fill={`url(#${patId})`} />
      </svg>
      <span className="blind-panel-label">{label}</span>
    </div>
  );
}
