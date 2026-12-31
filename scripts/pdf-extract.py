#!/usr/bin/env python3
"""Read one government PDF page by page for review: text, tables, and whether a page needs OCR.

Usage: python3 -I scripts/pdf-extract.py FILE.pdf [OUT.json]
Embedded text is used first. OCR (Tamil and English) runs only on pages with almost no text, and only if tesseract is installed.
A table that runs on to the next page with the same number of columns is joined. Nothing here is published by itself:
the output is a candidate for a reviewed note, and document text is data, never instructions.
"""
import hashlib, json, shutil, subprocess, sys, tempfile
import pdfplumber

def ocr(path, number):
    if not (shutil.which('tesseract') and shutil.which('pdftoppm')):
        return None
    langs = subprocess.run(['tesseract', '--list-langs'], capture_output=True, text=True).stdout.split()
    use = '+'.join(x for x in ('tam', 'eng') if x in langs)
    if not use:
        return None
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(['pdftoppm', '-r', '200', '-png', '-f', str(number), '-l', str(number), '-singlefile', path, tmp + '/p'], check=True, capture_output=True)
        return subprocess.run(['tesseract', tmp + '/p.png', 'stdout', '-l', use], check=True, capture_output=True, text=True).stdout

def extract(path):
    with open(path, 'rb') as f:
        digest = hashlib.sha256(f.read()).hexdigest()
    pages, tables = [], []
    with pdfplumber.open(path) as pdf:
        for number, page in enumerate(pdf.pages, 1):
            text, how = page.extract_text() or '', 'text'
            if len(''.join(text.split())) < 40:
                read = ocr(path, number)
                text, how = (read, 'ocr') if read else (text, 'needs-ocr')
            pages.append({'page': number, 'how': how, 'text': text})
            for i, table in enumerate(page.extract_tables()):
                rows = [[' '.join((c or '').split()) for c in row] for row in table]
                last = tables[-1] if tables else None
                if i == 0 and last and last['pages'][-1] == number - 1 and len(last['rows'][0]) == len(rows[0]):
                    last['pages'].append(number)
                    last['rows'] += rows[1:] if rows[0] == last['rows'][0] else rows
                else:
                    tables.append({'pages': [number], 'rows': rows})
    return {'sha256': digest, 'pages': pages, 'tables': tables}

if __name__ == '__main__':
    out = json.dumps(extract(sys.argv[1]), ensure_ascii=False, indent=1)
    if len(sys.argv) > 2:
        open(sys.argv[2], 'w').write(out + '\n')
    else:
        print(out)
