# Kindling

Installable Android-friendly reader for a private collection of short decks. Publish this directory at the root of the public GitHub Pages repository. No build step, external fonts, analytics or account service are required.

Open the site in Chrome, then select **Add to Home screen → Install**. Open the installed app and share the registration privately with the library owner. Keep its browser profile and site data intact. Previously opened decks work offline. Tap on either side, swipe, or use the arrow keys. Reach the source card to finish a deck.

## Public repository boundary

Only the static app, bundled artwork, fonts, public push configuration and encrypted files belong here. Never commit a readable deck, the private library, credentials or subscriptions. Keys are tied to the browser's origin. Trust every project hosted on that origin. Use HTTPS.

The Research section lists in-depth decks released between the main ones. Its manifest and decks are ordinary encrypted library files. Track names and topics come from those files, never from this repository. A track may ask in the manifest to be listed in the Discover section instead, which has a tab and a streak per track and a filter per subject. Any deck, main ones included, may end with multiple-choice test questions. The app marks each answer, shows the explanation and keeps the score on the phone. Each track's streak has its own colour, and one switch in the settings hides every streak. A research deck may carry key terms, shown as definition cards and behind a Key terms button, and figures. A figure is a short list of lines, shapes and labels inside the encrypted deck. The app builds it as SVG nodes and never parses it as markup. Equations are rendered on the phone by the bundled KaTeX 0.16.47 in `math/`, under its MIT license. Two inline `style` attributes were removed from that build so it runs under the strict content policy; the reader sets those widths itself. Keep the private validator on the same KaTeX version.

On shell or asset changes, increment the cache version in `sw.js` and keep its asset list current. Library updates use a separate encrypted cache. Host the whole directory at one path, with the manifest, service worker and index side by side. The included fonts have OFL licenses in `fonts/`.

The reader uses the cover in lists and the selected illustration on each card. The service worker saves the gallery on installation. The first 11 prints have custom layouts. An opening print is shown whole on a phone, never cropped. Each sheet is 1254 pixels wide, so a print from a sheet of 16 is about 313 pixels wide and looks soft when shown much larger than that. Each subsequent WebP sheet holds 16 square illustrations in row order. Add future sheets at the end so existing cards keep their illustrations. When adding a sheet, include the matching CSS rule, update the offline asset count and update the private writing guide. Keep the choice of figures and source links inside the encrypted files.

## What stays on the phone

Saved cards, notes, stashes, cards the reader writes, review dates, quiz answers, the daily goal, reading days and milestones are kept in the browser's storage and never leave the phone. A saved card is stored as the name of its deck and the card's place in the file, with a short fingerprint of its text. No deck text is written outside the encrypted files, and the reader takes the text from the deck each time. Add new cards at the end of a published deck where possible. A card moved by an insertion is found again by its fingerprint, and a corrected card by its place.

The bookmark under a card saves it, and a second tap opens its note and stashes. Review brings back saved cards after 1, 3, 7, 14, 30, 60 and 120 days, and a missed card starts again. With the setting on, finishing a research deck adds its key terms to the review. The daily quiz draws up to five questions from finished decks, missed ones first. The daily goal counts cards read, cards reviewed and quiz questions answered, and each card counts once a day.

Listening reads a deck with a voice installed on the phone, one sentence at a time, so a pause resumes at the sentence it interrupted. It waits while test questions are on screen and goes on after them. The settings list the phone's English voices, those kept on the phone first, with a button to hear the choice. A voice marked online may send the text it reads to its own service, so prefer one kept on the phone. Equations are not read symbol by symbol: a lone symbol keeps its letters, and anything longer is announced as a formula or an equation.

Search reads every published deck, fetching the ones not yet on the phone, and keeps their text in memory only. A deck may carry a `subject` in the index or in the research manifest. Without one, the reader uses the topic of a research deck and the category of a main deck. Subject names come from the encrypted files, like track names.

The backup in the settings writes these records to one file. Restoring adds them to what the phone already has. The file holds no deck and no key, so a new phone still needs its registration approved. A restored file is read as untrusted text: only the fields the reader writes are kept.
