// The API exposes calendar dates without a time zone. Preserve their local day.
export function displayAcademicDate(value:string) {
  return value.replace(/^(\d{4})-(\d{2})-(\d{2})$/, '$3/$2/$1');
}
