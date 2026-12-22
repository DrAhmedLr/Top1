import { Platform } from 'react-native';
import { create } from 'zustand';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface PwaInstallState {
  initialized: boolean;
  canPromptNative: boolean;
  isIosSafari: boolean;
  isStandalone: boolean;
  dismissed: boolean;
  init: () => void;
  promptInstall: () => Promise<'accepted' | 'dismissed' | 'ios_guide' | 'manual_guide'>;
  dismiss: () => void;
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const mq = window.matchMedia?.('(display-mode: standalone)')?.matches ?? false;
  const iosStandalone = Boolean((window.navigator as { standalone?: boolean }).standalone);
  return mq || iosStandalone;
}

function detectIosSafari(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIos =
    /iPad|iPhone|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints ?? 0) > 1);
  return isIos && !detectStandalone();
}

export const usePwaInstallStore = create<PwaInstallState>((set, get) => ({
  initialized: false,
  canPromptNative: false,
  isIosSafari: false,
  isStandalone: false,
  dismissed: false,

  init: () => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    if (get().initialized) return;

    const standalone = detectStandalone();
    const ios = detectIosSafari();
    set({ initialized: true, isStandalone: standalone, isIosSafari: ios });

    // Register service worker safely for offline static shell + installability criteria
    if ('serviceWorker' in navigator) {
      try {
        void navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
      } catch {
        // Ignore in restricted browsing modes
      }
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      deferredPrompt = e as BeforeInstallPromptEvent;
      set({ canPromptNative: true });
    };

    const onAppInstalled = () => {
      deferredPrompt = null;
      set({ isStandalone: true, canPromptNative: false });
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
  },

  promptInstall: async () => {
    if (deferredPrompt) {
      const promptEvent = deferredPrompt;
      deferredPrompt = null;
      try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        if (choice.outcome === 'accepted') {
          set({ isStandalone: true, canPromptNative: false });
          return 'accepted';
        }
        set({ canPromptNative: false });
        return 'dismissed';
      } catch {
        set({ canPromptNative: false });
      }
    }
    if (get().isIosSafari) return 'ios_guide';
    return 'manual_guide';
  },

  dismiss: () => set({ dismissed: true }),
}));
