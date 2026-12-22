// Open pages and a rising sun, drawn for the graduate portal.
export function Wordmark() {
  return <span className="flex items-center gap-2.5 whitespace-nowrap sm:gap-3">
    <svg className="h-9 w-9 shrink-0 sm:h-11 sm:w-11" viewBox="0 0 48 48" fill="currentColor" aria-hidden="true">
      <circle cx="24" cy="10" r="6" fill="#b68943"/>
      <path d="M3 11q11 1 19 11v12Q14 23 3 22zm42 0q-11 1-19 11v12q8-11 19-12z"/>
      <path d="M3 26q10 0 21 14 11-14 21-14v6q-11 1-21 13Q14 33 3 32Z"/>
      <path d="M3 36q8 1 14 8H3zm42 0q-8 1-14 8h14z"/>
    </svg>
    <span>
      <span className="block font-display text-[17px] font-semibold leading-tight tracking-tight sm:text-[22px]">Đào tạo sau đại học</span>
      <span className="mt-0.5 block text-xs font-medium tracking-[.04em] opacity-90 sm:text-xs">Phân hiệu Cà Mau</span>
    </span>
  </span>;
}
