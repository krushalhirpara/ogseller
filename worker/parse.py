"""Bounded, read-only workbook parser. No extraction to disk."""
import csv
import io
import datetime
import json
import sys
from pathlib import Path
from zipfile import ZipFile
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/".venv"))

def members(z,limit,budget):
    if len(z.infolist())>limit:
        raise ValueError("Too many archive members")
    for f in z.infolist():
        name=f.filename.replace(chr(92),"/")
        budget[0]-=f.file_size
        if name.startswith("/") or ":" in name or ".." in name.split("/") or f.flag_bits&1 or budget[0]<0 or f.file_size>300*max(1,f.compress_size) or "vbaproject" in name.lower():
            raise ValueError("Unsafe, encrypted or oversized archive")
    return [f for f in z.infolist() if not f.is_dir()]

def extract(data,name):
    if len(data)>10*1024**2:
        raise ValueError("10 MB file limit")
    budget=[64*1024**2]
    sheets=[]
    total=0
    def add(title,source):
        nonlocal total
        rows=[]
        for row in source:
            total+=len(row)
            if len(rows)>10000 or len(row)>100 or total>350000 or len(sheets)>=24:
                raise ValueError("Use up to 10,000 data rows per sheet, 100 columns and 350,000 cells")
            values=[]
            for v in row:
                if isinstance(v,datetime.datetime):
                    v=v.date()
                if isinstance(v,float) and v.is_integer():
                    v=int(v)
                if isinstance(v,(float,int)) and abs(v)>=10**15:
                    raise ValueError("Long numeric value. Export identifiers as text")
                s="" if v is None else str(v).strip()
                if len(s)>2048 or chr(0) in s:
                    raise ValueError("Invalid or oversized cell")
                values.append(s)
            rows.append(values)
        if not rows or not any(rows[0]) or len(set(rows[0]))!=len(rows[0]) or "" in rows[0] or len(rows)<2:
            raise ValueError("Every sheet needs unique, non-empty first-row headers and data")
        sheets.append(dict(name=title,headers=rows[0],rows=rows[1:]))
    def parse(raw,title,nested=False):
        ext=Path(title).suffix.lower()
        stream=io.BytesIO(raw)
        if ext==".csv":
            add(title,csv.reader(io.TextIOWrapper(stream,encoding="utf-8-sig",newline=""),strict=True))
        elif ext==".xlsx":
            with ZipFile(stream) as z:
                members(z,500,budget)
            import openpyxl
            book=openpyxl.load_workbook(stream,read_only=True,data_only=False,keep_links=False)
            def cells(sheet):
                sheet.reset_dimensions()
                for row in sheet:
                    if any(c.data_type in ("f","e") for c in row):
                        raise ValueError("Export formula-free values without cell errors")
                    yield [c.value for c in row]
            for sheet in book.worksheets:
                add(title+" / "+sheet.title,cells(sheet))
            book.close()
        elif ext==".xls":
            import xlrd
            book=xlrd.open_workbook(file_contents=raw,on_demand=True)
            for index in range(book.nsheets):
                sh=book.sheet_by_index(index)
                add(title+" / "+sh.name,([xlrd.xldate_as_datetime(c.value,book.datemode) if c.ctype==xlrd.XL_CELL_DATE else c.value for c in sh.row(i)] for i in range(sh.nrows)))
                book.unload_sheet(index)
        elif ext==".zip" and not nested:
            with ZipFile(stream) as z:
                for f in members(z,12,budget):
                    parse(z.read(f),f.filename,True)
        else:
            raise ValueError("Only CSV, XLS, XLSX and one ZIP layer are accepted")
    parse(data,name)
    if not sheets:
        raise ValueError("No sheets found")
    return sheets

if __name__=="__main__":
    try:
        print(json.dumps(extract(sys.stdin.buffer.read(10485761),sys.argv[1]),allow_nan=False))
    except Exception as e:
        print(json.dumps({"error":str(e)[:180] if type(e) is ValueError else "Could not parse file. Check format and encoding."}))
