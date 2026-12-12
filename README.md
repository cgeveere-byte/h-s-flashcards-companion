# h-s-flashcards-companion

Browser editor for the [h-s-flashcards](https://github.com/cgeveere-byte/h-s-flashcards) Home Screens plugin.

- Flat groups
- Enable/disable cards
- Edit question and answer
- Per-side durations (default 5s)
- Image filenames (relative, e.g. `images/card1-front.jpg`)
- Export `index.json` and each `cards.json`

## Run

```bash
npm install
npm run dev
```

Copy the exported JSON into `groups/<name>/` on the Pi. Drop image files into `groups/<name>/images/` using the same filenames.
