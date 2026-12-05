# James Qin’s portfolio

Open `index.html` in a browser. To make a change, open the relevant file in a text editor, save it, and refresh the browser. The site runs directly from these files without a build step.

## Find the right file

| To change | Edit |
| --- | --- |
| Homepage greeting, headings, navigation, or About bio | `index.html` |
| Project cards, timeline entries, résumé, portrait, video, or contact links | `config.js` |
| Homepage layout, grid background, and shared colors, buttons, and typography | `styles.css` |
| Expandable supporting content and deep links | `content-details.css`, `content-details.js` |
| Homepage filtering, card generation, or animation | `script.js` |
| Robotics final text, MATLAB snippets, figures, links, or future CAD embed | `robotics-final.html` |
| Robotics final page layout and colors | `planar-blueprint.css` |
| Robotics final IK explorer (Trajectory section) math and behavior | `planar-ik.js` |
| HONG MK2 headings and walkthrough text | `hong-mk2.html` |
| HONG MK2 images, videos, GitHub link, or software pipeline descriptions | `hong-mk2-config.js` |
| HONG MK2 layout or walkthrough behavior | `hong-mk2.css` or `hong-mk2.js` |
| Views, likes and comments: settings, including comment emails | `engage-config.js` |
| Views, likes and comments: behavior and look | `engage.js`, `engage.css` |
| The all-comments page | `comments.html`, `comments-page.js` |
| Who may like, comment, upvote and delete | `firestore.rules` (paste into Firebase) |

## Add a new project

A project card is one block in `config.js`. You don't need to touch any HTML, CSS or JavaScript.

1. **Add the photo.** Put it in `assets/`. Match its filename and capitalization exactly, because the live site is case-sensitive. A GIF works too. Cards show the image 245 px tall and crop it to fill the width, so a landscape picture works best.
2. **Copy a card.** In `config.js`, find `projects` and copy one complete card, from its `{` to its `},`. Paste it where you want the new card: cards appear on the homepage in the same order as in the file.
3. **Fill in the fields:**

   ```js
   {
     id: "claw-machine", // Lowercase letters, numbers and dashes. Must be new, and never change it once it's live.
     title: "Claw Machine",
     group: "personal", // The homepage filter: personal, professional, school or club.
     category: "PERSONAL · COMPLETED", // The small label printed on the card.
     description: "One sentence about the project.",
     image: "assets/ClawMachine.png",
     imageAlt: "Claw machine gantry with its claw lowered", // Describes the photo for screen readers.
     url: "https://...", // A page on this site, such as "robotics-final.html", a full link (Notion, Google Sites), or "" for "coming soon".
     accent: "coral", // The card's highlight color: coral, blue, lime or amber.
   },
   ```

4. **Check it.** Save, refresh the homepage, select the card's filter, and open the card. See "Preview changes" below.
5. **Publish.** Commit and push.

The `id` is all the card needs for its views, Like button, top-comment preview and its own comments page (`comments.html?project=<id>`); there's nothing else to edit. Views, likes and comments are stored under the `id`, which is why it must never change. For a project hosted elsewhere, such as Notion, a view counts when someone opens the card.

**Optional: give the project its own page on this site,** like `robotics-final.html`. Make the new HTML page, set the card's `url` to its file name, and add the Like button and comments to it as described in "Add comments to another project page" below.

## Add an experience or education card

The Experience section is built from `timeline` in `config.js`. Each block there is one row with a date marker, and the cards inside it share that marker.

- **Add to an existing row:** copy one card inside that row's `cards`, from `{` to `},`.
- **Start a new row:** copy a whole row, from the `{` before its `date` to the `},` after its `cards`, and change `date`.

In each card, set `title`, `subtitle` and `detail` (the dates). For the logo, put a square image in `assets/` and set `icon` to its path; it's shown 50 px wide with rounded corners, so a white or solid background reads best. `initials` is shown instead when `icon` is `""`. `accent` is the card's color: coral, blue, lime or amber. Rows appear in the same order as in the file, and `gap` sets the space below a row.

## Update the robotics final

The manipulator page has six sections: Design (`overview`), Trajectory (`next-phase`), Control (`p-control`), Results (`joint-loads`), Media (`recordings`), and Comments (`comments`). Edit the short summaries in `robotics-final.html`; equations, diagrams, response plots, and recordings live inside labeled `<details>` panels. Keep the panel and section IDs so saved links continue to work. The interactive assembly is at `cad-viewer`; its styling is in `cad-viewer.css`. The PI simulation is preserved in Media.

The IK explorer in Trajectory (`ik-solver`) re-runs the IK loop from `TrajectoryPlanner.m` in the browser. Its code excerpt in `robotics-final.html` shows real line numbers from the full script in the `ik-script` panel below it, so if you edit the script, update both. The constants and path equation are at the top of `planar-ik.js`. Hovering a code step shows its geometry on the plot and its math in the card below the code. The card's text lives in `robotics-final.html` (sections `ik-d-sample` through `ik-d-export`); its `data-dv` numbers and the plot drawings come from `planar-ik.js`.

