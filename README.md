# Foundry Table

[Play in your browser](https://waynehaworth.github.io/foundry-table/)

A freeform 3D tabletop in an industrial furnace hall. Use a desktop browser with hardware acceleration and a mouse.

## Take a look around

- For a populated example, open the menu beside **New layout** and choose **Load Furnace Watch**. Press **V** to return to the table.
- Right-drag to orbit, middle-drag to pan and scroll to zoom. Drag pieces to move them.
- Open **Miniatures** and select **Place Warden**. The painted [Tithe Guard miniature](docs/assets/warden.glb) is included. The first use downloads about 10.9 MB with gzip, or 14.7 MB for the standalone GLB. All figures share the model. The original geometry is intact and the maps are stored at the table’s 2048 × 2048 display resolution.
- Press **G** to pick up dice. Drag and release to throw.
- Open the sun menu and expand **Table wind**. Drag the dial to aim across the board. Strength affects both banners and reactor smoke. Change density and rise under **Reactor smoke**.

Each browser has its own table. Use **Save** and **Open** to exchange a layout. There is no live multiplayer session.

## Development

Install Node.js and run `npm ci` followed by `npm run build`. Serve `docs/` over localhost or HTTPS. The checked-in site is ready for GitHub Pages from the main branch, /docs folder. Keep the model under `docs/assets/` when rebuilding.

Rendering uses Three.js, with optional WebGPU for steam. Physics uses Rapier. Third-party notices are embedded in the built page.
