# CLAS 104 reader

`/history/` is a static Next.js route using the existing site’s deployment, global JetBrains Mono typography, and monochrome styling. It contains all 35 original study-note subsections and the 418 resource entries in the source manifest.

Search, module filtering, subsection permalinks, previous/next navigation, resource links, and Markdown/ZIP downloads are available. The last subsection is stored in browser local storage.

## Updating notes

From the repository root:

```sh
python3 scripts/prepare-history.py /absolute/path/to/the/notes/outputs
npm run build
```

The input directory must contain the original manifest, `subsections/`, complete Markdown file, and ZIP archive. The converter uses structured React text rather than raw HTML. Downloads are served from `/history/downloads/`.
