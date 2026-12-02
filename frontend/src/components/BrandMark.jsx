import { SOUL_LOGO_URL } from '../assets/logo';

export function BrandMark({ size = 'md' }) {
  const sizeClass =
    size === 'lg'
      ? 'h-12 w-12'
      : size === 'sm'
      ? 'h-7 w-7'
      : 'h-9 w-9';

  return (
    <div
      className={`${sizeClass} shrink-0 rounded-full overflow-hidden ring-1 ring-emerald-500/40 shadow-md`}
    >
      <img
        src={SOUL_LOGO_URL}
        alt="SOUL UNFILTERED logo"
        className="h-full w-full object-cover"
      />
    </div>
  );
}
