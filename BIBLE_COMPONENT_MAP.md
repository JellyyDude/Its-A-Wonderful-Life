# bible.html — Component Reference Guide

> **Purpose:** This file exists so that when something breaks, you can look up exactly what system is involved, where it lives in the code, and what it depends on — without reading 2,100 lines every time.

---

## Architecture at a Glance

```
bible.html (single file)
│
├── CSS (lines 8–621)          Design system + every visual component
├── HTML (lines 623–851)       Static shell; almost all content is injected by JS
└── JavaScript (lines 853–2098)
    ├── Constants              PRESET_TAGS, SYMBOLS, BANNER_BG, TAB_CFG, SEED_TRUTH
    ├── State                  activeTab, passages, featuredId, editId, …
    ├── API Layer              Talks to Obsidian Local REST API; read/write .md files
    ├── Tab System             Switches between Truth / My Life / Guidance
    ├── Hero                   Featured card shown at the top of the page
    ├── Tag Bar                Filter chips built from card tags
    ├── Card Rendering         Three renderers (one per tab) + shared helpers
    ├── Expand Panel           Inline detail drawer under each card
    ├── Read Mode              Fullscreen immersive overlay for a single card
    ├── Modal                  Add / Edit form (shared across all three tabs)
    ├── Connection Picker      Search + select links between cards
    ├── Settings               Obsidian API key + vault folder UI
    └── Boot                   Startup sequence on page load
```

**Data flows in one direction:**
```
Obsidian vault (.md files)
      ↓  fetchTab()
  dataCache[]  ←→  passages[]
      ↓  render()
    DOM cards
      ↓  user action (edit / save)
  saveEntry() → persistCard() → Obsidian vault
```

---

## 1. Design System (CSS Variables)

**Location:** `:root` block, lines 8–20

| Variable | Value | Used for |
|---|---|---|
| `--bg` | `#faf6ef` | Page background (warm parchment) |
| `--surface` | `#ffffff` | Card and modal backgrounds |
| `--surface2` | `#f5ede0` | Secondary surfaces, inputs, expand panels |
| `--border` | `#ddd0b8` | All borders |
| `--gold` | `#c8921f` | Primary accent — buttons, labels, focus rings |
| `--gold-light` | `#f0d070` | Hero text, lighter accents |
| `--deep` | `#1c2e4a` | Header background, dark headings |
| `--text` | `#2a1a0a` | Primary body text |
| `--text-muted` | `#8a7260` | Secondary/subdued text |
| `--text-dim` | `#6b5c4e` | Tertiary text |
| `--radius` | `16px` | Standard border-radius for cards and modals |

> **If the colours look wrong:** Every colour in the app flows from this block. Change a variable here and it propagates everywhere.

---

## 2. HTML Shell Structure

The HTML is mostly a skeleton. JavaScript writes almost all real content into it.

| Element / ID | What JS puts there |
|---|---|
| `#header-icon`, `#header-title` | Tab symbol + name (updated by `switchTab`) |
| `#add-label` | "Add Passage" / "Add Entry" etc. |
| `#hero-symbol`, `#hero-title` | Tab symbol + name |
| `#hero-verse`, `#hero-ref` | Text + reference of the pinned card |
| `#hero-empty` | Shown when nothing is pinned |
| `#api-error-banner` | Shown when Obsidian is unreachable |
| `#tag-bar` | Filter chips (built by `buildTagBar`) |
| `#grid` | All the cards (built by `render`) |
| `#empty-state` | Shown when there are no cards |
| `#overlay` / `#modal` | Add/Edit form |
| `#settings-overlay` | Obsidian connection form |
| `#read-overlay` / `#read-scroll` | Fullscreen read mode |

---

## 3. JavaScript — Constants

**Location:** lines 853–929

### `PRESET_TAGS` (line 855)
21 predefined theme tags (Faith, Love, Hope, …). Used to build the checkbox picker in the Add/Edit modal. **If you want to add a new theme tag, add it here.**

### `SYMBOLS` (line 862)
20 emoji symbols the user can pick as a card icon. Shown as a radio-button row in the modal. **To add more icons, add emoji to this array.**

