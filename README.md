# Foundry Table

[Play in your browser](https://waynehaworth.github.io/foundry-table/)

A freeform 3D tabletop in an industrial furnace hall. The seven Tithe Guard and five Cinderjaw Crew start on their team stands. Each side has a 400-point squad, a laminated roster and a dice tray. Use a desktop browser with hardware acceleration and a mouse. The twelve models total about 104 MB on first download.

## Take a look around

- Click the dimensions beside **Field kit** to switch between 36″ and 48″. The camera stays fixed as the mat expands and the stands move with its edges. Dashed lines mark deployment zones 6″ deep on the smaller board and 12″ deep on the larger one. Shrinking moves edge pieces into available space. If they cannot fit, the board stays at 48″. Use **Undo** to restore the previous layout.
- **Field kit** tracks four rounds and up to five objectives. Place a hatch on a playable surface, drag to reposition it, and click to cycle between neutral, Tithe Guard and Cinderjaw Crew. The panel counts claims. The brass wheel beside the Guard stand also advances the round. Players decide when to update control and clear activations.
- Select a miniature to toggle **Shaken** or **Fatigued** for its unit. Hold **H** and hover over another figure to check sight. The preview estimates eye height and treats a silhouette that is at least 80% visible as clear. Below 50% visible it suggests cover. Players resolve the shot.

- Right-drag to orbit, middle-drag or use **WASD** to pan and scroll to zoom. **Overhead** looks straight down with the same perspective lens. Use **FOV** to adjust the field of view. Hold **Ctrl** and left-drag to measure in inches. Release the mouse button to clear the ruler.
- Dragging a miniature draws a chalk outline and arrow. The number near the landing ring shows the straight-line distance in inches to the landing spot, including elevation. **Esc** cancels the move. Each completed move leaves a chalk outline and arrow that fade from 4% opacity to invisible over 20 seconds. Open the arrow beside **Measure** to adjust chalk opacity or set it to zero to hide the trails. **Clear ticks** on a roster also clears that side’s chalk.
- Press **L** or click the padlock beside **Terrain** to lock scenery. You can still move figures, use the ruler and roll dice.
- Select a miniature and use **+** or **−** to track wounds. **X** toggles the unit’s activation on the roster and places a faction token on each deployed member. Use **Clear ticks** on the sheet to reset that squad. Wounds, ticks and the terrain lock are saved with the table.
- Save a camera position with **Shift + 1**, **2** or **3**. Press the corresponding number to return. The **FOV** menu also has mouse controls for all three bookmarks. These stay in your browser.
- Drag a figure freely across scenery and release it on a clear spot. Scroll while holding it to rotate, or hold **Shift** to lift it past other figures without knocking them over. Select a figure and press **F** for a close look.
- Scroll to rotate selected scenery by 5° or hold **Shift** for 1° steps. Click empty ground to zoom with the wheel again.
- Drag a figure from its stand onto the battlefield, or click it and then click a spot to deploy. Under **Miniatures**, use **Regroup Guard** or **Regroup Crew** to deploy a whole squad. **Return squads to stands** recalls one of each figure and leaves the scenery, extra copies and imported models in place.
- Click a circle on your team stand to highlight its figure. Left-click the A4 sheet to lift it, press **F** to flip it and **Esc** to lower it. Drag the sheet to move it and use **Q** and **E** to rotate it. The team badges open the roster directly.
- Use **New layout** to shuffle the scenery. For a staged example, open the menu beside it and choose **Load Furnace Watch**. Press **V** to return to the table.
- Use **−** and **+** below a tray to set the dice count, then click **Throw** to roll that many dice. For a manual throw, drag a die, scroll to change the handful and release. **G** opens the dice controls.
- The Furnace Clock starts at 07:00 and runs a full day in 15 minutes. Press **T** to show or hide it. Drag to pause at a chosen time. A paused clock stays put between visits. **Table lighting → Reset** restores the morning cycle and lighting defaults.
- Open the sun menu and expand **Table wind**. Drag the dial to set the direction. Strength affects banners and reactor smoke.

Each browser has its own table. Use **Save** and **Open** to exchange a layout with the figures included. There is no live multiplayer session.

## Development

Install Node.js and run `npm ci` followed by `npm run build`. Serve `docs/` over localhost or HTTPS. The checked-in site deploys through GitHub Pages from the main branch, /docs folder. Keep all twelve compressed models in `docs/assets/` when rebuilding. For a standalone file with embedded models, run `node build.cjs ../offline.html`.

The Cinderjaw Crew's scarlet highlights and edge wear are baked into the models. The table adds painted rims, ash, grass tufts and occasional scraps of grating to both squads at load time. Rendering uses Three.js, with optional WebGPU for steam. Physics uses Rapier. Library and Cinzel font notices are embedded in the built page. Clock samples are adapted from BMacZero’s SingleWind recordings (CC0).
