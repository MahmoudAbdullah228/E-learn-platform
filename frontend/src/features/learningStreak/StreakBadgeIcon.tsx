import { LockKeyhole } from 'lucide-react';
import { useId } from 'react';
import { cn } from '@/lib/cn';
import type { StreakMilestone } from './learningStreakApi';

interface StreakBadgeIconProps {
  days: StreakMilestone;
  earned: boolean;
  className?: string;
}

/**
 * Renders a layered achievement medal/shield SVG tailored to each streak milestone.
 */
export function StreakBadgeIcon({ days, earned, className }: StreakBadgeIconProps) {
  const uid = useId();

  return (
    <div className={cn('relative inline-flex size-16 shrink-0 items-center justify-center', className)}>
      <svg
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className={cn(
          'size-16 transition-transform duration-200',
          earned ? 'drop-shadow-[0_4px_10px_rgba(7,25,82,0.14)] group-hover:scale-105' : 'opacity-45 grayscale',
        )}
      >
        {days === 3 && <GettingStartedMedal uid={uid} />}
        {days === 7 && <WarriorShieldMedal uid={uid} />}
        {days === 14 && <UnstoppableCrestMedal uid={uid} />}
        {days === 30 && <CommittedCrownMedal uid={uid} />}
      </svg>

      {!earned && (
        <span
          aria-hidden="true"
          className="absolute -right-0.5 -bottom-0.5 grid size-6 place-items-center rounded-full border-2 border-white bg-slate-200 text-slate-600 shadow-xs"
        >
          <LockKeyhole className="size-3.5" />
        </span>
      )}
    </div>
  );
}

function GettingStartedMedal({ uid }: { uid: string }) {
  const bg = `${uid}-bg`;
  const rim = `${uid}-rim`;
  const leaf = `${uid}-leaf`;

  return (
    <>
      <defs>
        <linearGradient id={bg} x1="12" y1="8" x2="52" y2="56" gradientUnits="userSpaceOnUse">
          <stop stopColor="#34D399" />
          <stop offset="0.55" stopColor="#10B981" />
          <stop offset="1" stopColor="#047857" />
        </linearGradient>
        <linearGradient id={rim} x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop stopColor="#A7F3D0" />
          <stop offset="1" stopColor="#065F46" />
        </linearGradient>
        <linearGradient id={leaf} x1="22" y1="18" x2="42" y2="44" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#D1FAE5" />
        </linearGradient>
      </defs>
      {/* Ribbon tails */}
      <path d="M21 44L17 58L25 54L30 58L29 44H21Z" fill="#059669" />
      <path d="M43 44L47 58L39 54L34 58L35 44H43Z" fill="#047857" />
      {/* Scalloped medallion outer rim */}
      <circle cx="32" cy="29" r="22" fill={`url(#${rim})`} />
      <circle cx="32" cy="29" r="19" fill={`url(#${bg})`} />
      <circle cx="32" cy="29" r="15.5" stroke="#ECFDF5" strokeOpacity="0.45" strokeWidth="1.5" strokeDasharray="3 2.5" />
      {/* Gloss highlight */}
      <path d="M19 20C22.5 14.5 29 12.5 35 13.5" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="2" strokeLinecap="round" />
      {/* Sprout emblem */}
      <path d="M32 41V27" stroke={`url(#${leaf})`} strokeWidth="2.8" strokeLinecap="round" />
      <path
        d="M32 31C32 24.5 26.5 20.5 20.5 21.5C20 27.5 24.5 32 32 31Z"
        fill={`url(#${leaf})`}
      />
      <path
        d="M32 28.5C32 22 37.5 18 43.5 19C44 25 39.5 29.5 32 28.5Z"
        fill="#FFFFFF"
      />
      {/* Sparkles */}
      <circle cx="22" cy="17" r="1.3" fill="#ECFDF5" />
      <circle cx="43" cy="35" r="1.1" fill="#ECFDF5" />
    </>
  );
}