### `BANNER_BG` (line 864)
8 gradient strings. Cards that have no photo use these as their banner background. Assigned by `id % 8` so each card gets a consistent colour across page loads.

### `TAB_CFG` (lines 876–910)
The most important constant. One entry per tab (`truth`, `mylife`, `guidance`), each holding:

| Key | Purpose |
|---|---|
| `key` | localStorage key for that tab's card data (legacy; data now lives in Obsidian) |
| `featKey` | localStorage key for the pinned/featured card ID |
| `symbol` | Emoji shown in the header and hero |
| `title` | Tab title |
| `addLabel`, `emptyIcon`, `emptyMsg`, `emptyBtn` | UI strings for empty state |
| `section1` | Section header label inside the modal |
| `textLabel`, `textPlaceholder` | Label/placeholder for the main text field |
| `modalIcon`, `modalAdd`, `modalEdit`, `modalSave` | Modal heading and button strings |

> **If a button says the wrong thing, or the wrong section header appears in the modal, look here first.**

### `SEED_TRUTH` (lines 912–929)
Two sample scripture cards (John 3:16 and Matthew 17:20). Written to Obsidian on the very first run if the `truth` folder is empty. **After the first run this does nothing** — cards already exist in the vault.

---

## 4. JavaScript — State Variables

**Location:** lines 1075–1081 (plus `dataCache` at line 938, `backlinkIndex` at line 1916, `modalConns` at line 1952)

| Variable | Type | What it holds |
|---|---|---|
| `activeTab` | string | `'truth'`, `'mylife'`, or `'guidance'` |
| `passages` | array | The cards currently shown (mirror of `dataCache[activeTab]`) |
| `featuredId` | number \| null | ID of the pinned hero card for the active tab |
| `editId` | number \| null | ID being edited in the modal; `null` for a new card |
| `activeTag` | string | Currently selected tag filter; `'All'` means no filter |
| `expanded` | Set | IDs of cards whose expand panels are open |
| `readCard` | object \| null | The card currently showing in Read Mode |
| `dataCache` | object | `{ truth: [], mylife: [], guidance: [] }` — in-memory copy of all vault cards |
| `backlinkIndex` | object | `{ "tab:id": [{entry, tab}, …] }` — reverse connection lookup, rebuilt each `render()` |
| `modalConns` | array | `[{ id, tab }, …]` — connections selected in the modal picker |

---

## 5. JavaScript — API Layer

**Location:** lines 946–1063

This is the bridge between the app and Obsidian. Every read and write goes through here.

### `api(method, path, body)` — line 948
Core fetch wrapper. Sends requests to `https://127.0.0.1:27124` (the Obsidian Local REST API).
- Attaches the API key from `localStorage` as a `Bearer` token.
- Returns JSON if the response is JSON, raw text otherwise.
- **Throws** on any non-OK response (caught by callers and shown in the error banner).

> **If nothing loads:** The most likely cause is Obsidian not running, or the REST API plugin not enabled. Check the banner message. If the banner says "not reachable", open Obsidian first.

### `slugify(str)` — line 958
Converts a title like `"John 3:16 — The Heart"` into a URL-safe filename slug like `john-3-16-the-heart`. Max 48 characters.

### `cardFilename(tab, card)` — line 962
Returns the `.md` filename for a card:
- **truth** → slug of `title || reference`
- **mylife** → slug of `title`
- **guidance** → slug of `title || source`
Falls back to the numeric `id` if no text is available.

> **⚠️ Critical:** Once a card is saved, its `_filename` is stored on the card object. If a card's title changes after its first save, the old file stays in Obsidian and a new one is created. The old file won't be auto-deleted. This is intentional (safe), but worth knowing.

### `toMarkdown(tab, card)` — line 971
Serialises a card to `.md` format for storage in Obsidian:
```
---
tags: [Faith, Love]
date: 2026-05-22
_data: {"id":1,"reference":"John 3:16", …}   ← entire card as JSON
---

# John 3:16 · NIV        ← human-readable body for Obsidian

*For God so loved the world…*

## Meaning
…
```
> **The `_data` line is how the app re-reads its own cards.** The human-readable body below the frontmatter is purely for reading in Obsidian — it's ignored when the app loads.

