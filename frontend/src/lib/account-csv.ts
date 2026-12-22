// Preserve Vietnamese text and quoted fields. Spreadsheet cells always contain data.
export function accountCsv(rows: string[][]) {
  return '\uFEFF' + rows.map(row => row.map(value => {
    const clean = value.replace(/[\r\n\t]+/g, ' ');
    const field = /^\s*[=+@-]/u.test(clean) ? "'" + clean : clean;
    return '"' + field.replace(/"/g, '""') + '"';
  }).join(',')).join('\r\n');
}
