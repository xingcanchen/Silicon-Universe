# Silicon Universe
### From a Single Electron to a Computing Universe

[Windows x64](https://github.com/xingcanchen/Silicon-Universe/releases/download/v1.0.0/Silicon-Universe-win-x64.zip) · [60-second film](https://github.com/xingcanchen/Silicon-Universe/releases/download/v1.0.0/Silicon-Universe-60s.mp4) · [Demo and screenshots](https://github.com/xingcanchen/Silicon-Universe/releases/download/v1.0.0/Silicon-Universe-Media.zip) · [All downloads](https://github.com/xingcanchen/Silicon-Universe/releases/tag/v1.0.0)

[中文](README.md) · [Interactive guide](Guide.html#en) · [49 labs](docs/LABS.md) · [Manual](docs/MANUAL.md) · [Models](docs/MODELS.md) · [Tests](TEST_RESULTS.md) · [Performance](PERFORMANCE.md)

![Silicon Universe](docs/overview-en.jpg)

**What happens between entering 7 + 5 and seeing 12?** Follow a real instruction through a five-stage processor. Freeze the operands as they leave decode. Both still read zero. Advance to execute and see the bypass paths deliver 7 and 5. Select bit 2, open the full adder and inspect the transistors of the sum gate.

## Quick start

Extract the complete Windows x64 directory. Double-click Start.cmd or Silicon Universe.exe. The portable app is unsigned and operates offline. No Python or Qt runtime is required. Select EN in the top bar for English. Choose chapter 9 to trace an addition, or use Ctrl+K to find any of the 49 experiments. Press F for full screen and C for the automatic tour. Space pauses playback. Press Esc to leave the tour.

Open [Guide.html](Guide.html#en) for a searchable bilingual workbook with links to all 49 labs in the offline browser edition. Browser and desktop progress are stored separately. Press Ctrl+E to export the active data table. Use the export menu for waveforms when available.

The first four chapters cover diamond-cubic silicon, a one-dimensional junction, long-channel MOS, switch networks, arithmetic and state. Chapters five and six run RV32I machine words and a configurable two-level byte cache. Chapter seven moves from a package to routed cells. Chapter eight walks through twelve manufacturing stages. Chapter nine brings the execution trace together.

For a source build, install Node.js and npm, then run Install.cmd and Rebuild.cmd. The bundled web app also opens directly from build/app/index.html. The source tree includes tests, film scripts, the project page and a standalone portfolio case study. The Media package contains the 216.15-second demo, 60-second promo, subtitles, 21 full-resolution screenshots and original icon assets. Website contains both offline web pages. To edit the films, extract Film-Assets beside Source, retaining the common Silicon-Universe folder. See [project introduction](docs/INTRO.md) and [credits](docs/CREDITS.md).

## Scope

The CPU supports 37 data and control instructions, a fixed FENCE and two teaching traps. There is no operating system or privileged ISA. The cache replays accesses separately from pipeline timing. Junctions, transistors, delays, memory retention and die yield use bounded analytical or engineering models. The 3D geometry is illustrative. Particle trajectories, device morphology, placement, routing and process motion cannot predict a fabricated part. See [limitations](KNOWN_LIMITATIONS.md) and [developer notes](docs/DEVELOPMENT.md).