### `fromMarkdown(markdown, filename)` — line 1022
Reverse of `toMarkdown`. Extracts the `_data` JSON line from the frontmatter and parses it. If the line is missing or malformed, returns `null` (the card is silently skipped).

> **If a card exists in Obsidian but doesn't appear in the app**, open the `.md` file and check that the `_data:` line is present and valid JSON.

### `buildMarkdownBody(tab, card)` — line 990
Builds the human-readable section of the `.md` file (everything after the frontmatter). Used by `toMarkdown`. Includes headings, verse text, notes pages, photo links, and `[[wikilinks]]` for connections.

### `fetchTab(tab)` — line 1032
1. Calls `GET /vault/{folder}/{tab}/` to list all `.md` files in that subfolder.
2. Fetches each file's content.
3. Parses each with `fromMarkdown`.
4. Stores results in `dataCache[tab]`.

### `fetchAllTabs()` — line 1061
Calls `fetchTab` for all three tabs in parallel (`Promise.all`).

### `persistCard(tab, card)` — line 1048
Writes one card to Obsidian via `PUT /vault/{folder}/{tab}/{filename}`. Assigns `card._filename` if not already set.

### `deleteCard(tab, card)` — line 1055
Deletes the card's `.md` file from Obsidian via `DELETE`.

---

## 6. JavaScript — Tab System

**Location:** lines 1083–1110

### `switchTab(tab)` — line 1085
Called when the user clicks a tab button. Does the following in order:
1. Sets `activeTab`, `featuredId`, `activeTag`; clears `expanded` and `editId`.
2. Updates tab button styles.
3. Updates the header icon/title and the add-button label.
4. Updates the empty state strings.
5. Calls `fetchTab(tab)` to reload data from Obsidian (async).
6. Sets `passages = dataCache[tab]`.
7. Calls `render()` and `loadHero()`.

---

## 7. JavaScript — Hero

**Location:** lines 1112–1151

### `loadHero()` — line 1114
Reads `featuredId` and finds the matching card in `passages`. If found, writes the card's text and reference into `#hero-verse` and `#hero-ref` and hides `#hero-empty`. If not found (or no card pinned), shows `#hero-empty`.

### `pinEntry(id)` — line 1141
Toggles a card as the hero featured card. Saves/removes from `localStorage` under `TAB_CFG[activeTab].featKey`. Then calls `loadHero()` and `render()` (so the pin button updates).

---

## 8. JavaScript — Tag Bar

**Location:** lines 1153–1163

### `buildTagBar()` — line 1155
Collects all unique tags across `passages`, prepends "All", then renders them as `<button class="tag-chip">` elements inside `#tag-bar`. The active tag gets the `.active` class.

### `setTag(t)` — line 1163
Sets `activeTag` and calls `render()`.

---

## 9. JavaScript — Card Rendering

**Location:** lines 1165–1316

### `esc(s)` — line 1167
HTML-encodes a string (replaces `&`, `<`, `>`, `"`, `'`). Used everywhere user data is placed into HTML. **If you see `&amp;` or `&lt;` appearing visibly in the UI, some place is double-encoding.**

### `bannerBg(id)` — line 1171
Returns a CSS gradient string from `BANNER_BG` based on `id % 8`.

### `getCardPages(p)` — line 1173
Normalises older cards that stored `meaning`, `reflection`, and `imageUrl` as flat fields into the newer `pages[]` array format:
- `meaning` → `{ type: 'text', content: meaning }`
- `reflection` → `{ type: 'text', content: reflection }`
- `imageUrl` → `{ type: 'photo', url, caption, layout: 'overlay' }`

> **This is the backwards-compatibility bridge.** Cards created before the pages system was added still render correctly because of this function.

### `cardBanner(p)` — line 1182
Returns the HTML for the coloured banner at the top of each card. If the card has a photo page, uses that image. Otherwise uses a gradient placeholder with the card's symbol.

