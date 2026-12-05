import React, { useEffect, useState } from 'react';
import { ArrowLeftRight, Calendar, Clock } from 'lucide-react';

type CalendarSystem = 'gregorian' | 'jalali';

interface TehranClockBadgeProps {
  paused?: boolean;
}

export const TehranClockBadge: React.FC<TehranClockBadgeProps> = ({
  paused = false
}) => {
  const [now, setNow] = useState<Date>(() => new Date());
  const [calendar, setCalendar] = useState<CalendarSystem>('gregorian');

  useEffect(() => {
    if (paused) return;
    setNow(new Date());
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [paused]);

  const tehranTimeFull = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Tehran',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  }).format(now);

  const tehranTimeCompact = tehranTimeFull.slice(0, 5);

  const gregorianDateDesktop = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Tehran',
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  }).format(now);

  const gregorianDateMobile = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tehran',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(now);

  const jalaliDateDesktop = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
    timeZone: 'Asia/Tehran',
    weekday: 'short',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  }).format(now);

  const jalaliDateMobile = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
    timeZone: 'Asia/Tehran',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(now);

  const isJalali = calendar === 'jalali';

  return (
    <div
      className={`stage-glass-surface ml-auto flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[9.5px] font-semibold text-white sm:gap-2.5 sm:px-3.5 sm:py-1.5 sm:text-xs ${
        paused ? 'pointer-events-none' : 'pointer-events-auto'
      }`}
    >
      {/* Tehran Live Time */}
      <div
        className="flex items-center gap-1 font-mono tabular-nums text-[#7dd3fc]"
        title="Tehran Time (Asia/Tehran)"
      >
        <Clock className="h-3 w-3 shrink-0 text-[#f472b6] sm:h-3.5 sm:w-3.5" />
        <span className="sm:hidden">{tehranTimeCompact}</span>
        <span className="hidden sm:inline">{tehranTimeFull}</span>
        <span className="hidden text-[9px] font-bold tracking-wider text-white/80 md:inline">
          TEH
        </span>
      </div>

      <span className="text-white/40" aria-hidden="true">
        |
      </span>

      {/* Date Display (Default Gregorian / Toggleable to Jalali شمسی) */}
      <div
        dir={isJalali ? 'rtl' : 'ltr'}
        style={
          isJalali
            ? { fontFamily: '"Vazirmatn", "Plus Jakarta Sans", system-ui, sans-serif' }
            : undefined
        }
        className="flex items-center gap-1 whitespace-nowrap text-white"
      >
        <Calendar className="hidden h-3.5 w-3.5 shrink-0 text-[#7dd3fc] sm:block" />
        <span className="sm:hidden">
          {isJalali ? jalaliDateMobile : gregorianDateMobile}
        </span>
        <span className="hidden sm:inline">
          {isJalali ? jalaliDateDesktop : gregorianDateDesktop}
        </span>
      </div>

      {/* Calendar System Toggle Button (میلادی <-> شمسی) */}
      <button
        type="button"
        onClick={() =>
          setCalendar((prev) => (prev === 'gregorian' ? 'jalali' : 'gregorian'))
        }
        title={isJalali ? 'تغییر تاریخ به میلادی' : 'تغییر تاریخ به شمسی'}
        aria-label={isJalali ? 'Switch date to Gregorian' : 'Switch date to Solar Hijri Shamsi'}
        style={{ fontFamily: '"Vazirmatn", "Plus Jakarta Sans", system-ui, sans-serif' }}
        className="liquid-glass-button flex shrink-0 cursor-pointer items-center gap-0.5 whitespace-nowrap rounded-full px-1.5 py-0.5 text-[9px] font-bold text-white touch-manipulation focus-visible:outline-2 focus-visible:outline-[#7dd3fc] sm:gap-1 sm:px-2.5 sm:text-[11px]"
      >
        <ArrowLeftRight className="hidden h-3 w-3 text-white sm:block" />
        <span>{isJalali ? 'میلادی' : 'شمسی'}</span>
      </button>
    </div>
  );
};
