# Makes a "Pre Reading List" as PDF in the form of the printed one, with invented meters only. rows: (AC no, address, category, meter no, date dd-mm-yy, reading)
# An address longer than 34 letters goes on in a second line, as on paper. With STELCO the meter number, date and reading stand one line lower.
def make_pdf(path, title, rows, per=34):
    esc = lambda s: s.replace('\\', '\\\\').replace('(', '\\(').replace(')', '\\)'); pages = []
    for p in range(0, max(1, len(rows)), per):
        T = [(198, 770, 'L.Sample Power House'), (214, 743, title), (39, 701, 'AC No.'), (97, 701, 'Consumer Address'), (447, 701, 'Read'), (286, 701, 'Meter No'), (270, 701, 'Cat'), (2, 727, 'Area: Area 1'), (413, 701, 'Date'), (423, 712, 'Previous'), (501, 701, 'Read'), (478, 701, 'Date'), (493, 712, 'New'), (3, 701, 'VO #')]; y = 686
        for i, (ac, addr, cat, no, date, read) in enumerate(rows[p:p + per]):
            cut = addr.rfind(' ', 0, 35) if len(addr) > 34 else len(addr); low = 8 if cat == 'STELCO' else 0
            T += [(3, y, str(p + i + 1)), (39, y, ac), (99, y, addr[:cut]), (264 if low else 273, y, cat), (286, y - low, no), (405, y - low, date), (446, y - low, read)]
            if addr[cut:].strip(): T.append((97, y - 9, addr[cut:].strip()))
            y -= 18
        if p + per >= len(rows): T += [(421, 60, 'Total Count:'), (519, 60, str(len(rows))), (0, 63, 'DC: Disconnected'), (420, 52, 'Checked By')]
        T += [(490, 36, 'Page:'), (519, 36, str(p // per + 1)), (345, 36, 'Print Date:')]
        pages.append('\n'.join(f'BT /F1 7 Tf 1 0 0 1 {x} {y} Tm ({esc(t)}) Tj ET' for x, y, t in T if t).encode('latin-1'))
    n = len(pages); O = ['<< /Type /Catalog /Pages 2 0 R >>', f'<< /Type /Pages /Count {n} /Kids [{" ".join(f"{4 + 2 * i} 0 R" for i in range(n))}] >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>']; out = b'%PDF-1.4\n'; at = []
    objs = [o.encode() for o in O]
    for i, c in enumerate(pages): objs += [f'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents {5 + 2 * i} 0 R >>'.encode(), b'<< /Length %d >>\nstream\n' % len(c) + c + b'\nendstream']
    for i, o in enumerate(objs): at.append(len(out)); out += b'%d 0 obj\n' % (i + 1) + o + b'\nendobj\n'
    x = len(out); out += b'xref\n0 %d\n0000000000 65535 f \n' % (len(objs) + 1) + b''.join(b'%010d 00000 n \n' % a for a in at) + b'trailer << /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF' % (len(objs) + 1, x); open(path, 'wb').write(out)