### `cardLinks(p)` — line 1190
Builds `<a class="ext-link">` HTML for each entry in `p.links[]` that has a URL. Shown in the expand panel.

### `cardFooter(p, hasExpand)` — line 1199
Builds the footer bar with:
- Pin button (★ / ☆)
- Read button → `openReadMode(id)`
- Explore / Close button (only if `hasExpand` is true) → `toggleExpand(id)`
- Edit button → `editEntry(id)`
- Delete button (×) → `delEntry(id)`
- Date label

### `expandPanel(p, sections)` — line 1212
Builds the hidden detail panel below each card. Contains:
- Text and photo pages (from `getCardPages`)
- External links
- Outgoing connections ("Connected To")
- Incoming backlinks ("Referenced By")

The panel has class `expand-panel`; it gains class `open` when visible.

### `renderTruth(p)` — line 1264
Card layout for the **Truth** tab: banner → story title (if set) → verse in italic → reference + translation → tags → expand panel → footer.

### `renderMyLife(p)` — line 1284
Card layout for the **My Life** tab: banner → title → date → entry text → tags → expand panel → footer.

### `renderGuidance(p)` — line 1301
Card layout for the **Guidance** tab: banner → source name → quote in italic → context → tags → expand panel → footer.

---

## 10. JavaScript — Render Orchestration

**Location:** lines 1318–1345

### `render()` — line 1320
The main render function. Called after almost every state change. Does:
1. Reads the search box value.
2. Filters `passages` by `activeTag` and the search query.
3. Calls `buildBacklinkIndex()`.
4. Calls `buildTagBar()`.
5. If the list is empty: shows `#empty-state`, clears `#grid`.
6. Otherwise: picks the right renderer function and writes card HTML into `#grid`.

> **If cards are missing or the grid is blank:** Start here. Add `console.log(list)` just before step 6 to see what the filter is producing.

---

## 11. JavaScript — Expand Panel Toggle

**Location:** lines 1347–1356

### `toggleExpand(id)` — line 1349
Toggles class `open` on `#ep-{id}` and updates the Explore/Close button text. Adds or removes `id` from the `expanded` Set so the state survives a `render()` call.

---

## 12. JavaScript — Read Mode

**Location:** lines 1358–1542

Read Mode is a fullscreen overlay (`#read-overlay`) that presents a single card as a scrollable "story" — large verse text, pages, links, and connections.

### `openReadMode(id)` — line 1360
1. Searches `passages` for the card; falls back to all `dataCache` tabs.
2. Opens `#read-overlay` immediately (shows a ⏳ placeholder).
3. Calls `buildReadHtml(p)` and writes the result.

