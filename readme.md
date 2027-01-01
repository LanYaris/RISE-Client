# RISE Client · Stellar Evolution Simulator

An offline stellar evolution simulator based on the rapid analytical fits of Hurley et al. (2000 / 2100).  
Runs locally in browsers and Android WebView (offline APK), providing real-time Hertzsprung–Russell diagram visualization, evolution tables, and stellar appearance rendering, with MP4 / PNG / CSV export.

> For educational and estimation purposes only. Do not use as the sole scientific reference.

---

## Features

- **Millisecond analytical fits**: covers main sequence, giant branches, AGB, white dwarfs, neutron stars, and black holes.
- **Dynamic H-R diagram**: axes auto-scale; trajectory colored by blackbody radiation or high-saturation spectral gradient.
- **Evolution visualization**: parameter controls on the left, 16:9 black canvas preview on the right; real-time axis uses logarithmic compression and adjacent-row interpolation so the main sequence never freezes.
- **Stellar rendering**: blackbody base color + dual-layer looping convection textures + adjustable outer/inner glow; supports blackbody and M-K-G-F-A-B-O spectral gradient mapping.
- **Offline export**: WebCodecs + `mp4-muxer` directly produce MP4; one-click PNG H-R diagram and CSV table export.
- **Hardcore archive**: built-in beginner guide, advanced evolution, and Hurley stage number reference.
- **Appearance settings**: animation speed, theme color picker, texture opacity/scale, granulation size & contrast, base star size, inner/outer glow, color mapping; persisted via native bridge.

---

## Directory Structure

```text
.
├── index.html                 # App entry
├── _build_ui/                 # UI & interaction logic
│   ├── styles.css             # Android 7.0 flat right-angle style + responsive
│   ├── theme.js               # Color picker → dynamic theme variables
│   ├── layout.js              # Side drawer, page switching, gestures
│   ├── main.js                # WASM engine calls, data table, main H-R chart
│   ├── archive.js             # Archive content & accordion
│   └── settings.js            # Settings read/write & runtime parameter apply
├── _tools/
│   ├── mp4-muxer.min.js       # MP4 muxer (loaded locally)
│   └── export.js              # Visualization playback, interpolation, export, star rendering
├── _sse/
│   ├── H2000.wasm.js          # Hurley engine WASM data
│   └── rise_wasi.js           # WASI wrapper & call interface
└── resources/                 # Static resources (icons, site assets, release packages)