# Leave Your Mark

The phone app for the **Leave Your Mark** installation, made for Architect@Work (bachelor project, Devine).

Visitors stick a coloured dot on a wall, with one colour per field of work. A few seconds later that dot appears in this app.

**Live site:** <https://eline434.github.io/Leave-Your-Mark/>

| Page | What it shows |
|---|---|
| **Today** | The A@W cube made of dots. Every sticker colours one dot. Below it: the total, how much is coloured, and the stickers of the last 10 minutes |
| **Who** | One capsule per field of work; its height is that field's share of all stickers |
| **Live** | All stickers in a list, newest on top |
| **?** | Short explanation for visitors |

It is plain HTML, CSS and JavaScript. There is no build step and nothing to install with npm.

## How it fits together

```
sticker wall ──► Dot Tunnel (webcam) ──► Supabase (database) ──► this app
```

- **Dot Tunnel** is a separate project. It recognises the stickers with a webcam and saves them.
- **Supabase** stores the stickers and the colours.
- **This app** only reads from the database. It never changes anything in it.

## Setup

You need [VS Code](https://code.visualstudio.com/) with the **Live Server** extension, and [Git](https://git-scm.com/).

1. Clone the project and open the folder in VS Code:
   ```bash
   git clone https://github.com/eline434/Leave-Your-Mark.git
   cd Leave-Your-Mark
   ```
2. Copy `js/supabase.example.js` and name the copy `js/supabase.local.js`:
   ```bash
   cp js/supabase.example.js js/supabase.local.js
   ```
3. Fill in the project URL and the **publishable** key in `js/supabase.local.js`. Ask the project owner for them, or find them in Supabase under *Project Settings → API*.
4. Right-click `index.html` → **Open with Live Server**. The app opens on <http://127.0.0.1:5501>.
5. To see it as a phone in Chrome: open DevTools (`Cmd + Option + I` or `F12`) and click the phone icon.

`supabase.local.js` is in `.gitignore`, so it stays on your computer. **Never put a secret key (`sb_secret_…`) in this app**: everyone who opens the site can read it.

Opening `index.html` by double-clicking doesn't work. The JavaScript files import each other, and browsers only allow that through a server.

## Project structure

```
├── index.html               The three pages, the tabs and the help sheet
├── css/
│   └── style.css            All styles, in numbered parts (list at the top)
├── js/
│   ├── main.js              Starts the app
│   ├── database.js          Reads from Supabase
│   ├── stickers.js          What happens when a sticker is added or removed
│   ├── state.js             The numbers and colours that every page uses
│   ├── today.js             Today: the numbers
│   ├── cube.js              Today: the shape of the cube and letters, and which dots are coloured
│   ├── orbs.js              Today: drawing and moving the dots
│   ├── who.js               Who: the capsules
│   ├── live.js              Live: the list
│   ├── falling-dot.js       The dot that falls on a capsule
│   ├── navigation.js        Tabs, text at the top right, help sheet
│   ├── helpers.js           Small tools
│   ├── supabase.example.js  Template for your settings
│   └── supabase.local.js    Your settings (not in Git)
└── .github/workflows/
    └── deploy.yml           Puts the app online
```

### From sticker to screen

1. `load()` in `database.js` reads the database: when the app opens, on every change, and every 5 seconds as a backup.
2. `apply()` in `stickers.js` compares the new numbers with the old ones.
3. A new sticker waits in a queue and drops in with an animation. A removed sticker disappears.
4. `commit()` in `stickers.js` counts the sticker once its dot has landed, and updates every page.

### Short names in the code

| Name | Meaning | File |
|---|---|---|
| `P` | The colours/categories, in database order | `state.js` |
| `S` | The current state: open page, counts, Live list | `state.js` |
| `DOTS` | Every sticker in the database | `state.js` |
| `LD` | The dots that form the letters A, @ and W | `cube.js` |
| `T` | Size and scale of the canvas on Today | `orbs.js` |
| `ARR` | Stickers that are flying into the cube right now | `orbs.js` |
| `CAP` | Sizes of the capsules on Who | `who.js` |

### Sizes

The design is a Figma frame of 390 × 844. Sizes are multiplied by `--u`, the scale of the screen, which `main.js` sets. So 20 px in Figma becomes `calc(var(--u)*20px)` in the CSS.

## Database

**`dot_counts`**: one row per colour.

| Column | Example | Used for |
|---|---|---|
| `id` | `1` | Order of the capsules on Who |
| `color` | `purple` | Name of the colour, links to `dots.color` |
| `hex` | `#B661C2` | The colour on screen |
| `category` | `Architects & interior architects` | Name in the capsule |
| `count` | `12` | Number of stickers. The database updates this itself |

**`dots`**: one row per sticker. The app uses `id`, `color` and `created_at` (the time).

Both tables need to be readable for everyone, and **Realtime** should be on for `dot_counts`. The SQL that creates the tables and their rules is in the `supabase` folder of the Dot Tunnel project.

### Testing without the wall

> **Careful:** the live site uses the same database. Everything you add or remove is visible there straight away. Use your own Supabase project if you want to test freely.

Add a sticker in Supabase → *SQL Editor*:

```sql
insert into dots (session_id, sticker_id, color, x, y)
values ('00000000-0000-0000-0000-000000000001', 1, 'purple', 0.5, 0.5);
```

Remove your test stickers again:

```sql
delete from dots where session_id = '00000000-0000-0000-0000-000000000001';
```

Don't change `count` by hand, because it follows the `dots` table automatically.

## What to change where

| I want to change… | Go to |
|---|---|
| A colour, a category name or the order | `dot_counts` in Supabase, no code needed |
| The name of one sticker on Live ("Architect") | `ONE` in `js/stickers.js` |
| Texts on the pages and in the help sheet | `index.html` |
| The line under "Who is here" | `SUB` in `js/who.js` |
| Size and spacing of the capsules | `CAP` in `js/who.js` |
| Text in the capsules | `CAPTXT` in `js/who.js` |
| Number, size and speed of the dots on Today | `TODAY` in `js/cube.js` |
| Size of the cube | `CUBE_SCALE` in `js/cube.js` |
| How many stickers Live shows (now 200) | `TRACK_MAX` in `js/live.js` |
| Fonts, colours of the app, layout | `css/style.css` |

**Adding a new colour:** add a row to `dot_counts` with `color`, `hex` (always `#` and 6 characters) and `category`. The app shows it by itself. Also add the name for Live to `ONE`, otherwise Live shows the category.

## Working together

`main` is the live site, so don't work on it directly.

1. Get the latest version and make your own branch:
   ```bash
   git switch main
   git pull
   git switch -c my-change
   ```
2. Make your changes. Check all three pages on a small and a large phone size, and look for errors in the browser console.
3. Commit, push your branch and open a pull request to `main`.

## Putting it online

Every push to `main` puts the app online through GitHub Actions. It takes about a minute, and you can follow it in the **Actions** tab on GitHub.

- The Supabase settings for the live site come from two repository secrets: `SUPABASE_URL` and `SUPABASE_ANON_KEY` (*Settings → Secrets and variables → Actions*).
- Only `index.html`, `css/` and `js/` go online. If you add another folder, for example `images/`, add it to the `cp` line in `.github/workflows/deploy.yml`.
- For your own copy of the project: add the two secrets, and set *Settings → Pages → Source* to **GitHub Actions**.

## Problems

| Problem | Solution |
|---|---|
| "Database not connected." on Live | `js/supabase.local.js` is missing, or has the wrong name |
| "Can't reach the database right now." on Live | Check the URL and key in `js/supabase.local.js`, your internet, and whether the Supabase project is paused |
| Everything shows 0 | The database is empty. Dot Tunnel deletes its stickers when its page closes or reloads |
| A colour is missing | Its `hex` in `dot_counts` isn't written as `#` and 6 characters |
| Blank cube or pages | Open the app through Live Server, not by double-clicking, and check the console |
| The live site shows an old version | The browser saved it. Refresh with `Cmd + Shift + R` (Windows: `Ctrl + Shift + R`) or wait 10 minutes |
| New dots take up to 5 seconds | Realtime is off for `dot_counts` in Supabase |
