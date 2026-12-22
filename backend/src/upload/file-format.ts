import { BadRequestException } from '@nestjs/common';
import { open } from 'node:fs/promises';
import { extname } from 'node:path';
import * as zip from 'yauzl';

const signatures: Record<string,string> = {
  '.pdf': '255044462d', '.png': '89504e470d0a1a0a', '.jpg': 'ffd8ff', '.jpeg': 'ffd8ff',
  '.doc': 'd0cf11e0a1b11ae1', '.docx': '504b0304', '.xlsx': '504b0304',
};

// Read only directory metadata, never unpack the uploaded archive.
function officePackage(file:string, required:string) {
  return new Promise<boolean>(resolve=>{
    zip.open(file,{lazyEntries:true,autoClose:true},(error,archive)=>{
      if (error || !archive) return resolve(false);
      let bytes=0, document=false, manifest=false;
      const rejectFile = () => { archive.close(); resolve(false); };
      archive.on('error',rejectFile);
      if (archive.entryCount > 4096) return rejectFile();
      archive.on('entry',entry=>{
        bytes += entry.uncompressedSize;
        if (entry.isEncrypted() || bytes > 150*1024*1024 || /vbaProject\.bin$/i.test(entry.fileName)) return rejectFile();
        if (entry.fileName === required && entry.uncompressedSize > 0) document=true;
        if (entry.fileName === '[Content_Types].xml') manifest=true;
        archive.readEntry();
      });
      archive.on('end',()=>resolve(manifest && document));
      archive.readEntry();
    });
  });
}

export async function validateFileFormat(file:string, name:string) {
  const ext=extname(name).toLowerCase();
  const handle=await open(file,'r');
  try {
    const buf=Buffer.alloc(8192);
    const {bytesRead}=await handle.read(buf,0,buf.length,0);
    const head=buf.subarray(0,bytesRead);
    let valid=ext === '.txt' ? head.length > 0 && !head.includes(0)
      : !!signatures[ext] && head.subarray(0,8).toString('hex').startsWith(signatures[ext]);
    if (valid && (ext === '.docx' || ext === '.xlsx'))
      valid=await officePackage(file,ext === '.docx' ? 'word/document.xml':'xl/workbook.xml');
    if (!valid) throw new BadRequestException('Nội dung không khớp định dạng tệp được phép hoặc vượt giới hạn xử lý.');
  } finally { await handle.close(); }
}
