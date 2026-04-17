export function LogoMark({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 1024 1024"
      aria-hidden="true"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect width="1024" height="1024" rx="230" ry="230" fill="#FF0000" />
      <path
        d="M420 320L420 704L716 512Z"
        fill="#FFFFFF"
        stroke="#FFFFFF"
        strokeWidth="60"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}
