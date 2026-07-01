# Privacy Policy — Redmine Notify

**Last updated:** June 29, 2026

Redmine Notify is a Chrome extension that shows notifications and an inbox for tasks from Redmine workspaces you configure.

## Data we collect

**We do not collect, transmit, or sell your data.** The extension has no backend server operated by the developer.

## Data stored on your device

The extension stores the following locally in your browser (`chrome.storage.local` and `chrome.storage.session`):

- Redmine workspace name, URL, and API key you enter in settings
- Cached issue metadata (ID, subject, status, priority, tracker, timestamps)
- Read/unread state and notification history
- UI preferences (language, active workspace, sort order)

This data stays on your device until you remove it or uninstall the extension.

## Network access

The extension connects **only** to Redmine URLs you configure, using your API key, to:

- Verify your connection
- Fetch issue lists and metadata
- Poll for updates on a schedule you set

No data is sent to third-party analytics, advertising, or developer-owned servers.

## Permissions

| Permission | Why |
|------------|-----|
| `alarms` | Periodic background sync |
| `notifications` | Desktop alerts for issue updates |
| `storage` | Save workspaces and inbox state locally |
| `tabs` | Open issues in Redmine when you click a notification |
| Host access (optional, per workspace) | Call your Redmine instance API |

Host access is requested when you save a workspace, for that Redmine domain only.

## Data deletion

- Remove a workspace in extension settings to stop syncing that instance
- Clear extension data in Chrome: `chrome://extensions` → Redmine Notify → Details → Clear storage
- Uninstalling the extension removes all locally stored data

## Contact

For privacy questions about this extension, open an issue in the project repository or contact the developer listed on the Chrome Web Store listing.

## Trademark

Redmine Notify is an unofficial third-party extension. “Redmine” and “RedmineX” are trademarks of their respective owners. This project is not affiliated with or endorsed by them.

## Changes

We may update this policy. The “Last updated” date at the top will change when we do.
