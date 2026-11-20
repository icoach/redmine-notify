# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.10] - 2026-11-20

### Added
- Copy full issue text to the clipboard from Activity and My tasks (subject, metadata, description, and comments via the Redmine API)
- Toast and checkmark confirmation after a successful copy
- Clipboard and Open action icons with hover tooltips on notifications and task rows

### Changed
- Activity meta row (author, status, time) extends to the right edge of the notification
- Copy and Open mark the notification as read (Open marks read before the tab opens, so it still lands if the popup closes)

### Fixed
- HTML entity decoding covers Latin Extended-A characters used in Czech names (e.g. `&aogonek;` → `ą`)

## [0.1.9] - 2026-08-07

### Added
- Global **Activity list limit** setting (default 30, range 10–100) controlling how many Activity items show before **Show all notifications**

### Changed
- Compact Activity list applies the limit to threads when grouping is on, and to individual notifications when grouping is off
- Existing installs keep their other global settings; the new limit defaults to 30 only when missing

## [0.1.8] - 2026-08-06

### Added
- Per-workspace **Skip my own changes** notification setting (enabled by default)
- Skips Activity items and desktop alerts for comments and updates made by the API key user

## [0.1.7] - 2026-08-04

### Added
- Workspace options to group Activity by issue and collapse older thread entries
- OS-aware hints when desktop notification permission is blocked

### Changed
- Workspace enable toggle renamed to **Disable workspace** (off by default) and moved next to Test connection
- Desktop notifications use the shared helper (same path as the test button); still suppressed while the popup is open
- Comment desktop notifications include the issue subject in the title

### Fixed
- Desktop notification permission checks stay consistent with the test notification flow
- HTML entities in notification text are decoded in the service worker (e.g. `&eacute;` → `é`)

## [0.1.6] - 2026-07-29

### Added
- Test desktop notification button in global settings
- Stronger notification permission handling and OS guidance

### Changed
- Extension icons refreshed

## [0.1.5] - 2026-07-28

### Added
- Activity threads in the popup: multiple updates on the same issue collapse into one row with expandable older entries
- Status badge colors mapped per workspace via Redmine `issue_statuses` API (`statusId` → tone), with auto-assign on connect
- Options section **Status colors** to override tone per status and reset to auto
- Popup E2E harness (`pnpm e2e:popup`) with fixture data for manual pre-release testing

### Changed
- Activity row meta order: author → status → time; compact relative times with absolute tooltip
- Status styling uses stable CSS tone classes instead of Tailwind literals generated from status names

### Fixed
- Status badges could render uncolored when Tailwind did not emit dynamic utility classes
- Background poll no longer fetches issue statuses on every cycle when followed-issue stubs use placeholder `statusId` 0
- Poll backfill of status tones patches only `statusTones` on the latest stored instance, avoiding overwrite of concurrent settings saves

## [0.1.4] - 2026-07-24

### Changed
- Popup shows more notifications by default (compact limit raised to 30)
- Smaller “Show all notifications” bar so more of the list is visible
- Status badges truncate cleanly in the activity and task lists

### Fixed
- Watched issues stay tracked when they temporarily leave the poll list due to status filters (e.g. closed → reopened), so comments are no longer missed
- Activity is detected when a previously seen issue re-enters Assigned or Watched after a cache gap, instead of silently bootstrapping the journal watermark
- Watched followed issues are no longer dropped from tracking when their current status falls outside workspace filters

## [0.1.3] - 2026-07-22

### Added
- Separate controls for popup task tabs and notification sources (Assigned / Watched)
- Tracking of issues that leave Assigned or Watched lists so later comments still notify
- Optional `notifications` permission — requested only when desktop alerts are enabled
- Clearer settings copy for roles, filters, and desktop notifications (EN/CS)
- Options UI harness for local manual testing

### Changed
- Desktop notifications and Activity feed follow notification sources, independent of visible tabs
- Privacy policy updated for optional permissions and RedmineX partnership disclosure
- Role tab label “Assigned” clarified as “My tasks”

### Fixed
- Host / notification permission errors surface clearer messages in settings
- Notification permission is dropped when all workspace desktop alerts are disabled

## [0.1.2] - 2026-07-08

### Changed
- Chrome Web Store package refresh (privacy wording and listing assets)

## [0.1.1] - 2026-07-03

### Added
- MIT license, package metadata, and store screenshots for open-source publish
- HTTPS-only workspace URLs with tighter host permission handling

### Changed
- Popup “My tasks” inbox UX and RedmineX collaboration wording in docs

### Fixed
- Comment activity detection and display in the notifications list

## [0.1.0] - 2026-07-01

### Added
- Initial release: multi-workspace Redmine inbox, polling, badge, and desktop notifications
- Role views (Assigned, Reported, Watched), search/sort, Czech and English UI
- Options wizard with live connection test
