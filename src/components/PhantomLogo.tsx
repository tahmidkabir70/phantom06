interface PhantomLogoProps {
  size?: number;
  className?: string;
}

export function PhantomLogo({size = 28, className = ''}: PhantomLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 128 128"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <circle cx="64" cy="64" r="52" stroke="currentColor" strokeOpacity="0.22" strokeWidth="2.5" />
      <path d="M64 16L104 64L64 112L24 64L64 16Z" fill="currentColor" fillOpacity="0.92" />
      <path d="M64 112L104 64H64V112Z" fill="#7c8799" fillOpacity="0.45" />
      <path d="M64 36L86 64L64 92L42 64L64 36Z" fill="var(--bg-canvas)" />
      <path
        d="M50 80L78 48"
        stroke="var(--accent)"
        strokeWidth="5.5"
        strokeLinecap="round"
      />
      <circle cx="64" cy="64" r="4.5" fill="currentColor" />
    </svg>
  );
}
