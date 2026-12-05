import React, { useEffect, useState } from 'react';
import {
  Download,
  Globe,
  MoreVertical,
  PlusSquare,
  Share,
  Smartphone,
  Sparkles,
  X
} from 'lucide-react';

interface ShortcutGuideModalProps {
  open: boolean;
  canPromptInstall: boolean;
  onPromptInstall: () => void;
  onClose: () => void;
}

export const ShortcutGuideModal: React.FC<ShortcutGuideModalProps> = ({
  open,
  canPromptInstall,
  onPromptInstall,
  onClose
}) => {
  const [lang, setLang] = useState<'fa' | 'en'>('fa');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const isPersian = lang === 'fa';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isPersian ? 'نحوه افزودن به صفحه اصلی گوشی' : 'Add App Shortcut Guide'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
    >
      <div
        className="liquid-glass relative flex max-h-[86dvh] w-full max-w-lg flex-col overflow-hidden rounded-3xl p-5 text-white shadow-[0_24px_80px_rgba(236,72,153,0.38)] sm:p-6"
        style={{
          background:
            'linear-gradient(145deg, rgba(44, 12, 34, 0.96) 0%, rgba(18, 10, 30, 0.98) 55%, rgba(12, 16, 36, 0.98) 100%)'
        }}
      >
        {/* Header Bar */}
        <div className="mb-4 flex items-center justify-between gap-2 border-b border-white/15 pb-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#ec4899] to-[#38bdf8] shadow-[0_4px_14px_rgba(236,72,153,0.45)]">
              <Smartphone className="h-4.5 w-4.5 text-white" />
            </span>
            <h2
              dir={isPersian ? 'rtl' : 'ltr'}
              style={
                isPersian
                  ? { fontFamily: '"Vazirmatn", "Plus Jakarta Sans", system-ui, sans-serif' }
                  : undefined
              }
              className="truncate text-sm font-bold text-white sm:text-base"
            >
              {isPersian ? 'نصب شورتکات DJ SIMTONY روی گوشی' : 'Add DJ SIMTONY to Home Screen'}
            </h2>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setLang((prev) => (prev === 'fa' ? 'en' : 'fa'))}
              className="liquid-glass-button flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-3 text-xs font-bold text-white touch-manipulation focus-visible:outline-2 focus-visible:outline-[#7dd3fc]"
            >
              <Globe className="h-3.5 w-3.5 text-[#7dd3fc]" />
              <span>{isPersian ? 'English' : 'فارسی'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Shortcut Guide"
              className="liquid-glass-subtle flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-white transition touch-manipulation hover:border-white/40 focus-visible:outline-2 focus-visible:outline-[#7dd3fc]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body Content */}
        <div
          dir={isPersian ? 'rtl' : 'ltr'}
          style={
            isPersian
              ? { fontFamily: '"Vazirmatn", "Plus Jakarta Sans", system-ui, sans-serif' }
              : undefined
          }
          className={`glass-scroll min-h-0 flex-1 space-y-3.5 overflow-y-auto pr-1 text-white touch-pan-y ${
            isPersian ? 'text-right text-sm leading-7' : 'text-left text-sm leading-relaxed'
          }`}
        >
          <p className="rounded-2xl border border-white/15 bg-white/[0.05] p-3.5 text-xs sm:text-sm">
            {isPersian ? (
              <>
                می‌توانید سایت <strong className="text-[#7dd3fc]">DJ SIMTONY</strong> را به صفحه اصلی گوشی خود اضافه کنید تا آیکون آن بین اپلیکیشن‌هایتان قرار بگیرد و همیشه با یک لمس مثل یک اپ مستقل باز شود.
              </>
            ) : (
              <>
                You can add <strong className="text-[#7dd3fc]">DJ SIMTONY</strong> to your phone&apos;s home screen so its icon appears right alongside your apps and launches fullscreen with one tap.
              </>
            )}
          </p>

          {canPromptInstall && (
            <button
              type="button"
              onClick={onPromptInstall}
              className="liquid-glass-button flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-4 py-3 text-xs font-bold text-white touch-manipulation focus-visible:outline-2 focus-visible:outline-[#7dd3fc] sm:text-sm"
            >
              <Download className="h-4 w-4 text-[#7dd3fc]" />
              <span>
                {isPersian
                  ? 'افزودن خودکار به صفحه اصلی (نصب اپ)'
                  : 'Install App Shortcut Now'}
              </span>
            </button>
          )}

          {/* iPhone / iPad Safari Guide */}
          <div className="rounded-2xl border border-[#ec4899]/35 bg-[#ec4899]/10 p-3.5">
            <div className="mb-2 flex items-center gap-2 font-bold text-[#fbcfe8]">
              <Sparkles className="h-4 w-4 text-[#f472b6]" />
              <span>{isPersian ? 'آیفون و آیپد (مرورگر Safari)' : 'iPhone & iPad (Safari)'}</span>
            </div>
            <ol className="space-y-2 text-xs text-white sm:text-[13px]">
              <li className="flex items-start gap-2">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-white/15 font-mono text-[11px] font-bold text-[#7dd3fc]">
                  1
                </span>
                <span>
                  {isPersian ? (
                    <>
                      سایت را در مرورگر <strong className="text-[#7dd3fc]">Safari</strong> باز کنید و روی دکمه اشتراک‌گذاری (<Share className="mx-0.5 inline h-3.5 w-3.5 text-[#7dd3fc]" /> Share) در پایین یا بالای صفحه بزنید.
                    </>
                  ) : (
                    <>
                      Open the site in <strong className="text-[#7dd3fc]">Safari</strong> and tap the Share icon (<Share className="mx-0.5 inline h-3.5 w-3.5 text-[#7dd3fc]" />).
                    </>
                  )}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-white/15 font-mono text-[11px] font-bold text-[#7dd3fc]">
                  2
                </span>
                <span>
                  {isPersian ? (
                    <>
                      صفحه را کمی به پایین اسکرول کرده و گزینه{' '}
                      <strong className="text-[#f472b6]">
                        Add to Home Screen (<PlusSquare className="mx-0.5 inline h-3.5 w-3.5" />)
                      </strong>{' '}
                      را انتخاب کنید و روی <strong className="text-white">Add</strong> بزنید.
                    </>
                  ) : (
                    <>
                      Scroll down, select{' '}
                      <strong className="text-[#f472b6]">
                        Add to Home Screen (<PlusSquare className="mx-0.5 inline h-3.5 w-3.5" />)
                      </strong>
                      , then tap <strong className="text-white">Add</strong>.
                    </>
                  )}
                </span>
              </li>
            </ol>
          </div>

          {/* Android Chrome Guide */}
          <div className="rounded-2xl border border-[#38bdf8]/35 bg-[#38bdf8]/10 p-3.5">
            <div className="mb-2 flex items-center gap-2 font-bold text-[#7dd3fc]">
              <Smartphone className="h-4 w-4 text-[#7dd3fc]" />
              <span>{isPersian ? 'اندروید (مرورگر Chrome)' : 'Android (Chrome)'}</span>
            </div>
            <ol className="space-y-2 text-xs text-white sm:text-[13px]">
              <li className="flex items-start gap-2">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-white/15 font-mono text-[11px] font-bold text-[#f472b6]">
                  1
                </span>
                <span>
                  {isPersian ? (
                    <>
                      در مرورگر <strong className="text-[#7dd3fc]">Chrome</strong> روی دکمه سه‌نقطه (<MoreVertical className="mx-0.5 inline h-3.5 w-3.5 text-[#7dd3fc]" />) در گوشه بالا بزنید.
                    </>
                  ) : (
                    <>
                      In <strong className="text-[#7dd3fc]">Chrome</strong>, tap the three-dot menu (<MoreVertical className="mx-0.5 inline h-3.5 w-3.5 text-[#7dd3fc]" />) in the top corner.
                    </>
                  )}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-white/15 font-mono text-[11px] font-bold text-[#f472b6]">
                  2
                </span>
                <span>
                  {isPersian ? (
                    <>
                      گزینه{' '}
                      <strong className="text-[#f472b6]">Add to Home screen</strong> یا{' '}
                      <strong className="text-[#f472b6]">Install app</strong> را انتخاب و تایید کنید.
                    </>
                  ) : (
                    <>
                      Tap <strong className="text-[#f472b6]">Add to Home screen</strong> or{' '}
                      <strong className="text-[#f472b6]">Install app</strong> and confirm.
                    </>
                  )}
                </span>
              </li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
};
