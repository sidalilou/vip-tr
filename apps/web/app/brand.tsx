import Link from "next/link";

export function Brand() {
  return (
    <Link className="brand" href="/" aria-label="VIP Transportation home">
      <svg viewBox="0 0 54 40" aria-hidden="true" fill="currentColor">
        <path d="M0 2h12l15 27L42 2h12L27 39z"/>
        <path d="M17 2h4l6 11 6-11h4L27 21z"/>
      </svg>
      <span>VIP<small>Transportation</small></span>
    </Link>
  );
}

export function Arrow() {
  return (
    <svg width="22" height="16" viewBox="0 0 22 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <path d="M0 8h20m-7-7 7 7-7 7"/>
    </svg>
  );
}
