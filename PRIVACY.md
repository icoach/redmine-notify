# Privacy Policy — Redmine Notify

**Last updated:** July 8, 2026

Redmine Notify is a Chrome extension that shows notifications and an inbox for tasks from Redmine workspaces you configure.

## Data collected by the developer

The developer does not collect, sell, share, or receive your data. Redmine Notify has no developer-operated backend server, no analytics, and no advertising trackers.

## Data stored on your device

The extension stores the following locally in your browser (`chrome.storage.local` and `chrome.storage.session`):

- Redmine workspace name, URL, and API key you enter in settings
- Cached issue metadata (ID, subject, status, priority, tracker, timestamps)
- Read/unread state and notification history
- UI preferences (language, active workspace, sort order)

This data stays on your device until you remove it or uninstall the extension.

## Network access and data transmission

The extension transmits data only between your browser and the Redmine HTTPS URLs you configure. Requests include your Redmine API key in the `X-Redmine-API-Key` header so your Redmine server can authenticate the request.

The extension connects to your configured Redmine URLs to:

- Verify your connection
- Fetch issue lists and metadata
- Poll for updates on a schedule you set

No Redmine data or API keys are sent to third-party analytics, advertising networks, or developer-owned servers.

## Permissions

| Permission | Why |
|------------|-----|
| `alarms` | Periodic background sync |
| `storage` | Save workspaces and inbox state locally |
| Host access (optional, HTTPS per workspace) | Call your Redmine instance API |
| `notifications` (optional) | Desktop alerts for issue updates, requested only when notifications are enabled |

Host access is requested when you save a workspace, for that Redmine HTTPS origin only. The extension declares broad optional HTTPS host access because users can configure Redmine on any self-hosted HTTPS domain, but the extension requests access only for the origins you add.

Notification access is optional. If all workspace notifications are disabled, the extension removes the optional notification permission when possible.

## Partnership and promotional disclosure

Redmine Notify is an unofficial, third-party extension created in collaboration with [RedmineX](https://www.redmine-x.com/). The extension may show a clearly labeled promotional link to RedmineX in the popup.

This link opens RedmineX in a new tab. It does not use affiliate parameters, ad tracking, third-party scripts, or user-level tracking.

## Data deletion

- Remove a workspace in extension settings to stop syncing that instance
- Clear extension data in Chrome: `chrome://extensions` → Redmine Notify → Details → Clear storage
- Uninstalling the extension removes all locally stored data

## Contact

For privacy questions about this extension, open an issue in the project repository or contact the developer listed on the Chrome Web Store listing.

## Trademark

Redmine Notify is an unofficial, third-party extension created in collaboration with [RedmineX](https://www.redmine-x.com/). It is not affiliated with or maintained by the Redmine project. “Redmine” is a trademark of its respective owners.

## Changes

We may update this policy. The “Last updated” date at the top will change when we do.