### `buildReadHtml(p)` — line 1391
Constructs the full read-mode HTML in sections:
1. **Hero block** — symbol, title label, large verse/quote, reference.
2. **Divider** (only if there's extra content).
3. **Text pages** — each rendered through `markdownToHtml`.
4. **Photo pages** — each rendered through `buildReadPhotoHtml`.
5. **External links block** — "✦ Explore Further".
6. **Connections block** — outgoing + incoming backlinks as clickable chips.

### `buildReadPhotoHtml(pg)` — line 1473
Supports three layouts:
- `overlay` — full-width image with caption bar overlaid at the bottom.
- `left` — text panel on the left, image on the right.
- `right` — image on the left, text panel on the right.

### `closeReadMode()` — line 1495
Removes `open` class from `#read-overlay` and clears `readCard`.

### `markdownToHtml(raw)` — line 1500
Converts page text content to HTML. Supports:
- `- item` → `<ul><li>`
- Blank lines / line breaks → `<p>` tags
- Inline formatting via `inlineFormat()`

### `inlineFormat(text)` — line 1517
Handles inline markdown within a line:
- `**text**` → `<strong>`
- `<u>text</u>` → `<u>` (HTML pass-through)
- `[label](url)` → `<a class="read-inline-link">`

> **⚠️ Note on link handling:** Links are extracted *before* HTML-encoding so that `://` characters don't get mangled. They're stored in `linkSlots[]` as placeholder tokens and restored after encoding. This is the tricky part of this function — if links appear broken, this is where to look.

---

## 13a. JavaScript — Page Block Drag & Drop

**Trigger:** `initPageDrag(block)` — called at the end of every `addPageBlock` call.

**How it works:**
- `draggable="true"` is **only set dynamically when the ⠿ handle receives `mousedown`**. This means textareas and inputs inside the block behave normally at all times — you can select text, click, and type without accidentally dragging the block.
- `dragstart` records `_dragSrc` (the block being moved) and dims it.
- `dragover` shows a 3px gold line at the top or bottom of the target block depending on cursor position (above or below the midpoint).
- `dragleave` clears the indicator only when the cursor actually leaves the block (not just moves to a child element like a textarea — this is handled with `e.relatedTarget`).
- `drop` calls `container.insertBefore(_dragSrc, target)` or `insertBefore(_dragSrc, target.nextSibling)` to reorder.
- `dragend` always cleans up: removes `draggable` attribute, dims, and gold indicators.

**If drag doesn't work:** Check the browser console for errors. HTML5 drag-and-drop requires `e.dataTransfer.setData(...)` to be called in `dragstart` (Firefox-specific requirement — already handled). Also confirm Obsidian's SSL cert is trusted (unrelated but a common source of JS errors that block everything).

---

## 13b. JavaScript — Page Block Types Reference

| `type` value | What it does | Key data fields |
|---|---|---|
| `text` | Plain description with formatting toolbar | `content` |
| `photo` | Image with caption and layout choice | `url`, `caption`, `description`, `layout` |
| `htext` | Section block: optional heading + aligned body | `heading`, `content`, `align` |
| `pagebreak` | Variable-height spacer between sections | `size` (`sm`/`md`/`lg`/`xl`) |
| `sticker` | Positioned transparent-PNG cutouts + optional text in a fixed-height frame | `height`, `heading`, `content`, `align`, `items[]` |

### `htext` — Section Block
Created by "+ Section" in the add-field strip. The **heading** is displayed large and serif in read mode. **Alignment** (Left / Center / Right) applies to both heading and body text. Three alignment buttons carry `data-align`; `setBlockAlign(btn)` scopes the toggle to `.page-block-align` (not the whole block — critical when sticker items also use button groups).

### `pagebreak` — Page Break (with size)
Created by "+ Page Break". Shows as a dashed line in the modal. In read mode it renders as a breathing space whose height is controlled by the S / M / L / XL selector:

| Size key | Read-mode height |
|---|---|
| `sm` | 32 px |
| `md` | 72 px (default) |
| `lg` | 120 px |
| `xl` | 180 px |

The `.pb-size-btn` toggle is scoped via `setPbSize(btn)` → `btn.closest('.pb-size-row')`.

### `sticker` — Sticker Frame
Created by "+ Sticker Frame". A `position:relative; overflow:hidden` container that holds:
1. **Height selector** — S (220 px) / M (360 px) / L (500 px) / Full (100 vh). Uses `.pb-size-btn` + `setSfHeight(btn)`.
2. **Optional heading + body text** — same pattern as `htext`; alignment stored in `align`.
3. **Sticker items** — each item is a transparent PNG/WebP (URL or base64 local file) with:
   - **Position** — 9-point grid (tl/tc/tr/ml/mc/mr/bl/bc/br) picked via `.pos-grid` / `setStickerPos(btn)`
   - **Size** — XS=12% / S=22% / M=32% / L=45% / XL=60% of frame width, stored in `.sticker-ctrl-row[data-ctrl="size"]`
   - **Layer** — `behind` (z-index 0) or `above` (z-index 2), stored in `.sticker-ctrl-row[data-ctrl="layer"]`

**Read-mode rendering order:** behind-stickers → text overlay (z-index 1) → above-stickers.

**CSS classes:** `.read-sticker-frame.size-{sm|md|lg|fill}`, `.read-sticker-item.pos-{tl…br}.sz-{xs…xl}.layer-{behind|above}`.

**`addStickerItem(blockEl, data)`** — builds one sticker row in the `.sticker-items-list`. Called from the "+ Add Sticker Image" button and during `addPageBlock()` restore. Uses `data-ctrl` attributes on each `.sticker-ctrl-row` so `collectPages()` can reliably query the active Size and Layer values independently.

**`collectPages()` sticker case** queries:
```js
row.querySelector('.sticker-ctrl-row[data-ctrl="size"]  .sticker-ctrl-btn.active').dataset.val
row.querySelector('.sticker-ctrl-row[data-ctrl="layer"] .sticker-ctrl-btn.active').dataset.val
```

---

## 13. JavaScript — Modal (Add / Edit)

**Location:** lines 1544–1882

The modal is a single `<div id="overlay">` / `<div id="modal">` pair shared across all three tabs. Its content changes based on `activeTab`.

### `updateModalLabels()` — line 1546
Updates the modal heading, section label, text field label/placeholder, and save button text to match the active tab (using `TAB_CFG`). Also sets `data-tab` on `#modal`, which drives CSS rules that show/hide tab-specific fields.

### `buildTagChecks(sel)` — line 1558
Renders `PRESET_TAGS` as checkbox inputs inside `#tag-checks`. Pre-checks any tags in `sel`.

### `buildSymbolRow(sel)` — line 1564
Renders `SYMBOLS` as radio inputs inside `#symbol-row`. Pre-selects `sel` (or the tab's default symbol).

### `addLinkRow(label, url)` — line 1572
Appends a new row to `#link-rows` with label + URL inputs and a remove button.

### `getLinkRows()` — line 1582
Collects all `#link-rows` input values and returns `[{ label, url }, …]`, filtering out rows with no URL.

### Optional Fields (shown/hidden on demand)

The modal has fields that are hidden by default and revealed by clicking chips in the "+ Add" strip.

| `data-opt-key` | Tab | What it is |
|---|---|---|
| `story-title` | truth | Optional narrative title for a passage |
| `translation` | truth | Bible translation selector (NIV, KJV, etc.) |
| `context` | guidance | Where you heard/read the quote |
| `links` | all | External URL rows |

### `showOptField(key)` / `hideOptField(key)` — lines 1591–1607
Adds/removes class `visible` on the matching `.opt-field` element, and marks the trigger chip as `.used` (greyed out) or restores it.

### Page Blocks

Page blocks are dynamically added content sections within a card (text descriptions, photos). They appear inside `#pages-container`.

### `addPageBlock(type, data)` — line 1621
Creates a new page block `<div class="page-block">` and appends it to `#pages-container`.
- **type `'text'`:** Renders a textarea with a mini toolbar (bold, underline, bullet).
- **type `'photo'`:** Renders photo URL input, local file picker, caption input, layout buttons, and optional description textarea.

### `removePageBlock(btn)` — line 1680
Removes the enclosing `.page-block` from the DOM.

### `collectPages()` — line 1685
Walks all `.page-block` elements and returns a `pages[]` array for saving. Filters out empty blocks (no text content / no photo URL).

### `applyFormat(btn, action)` — line 1705
Toolbar formatting for page text blocks. Wraps selected text in `**…**` (bold), `<u>…</u>` (underline), or prepends `- ` (bullet list) at the line start.

### `handlePhotoFile(input)` — line 1725
Reads a local image file using `FileReader` and stores the base64 `data:` URL in the hidden `.photo-local` input. Sets `.photo-url` to empty so the two sources don't conflict.

> **⚠️ Local images are stored as base64 strings inside the card JSON** in the Obsidian `.md` file. These can be large. If the vault file is huge or Obsidian is slow, a local image is likely the cause.

### `setPhotoLayout(btn)` — line 1739
Switches the active layout button and shows/hides the description textarea (only relevant for `left` / `right` layouts).

### `clearModal()` — line 1747
Resets the entire modal to a blank state: clears all inputs, resets optional fields, empties pages and link rows, resets the connection picker.

### `openModal()` — line 1758
Clears the modal, sets it to "add new" mode, builds tag checks and symbol row with defaults, opens the overlay, and focuses the first required field.

### `editEntry(id)` — line 1773
Pre-fills the modal with an existing card's data. Handles both new-format (`pages[]`) and legacy-format (`meaning`, `reflection`, `imageUrl`) cards.

### `saveEntry()` — line 1820
Validates required fields, collects all form values, and either:
- **Edit:** Updates the existing item in `passages` and `dataCache[activeTab]`.
- **New:** Creates a new card with `id: Date.now()` and pushes it.

Then calls `persistCard()` (async, with error handling), closes the modal, and re-renders.

### `delEntry(id)` — line 1884
Confirms deletion, removes from `passages` and `dataCache`, clears pinned state if needed, calls `deleteCard()` async, re-renders.

---

## 14. JavaScript — Cross-Tab Helpers

**Location:** lines 1899–1943

### `getEntryLabel(p, tab)` — line 1901
Returns a short display label for any card:
- truth → `title || reference || 'Passage'`
- mylife → `title || 'Entry'`
- guidance → `source || 'Guidance'`

Used everywhere a card needs a human name (connection chips, read mode, navigation).

### `buildBacklinkIndex()` — line 1918
Iterates all cards in all three tabs and builds a reverse lookup: given a `"tab:id"` key, returns a list of all cards that have a connection *pointing to* that card. Called inside `render()` so it's always fresh.

### `navigateTo(id, tab)` — line 1931
Navigates to a specific card, optionally switching tabs first. Once the card is visible, scrolls it into view and applies a `highlighted` animation (a golden pulse defined in CSS at line 505).

---

## 15. JavaScript — Connection Picker

**Location:** lines 1950–2016

The connection picker lives inside the Add/Edit modal. It lets the user search all cards across all tabs and link them together.

### `initConnPicker(existing)` — line 1954
Resets `modalConns` to `existing` (the card's saved connections), clears the search input and dropdown.

### `searchConns(q)` — line 1961
On each keystroke in `#f-conn-search`: filters all entries across all three tabs. Excludes the card currently being edited and cards already selected. Shows up to 8 results in `#conn-dropdown`.

### `addConn(id, tab)` / `removeConn(id, tab)` — lines 1992–2003
Adds or removes a `{ id, tab }` object from `modalConns`, then re-renders the chips. Uses `onmousedown` (not `onclick`) to fire before the input loses focus — this prevents the dropdown from closing before the click registers.

### `renderConnChips()` — line 2005
Renders the selected connections as gold chips below the search input.

---

## 16. JavaScript — Settings

**Location:** lines 2018–2053

Settings are stored in `localStorage`:
- `obs_api_key` — the Obsidian Local REST API key
- `obs_vault_folder` — the vault subfolder where cards are stored (default: `BibleStudy`)

### `openSettings()` — line 2020
Populates the settings form from localStorage and opens `#settings-overlay`.

### `testConnection()` — line 2031
Makes a `GET /vault/` request with the entered key. Shows a green tick or red error. If the error is a network failure (Obsidian not running), also offers a link to trust the local SSL certificate.

### `saveSettings()` — line 2046
Saves key and folder to localStorage, closes the settings overlay, and calls `boot()` to reload everything with the new credentials.

### `cleanKey(raw)` — line 2029
Strips a leading `Bearer ` prefix in case the user copies the full header value.

---

## 17. JavaScript — Search & Keyboard Shortcuts

**Location:** lines 2055–2072

| Trigger | Action |
|---|---|
| Typing in `#search` | `render()` — live filter |
| `Escape` | Closes modal / read mode / settings (whichever is open) |
| `/` (when not in an input) | Focuses `#search` |
| Click outside `.conn-search-wrap` | Clears the connection dropdown |

---

## 18. JavaScript — Boot

**Location:** lines 2074–2098

### `boot()` — line 2076
Called once on page load (and again after `saveSettings`).

1. If no API key is stored → show error banner, render empty state, stop.
2. Call `fetchAllTabs()` (loads all three tabs from Obsidian).
3. If the `truth` folder is empty → seed it with `SEED_TRUTH` cards.
4. Set `passages = dataCache[activeTab]`, `featuredId = loadFeatured(activeTab)`.
5. Call `render()` and `loadHero()`.

---

## 19. Data Format — Card Object

Cards are plain JavaScript objects. The fields vary by tab.

### All cards (every tab)
| Field | Type | Notes |
|---|---|---|
| `id` | number | `Date.now()` at creation; never changes |
| `date` | string | ISO date string `YYYY-MM-DD` |
| `symbol` | string | Emoji for the card icon / banner |
| `tags` | string[] | Subset of `PRESET_TAGS` |
| `pages` | array | See below |
| `links` | array | `[{ label, url }, …]` external links |
| `connections` | array | `[{ id, tab }, …]` links to other cards |
| `_filename` | string | `.md` filename in Obsidian (not stored in JSON, added at load time) |

### Truth-only fields
| Field | Type | Notes |
|---|---|---|
| `title` | string | Optional story title |
| `reference` | string | e.g. `"John 3:16"` |
| `translation` | string | e.g. `"NIV"` |
| `verse` | string | The scripture text |

### My Life-only fields
| Field | Type | Notes |
|---|---|---|
| `title` | string | Entry title (required) |
| `entry` | string | Main text |

### Guidance-only fields
| Field | Type | Notes |
|---|---|---|
| `source` | string | Person or source name |
| `context` | string | Optional — where you heard/read it |
| `quote` | string | The quote or insight |

### Legacy fields (older cards only — migrated by `getCardPages`)
| Field | Notes |
|---|---|
| `meaning` | Migrated to `pages[0]` as type `text` |
| `reflection` | Migrated to a second `pages` text block |
| `imageUrl` | Migrated to a `pages` photo block |
| `imageCaption` | Goes with `imageUrl` |

### `pages[]` item shapes
```js
// Text page
{ type: 'text', content: 'Your notes here…' }

// Photo page
{ type: 'photo', url: 'https://…', caption: 'Caption', description: 'Side text…', layout: 'overlay' | 'left' | 'right' }
```

---

## 20. Common Failure Points

| Symptom | Likely Cause | Where to look |
|---|---|---|
| Page loads but shows "Configure your Obsidian connection" banner | No API key stored | Open Settings (⚙) and enter the key |
| Cards don't load / spinner forever | Obsidian not running, or REST API plugin off | Check Obsidian is open; check the plugin is enabled |
| Card exists in Obsidian but doesn't appear | `_data:` line missing or invalid JSON in the `.md` file | Open the file in Obsidian; inspect the frontmatter |
| Saving a card silently fails | API key expired / wrong folder path | Settings → Test Connection |
| Card appears with a new duplicate in Obsidian after rename | Title-based filename changed; old file not deleted | Expected behaviour — delete the old `.md` manually in Obsidian |
| Connection chips show wrong label | `getEntryLabel` fell through to default | Check that `title`/`reference`/`source` fields are set |
| Local image makes vault file massive | base64 data stored in `_data` JSON | Use a URL instead of a local file |
| "Explore ▼" button missing | `hasExpand` calculated as `false` | Check that `getCardPages` is returning content, and that connections/links arrays are populated |
| Read Mode shows ⏳ then nothing | JavaScript error in `buildReadHtml` | Open DevTools console → look for the error logged after "Read mode error:" |
| Pinned card not showing in hero after reload | `featuredId` saved to wrong `featKey` in localStorage | Open DevTools → Application → Local Storage → check `sgw_featured` / `ml_featured` / `gd_featured` |

---

## 21. How to Debug in the Browser

1. **Open DevTools:** F12 (or right-click → Inspect)
2. **Console tab:** All API errors and uncaught exceptions appear here.
3. **Network tab:** Shows every request to `127.0.0.1:27124`. If a request is red, click it to see the status code and response body.
4. **Application → Local Storage:** Shows `obs_api_key`, `obs_vault_folder`, and the three `featKey` values. You can edit them directly.
5. **Quick state dump:** In the console, type `dataCache` and press Enter to see all loaded cards.

---

*Last updated: 2026-05-24*
