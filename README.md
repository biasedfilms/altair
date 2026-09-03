# ALTAIR

### Generative Stellar Visualization

**A word becomes a star.**

[**→ Open ALTAIR**](https://altair-mikael.vercel.app/)

ALTAIR is a generative web experience that turns text into a unique animated stellar visualization.

Instead of simply displaying the text, ALTAIR uses the characters, character codes, and binary data from the input to influence how the star is built — including its particle arrangement, color, motion, and overall appearance.

---

## Features

- Text-driven generative star creation
- Deterministic generation from user input
- Spherical 3D-style particle geometry
- Input-driven stellar color spectra
- Procedural surface movement and brightness variation
- Stellar glow and corona
- Background starfield
- Character, Binary, and Hybrid representation modes
- Animated star formation
- Mouse parallax
- Touch and drag interaction
- Scroll and touch zoom
- Space-to-pause
- Adjustable star size
- Adjustable particle density
- Adjustable brightness
- Adjustable particle size
- Adjustable rotation speed
- Responsive desktop, tablet, and mobile layouts
- Mobile controls drawer
- Cached glyph rendering
- Offscreen background rendering

---

## How It Works

ALTAIR starts by analyzing the text entered by the user.

Each character contributes data such as:

```text
Character
Character Code
Frequency
Binary Representation
```

That data is turned into a deterministic seed which drives the generation process.

At a high level:

```text
User Input
    │
    ▼
Text Analysis
    │
    ▼
Characters + Codes + Binary
    │
    ▼
Deterministic Seed
    │
    ▼
Particle Generation
    │
    ▼
Spherical Geometry
    │
    ▼
Color / Spectrum
    │
    ▼
Surface Motion
    │
    ▼
Glow + Corona
    │
    ▼
Generated Star
```

The same input produces the same underlying star identity, while its animation and interaction keep the result alive.

---

## Representation Modes

ALTAIR can represent the input in three different ways.

### Characters

Particles are rendered using characters taken directly from the input.

### Binary

Particles use the binary representation of each character's code.

### Hybrid

Characters and binary values are combined to produce a mixed representation.

---

## Interaction

ALTAIR is designed to be explored rather than simply viewed.

- **Drag** to orbit around the star
- **Scroll** or use touch gestures to zoom
- **Space** to pause the animation
- Adjust the star controls in real time

The interface is responsive, so the same experience is available across desktop and mobile devices.

---

## Technology

| Technology | Purpose |
|---|---|
| HTML5 | Application structure |
| CSS3 | Interface, responsive layout, and visual effects |
| Vanilla JavaScript | Generation logic, animation, interaction, and rendering |
| Canvas 2D API | Stellar visualization and particle rendering |

No frontend framework or external runtime dependency is required.

---

## Project Structure

```text
ALTAIR/
├── assets/
│   └── favicon.png
├── js/
│   └── main.js
├── index.html
├── style.css
├── CHANGELOG.md
├── RELEASE_NOTES.md
├── LICENSE
└── README.md
```

---

## Local Development

ALTAIR is a static website and does not require a build process.

### Clone the repository

```bash
git clone https://github.com/biasedfilms/altair.git
cd altair
```

### Run locally

You can open `index.html` directly in a modern browser, or use a simple local server.

For example:

```bash
python3 -m http.server 8000
```

Then open:

```text
http://localhost:8000
```

VS Code Live Server can also be used during development.

---

## Deployment

ALTAIR can be deployed as a static site through services such as Vercel or GitHub Pages.

The live version is available here:

[**Open ALTAIR →**](https://altair-mikael.vercel.app/)

No backend is required.

---

## Project Status

**Version 1.0 — Official Release**

ALTAIR started as a small experiment in turning text into a visual object and grew into a complete interactive generative-art experience.

The core visualization engine, interaction system, responsive interface, and rendering pipeline are now part of the official release.

---

## Author

**Mikael Kalesaran**

© 2026 Mikael Kalesaran. All rights reserved.

---

Built as a personal project exploring generative art, creative coding, interaction design, and what happens when text becomes a visual object.
