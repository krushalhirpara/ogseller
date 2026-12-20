import io, unittest
from zipfile import ZipFile
from parse import extract
import openpyxl

class Cases(unittest.TestCase):
    def test_csv(self):
        self.assertEqual(extract(b"Ref,SKU\n001,TEST","file.csv")[0]["rows"][0][0],"001")
    def test_archive(self):
        stream=io.BytesIO()
        with ZipFile(stream,"w") as z:
            z.writestr("../report.csv","a,b\n1,2")
        with self.assertRaises(ValueError):
            extract(stream.getvalue(),"report.zip")
    def test_workbook(self):
        book=openpyxl.Workbook()
        sheet=book.active
        sheet.append(["id"])
        sheet.append(["00001"])
        other=book.create_sheet("more")
        other.append(["id"])
        other.append(["002"])
        def read():
            f=io.BytesIO()
            book.save(f)
            return extract(f.getvalue(),"test.xlsx")
        self.assertEqual(len(read()),2)
        other.append(["=1+1"])
        with self.assertRaises(ValueError):
            read()
    def test_headers(self):
        with self.assertRaises(ValueError):
            extract(b"a,a\n1,2","file.csv")

if __name__=="__main__":
    unittest.main()
