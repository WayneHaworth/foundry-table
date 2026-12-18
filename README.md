# Foundry Table

[Play in your browser](https://waynehaworth.github.io/foundry-table/)

A freeform 3D tabletop in an industrial furnace hall. Use a desktop browser with hardware acceleration and a mouse. The seven painted Tithe Guard arrive in formation on your first visit. Allow about 62 MB for the first squad download.

## Take a look around

- Right-drag to orbit, middle-drag to pan and scroll to zoom. Drag pieces to move them. Select a figure and press **F** for a close look.
- Under **Miniatures**, choose **Regroup squad** to gather one of each figure in a clear space. Extra copies and your own figures stay in place. You can also pick a portrait and click the table to place another figure.
- Use **New layout** to shuffle the scenery. For a staged example, open the menu beside it and choose **Load Furnace Watch**. Press **V** to return to the table.
- Press **G** to pick up dice. Drag and release to throw.
- Press **T** to show or hide the Furnace Clock. Drag to change the light or press play for an automatic cycle.
- Open the sun menu and expand **Table wind**. Drag the dial to set the direction. Strength affects banners and reactor smoke.

Each browser has its own table. Use **Save** and **Open** to exchange a layout with the figures included. There is no live multiplayer session.

## Development

Install Node.js and run `npm ci` followed by `npm run build`. Serve `docs/` over localhost or HTTPS. The checked-in site deploys through GitHub Pages from the main branch, /docs folder. Keep all seven compressed models in `docs/assets/` when rebuilding. For a standalone file with embedded models, run `node build.cjs ../offline.html`.

The table adds painted rims, ash, grass tufts and occasional scraps of grating at load time to the bundled squad. The original model files remain unchanged. Rendering uses Three.js, with optional WebGPU for steam. Physics uses Rapier. Library notices are embedded in the built page. Clock samples are adapted from BMacZero’s SingleWind recordings (CC0).
