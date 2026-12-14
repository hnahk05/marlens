import { BRAND } from '../theme';

// Logo: kính lúp (lens) + ghim bản đồ; cùng hình với public/favicon.svg
export default function Logo({ size = 34 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="14" fill="rgba(255,255,255,.1)" />
      <circle cx="28" cy="28" r="14" fill="none" stroke="#fff" strokeWidth="5" />
      <path d="M38 38l12 12" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
      <path d="M28 19c-4 0-7 3-7 7 0 5 7 11 7 11s7-6 7-11c0-4-3-7-7-7z" fill={BRAND.accent} />
      <circle cx="28" cy="26" r="2.6" fill={BRAND.navy} />
    </svg>
  );
}
