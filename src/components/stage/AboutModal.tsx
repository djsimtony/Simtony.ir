import React, { useEffect, useState } from 'react';
import { Globe, UserRound, X } from 'lucide-react';

interface AboutModalProps {
  open: boolean;
  onClose: () => void;
}

const ABOUT_EN = {
  title: 'About Me | Samaneh Beikzadeh',
  paragraphs: [
    'I’m Samaneh Beikzadeh, an artist based in Tehran, Iran, whose passion for music has been an inseparable part of her life since childhood.',
    'My love for music began at an early age. Whenever I attended a party or gathering, my attention was always drawn to the DJ and the way they worked with their equipment. I was fascinated by how selecting and blending different tracks could create a unique atmosphere and influence people’s emotions through music.',
    'In 2019, I decided to take this passion seriously and take my first steps toward making it a reality. I purchased my first DJ controller, a Reloop Beatmix 2, and enrolled in DJ classes to begin developing my skills.',
    'One of the first things I did along the way was explore and collect music. Every week, I followed the Top 10 charts across different music genres, discovered new tracks, and saved my favorites on YouTube Music. Over time, I built my own personal music library, which eventually became an important part of my musical identity.',
    'After about a year of practicing, I got the opportunity to perform at several private parties and friendly gatherings, gaining valuable hands-on experience behind the decks.',
    'In 2024, my musical journey entered a new chapter. I started learning Ableton Live, built my own home studio, and began exploring music production, arrangement, and mix creation. This opened up an entirely new world of creativity for me.',
    'From that point on, my ambition went beyond simply playing music. I wanted to develop my own sound, shape my musical identity, and turn my ideas into original creative works.',
    'Finally, in 2026, I released my first official DJ mix, marking an important milestone in a journey that started with a childhood passion and gradually grew into a serious part of my professional life.',
    'For me, music is more than just a collection of sounds. It’s a way to express emotions, create new experiences, and share a world that has always been alive in my imagination.'
  ]
} as const;

const ABOUT_FA = {
  title: 'درباره من | سمانه بیک‌زاده',
  paragraphs: [
    'من سمانه بیک‌زاده هستم، متولد و ساکن تهران؛ هنرمندی که موسیقی از دوران کودکی بخش جدایی‌ناپذیر زندگی‌اش بوده است.',
    'علاقه من به دنیای موسیقی از همان سال‌های کودکی شکل گرفت. در هر مراسم و مهمانی، به‌جای توجه به اتفاقات اطراف، تمام حواسم به دی‌جی و نحوه کار او با دستگاه‌های موسیقی بود. همیشه برایم جذاب بود که چطور می‌توان با انتخاب و ترکیب قطعات مختلف، فضایی متفاوت خلق کرد و احساسات آدم‌ها را از طریق موسیقی تحت تأثیر قرار داد.',
    'در سال ۲۰۱۹ تصمیم گرفتم این علاقه را جدی‌تر دنبال کنم و برای اولین قدم، یک دستگاه Reloop Beatmix 2 تهیه کردم. هم‌زمان در کلاس‌های دی‌جی شرکت کردم و مسیر یادگیری را به‌صورت جدی آغاز کردم.',
    'یکی از اولین عادت‌های من در این مسیر، کشف و جمع‌آوری موسیقی بود. هر هفته Top 10 ژانرهای مختلف موسیقی را دنبال می‌کردم، قطعات مورد علاقه‌ام را از YouTube Music ذخیره می‌کردم و به‌مرور آرشیوی شخصی از موسیقی می‌ساختم؛ آرشیوی که بعدها به بخش مهمی از هویت موسیقایی من تبدیل شد.',
    'پس از حدود یک سال تمرین، فرصت پیدا کردم در چند مهمانی و دورهمی دوستانه اجرا داشته باشم و تجربه عملی بیشتری به دست بیاورم.',
    'در سال ۲۰۲۴، مسیر موسیقی من وارد مرحله تازه‌ای شد. با یادگیری Ableton Live، ساخت استودیوی شخصی‌ام و تمرین در زمینه آهنگسازی و ساخت میکس‌ست، دنیای جدیدی از خلاقیت را کشف کردم.',
    'از آن زمان، هدفم فراتر از اجرای موسیقی بود؛ می‌خواستم صدا و سلیقه موسیقایی خودم را بسازم و ایده‌هایم را به آثار شخصی تبدیل کنم.',
    'سرانجام در سال ۲۰۲۶، اولین میکس‌ست رسمی خودم را منتشر کردم؛ نقطه‌ای مهم در مسیری که از یک علاقه کودکانه شروع شده بود و به بخشی جدی از زندگی حرفه‌ای من تبدیل شد.',
    'برای من، موسیقی فقط مجموعه‌ای از صداها نیست؛ راهی برای بیان احساسات، خلق تجربه‌های تازه و به اشتراک گذاشتن دنیایی است که همیشه در ذهنم جریان داشته است.'
  ]
} as const;

export const AboutModal: React.FC<AboutModalProps> = ({ open, onClose }) => {
  const [lang, setLang] = useState<'en' | 'fa'>('en');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const isPersian = lang === 'fa';
  const content = isPersian ? ABOUT_FA : ABOUT_EN;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={content.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
    >
      <div
        className="liquid-glass relative flex max-h-[86dvh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl p-5 text-white shadow-[0_24px_80px_rgba(236,72,153,0.35)] sm:p-6"
        style={{
          background:
            'linear-gradient(145deg, rgba(44, 12, 34, 0.96) 0%, rgba(18, 10, 30, 0.97) 55%, rgba(12, 14, 34, 0.98) 100%)'
        }}
      >
        {/* Header Bar */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#ec4899] to-[#38bdf8] shadow-[0_4px_14px_rgba(236,72,153,0.45)]">
              <UserRound className="h-4.5 w-4.5 text-white" />
            </span>
            <h2
              dir={isPersian ? 'rtl' : 'ltr'}
              className="truncate font-[family-name:var(--font-display)] text-sm font-bold text-white sm:text-base"
            >
              {content.title}
            </h2>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {/* Language Switcher Button (English / فارسی) */}
            <button
              type="button"
              onClick={() => setLang((prev) => (prev === 'en' ? 'fa' : 'en'))}
              className="liquid-glass-button flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-3 text-xs font-bold text-white touch-manipulation focus-visible:outline-2 focus-visible:outline-[#7dd3fc]"
            >
              <Globe className="h-3.5 w-3.5 text-[#7dd3fc]" />
              <span>{isPersian ? 'English' : 'فارسی'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close About"
              className="liquid-glass-subtle flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-white transition touch-manipulation hover:border-white/40 focus-visible:outline-2 focus-visible:outline-[#7dd3fc]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Biography Text */}
        <div
          dir={isPersian ? 'rtl' : 'ltr'}
          style={
            isPersian
              ? { fontFamily: '"Vazirmatn", "Plus Jakarta Sans", system-ui, sans-serif' }
              : undefined
          }
          className={`glass-scroll min-h-0 flex-1 space-y-3.5 overflow-y-auto pr-1.5 text-white touch-pan-y ${
            isPersian
              ? 'text-right text-sm leading-7 sm:text-[15px] sm:leading-8'
              : 'text-left text-sm leading-relaxed sm:text-[15px]'
          }`}
        >
          {content.paragraphs.map((paragraph, idx) => (
            <p key={idx} className="font-normal text-white">
              {paragraph}
            </p>
          ))}
        </div>
      </div>
    </div>
  );
};
