# Popup harness — Activity threads pre-release checklist

Run:

```bash
pnpm e2e:popup
```

Open http://localhost:5180 — same 400×560 popup frame and `popup-page` styles as the real extension, with demo activity data (no Redmine or extension reload).

Reset session state: hard refresh (clears mark-read / UI overrides in sessionStorage).

## Manual checklist (~5 min)

- [ ] **Thread #19430** (3 events): latest full row, 2 compact older rows with status after name
- [ ] **Collapse badge** on icon bottom-right toggles older rows; collapsed thread has single 1px divider
- [ ] **Single #19388**: no thread badge
- [ ] **Thread #19201**: comment + update; badge shows `1`
- [ ] **Meta order**: name → status → time; time aligned right on main and compact rows
- [ ] **Short time** (`14h ago`) with tooltip on hover (absolute timestamp)
- [ ] **Mark read**: click unread row marks only that entry (blue dot disappears)
- [ ] **Clear all**: header clear marks everything read
- [ ] **Search**: query matching older thread text (e.g. `GSC`) still shows full thread
- [ ] **Show all**: footer appears when threads (grouped) or notifications (ungrouped) exceed Activity list limit (default 30); expand reveals the rest
- [ ] **Actions**: each activity row and My tasks row has Copy + Open icons side by side
- [ ] **Copy to clipboard**: clipboard icon + tooltip; fetches full issue text, writes clipboard, shows checkmark + “Copied #…” toast (Activity and My tasks)

## Fixture data

See [`../fixtures/activity-threads.ts`](../fixtures/activity-threads.ts).