function WarriorShieldMedal({ uid }: { uid: string }) {
  const bg = `${uid}-bg`;
  const rim = `${uid}-rim`;
  const flame = `${uid}-flame`;

  return (
    <>
      <defs>
        <linearGradient id={bg} x1="14" y1="8" x2="50" y2="56" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FB923C" />
          <stop offset="0.55" stopColor="#EA580C" />
          <stop offset="1" stopColor="#9A3412" />
        </linearGradient>
        <linearGradient id={rim} x1="12" y1="6" x2="52" y2="58" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FDE68A" />
          <stop offset="1" stopColor="#C2410C" />
        </linearGradient>
        <linearGradient id={flame} x1="32" y1="15" x2="32" y2="45" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FEF08A" />
          <stop offset="0.6" stopColor="#FDBA74" />
          <stop offset="1" stopColor="#FFFFFF" />
        </linearGradient>
      </defs>
      {/* Shield body */}
      <path
        d="M32 6L52 13.5V29.5C52 42.5 43.2 52.6 32 57.5C20.8 52.6 12 42.5 12 29.5V13.5L32 6Z"
        fill={`url(#${rim})`}
      />
      <path
        d="M32 9.5L49 16V29.5C49 40.6 41.6 49.4 32 53.8C22.4 49.4 15 40.6 15 29.5V16L32 9.5Z"
        fill={`url(#${bg})`}
      />
      <path
        d="M32 13L45.5 18.2V29.5C45.5 38.6 39.6 45.9 32 49.6C24.4 45.9 18.5 38.6 18.5 29.5V18.2L32 13Z"
        stroke="#FFEDD5"
        strokeOpacity="0.4"
        strokeWidth="1.2"
      />
      {/* Outer flame */}
      <path
        d="M33.2 16.5C33.2 16.5 39.5 22.4 39.5 29.2C39.5 31.3 38.7 33.2 37.5 34.7C38.4 33.1 38.2 30.8 36.8 29.3C36.8 29.3 36.3 32.1 34.2 33.2C35.2 29.4 33.4 25.1 29.8 22.8C30.4 25.8 28.4 28.4 26.8 29.9C25.4 31.2 24.5 33 24.5 35C24.5 39.8 28.1 43.2 32.2 43.2C36.9 43.2 40.8 39.3 40.8 34.1C40.8 26.5 33.2 16.5 33.2 16.5Z"
        fill={`url(#${flame})`}
      />
      {/* Inner core */}
      <path
        d="M32.2 31.2C32.2 31.2 35.4 33.8 35.4 36.8C35.4 39 33.9 40.8 32 40.8C30.1 40.8 28.6 39.1 28.6 37C28.6 34.5 32.2 31.2 32.2 31.2Z"
        fill="#FFFBEB"
      />
      {/* Sparks */}
      <circle cx="22.5" cy="23.5" r="1.2" fill="#FEF08A" />
      <circle cx="42" cy="22" r="1" fill="#FEF08A" />
    </>
  );
}

