---
title: "I Turned Redmine's Email Noise Into Browser Notifications"
published: true
description: "How and why I built Redmine Notify — a free, open-source Chrome extension that surfaces Redmine issue updates as in-browser notifications instead of email."
tags: redmine, productivity, opensource, webdev
canonical_url: https://github.com/icoach/redmine-notify
cover_image: ""
---

How many unread `[Redmine] Issue #4821 updated` emails are in your inbox right now? Redmine turns every assignment, comment, and status change into mail — and the one update that mattered ends up buried. Email is where Redmine notifications go to be ignored.

So I built [Redmine Notify](https://github.com/icoach/redmine-notify), a free, open-source Chrome extension made in collaboration with [RedmineX](https://www.redmine-x.com/). It watches your workspaces and shows updates where you already work — the browser:

- A toolbar badge with the count of issues needing attention.
- Desktop notifications when the popup is closed.
- A popup inbox to search, sort, and switch between multiple Redmine instances.
- No developer backend, no tracking. Workspace settings and cached state stay in Chrome storage; API requests go only to the Redmine servers you configure, over HTTPS, with your own API key.

## How I built it

The stack is [WXT](https://wxt.dev/) + React + TypeScript, targeting Manifest V3. The build was mostly about respecting the browser's constraints:

- **Polling, not push.** MV3 service workers can't hold a long connection, so a `chrome.alarms` job wakes on your interval and hits the Redmine REST API (`/issues.json`, `/my/account.json`, etc.), then diffs the results against cached state to find what's new.
- **Notifications + badge.** New issues update the toolbar badge count and fire a `chrome.notifications` alert only when the popup isn't open — signal without spam.
- **Least-privilege permissions.** No host access is granted at install. When you add a workspace, the extension requests optional host permission for that one HTTPS origin. Desktop notifications are requested only when enabled.
- **Local-first storage.** Workspaces, API keys, and read/unread state live in `chrome.storage`. The extension has no developer backend; it sends API requests only to your configured Redmine server.
- **Tested + typed.** Domain logic (issue normalizing, unread tracking, URL validation) is pulled out of the UI and covered with Vitest, so the tricky parts don't regress.

Setup takes about a minute: add a workspace, paste your API key (Redmine → *My account* → *API access key*), pick roles and a poll interval, done.

It's MIT-licensed and open to contributions:

- **[github.com/icoach/redmine-notify](https://github.com/icoach/redmine-notify)**
- **[Redmine Notify on RedmineX](https://www.redmine-x.com/redmine-notify-chrome-extension)** — partner page, no affiliate tracking

If your Redmine mail has quietly taken over your inbox, give it a try — and drop a star on the [repo](https://github.com/icoach/redmine-notify) if it saves you a few "wait, when did that change?" moments.
