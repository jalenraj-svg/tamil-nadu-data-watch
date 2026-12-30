# Temporary: first page of public documents, to confirm what each one is. Nothing is saved.
import re, subprocess, urllib.request, tempfile, os, time, urllib.parse
UA = {'User-Agent': 'TamilNaduDataWatch/1.0 (+https://tamil-nadu-data-watch.tndatawatch.workers.dev)'}
C = 'https://civilengghub.in/wp-content/uploads/'
L = [C+x for x in ['2026/11/SOR_2026-2027_Volume_I_Corrected.pdf','2026/11/SOR_2026-2027_Volume_II.pdf','2026/11/SOR_2026-2027_Volume_III.pdf','2025/08/VOLUME-I-1.pdf','2025/08/VOLUME-II-1.pdf','2025/08/VOLUME-III-1.pdf',
 '2025/09/PLINTH_AREA_RATES_2025.pdf','2026/06/TNHM-PS-SSRB-V1-P1.pdf','2026/12/TA-Rules-2005.pdf','2026/12/49_III_1a_2026-1-Amendment.pdf','2026/09/GO_NO_140-test-charges-3.pdf','2026/07/QC-THREE-TYRE-SYSTEMS-G-O-323.pdf','2026/07/other-agencies-GO.pdf','2026/01/Pension-TAPS-G.O-1.pdf','2026/01/G.O.267-Dt-23.12.2025-FSF-Pension-Disbursing-Officer-Level-1.pdf','2026/09/TENDER-RULES-CIRCULAR-16.09.2026.pdf','2026/12/195th-BOE_Minutes.pdf','2025/09/Milling-Go.pdf','2026/02/LA-PROCEDURES-BOOK-2023-1.pdf','2025/09/Test-Charges-1.pdf']]
L += ['https://www.tnhighways.tn.gov.in/pdf/HD_SOR_2021-22.pdf', 'https://www.tnhighways.tn.gov.in/pdf/PWD%20SOR%202021-22.pdf', 'https://wrd.tn.gov.in/wp-content/uploads/2024/09/SOR-2022-23-WRD.pdf']
for u in L:
    try:
        with urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60) as r: b = r.read(90000000)
        f = tempfile.mktemp('.pdf'); open(f, 'wb').write(b)
        n = re.search(r'Pages:\s+(\d+)', subprocess.run(['pdfinfo', f], capture_output=True, text=True).stdout)
        t = subprocess.run(['pdftotext', '-l', '3', '-layout', f, '-'], capture_output=True, text=True).stdout
        if len(t.split()) < 25:
            subprocess.run(['pdftoppm', '-l', '1', '-r', '130', '-png', f, f]); g = [x for x in os.listdir(os.path.dirname(f)) if x.startswith(os.path.basename(f)) and x.endswith('.png')]
            t = 'OCR: ' + subprocess.run(['tesseract', os.path.dirname(f)+'/'+g[0], '-', '-l', 'eng'], capture_output=True, text=True).stdout if g else ''
        print('OUT|', u.rsplit('/', 1)[1], '| MB', round(len(b)/1e6, 1), '| pages', n and n[1], '|', re.sub(r'\s+', ' ', t)[:900])
    except Exception as e: print('OUT|', u.rsplit('/', 1)[1], '| ERR', str(e)[:120])
    time.sleep(1)
