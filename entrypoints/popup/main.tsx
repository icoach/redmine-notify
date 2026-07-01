import { createRoot, type Root } from 'react-dom/client';
import '@/src/assets/globals.css';
import { initI18n } from '@/src/shared/i18n';
import { sendMessage } from '@/src/shared/messaging/protocol';
import { setPopupOpen, touchPopupHeartbeat } from '@/src/shared/storage/popup-session';
import { PopupApp } from '@/src/popup/PopupApp';

const HEARTBEAT_INTERVAL_MS = 10_000;

let popupRoot: Root | null = null;
let mounting = false;
let heartbeatTimer: ReturnType<typeof setInterval> | null = null;

function bindPopupLifecycle() {
  const close = () => {
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
    void setPopupOpen(false);
  };

  window.addEventListener('pagehide', close);
  window.addEventListener('beforeunload', close);
}

async function mount() {
  if (mounting) return;

  const rootEl = document.getElementById('root');
  if (!rootEl) return;

  mounting = true;
  try {
    await setPopupOpen(true);
    bindPopupLifecycle();
    heartbeatTimer = setInterval(() => void touchPopupHeartbeat(), HEARTBEAT_INTERVAL_MS);

    const state = await sendMessage('GET_STATE');
    await initI18n(state.ui.locale);

    document.documentElement.classList.add('popup-page');
    document.body.classList.add('popup-page');

    if (!popupRoot) {
      rootEl.replaceChildren();
      popupRoot = createRoot(rootEl);
    }

    popupRoot.render(<PopupApp />);
  } finally {
    mounting = false;
  }
}

void mount();
