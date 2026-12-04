# James Qin’s portfolio

Open `index.html` in a browser. To make a change, open the relevant file in a text editor, save it, and refresh the browser. The site runs directly from these files without a build step.

## Find the right file

| To change | Edit |
| --- | --- |
| Homepage greeting, headings, navigation, or About bio | `index.html` |
| Project cards, timeline entries, résumé, portrait, video, or contact links | `config.js` |
| Homepage layout and shared colors, buttons, and typography | `styles.css` |
| Expandable supporting content and deep links | `content-details.css`, `content-details.js` |
| Homepage filtering, card generation, or animation | `script.js` |
| Robotics final text, MATLAB snippets, figures, links, or future CAD embed | `robotics-final.html` |
| Robotics final page layout and colors | `planar-blueprint.css` |
| Robotics final IK explorer (Trajectory section) math and behavior | `planar-ik.js` |
| HONG MK2 headings and walkthrough text | `hong-mk2.html` |
| HONG MK2 images, videos, GitHub link, or software pipeline descriptions | `hong-mk2-config.js` |
| HONG MK2 layout or walkthrough behavior | `hong-mk2.css` or `hong-mk2.js` |

## Add a homepage project

1. Put the photo in `assets/`. Match its filename and capitalization exactly.
2. In `config.js`, find `projects`. Copy one complete card, including its braces and the comma between cards.
3. Change its title, description, image path, and image description (`imageAlt`). Set `url` to a local page such as `robotics-final.html` or a full external URL.
4. Set `group` to `personal`, `professional`, `school`, or `club`. This controls the filter. The separate `category` field is the text printed on the card.
5. Refresh the homepage, select the matching filter, and open the card. Cards appear in their order in the file.

## Update the robotics final

The manipulator page has five sections: Design (`overview`), Trajectory (`next-phase`), Control (`p-control`), Results (`joint-loads`), and Media (`recordings`). Edit the short summaries in `robotics-final.html`; equations, diagrams, response plots, and recordings live inside labeled `<details>` panels. Keep the panel and section IDs so saved links continue to work. The interactive assembly is at `cad-viewer`; its styling is in `cad-viewer.css`. The PI simulation is preserved in Media.

The IK explorer in Trajectory (`ik-solver`) re-runs the IK loop from `TrajectoryPlanner.m` in the browser. Its code excerpt in `robotics-final.html` shows real line numbers from the full script in the `ik-script` panel below it, so if you edit the script, update both. The constants and path equation are at the top of `planar-ik.js`. Hovering a code step shows its geometry on the plot and its math in the card below the code. The card's text lives in `robotics-final.html` (sections `ik-d-sample` through `ik-d-export`); its `data-dv` numbers and the plot drawings come from `planar-ik.js`.

On the homepage, the résumé preview is inside Experience & education, and the introduction video is inside About. Media paths still come from `config.js`.

## Update the robotic arm walkthrough

Put arm images or videos in `assets/hongmk2/`. In `hong-mk2-config.js`, find the named slot and set its `src`. Empty paths show the existing placeholders. To change an explanation, search for its visible heading in `hong-mk2.html`. Preserve the section IDs so existing links keep working.

## Preview changes

Open the homepage and both project pages. Try the filters, return links, expandable details, arm walkthrough, and motion toggle. Check direct links such as `index.html#resume` and `robotics-final.html#pi-control`. Narrow the browser window to check the phone layout. To publish, commit and push the site files using your existing GitHub Pages workflow.

## Interactive planar-arm CAD viewer

The viewer uses the four components in the supplied STEP assembly, including their original placements and colors. Drag to rotate, scroll/pinch to zoom, select a joint label or part to inspect it, and toggle Exploded view to separate the components along their joint axes. Reset view reassembles the model and restores the camera and labels. On the focused canvas, arrow keys rotate, +/− zoom, Home resets, and Escape clears the selection.

The source is under `tools/cad-viewer/`. The committed `assets/planar/cad/viewer.bundle.js` contains Three.js and the model, so the site still opens directly from `index.html` without npm, an internet connection, or a build step. A simulation image remains visible if WebGL is unavailable. The STEP converter runs only during development; it is not shipped in the browser bundle.

To update the viewer, run `npm ci` inside `tools/cad-viewer/`, then `npm test` and `npm run build`. To replace the assembly, update `assets/planar/cad/assembly.step`, run `npm run convert`, verify the component names and joint centers in `convert.mjs`, and run the checks and build. Keep the generated bundle and `THREE-LICENSE.txt` with the site. Do not commit `node_modules/`.

This first version shows the exported CAD pose and an illustrative exploded view. It does not simulate joint motion or play back MATLAB trajectories. The cylinder centers are recorded for labels and later joint-control work.
