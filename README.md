# Ayan Hajiyeva — Personal Portfolio

A static, original portfolio concept for the SITE 1101 course. It uses plain HTML, CSS, and JavaScript and can be hosted on GitHub Pages. Remaining personal prompts stay clearly marked until Ayan fills them in.

## Project structure

```text
.
├── index.html
├── personal.html
├── about.html
├── projects.html
├── arcade.html
├── css/
│   ├── base.css
│   ├── layout.css
│   ├── components.css
│   ├── pages.css
│   ├── about.css
│   ├── personal.css
│   ├── projects.css
│   └── arcade.css
├── js/
│   ├── navigation.js
│   ├── counter.js
│   ├── cards.js
│   ├── projects.js
│   ├── secret-fact.js
│   ├── game.js
│   ├── game-levels.js
│   ├── game-facts.js
│   └── level-reachability-test.js
└── assets/
    └── images/
        ├── split-left.jpg
        ├── split-right.jpg
        ├── profile.jpg
        ├── projects/
        │   ├── project-1.jpg
        │   ├── project-2.jpg
        │   └── project-3.jpg
        ├── achievements/
        │   ├── achievement-1.svg
        │   ├── achievement-2.svg
        │   ├── achievement-3.svg
        │   ├── achievement-4.svg
        │   ├── ada.jpg
        │   ├── certificate.jpg
        │   ├── music-school.jpg
        │   └── sat.jpg
        ├── project-1.svg
        ├── project-2.svg
        └── project-3.svg
```

The Projects page uses the downloaded thumbnails in `assets/images/projects/` and an accessible JavaScript detail dialog. The unused legacy placeholders `assets/images/project-1.svg`, `assets/images/project-2.svg`, and `assets/images/project-3.svg` are kept in the repository.

The About page styles are in `css/about.css`. It uses the portrait in `assets/images/profile.jpg` and the hidden fun-fact interaction in `js/secret-fact.js`.

## Run locally

From the project folder, run `python3 -m http.server 8000` and open `http://localhost:8000`. The Arcade game uses JavaScript modules, so use a local web server rather than opening the page directly as a file. No build step, framework, or backend is required. To publish on GitHub Pages, select the repository's branch and root folder in the repository's Pages settings.

The Personal page uses interactive score cards, counters, and an achievement lightbox.
The Arcade page is a shorter four-stage canvas platform game with an original animated avatar, coin-unlocked accessories, Chill mode, stage-specific mechanics, golden notes, medals, a saved best-run ghost, and unlockable final-screen fun facts. Normal mode expands the empty gaps between platforms by 28% and narrows runway platforms by 10%; Chill mode keeps the original spacing and adds checkpoints. Move with the arrow keys or A/D, jump with Space/W/Up, and dash with Shift/K; touch controls are available on small screens. The level and checkpoint fact data live in separate JavaScript modules. Mute, best-time, accessory, golden-note, Chill-mode, and ghost preferences use browser local storage where available. The game's checkpoint facts are also available on the About page.

To print the max-jump reachability result for every adjacent platform pair in both modes, serve the site locally, open the browser console, and run `const { runReachabilityTest } = await import("./js/level-reachability-test.js"); console.table(await runReachabilityTest());`.

The original design screenshots are preserved unchanged in the git-ignored `originals/` folder. The Home page uses the supplied `split-left.jpg` painting and `split-right.jpg` photo exactly as provided; CSS aligns them at the center seam and fades only the outer edges.

## Color palette

The site uses Poppins from Google Fonts, with a soft off-white/beige background, dark charcoal text, and a periwinkle blue accent. Shared colors and design tokens are defined in `css/base.css`.
