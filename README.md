# Royal Road HUD Reader (Unofficial)

An **unofficial, client-side Chrome / Edge (Manifest V3) browser extension** that applies a dark, LitRPG-inspired HUD reader theme over Royal Road chapter, fiction overview, and library pages (`follows`, `favorites`, and `readlater`).

> **Disclaimer:** This project is an independent, unofficial UI customization tool and is **not affiliated with, endorsed by, or sponsored by Royal Road**. It runs strictly in your local browser when you visit `royalroad.com`, stores settings locally in `chrome.storage.local`, and does not redistribute content or export external data.

## Screenshots

### Before & After — Fiction Overview
![Before and After Fiction Overview](screenshots/compare-fiction.png)

### Before & After — Chapter Reader
![Before and After Chapter Reader](screenshots/compare-chapter.png)

### Before & After — Follows & Reading List
![Before and After Follows and Reading List](screenshots/compare-follows.png)

### Fiction Overview (Hero, Stats, Warnings & Action States)
![Fiction Overview](screenshots/fiction-overview.png)

### Chapters, Others Also Liked Carousel & Reviews Dropdown
![Chapters and Recommendations](screenshots/fiction-chapters-and-recos.png)

### Follows & Reading List
![Follows and Reading List](screenshots/follows.png)

### Plan to Read
![Plan to Read](screenshots/plan-to-read.png)

### Chapter Reader
![Chapter Reader](screenshots/reader.png)

### Settings Drawer & Extension Popup
<table>
  <tr>
    <td><img src="screenshots/settings.png" alt="Settings Dropdown" width="320" /></td>
    <td><img src="screenshots/popup.png" alt="Extension Popup" width="320" /></td>
  </tr>
</table>

## Features

### Chapter Reader
- **Dark-by-default reading surface** with an early-hide stylesheet (`styles/rr-early.css` + `src/early-hide.js`) to prevent white/legacy theme flashes on navigation.
- **Preserves LitRPG / system box colors:** Custom background and text color selectors (`src/color-engine.js`) only recolor achromatic/default text and backgrounds, leaving intentionally colored skills, system notifications, and status tables intact while guarding contrast.
- **Collapsible Settings drawer** with custom **Profile Slots** (`Default Dark`, `OLED Night`, `System Gold`, `exrta dim`, plus creating, renaming, saving, and deleting custom slots), width slider, font family/size controls, and live syncing across the extension popup.
- **Author Notes, Links & Reading Progress:** Author notes render as dropdowns (open by default, auto-collapsing after 2 seconds) with classic underlined blue hyperlinks; header shows estimated reading time, word count, and **chapters left**; supports Royal Road's native **Set Progress** banner when jumping ahead.

### Fiction Overview
- **Metadata, Rating & Warnings:** Displays cover art, **author link** (direct to the author's Favorites tab), status, **clickable genre tags**, interactive **5-star rating bar** (with half-star precision), a collapsible **Warnings** dropdown, **About This Fiction**, and **Statistics** (scores, views, followers, favorites, ratings, and pages).
- **Interactive Actions:** Color-coded active/inactive **Follow**, **Favorite**, and **Read Later** controls synced with Royal Road's native page actions.
- **Chapters & Scheduled Releases:** Searchable, reversible chapter list with **Last Read** highlight + **Jump to Last Read**, unread vs. read indicators, and the **Next Chapter** scheduled countdown banner when available.
- **Others Also Liked & Reviews:** Draggable horizontal recommendation carousel with star ratings above a collapsible, sortable **Reviews** dropdown.

### Follows, Favorites & Read Later
- Separate tabs for **All**, **★ Favorites**, **Unread Updates**, **Caught Up**, and **Inactive (30d+)** (moving stories inactive for 30+ days out of **All**).
- Dedicated **Plan to Read** (`/my/readlater`) filtering (**All**, **★ Favorites**, **Ongoing**, **Completed**, **100+ Chapters**) and sorting by **Unread Chapters**, **Chapter Count**, or **Recently Updated**, plus automatic multi-page loading (up to 5 pages).

## Installation (Unpacked Extension)

1. Clone or download this repository.
2. Open `chrome://extensions` (or `edge://extensions`) in your browser.
3. Enable **Developer mode**.
4. Click **Load unpacked** and select the project root folder containing `manifest.json`.
5. Visit any fiction, chapter, or `/my/follows` page on `https://www.royalroad.com`.

## Project Structure

- `manifest.json` — Chrome/Edge Manifest V3 configuration (`storage` permission, scoped to `royalroad.com`).
- `src/early-hide.js` & `styles/rr-early.css` — Pre-paint flash prevention.
- `src/color-engine.js` — Achromatic-only recoloring and contrast protection.
- `src/parsers.js` — DOM parsers for chapter, fiction overview, and library pages.
- `src/views/` — UI renderers (`reader-view.js`, `fiction-view.js`, `follows-view.js`).
- `src/content.js` & `src/storage.js` — HUD mounting, minimal native DOM pruning, and local storage wrapper.
- `popup/` — Toolbar popup for toggling the HUD, switching profile slots, and resuming the last-read chapter.
