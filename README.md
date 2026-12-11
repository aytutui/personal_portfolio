# Ayan Hajiyeva — Personal Portfolio

A static, original portfolio concept for the SITE 1101 course. It uses plain HTML, CSS, and JavaScript and can be hosted on GitHub Pages. Remaining personal prompts stay clearly marked until Ayan fills them in.

## Project structure

```text
.
├── index.html
├── personal.html
├── about.html
├── projects.html
├── css/
│   ├── base.css
│   ├── layout.css
│   ├── components.css
│   ├── pages.css
│   ├── about.css
│   ├── personal.css
│   └── projects.css
├── js/
│   ├── navigation.js
│   ├── counter.js
│   ├── cards.js
│   ├── projects.js
│   └── secret-fact.js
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

Open `index.html` in a browser. No build step, framework, or server is required. To publish on GitHub Pages, select the repository's branch and root folder in the repository's Pages settings.

The Personal page uses interactive score cards, counters, and an achievement lightbox.

The original design screenshots are preserved unchanged in the git-ignored `originals/` folder. The Home page uses the supplied `split-left.jpg` painting and `split-right.jpg` photo exactly as provided; CSS aligns them at the center seam and fades only the outer edges.

## Color palette

The site uses Poppins from Google Fonts, with a soft off-white/beige background, dark charcoal text, and a periwinkle blue accent. Shared colors and design tokens are defined in `css/base.css`.
