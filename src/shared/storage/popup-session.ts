const POPUP_OPEN_KEY = 'popupOpen';
const POPUP_HEARTBEAT_KEY = 'popupHeartbeatAt';
const POPUP_TTL_MS = 30_000;

export async function setPopupOpen(open: boolean): Promise<void> {
  if (open) {
    await chrome.storage.session.set({
      [POPUP_OPEN_KEY]: true,
      [POPUP_HEARTBEAT_KEY]: Date.now(),
    });
    return;
  }

  await chrome.storage.session.remove([POPUP_OPEN_KEY, POPUP_HEARTBEAT_KEY]);
}

export async function touchPopupHeartbeat(): Promise<void> {
  await chrome.storage.session.set({
    [POPUP_OPEN_KEY]: true,
    [POPUP_HEARTBEAT_KEY]: Date.now(),
  });
}

export async function isPopupOpen(): Promise<boolean> {
  const data = await chrome.storage.session.get([POPUP_OPEN_KEY, POPUP_HEARTBEAT_KEY]);
  if (data[POPUP_OPEN_KEY] !== true) return false;

  const heartbeat = data[POPUP_HEARTBEAT_KEY] as number | undefined;
  if (!heartbeat || Date.now() - heartbeat > POPUP_TTL_MS) {
    await setPopupOpen(false);
    return false;
  }

  return true;
}

export async function resetPopupSession(): Promise<void> {
  await setPopupOpen(false);
}
