// Decorative architectural linework shared by the portal and the report masthead.
export function Campus({className}: {className?: string}) {
  return <svg aria-hidden="true" focusable="false" className={className} viewBox="0 0 660 290"
    fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinejoin="round" strokeLinecap="round">
    <g opacity=".35">
      {[109,117,150,184,218].map(r=><circle key={r} cx="330" cy="234" r={r} strokeDasharray={r===117?'2 5':undefined}/>)}
      <path d="M330 0v82M48 172h564M88 100h84m308 0h94M86 83h32m386-15h59"/>
      <path d="M60 190 183 71m280-14 150 146M175 182l155-163 155 163"/>
    </g>
    <g strokeWidth="1.5">
      <path d="M17 265h626m-576 7h526m-405 7h284M202 257h256l12 15H190zM198 262h264M194 267h272"/>
      <path d="M232 130v110h196V130m-201 4h206M192 110l138-62 138 62zM199 110v8h262v-8M205 118v10h250v-10m-249 6h248"/>
      <path d="M220 104l110-49 110 49zM276 95h32m44 0h32m-98-5h20m48 0h20"/>
      <circle cx="330" cy="84" r="15"/><circle cx="330" cy="84" r="11.2"/>
      <path d="M330 77v7l5 3M330 48V19c12-5 22 8 34 2v17c-12 6-22-7-34-2"/>
      {Array.from({length:30},(_,i)=><path key={i} d={`M${211+i*8.2} 119v3`} />)}
      {[213,256,299,342,385,428].map(x=><g key={x} transform={`translate(${x},128)`}>
        <path d="M-2 0h23v6h-23zM1 6v5h17V6M4 11 2 110h15L15 11M0 110h19v7H0zM-2 117h23v8h-23z"/>
        <path opacity=".65" d="M7 15 6 106M12 15l1 91M0 3h19M1 113h17"/>
      </g>)}
      {[234,277,320,363,406].map(x=><g key={x} transform={`translate(${x},151)`}>
        <path d="M0 88V10a10 10 0 0 1 20 0v78M0 14h20M0 20h20M0 51h20M0 59h20M10 1v87"/>
        <path opacity=".55" d="M4 22v27m12-27v27M4 63v24m12-24v24"/>
      </g>)}
      {[false,true].map(right=><g key={String(right)} transform={right?'translate(660) scale(-1 1)':undefined}>
        <path d="M210 119h-92l-39 29h129M103 130h103m-113 8h114M82 148v9h126M87 157v80M87 201h122M87 204h122M87 211h122M76 238h133M77 244h132M68 252h140M50 258h153"/>
        {[95,124,153,182].map(x=><g key={x} transform={`translate(${x},165)`}>
          <path d="M0 31V8a8 8 0 0 1 16 0v23zM8 0v31M0 11h16M0 15h16m-18 19h20M0 50h16v19H0zM8 50v19M0 54h16"/>
        </g>)}
        <path d="M47 257v-53m0 39-13-15m13 5 12-18m-12 9-6-9m6 36 15-16M48 242c14 5 34-2 27-19 9-14-3-27-10-27 3-28-35-31-35-4-15 0-19 23-10 29-10 19 12 28 27 21"/>
        <path opacity=".65" d="M33 201q1-24 20-19M21 213q0-9 8-13m35 33q10-2 5-14"/>
      </g>)}
    </g>
  </svg>;
}
