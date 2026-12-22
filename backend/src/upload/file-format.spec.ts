import { resolve, join } from 'node:path';
import { tmpdir } from 'node:os';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { validateFileFormat } from './file-format';
import { zipSync, strToU8 } from 'fflate';

describe('Định dạng tệp học vụ',()=>{
  it('đối chiếu phần đầu tệp với loại tài liệu đã chọn',async()=>{
    const file=resolve(__dirname,'../../test/fixtures/admission-sample.pdf');
    await expect(validateFileFormat(file,'ho-so.pdf')).resolves.toBeUndefined();
    await expect(validateFileFormat(file,'ho-so.jpeg')).rejects.toThrow('định dạng');
  });
  it('đọc danh mục bảng tính và văn bản UTF-8',async()=>{
    const dir=await mkdtemp(join(tmpdir(),'format-fixture-'));
    try {
      const file=join(dir,'diem.xlsx');
      await writeFile(file,zipSync({'[Content_Types].xml':strToU8('<Types/>'),'xl/workbook.xml':strToU8('<workbook/>')}));
      await expect(validateFileFormat(file,'diem.xlsx')).resolves.toBeUndefined();
      await expect(validateFileFormat(file,'hoso.docx')).rejects.toThrow('định dạng');
      const note=join(dir,'nhan-xet.txt');
      await writeFile(note,'Đạt yêu cầu','utf8');
      await expect(validateFileFormat(note,'nhan-xet.txt')).resolves.toBeUndefined();
    } finally {
      await rm(dir,{recursive:true,force:true});
    }
  });
});
