# Redmine Notify

Chrome extension — multi-workspace Redmine notification center and task inbox.

**Disclaimer:** This is an unofficial, third-party extension created in collaboration with [RedmineX](https://www.redmine-x.com/). It is not affiliated with or maintained by the Redmine project. Product details and updates: [Redmine Notify on RedmineX](https://www.redmine-x.com/redmine-notify-chrome-extension). The UI is inspired by the RedmineX look & feel.

![Redmine Notify popup inbox](public/screen-1.png)

## Features

- Multiple Redmine workspaces (URL + API key)
- Role views: Assigned, Reported, Watched
- Toolbar badge + desktop notifications (when popup is closed)
- Popup inbox with search, sort, and workspace switcher
- Options wizard with live connection test
- Czech and English UI
- Optional permissions — host access is requested per workspace; desktop notifications are requested only when enabled

## Development

```bash
pnpm install
pnpm dev
```

Load unpacked extension from `.output/chrome-mv3-dev` (dev) or `.output/chrome-mv3` (production build).

## Build, test & package

```bash
pnpm test
pnpm lint
pnpm build
pnpm zip
```

Upload the zip from `.output/` to the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole).

## Configuration

1. Open extension options (auto-opens on first install)
2. Add workspace: name, URL, API key
3. Click **Test connection** — Chrome will ask for host access to your Redmine domain
4. Configure roles, filters, poll interval, notifications
5. Save — background polling starts automatically

API key: Redmine → *My account* → *API access key*.

## Privacy

See [PRIVACY.md](./PRIVACY.md) for the privacy policy. Host this file publicly and use that URL in the Chrome Web Store listing (e.g. `https://icoach.github.io/redmine-notify/PRIVACY.md` via GitHub Pages, or the raw GitHub URL).

## License

[MIT](./LICENSE)

## Architecture

- **WXT + React + TypeScript** — popup, options, background service worker
- **`src/shared`** — API client, domain logic, storage, messaging
- **`src/background`** — polling, badge, notifications
- **MV3** — `chrome.alarms` for periodic sync, `optional_host_permissions` for Redmine domains

## Tested against

- Redmine 6.x REST API (`/issues.json`, `/issue_statuses.json`, `/trackers.json`, `/my/account.json`)
