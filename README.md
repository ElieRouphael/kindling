# Kindling

Installable Android-friendly reader for a private collection of short decks. Publish this directory at the root of the public GitHub Pages repository. No build step, external fonts, analytics or account service are required.

Open the site in Chrome, then select **Add to Home screen → Install**. Open the installed app and share the registration privately with the library owner. Keep its browser profile and site data intact. Previously opened decks work offline. Tap on either side, swipe, or use the arrow keys. Reach the source card to finish a deck.

## Public repository boundary

Only the static app, bundled artwork, fonts, public push configuration and encrypted files belong here. Never commit a readable deck, the private library, credentials or subscriptions. Keys are tied to the browser's origin. Trust every project hosted on that origin. Use HTTPS.

The Research section lists in-depth decks released between the main ones. Its manifest and decks are ordinary encrypted library files. Track names and topics come from those files, never from this repository. A track may ask in the manifest to be listed in the Discover section instead, which has a tab and a streak per track and a filter per subject. Any deck, main ones included, may end with multiple-choice test questions. The app marks each answer, shows the explanation and keeps the score on the phone. Each track's streak has its own colour, and one switch in the settings hides every streak. A research deck may carry key terms, shown as definition cards and behind a Key terms button, and figures. A figure is a short list of lines, shapes and labels inside the encrypted deck. The app builds it as SVG nodes and never parses it as markup. Equations are rendered on the phone by the bundled KaTeX 0.16.47 in `math/`, under its MIT license. Two inline `style` attributes were removed from that build so it runs under the strict content policy; the reader sets those widths itself. Keep the private validator on the same KaTeX version.

On shell or asset changes, increment the cache version in `sw.js` and keep its asset list current. Library updates use a separate encrypted cache. Host the whole directory at one path, with the manifest, service worker and index side by side. The included fonts have OFL licenses in `fonts/`.

The reader uses the cover in lists and the selected illustration on each card. The service worker saves the gallery on installation. The first 11 prints have custom layouts. Each subsequent WebP sheet holds 16 square illustrations in row order. Add future sheets at the end so existing cards keep their illustrations. When adding a sheet, include the matching CSS rule, update the offline asset count and update the private writing guide. Keep the choice of figures and source links inside the encrypted files.
