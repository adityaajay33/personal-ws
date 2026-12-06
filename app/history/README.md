# CLAS 104 reader

`/history/` is a static Next.js route using the existing site's deployment. It includes all 35 original study-note subsections and the 418 resource entries in the source manifest.

The **Listen** button uses the browser's Web Speech API. No narration API key, subscription, generated MP3 files, or new npm dependency is required. Device voices are preferred; available voices and pronunciations vary by browser and OS. The selected voice, speed, and last subsection are stored in browser local storage. Playback is divided into short sentence-sized chunks; pausing and resuming repeats the current chunk for reliable operation across speech engines. Choosing a different subsection cancels playback. The reader does not automatically play audio.

The UI highlights the active text block and exposes progress, stop, pause/resume, voice, and speed controls. Unsupported browsers receive a clear fallback message. Browser-native synthesis is not a downloadable audio recording and background playback depends on the browser.

## Updating notes

From the repository root:

```sh
python3 scripts/prepare-history.py /absolute/path/to/the/notes/outputs
node --test app/history/narrator.test.mjs
npm run build
```

The input directory must contain the original manifest, `subsections/`, complete Markdown file, and ZIP archive. The converter uses structured React text rather than raw HTML, preserving the notes without accepting executable markup. Downloads are served from `/history/downloads/`.
