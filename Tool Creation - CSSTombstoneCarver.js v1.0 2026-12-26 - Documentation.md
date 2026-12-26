# CSSTombstoneCarver.js — Functional & UI Requirements Specification

**Version:** 1.0 (2026-12-26) · **Status:** Beta · **Source:** `User:Widgetkid/CSSTombstoneCarver.js`

## 1. Overview & Scope
* **Purpose:** A MediaWiki user script for English Wikipedia that adds highlighting rules for deleted or redirected pages to the user's `common.css` with one click.
* **Target Execution Pages:** Namespaces `0` (article), `1` (talk), `118` (draft) and `119` (draft talk), on all views of those pages (read, edit, history, nonexistent pages, and so on).
* **Users:** Logged-in users only. The script exits silently when logged out or in any other namespace.
* **Target File:** `User:<logged-in user>/common.css`.
* **Dependencies:** `mediawiki.api`, `mediawiki.util`, and jQuery.

---

## 2. Trigger Link
* **Label:** **Carve Tombstone**
* **Placement:** **Actions** section of the **Tools** menu (`p-cactions`), added with `mw.util.addPortletLink()`.
* **ID:** `ca-carve-tombstone`
* **Tooltip:** `Add this page to the GRAVEYARD section of your common.css`
* **Click Behavior:** Saves immediately, with no confirmation or preview. Further clicks are ignored while a save is in progress.

---

## 3. Generated CSS
* **Page Name:** The title of the page being viewed, without its namespace (`wgTitle`).
* **Rule Format:** `a[title="<prefix><name>"] {color: #04D9FF; background: black;}`

| Current namespace   | Prefixes written, in order                          |
| :------------------ | :-------------------------------------------------- |
| Article, Talk       | (none), `Talk:`                                     |
| Draft, Draft talk   | (none), `Talk:`, `Draft:`, `Draft talk:`            |

* **Redirects:** The page being viewed is carved. After following a redirect, that is the target page.
* **Subpages:** The full name is kept (`Talk:Foo/GA1` produces `Foo/GA1`).
* **Escaping:** Backslashes and double quotes are backslash-escaped. Control characters become CSS hex escapes.
* **Duplicates:** Never removed or checked.

---

## 4. Insertion Rules
* **Marker:** A line reading exactly `/* GRAVEYARD */` (case and spacing must match).
* **Marker Present:** New lines go directly below the first matching line, so the newest entries are on top.
* **Marker Missing:** The marker and new lines are added at the top of the file, above all existing content.
* **File Missing:** `common.css` is created with the marker and new lines.
* **Existing Content:** Left unchanged.

---

## 5. Saving
* **Read:** The latest file content and timestamp are fetched through `mw.Api` before each edit.
* **Write:** A single edit using `postWithEditToken()`.
* **Edit Summary:** `Carved tombstone for [[<name>]] using [[User:Widgetkid/CSSTombstoneCarver.js|CSSTombstoneCarver]]`
* **Flags:** Minor edit. `common.css` is always added to the watchlist. The edit fails if the user has been logged out.
* **Conflict Protection:** Uses `basetimestamp` and `starttimestamp`, with `nocreate` for an existing file and `createonly` for a new one.
* **Retry:** On `editconflict` or `articleexists`, the script re-reads the file and tries once more.

---

## 6. Notifications
| Situation      | Message                                                 | Behavior              |
| :------------- | :------------------------------------------------------ | :-------------------- |
| Success        | `Tombstone carved for <name>`                           | Success, auto-hides   |
| Marker created | `Missing GRAVEYARD section created in common.css`       | Shown before success  |
| Failure        | `Tombstone not carved for <name> (error: <code>)`       | Stays until dismissed |

* Both the marker and success messages appear after the save succeeds.

---

## 7. Known Limitations
* Red links to deleted pages have the title `<name> (page does not exist)`, so the generated selectors do not highlight them.
* There is no undo button. Entries are removed by editing `common.css` or using its page history.

---

## 8. Code Structure & Documentation Preferences
* The user is a novice coder, so every section and significant line is explained in plain language.
* The script is organized as: Settings, Run check, Building the lines, Saving, Click handling, Adding the link.
* Commonly changed values (marker, marker pattern, style, script link, namespaces) are grouped at the top. The marker and its search pattern must be changed together.
* The code is wrapped in a private function with `'use strict'`.