function UnstoppableCrestMedal({ uid }: { uid: string }) {
  const bg = `${uid}-bg`;
  const rim = `${uid}-rim`;
  const bolt = `${uid}-bolt`;

  return (
    <>
      <defs>
        <linearGradient id={bg} x1="12" y1="8" x2="52" y2="56" gradientUnits="userSpaceOnUse">
          <stop stopColor="#A78BFA" />
          <stop offset="0.5" stopColor="#7C3AED" />
          <stop offset="1" stopColor="#4338CA" />
        </linearGradient>
        <linearGradient id={rim} x1="10" y1="6" x2="54" y2="58" gradientUnits="userSpaceOnUse">
          <stop stopColor="#DDD6FE" />
          <stop offset="1" stopColor="#3730A3" />
        </linearGradient>
        <linearGradient id={bolt} x1="25" y1="15" x2="39" y2="48" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FEF08A" />
          <stop offset="1" stopColor="#FACC15" />
        </linearGradient>
      </defs>
      {/* Hexagonal crest */}
      <path
        d="M32 5L54 17.5V46.5L32 59L10 46.5V17.5L32 5Z"
        fill={`url(#${rim})`}
      />
      <path
        d="M32 8.5L50.8 19.3V44.7L32 55.5L13.2 44.7V19.3L32 8.5Z"
        fill={`url(#${bg})`}
      />
      <path
        d="M32 12.5L47.4 21.4V42.6L32 51.5L16.6 42.6V21.4L32 12.5Z"
        stroke="#EDE9FE"
        strokeOpacity="0.4"
        strokeWidth="1.2"
      />
      {/* Subtle energy burst */}
      <circle cx="32" cy="32" r="12" fill="#FFFFFF" fillOpacity="0.12" />
      {/* Lightning bolt */}
      <path
        d="M34.8 16.5L22.5 33.8H31.2L28.8 47.5L41.5 29.8H32.6L34.8 16.5Z"
        fill={`url(#${bolt})`}
        stroke="#FFFFFF"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      {/* Accent stars */}
      <path d="M44 21L45 23L47 24L45 25L44 27L43 25L41 24L43 23L44 21Z" fill="#FEF08A" />
      <circle cx="20" cy="40" r="1.2" fill="#DDD6FE" />
    </>
  );
}

function CommittedCrownMedal({ uid }: { uid: string }) {
  const bg = `${uid}-bg`;
  const rim = `${uid}-rim`;
  const crown = `${uid}-crown`;

  return (
    <>
      <defs>
        <linearGradient id={bg} x1="12" y1="8" x2="52" y2="54" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FDE047" />
          <stop offset="0.55" stopColor="#F59E0B" />
          <stop offset="1" stopColor="#B45309" />
        </linearGradient>
        <linearGradient id={rim} x1="10" y1="6" x2="54" y2="56" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FEF9C3" />
          <stop offset="1" stopColor="#92400E" />
        </linearGradient>
        <linearGradient id={crown} x1="20" y1="20" x2="44" y2="40" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#FEF3C7" />
        </linearGradient>
      </defs>
      {/* Royal ribbon tails */}
      <path d="M20 43L15 58L24 54L29 58L29 44H20Z" fill="#B45309" />
      <path d="M44 43L49 58L40 54L35 58L35 44H44Z" fill="#92400E" />
      {/* Gold rosette/seal */}
      <path
        d="M32 6L36.5 9.6L42.2 8.7L44.6 13.9L50.1 15.6L50 21.4L54.2 25.4L51.5 30.5L53.4 36L48.7 39.4L48.1 45.2L42.4 46.2L39.4 51.1L33.8 49.5L29.2 53L25.4 48.6L19.6 48.7L18.1 43.1L12.7 41L13.7 35.3L9.8 31L13.1 26.2L11.8 20.5L16.9 17.7L18.1 12L23.9 11.7L27.5 7.2L32 6Z"
        fill={`url(#${rim})`}
      />
      <circle cx="32" cy="29.5" r="18" fill={`url(#${bg})`} />
      <circle cx="32" cy="29.5" r="14.8" stroke="#FFFBEB" strokeOpacity="0.6" strokeWidth="1.4" />
      {/* Crown emblem */}
      <path
        d="M20 35.5L18.5 24.5L25.8 29.2L32 21L38.2 29.2L45.5 24.5L44 35.5H20Z"
        fill={`url(#${crown})`}
        stroke="#B45309"
        strokeOpacity="0.35"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      <rect x="20" y="37" width="24" height="3.2" rx="1.6" fill="#FFFFFF" />
      {/* Crown jewels */}
      <circle cx="32" cy="20.5" r="1.7" fill="#088395" />
      <circle cx="18.5" cy="24" r="1.5" fill="#EF4444" />
      <circle cx="45.5" cy="24" r="1.5" fill="#10B981" />
      <circle cx="32" cy="32.5" r="1.5" fill="#F59E0B" />
    </>
  );
}
