# Foundry Table

[Play in your browser](https://waynehaworth.github.io/foundry-table/)

A freeform 3D tabletop in an industrial furnace hall. On your first visit, the seven Tithe Guard and five Cinderjaw Crew deploy at opposite ends of the table. Each side has a 400-point squad, a roster and a dice tray. Use a desktop browser with hardware acceleration and a mouse. The twelve models total about 104 MB on first download.

## Take a look around

- Right-drag to orbit, middle-drag or use **WASD** to pan and scroll to zoom. Drag a figure to move it and scroll while holding it to rotate. Select a figure and press **F** for a close look.
- Under **Miniatures**, choose **Regroup Guard** or **Regroup Crew** to gather one of each figure in a clear space. Extra copies and your own figures stay in place. You can also pick a portrait and click the table to place another figure.
- Click a circle on your team stand to highlight its figure. Left-click the A4 sheet to lift it, press **F** to flip it and **Esc** to lower it. Right-click the sheet for a flat reading view. Drag the sheet to move it and use **Q** and **E** to rotate it.
- Use **New layout** to shuffle the scenery. For a staged example, open the menu beside it and choose **Load Furnace Watch**. Press **V** to return to the table.
- Use **−** and **+** below a tray to set the dice count, then click **Throw** to roll that many dice. For a manual throw, drag a die, scroll to change the handful and release. **G** opens the dice controls.
- Press **T** to show or hide the Furnace Clock. Drag to change the light or press play for an automatic cycle.
- Open the sun menu and expand **Table wind**. Drag the dial to set the direction. Strength affects banners and reactor smoke.

Each browser has its own table. Use **Save** and **Open** to exchange a layout with the figures included. There is no live multiplayer session.

## Development

Install Node.js and run `npm ci` followed by `npm run build`. Serve `docs/` over localhost or HTTPS. The checked-in site deploys through GitHub Pages from the main branch, /docs folder. Keep all twelve compressed models in `docs/assets/` when rebuilding. For a standalone file with embedded models, run `node build.cjs ../offline.html`.

The Cinderjaw Crew's scarlet highlights and edge wear are baked into the models. The table adds painted rims, ash, grass tufts and occasional scraps of grating to both squads at load time. Rendering uses Three.js, with optional WebGPU for steam. Physics uses Rapier. Library and Cinzel font notices are embedded in the built page. Clock samples are adapted from BMacZero’s SingleWind recordings (CC0).
