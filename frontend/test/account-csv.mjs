import { strict as assert } from 'node:assert';
import { accountCsv } from '../src/lib/account-csv.ts';

const output = accountCsv([['Tên','Đơn vị','Số'],['Vũ "An", Bình','Khoa\r\n1','+84999999999'],['  =1','@Mã','-1']]);
assert.equal(output,'\uFEFF"Tên","Đơn vị","Số"\r\n"Vũ ""An"", Bình","Khoa 1","\'+84999999999"\r\n"\'  =1","\'@Mã","\'-1"');
console.log('Account CSV passed: Unicode, quotes, line breaks, spreadsheet text.');
