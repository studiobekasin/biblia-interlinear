# Extracts the Berean interlinear table (bsb_tables.xlsx, public domain since 2023) to a compact TSV
# used only to CHECK our Hebrew/Greek data (tools/check-berean.mjs). Standard library only.
#   python -I tools/berean-extract.py tools/src/berean/bsb_tables.xlsx tools/src/berean/bsb_words.tsv
import sys, zipfile, xml.etree.ElementTree as ET

src, out = sys.argv[1], sys.argv[2]
z = zipfile.ZipFile(src)
ns = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'
ss = []
for ev, el in ET.iterparse(z.open('xl/sharedStrings.xml')):
    if el.tag == ns + 'si':
        ss.append(''.join(t.text or '' for t in el.iter(ns + 't')))
        el.clear()

# the data sheet is the largest worksheet
sheet = max((i for i in z.infolist() if i.filename.startswith('xl/worksheets/sheet')), key=lambda i: i.file_size).filename

def col(ref):
    n = 0
    for ch in ref:
        if ch.isalpha():
            n = n * 26 + ord(ch.upper()) - 64
        else:
            break
    return n - 1

rows = 0
with open(out, 'w', encoding='utf-8', newline='\n') as f:
    for ev, el in ET.iterparse(z.open(sheet)):
        if el.tag != ns + 'row':
            continue
        vals = {}
        for c in el.iter(ns + 'c'):
            v = c.find(ns + 'v')
            t = c.get('t')
            x = v.text if v is not None else ''.join(i.text or '' for i in c.iter(ns + 't'))
            if t == 's' and x:
                x = ss[int(x)]
            vals[col(c.get('r'))] = (x or '').replace('\t', ' ').replace('\n', ' ').strip()
        el.clear()
        if not vals:
            continue
        m = max(vals)
        f.write('\t'.join(vals.get(i, '') for i in range(m + 1)) + '\n')
        rows += 1
print('rows', rows, 'sheet', sheet)
