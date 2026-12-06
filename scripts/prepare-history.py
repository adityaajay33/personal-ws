"""Convert the existing CLAS104 notes to the website reader's structured data."""
import json
import re
import shutil
import sys
from pathlib import Path

source = Path(sys.argv[1]).resolve()
root = Path(__file__).resolve().parents[1]
manifest = json.loads((source / 'manifest.json').read_text())
pages = []
for entry in manifest['pages']:
    raw = (source / entry['file']).read_text()
    body = raw.split('\n## Video, reading, and reference links\n')[0]
    body = body.split('Original study notes based on the course page; linked readings and videos have not been independently reviewed.\n\n', 1)[1]
    blocks = []
    paragraph = []

    def flush():
        if paragraph:
            blocks.append(dict(type='paragraph', text=' '.join(paragraph)))
            paragraph.clear()

    for line in body.splitlines():
        if line.startswith('## '):
            flush()
            blocks.append(dict(type='heading', text=line[3:]))
        elif match := re.match(r'^(?:- |(\d+)\. )(.*)', line):
            flush()
            blocks.append(dict(type='item', text=match[2], number=int(match[1]) if match[1] else None))
        elif not line.strip():
            flush()
        else:
            paragraph.append(line.strip())
    flush()
    assert blocks, entry['id']
    resources = entry['resources']
    assert all(r['url'].startswith(('https://', 'http://')) for r in resources)
    pages.append(dict(id=entry['id'], module=entry['module'], title=entry['title'], url=entry['url'],
                      blocks=blocks, resources=resources, search=' '.join(b['text'] for b in blocks)))

assert len(pages) == 35 and len({p['module'] for p in pages}) == 12
(root / 'app/history/course.json').write_text(json.dumps(dict(pages=pages), ensure_ascii=False, separators=(',', ':')) + '\n')
downloads = root / 'public/history/downloads'
downloads.mkdir(parents=True, exist_ok=True)
for name in ['CLAS104_complete.md', 'CLAS104_study_notes.zip', 'manifest.json']:
    shutil.copy2(source / name, downloads / name)
shutil.copytree(source / 'subsections', downloads / 'subsections', dirs_exist_ok=True)
print(f'Prepared {len(pages)} sections, {sum(len(p["resources"]) for p in pages)} resource links.')
