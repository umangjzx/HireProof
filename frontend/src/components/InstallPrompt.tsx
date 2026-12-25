import { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';

interface InstallEvent extends Event {
  prompt: () => Promise<void>;
}
const HIDE_KEY = 'hireproof_hide_install';

/** Offers to install the app. Chrome and Edge give us a button; iPhones need a short instruction. */
export function InstallPrompt() {
  const [event, setEvent] = useState<InstallEvent | null>(null);
  const [isIphone, setIsIphone] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem(HIDE_KEY)) return;
    } catch {
      return;
    }
    const installed = window.matchMedia('(display-mode: standalone)').matches || 'standalone' in navigator && navigator.standalone === true;
    if (installed) return;
    setIsIphone(/iPhone|iPad|iPod/.test(navigator.userAgent));
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setEvent(e as InstallEvent);
    };
    const onInstalled = () => {
      setEvent(null);
      setIsIphone(false);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (!event && !isIphone) return null;

  const hide = () => {
    setEvent(null);
    setIsIphone(false);
    try {
      localStorage.setItem(HIDE_KEY, '1');
    } catch {
      // fine: it will show again next time
    }
  };

  return (
    <div className="mx-auto flex max-w-5xl items-center gap-3 rounded-2xl border border-indigo-200 bg-white/90 px-4 py-3 text-sm text-slate-700">
      <Download className="h-5 w-5 shrink-0 text-indigo-600" aria-hidden="true" />
      <p className="flex-1">
        {event
          ? 'Install HireProof to check offers from your home screen.'
          : 'To install: tap the Share button in Safari, then Add to Home Screen.'}
      </p>
      {event && (
        <button
          type="button"
          onClick={async () => {
            await event.prompt();
            setEvent(null);
          }}
          className="min-h-11 rounded-xl bg-indigo-600 px-4 font-semibold text-white hover:bg-indigo-700"
        >
          Install
        </button>
      )}
      <button type="button" onClick={hide} aria-label="Hide install message" className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100">
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
