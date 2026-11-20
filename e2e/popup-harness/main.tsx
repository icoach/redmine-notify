import { createRoot } from 'react-dom/client';
import '@/src/assets/globals.css';
import { initI18n } from '@/src/shared/i18n';
import { PopupApp } from '@/src/popup/PopupApp';

type HarnessWindow = Window & { __copiedText?: string };

function stubClipboard(): void {
  const harness = window as HarnessWindow;
  const clipboard = navigator.clipboard;
  if (!clipboard) return;
  const original = clipboard.writeText.bind(clipboard);
  clipboard.writeText = async (text: string) => {
    harness.__copiedText = text;
    try {
      await original(text);
    } catch {
      // Harness browsers often lack clipboard permission.
    }
  };
}

async function mount() {
  stubClipboard();
  await initI18n();
  const rootEl = document.getElementById('root');
  if (!rootEl) return;

  createRoot(rootEl).render(<PopupApp />);
}

void mount();
