import { memo, useId } from 'react';

// A two-colour river engraving. Local ids keep the SVG reusable inside the portal.
export const Delta = memo(function Delta({ className }: { className?: string }) {
  const id = useId().replace(/:/g, '');
  const trees = [[-26,276,1.19],[57,270,.84],[126,269,.61],[182,268,.45],
    [231,265,.32],[277,264,.22],[819,289,-1.31],[757,275,-.84],[692,274,-.66],
    [637,269,-.48],[590,266,-.36],[550,265,-.24]];
  return <svg className={className} aria-hidden="true" focusable="false" viewBox="0 0 800 406" fill="none" strokeLinecap="round" strokeLinejoin="round">
    <defs>
      <g id={id+'tree'}>
        <g stroke="#acc1a3" strokeWidth="2">
          <path fill="#173b31" d="M-11 0Q-4-74-28-113L-71-149Q-13-120-4-100Q8-138-4-180Q17-153 8-119L56-161L13-104Q1-55 11 0Z"/>
          {[-72,-55,-39,-19,24,41,67,80].map((x,i)=><path key={x} d={`M0 ${-76+i%4*9}Q${x*.22} -43 ${x*.66} -33T${x} 0 M${x*.66} -33q${-x*.28} 8 ${-x*.3} 34`}/>)}
          <path d="M-50-132L-77-176M-23-110L-34-165M21-115L73-139M38-138L44-182M-3-76L-6-99"/>
        </g>
        {[[-68,-168],[-20,-191],[56,-174],[13,-159],[-45,-147],[85,-150]].map(([x,y],i)=>
          <g key={x} transform={`translate(${x} ${y}) scale(${i===5?.66:1})`}>
            <path fill={i%2?'#2d5544':'#24493d'} stroke="#88a88d" strokeWidth="1.6" d="M-53 9Q-61 1-48-11Q-55-24-31-22Q-22-42-4-33Q18-44 29-27Q57-28 50-10Q76 9 43 13Q26 31 6 19Q-15 29-30 18Q-51 23-53 9Z"/>
            <path stroke="#a2b995" d="M-43 4q6-8 15-5q6-11 17-5M7 8q7-9 14-5q10-11 21-4M-22-19q5-8 14-5q8-5 17-2"/>
            <path stroke="#baad75" strokeWidth="1.8" d="M-36-8l6-4m5 19l6-3m16 6l6-4m10-22l6-3m8 11l6-4M-8-14l6-4"/>
          </g>)}
      </g>
      <path id={id+'bird'} d="M0 0q14-2 20 9Q26-4 43-7Q29-1 21 13Q14 3 0 0" fill="#edd6a4"/>
    </defs>
    <g stroke="#cbb27c" opacity=".51">
      {[82,88,100,125,161].map(r=><circle key={r} cx="451" cy="210" r={r} strokeDasharray={r>110?'1 6':undefined}/>)}
      <path d="M179 139h86m13 0h61m-116 8h79m-50 7h76m199 14h61m9 0h54m-146 8h91M265 219h134m-120-7h106"/>
    </g>
    <circle cx="451" cy="210" r="75" fill="#ebce92"/>
    <path stroke="#476655" strokeWidth="2" d="M363 206h66m-44 9h20m74-19h59m-75 6h47m-135 27h144m-147 6h151m-125 6h109"/>
    <use href={'#'+id+'bird'} transform="translate(282 89) rotate(-7)"/>
    <use href={'#'+id+'bird'} transform="translate(252 60) scale(.62)"/>
    <use href={'#'+id+'bird'} transform="translate(339 80) scale(.51)"/>
    <path fill="#587963" stroke="#b6bc8a" d="M0 255Q168 194 277 234q15-9 31 3q21-14 42 5q18-8 29 3q23-14 41 1q18-7 33 1q46-18 65-11q118-39 282-9v64H0Z"/>
    <path fill="#21483b" d="M0 258q251-18 345-6q48 7 145 0t310-6v160H0Z"/>
    {trees.map(([x,y,s])=><use key={x} href={'#'+id+'tree'} transform={`translate(${x} ${y}) scale(${s} ${Math.abs(s)})`}/>)}
    <path fill="#15382e" stroke="#9cae83" d="M0 269q100 8 219 0l122-5q-20 11-114 18T0 326ZM800 274l-203-4l-97-7q52 13 182 28q69 10 118 26Z"/>
    <g stroke="#dabe88" strokeWidth="1.45">
      {Array.from({length:20},(_,i)=>{
        const y=257+i*6.9, x=439+Math.sin(i*26)*19-i*2, width=(16+i*3)*(1+Math.cos(i*3)*.46);
        return <path key={i} opacity={1-i*.034} d={`M${x-width} ${y}h${width*2}m9 0h12m-48 3h16`}/>;
      })}
      <path opacity=".6" d="M0 348l132-18l-42 2m23-9l90-17l101-9m-102 22l55-9m295-34l129 21m-29 1l89 17m-148-14l207 43m-86 4l-107-25m-76-36l-34-3m-357 85l119-20m-162 31l22-5m490-14l181 36m-105-8l-91-21"/>
    </g>
    <g fill="#102e26" stroke="#dfc28b" strokeWidth="1.6">
      <path d="M238 315q79 17 165-3l-23 20H264Z"/>
      <path d="M252 323q67 12 136-2M300 323q4-29 25-28h27q16 2 19 24m-42-24q-12 9-10 28m17-27q-10 6-9 24"/>
      <path d="M273 320l3-23q7-6 12 2l5 22m-20-28l11-10l10 11Zm7 0v5m-18-14l45 61m-51-9h33m20 1h70m-55 5h32"/>
    </g>
    <path fill="#13352b" d="M0 360q35 6 65 0l-29 13q77-15 180-10L97 391l253 15H0Zm800 1l-42-6l11 11l-122-12l67 26l-169-7l105 33h150Z"/>
  </svg>;
});
