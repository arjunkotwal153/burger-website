<div align="center">
  <img src="readme-hero.svg" alt="Ember & Bun — an animated, dimensional burger-stack showcase" width="100%">
  <h1>🍔 Ember &amp; Bun</h1>
  <p><strong>A fire-lit, scroll-driven burger story.</strong><br>
  A responsive landing page built with plain HTML, CSS, and JavaScript.</p>
  <p>
    <a href="burger-stack.html">Open the page</a> ·
    <a href="#getting-started">Getting started</a> ·
    <a href="#credits">Credits</a>
  </p>
</div>

---

## ✨ The experience

Ember &amp; Bun turns a burger menu into a cinematic, scroll-led product story:

- **Three chapters:** introduce the burger, reveal its layers, then land on the menu lineup.
- **Canvas-rendered video:** scroll scrubbing, crossfades, ingredient callouts, and a final product landing.
- **Responsive layout:** carefully adapted composition for desktop and narrow screens.
- **Motion-aware:** honors the system reduced-motion preference and falls back to native scrolling when smooth-scroll support is unavailable.
- **Graceful media fallback:** the supplied still image keeps the hero visible if video decoding is unsupported or the remote clips cannot load.
- **No build step:** the page is made from separate HTML, CSS, and JavaScript files.

> **Designed and made by [Kamlesh Singh Kotwal](#credits).**

## 🧊 A little depth

The hero artwork above is an animated SVG with isometric ingredient layers, dimensional shadows, and floating accents. The motion is decorative: the README remains readable if a viewer disables or cannot display SVG animation, and the page itself does not depend on it.

## 🗂️ Project files

| File | Purpose |
| --- | --- |
| [`burger-stack.html`](burger-stack.html) | The single page entry point and semantic content |
| [`styles.css`](styles.css) | Typography, responsive layout, and visual styling |
| [`script.js`](script.js) | Scroll timeline, canvas drawing, and video-frame loading |
| [`readme-hero.svg`](readme-hero.svg) | Animated, dimensional README banner |

## 🚀 Getting started

1. Download or clone this repository.
2. Serve the project folder over HTTP. For example, with Python:

   ```bash
   python -m http.server 8000
   ```

3. Open [http://localhost:8000/burger-stack.html](http://localhost:8000/burger-stack.html).

Serving over HTTP matters: browser workers and video decoding require a secure context such as `localhost` or HTTPS. The page uses remote media and the Lenis smooth-scroll library, so an internet connection is needed for the full experience. If Lenis is unavailable, the page uses native scrolling; if video decoding is unavailable, it falls back to the hero still.

## 🛠️ Built with

`HTML5` · `CSS3` · `Vanilla JavaScript` · `Canvas 2D` · `WebCodecs` · `Lenis`

## ♿ Motion and compatibility

The story animation is driven by scroll progress rather than a sequence of timed UI transitions. Reduced-motion settings skip the intro movement and smooth scrolling. Modern browsers with `WebCodecs` get the full video-scrubbed story; other browsers still show the static hero artwork and can scroll the page.

## Credits

<div align="center">
  <h2>Made with care by<br><strong>Kamlesh Singh Kotwal</strong></h2>
  <p>Ember &amp; Bun — Smashed to order.</p>
</div>
