import Link from "next/link";

export function Brand() {
  return (
    <Link className="brand" href="/" aria-label="Auvrélis home">
      <span className="monogram" aria-hidden="true"/>
      <span>Auvrélis<small>Private journeys</small></span>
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
