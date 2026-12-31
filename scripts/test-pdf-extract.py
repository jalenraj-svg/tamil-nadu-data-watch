# Run by hand: python3 scripts/test-pdf-extract.py (needs pdfplumber and reportlab).
import importlib.util, os, tempfile
from reportlab.platypus import SimpleDocTemplate, Table, Paragraph, PageBreak, TableStyle
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib import colors

spec = importlib.util.spec_from_file_location('x', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'pdf-extract.py'))
x = importlib.util.module_from_spec(spec); spec.loader.exec_module(x)
style = getSampleStyleSheet()['Normal']
rows = [['S.No', 'Service', 'Post']] + [[str(i), 'Municipal Service', f'Post {i}'] for i in range(1, 61)]
with tempfile.TemporaryDirectory() as tmp:
    path = tmp + '/t.pdf'
    SimpleDocTemplate(path).build([Paragraph('Appendix of posts for direct recruitment, a test document only.', style),
        Table(rows, style=TableStyle([('GRID', (0, 0), (-1, -1), 1, colors.black)]), repeatRows=1), PageBreak(), Paragraph('.', style)])
    d = x.extract(path)
assert len(d['tables']) == 1 and d['tables'][0]['pages'] == [1, 2] and len(d['tables'][0]['rows']) == 61, d['tables']
assert [p['how'] for p in d['pages'][:2]] == ['text', 'text'] and d['pages'][2]['how'] in ('ocr', 'needs-ocr')
print('PDF extraction checks passed')
