export function CloudSierraLogo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="logo">
      <svg
        width="40"
        height="36"
        viewBox="0 0 48 40"
        fill="none"
        aria-label="CloudSierra"
      >
        <path
          d="M12 31C1 31 1 15 12 15C14 2 33 1 37 14C49 14 49 31 38 31Z"
          fill="#38BDF8"
        />
        <path d="M11 31L24 12L38 31Z" fill="#0B192C" />
        <path d="M19 20L24 12L30 21L24 18Z" fill="white" />
      </svg>
      {!compact && (
        <span>
          Cloud<span className="sky">Sierra</span>
          <small>CLOUD CONSOLE</small>
        </span>
      )}
    </span>
  );
}
