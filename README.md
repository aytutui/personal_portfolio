# Ayan Hajiyeva — Personal Portfolio

A static, original portfolio concept for the SITE 1101 course. It uses plain HTML, CSS, and JavaScript and can be hosted on GitHub Pages. Personal details remain clearly marked placeholders until Ayan writes them.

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
│   └── pages.css
├── js/
│   └── navigation.js
└── assets/
    └── images/
        ├── personal-life-left.jpg
        ├── future-coder-right.jpg
        ├── achievements/
        ├── project-1.svg
        ├── project-2.svg
        └── project-3.svg
```

## Run locally

Open `index.html` in a browser. No build step, framework, or server is required. To publish on GitHub Pages, select the repository's branch and root folder in the repository's Pages settings.

Replace the bracketed prompts with your own writing and replace achievement/project placeholder images when ready.

The original design screenshots are preserved unchanged in the git-ignored `originals/` folder. The Home portrait uses a mirrored, painterly version of the photo for its left half, blended with blue/periwinkle brush texture from the original painting; the right half remains the photo crop. The A/B comparison previews are also kept in `originals/`.

To fine-tune the face seam, adjust `--left-shift-x`, `--left-shift-y`, `--left-scale`, `--right-shift-x`, `--right-shift-y`, and `--right-scale` in `css/pages.css`. Shift values use CSS pixels; scale values set the image height as a percentage of its panel.

## Color palette

The site uses Poppins from Google Fonts, with a soft off-white/beige background, dark charcoal text, and a periwinkle blue accent. Shared colors and design tokens are defined in `css/base.css`.