On the homepage, the résumé preview is inside Experience & education. The introduction video is the About header: it plays muted and looped while it is on screen, with Play/Pause and Unmute buttons, and it follows the Pause animation toggle. Its still before loading is `assets/ABOUTME-poster.jpg`, the video's first frame; if you replace the video, export a new first frame or clear `videoPoster`. Media paths still come from `config.js`.

## Views, likes and comments

Every project card on the homepage shows its views and a Like button, so visitors can like a project without opening it. Under that is the card's most-upvoted comment, with links to **See all comments** and **Leave a comment**. Those links open `comments.html?project=<id>`, one page shared by every project: it shows the project's views and a Like button, and lists all comments, where visitors can reply and upvote and sort by Top or Newest. For projects hosted elsewhere, such as Notion, it's where visitors comment, and it links out to the project.

The robotics page also has views and a Like button under its title, and a Comments sheet at the bottom with a comment box and the top comment. Visitors can add a name or post as Anonymous. Your own comments show your name highlighted, plus an **Author** badge.

The data lives in a free Google Firebase project that you own. Until `engage-config.js` has its settings, none of this appears: cards show no counts or comments, and the robotics Comments sheet says "Comments open soon."

### One-time setup (about 15 minutes, free)

1. Go to [console.firebase.google.com](https://console.firebase.google.com), sign in with a Google account, and create a project. You don't need Google Analytics. The free Spark plan is enough.
2. **Build → Authentication → Get started.** Under **Sign-in method**, turn on **Anonymous** and **Google**.
3. **Authentication → Settings → Authorized domains → Add domain.** Add the address your site is served from, such as `yourname.github.io`. `localhost` is already there.
4. **Build → Firestore Database → Create database.** Pick a location near you and start in **production mode**.
5. In **Firestore → Rules**, replace everything with the contents of `firestore.rules`, then press **Publish**.
6. Click the gear → **Project settings → Your apps** → the web icon `</>`. Register an app; you don't need Firebase Hosting. Copy `apiKey`, `authDomain`, `projectId` and `appId` from the `firebaseConfig` it shows into `engage-config.js`. Commit and push. These values are meant to be public; the rules are what protect the data.
7. Get your author ID: on the live site, open `comments.html?project=planar-manipulator&author`, press **Author sign in**, and choose your Google account. The box shows your author ID. Paste it into `engage-config.js` as `authorUid`, and into `firestore.rules` in place of `PASTE_AUTHOR_ID`. Publish the rules again (step 5), then commit and push. Reload, and your comments show the Author badge. You can reach the sign-in box later from the same address.

### How the counts work

- Visitors don't sign in. Each browser gets an anonymous ID, which allows one like per project and one upvote per comment. A different browser or device, or clearing site data, counts as a new person.
- A view counts at most once every 30 minutes per visitor, and your own visits don't count while you're signed in as the author. Pages on this site count their own visits. Projects hosted elsewhere, such as Notion, count a view when their card is opened from the homepage.
- Comments are plain text, never HTML, up to 1,000 words, with an optional name up to 40 characters. Nobody else can post as "James Qin", "jamesqin" or "author". Limits and spam tools are under "Limits and spam" below.
- Signed in as the author, you see **Delete** on every comment; deleting a comment also removes its replies. Visitors can delete their own comments.
- Signed in as the author, you also see **Pin** on every comment that isn't a reply. A pinned comment shows first, marked "Pinned by James Qin", whichever way the comments are sorted: on the comments page, in the project page's preview, and on the homepage card. Each project has one pin, so pinning another comment replaces it. **Unpin** puts the comments back in their usual order.
- To see or remove anything directly, use **Firebase console → Firestore Database → Data**, under `projects/<id>/viewers`, `likes` and `comments`. A project's pin is the `pinned` field on its own `projects/<id>` document.

### Limits and spam

`firestore.rules` enforces these, so they hold even against someone who skips the website and writes to the database directly:

- **One person:** at most 40 comments a day (days start at midnight UTC), at least 15 seconds apart. Replies count. Your own comments as the author have no limit.
- **Length:** 1,000 words a comment, and 10,000 characters as a backstop for very long words. The comment box shows a word count once a comment passes 800 words.
- **Plain text:** comments are always shown as text, never run as HTML or code. Invisible characters that flip the direction of the text are removed before posting and refused by the rules.

To change a limit, change it in both places: the `LIMITS` lines near the top of `firestore.rules` (then publish the rules again) and the matching numbers near the top of `engage.js` (they only shape the messages visitors see).

Signed in as the author, the comments page has an **Author tools** box above the comments:

- **Pause new comments** stops everyone but you from posting, on every project, until you press **Resume comments**. Visitors see "New comments are paused" in place of the comment box, and Reply is hidden. Reading, likes and upvotes keep working.
- **Select comments** puts a checkbox on each comment for removing spam in one go. **Select all** ticks everything on the page. **Add all by the same visitors** ticks every other comment from the browsers you've already ticked. Tick **Also delete what these visitors posted on other projects** to sweep every project in `config.js` too. **Delete selected** asks once, then removes the comments, their replies, and any pin among them.

A visitor's limits follow their anonymous ID, so someone who clears their browser data starts fresh. If that ever becomes a problem, see App Check under "More protection" below.

### More protection (optional)

- **Restrict the API key:** in Google Cloud console → APIs & Services → Credentials, open the Browser key for this Firebase project and, under **Website restrictions**, allow only `jamchin.github.io/*` and `localhost:*/*`.
- **App Check:** Firebase console → App Check can require a reCAPTCHA check before the database accepts writes, which stops most scripts. It needs a small addition to `engage.js`.
- **Watch usage:** the free Spark plan never charges you; if a flood used up the day's free reads or writes, comments would pause until the next day. Firebase console → Usage and billing shows how close you are.

### Email when someone comments

Each time a visitor posts a comment or reply, you can get an email with the project, their name, what they wrote, and a link straight to it. Your own comments as the author don't send one. You get at most one email every 10 minutes, for the whole site: comments posted in between don't send their own, and the next email says how many there were ("+3 more" in the subject). So a flood of spam sends you at most six emails an hour. Firebase can only send email on its paid plan, so this uses Web3Forms, a free service (250 emails a month) that needs no card.

1. Go to [web3forms.com](https://web3forms.com), enter the email address you want the notifications sent to, and create an access key. Web3Forms emails the key to you.
2. Paste the key into `engage-config.js` as `notifyKey`, between the quotes. Commit and push.
3. Test it: open a project page in a private window, so you're not signed in as the author, and post a comment. The email can take a minute. If it doesn't arrive, check your spam folder and mark it "Not spam".

The key sits in the page's code, like the Firebase settings. That's how Web3Forms is meant to be used: it can only send email to you, never to anyone else. If junk ever starts arriving through it, create a new key and replace the old one. To stop the emails, set `notifyKey` back to `""`.

### Add comments to another project page

A new card in `config.js` with an `id` already gets everything above, with no other files to change. Do this only to put the Like button and comments on a project page of your own, like the robotics page. The project needs an `id` in `config.js`. In its page, link `engage.css` and load `engage-config.js` and then `engage.js`. Then add:

```html
<div class="engage-bar" data-engage-bar="your-id" data-track hidden></div>
<div class="engage-comments" data-engage-comments="your-id" data-mode="preview" hidden></div>
<p data-engage-fallback>Comments open soon.</p>
```

The first line adds views and the Like button, and counts the visit. The other two add the comment box and top comment. The all-comments page for any project is `comments.html?project=your-id`.

Firebase doesn't run when a page is opened straight from the folder. Test on the live site or a local server; `localhost` is allowed by default.

## Update the robotic arm walkthrough

Put arm images or videos in `assets/hongmk2/`. In `hong-mk2-config.js`, find the named slot and set its `src`. Empty paths show the existing placeholders. To change an explanation, search for its visible heading in `hong-mk2.html`. Preserve the section IDs so existing links keep working.

## Preview changes

Open the homepage and both project pages. Try the filters, return links, expandable details, arm walkthrough, and motion toggle. Check direct links such as `index.html#resume` and `robotics-final.html#pi-control`. Narrow the browser window to check the phone layout. To publish, commit and push the site files using your existing GitHub Pages workflow.

## Interactive planar-arm CAD viewer

The viewer uses the four components in the supplied STEP assembly, including their original placements and colors. Drag to rotate, scroll/pinch to zoom, select a joint label or part to inspect it, and toggle Exploded view to separate the components along their joint axes. Reset view reassembles the model and restores the camera and labels. On the focused canvas, arrow keys rotate, +/− zoom, Home resets, and Escape clears the selection.

The source is under `tools/cad-viewer/`. The committed `assets/planar/cad/viewer.bundle.js` contains Three.js and the model, so the site still opens directly from `index.html` without npm, an internet connection, or a build step. A simulation image remains visible if WebGL is unavailable. The STEP converter runs only during development; it is not shipped in the browser bundle.

To update the viewer, run `npm ci` inside `tools/cad-viewer/`, then `npm test` and `npm run build`. To replace the assembly, update `assets/planar/cad/assembly.step`, run `npm run convert`, verify the component names and joint centers in `convert.mjs`, and run the checks and build. Keep the generated bundle and `THREE-LICENSE.txt` with the site. Do not commit `node_modules/`.

This first version shows the exported CAD pose and an illustrative exploded view. It does not simulate joint motion or play back MATLAB trajectories. The cylinder centers are recorded for labels and later joint-control work.
