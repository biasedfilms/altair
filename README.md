# ALTAIR

### Generative Stellar Visualization

> **A word becomes a star.**

ALTAIR is a generative-art web application that transforms user-provided text into a unique animated stellar visualization. Characters and binary data derived from the input become the material and data that drive the generated star's geometry, color, motion, and visual identity.

## Pre-release Status

**Current version:** `v0.9.3-pre.1`

ALTAIR is currently in active development. This repository represents a functional pre-release checkpoint of the core visualization engine, not the final v1.0 portfolio release.

The current build already includes the major foundations of the project: deterministic generation, spherical particle geometry, input-driven color, procedural surface motion, glow, binary/hybrid representation, generation animation, interaction, and an optimized Canvas renderer.

## Features

- Text-driven generative particle system
- Deterministic hashing and seeded randomness
- Spherical 3D-style particle geometry
- Input-driven stellar color spectra
- Procedural surface turbulence and brightness variation
- Core glow and stellar corona
- Background starfield
- Character, Binary, and Hybrid representation modes
- Animated star formation
- Mouse parallax
- Drag-to-rotate interaction
- Scroll zoom
- Space-to-pause
- Adjustable size, density, brightness, particle size, and rotation
- Cached glyph rendering for lower per-frame rendering cost
- Offscreen background rendering

## How It Works

The core ALTAIR pipeline is:

```text
User Input
    ↓
Text Analyzer
    ↓
Characters + Character Codes + Frequency + Binary
    ↓
Deterministic Seed
    ↓
Particle Generator
    ↓
Spherical Geometry
    ↓
Spectrum / Color Engine
    ↓
Surface Motion
    ↓
Glow + Corona
    ↓
Character / Binary / Hybrid Rendering
    ↓
Generated Star
```

The project's central idea is that the input is not simply displayed inside a star. The input becomes part of the material and data from which the star is constructed.

## Technology

- HTML5
- CSS3
- Vanilla JavaScript
- Canvas 2D API

ALTAIR does not require a frontend framework or external runtime dependency.

## Running Locally

Clone the repository and open the project directory:

```bash
git clone https://github.com/YOUR-USERNAME/ALTAIR.git
cd ALTAIR
```

For development, serve the directory with a simple local HTTP server. For example, with Python:

```bash
python3 -m http.server 8000
```

Then open:

```text
http://localhost:8000
```

You can also open `index.html` directly in a modern browser, although a local server is recommended for development.

## Project Structure

```text
ALTAIR/
├── index.html
├── style.css
├── js/
│   └── main.js
├── docs/
│   ├── ALTAIR Development Progress.docx
│   ├── DEVELOPMENT_STATUS.md
│   └── Project ALTAIR Development Roadmap.docx
├── CHANGELOG.md
├── RELEASE_NOTES.md
├── GITHUB_SETUP.md
├── LICENSE
└── README.md
```

## Development Progress

| Version | Milestone | Status |
|---|---|---|
| v0.1 | Prototype | ✅ Complete |
| v0.2 | Stellar Shape | ✅ Complete |
| v0.3 | Text → Particles | ✅ Complete |
| v0.4 | Deterministic Identity | ✅ Complete |
| v0.5 | Spherical Geometry | ✅ Complete |
| v0.6 | Color Engine | ✅ Complete |
| v0.7 | Stellar Surface | ✅ Complete |
| v0.8 | Glow + Generation | ✅ Complete |
| v0.9 | Interaction | ✅ Complete |
| v0.9.3 | Optimized Renderer | ✅ Complete |
| v1.0 | Portfolio Release | ⏳ Planned |

## Current Checkpoint

The current pre-release checkpoint is stable enough to preserve as a development snapshot and continue from later.

### Next priorities

1. Benchmark performance at 500, 1,000, and 5,000 particles.
2. Optimize further only where profiling shows a real bottleneck.
3. Refine the responsive interface and presentation.
4. Add generated-object metadata.
5. Complete the final visual identity and portfolio polish.
6. Prepare the v1.0 release.

## Repository Status

This repository is intentionally published as a **pre-release**. Features, rendering behavior, visual design, and internal architecture may continue to change before v1.0.

For the current release notes, see [`RELEASE_NOTES.md`](RELEASE_NOTES.md).

For the longer development roadmap, see [`docs/Project ALTAIR Development Roadmap.docx`](docs/Project%20ALTAIR%20Development%20Roadmap.docx).

## License

ALTAIR is released under the MIT License. See [`LICENSE`](LICENSE) for the full license text.

Copyright © 2026 Mikael Kalesaran.
