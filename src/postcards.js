// Tiny two-ink prints for the six keepsakes in Luna's journal.
const stamps=[
  // The steam whistle and the last carriage crossing Pendulum Quay.
  '<path d="M0 64Q80 47 160 68V90H0Z" fill="#281a38"/><g transform="rotate(-3 61 49)"><path d="M8 42H38V53H8ZM43 42H70V53H43ZM74 53V38H89V44H107V36H104V31H115V36H113V44L120 53Z" fill="currentColor"/><path d="M9 41H36M43 41H70M72 36H91M0 58H129"/><path d="M12 46H34M47 46H66M78 42H84" stroke="#715263" stroke-width="4" stroke-dasharray="4 2"/><path d="M106 25Q89 6 74 20T38 20" stroke-dasharray="1 5" stroke-width="3"/></g>',
  // Enamel clock face.
  '<path d="M56 81V37L80 9L104 37V81" fill="#5c2851"/><circle cx="80" cy="44" r="25" fill="#212244"/><circle cx="80" cy="44" r="20" stroke-width="4" stroke-dasharray="1.45 9.02"/><path d="M70 31L80 44L90 39" stroke-width="3"/><circle cx="80" cy="44" r="3" fill="currentColor"/>',
  // Orchard mill above the fruit trees.
  '<path d="M62 80L70 28L80 19L90 28L98 80Z" fill="#773753"/><g transform="translate(80 39) rotate(-19)"><path d="M0 27V-27M-27 0H27"/><path d="M0 -27H8V-11H0ZM27 0V8H11V0ZM0 27H-8V11H0ZM-27 0V-8H-11V0Z" fill="currentColor"/></g><path d="M73 78V64Q80 52 87 64V78" fill="#211631"/>',
  // Sky ferry and its reflection.
  '<path d="M23 64H134M38 70H99M69 76H118M49 43Q72 52 114 40L100 56H65Z" fill="#714377"/><path d="M79 40V12Q69 16 57 38ZM85 37V13L109 35Z" fill="currentColor"/>',
  // A tiny school trailing a ribbon ray.
  '<path d="M16 34Q52 15 75 28Q100 14 129 31Q99 37 78 49C66 81 37 48 32 74Q31 55 68 57L72 48Q50 37 16 34Z" fill="#52b4bc"/><path d="M47 29L74 38L101 27M96 55Q119 44 131 57M85 62Q102 53 113 65"/><circle cx="73" cy="34" r="2" fill="white"/>',
  // Open shell and floating pearl.
  '<path d="M31 31Q34 68 80 71Q126 68 129 31L103 50L104 36L80 59L56 36L57 50Z" fill="#8175b5"/><path d="M33 33L80 67L126 33M57 49L80 67L104 49"/><circle cx="80" cy="32" r="15" fill="#99dcdf"/><path d="M70 31Q72 22 82 22" stroke="white" stroke-width="4"/>'
]
export function printCard(slot){
  const warm=slot<3,id='ink'+slot,glow=warm?'#ffe298':'#bcfff9',dots=[]
  for(let j=0;j<37;j++){
    const x=(53*j+slot*37)%157,y=(11*j+57*slot)%54
    dots.push('<circle cx="'+x+'" cy="'+y+'" r="'+(j%4?.54:1.08)+'"/>')
  }
  return `<svg viewBox="0 0 160 90" aria-hidden="true">
    <defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="#20163e"/><stop offset="1" stop-color="${warm?'#e68368':'#467eab'}"/></linearGradient></defs>
    <rect width="160" height="90" fill="url(#${id})"/>
    <g fill="${glow}">${dots.join('')}<path d="M142 9a12 12 0 1 0 9 19a14 13 0 0 1-9-19"/></g>
    <path fill="#221c3c" d="M0 61H9V46L17 33L25 46V61H35V53H43V71H64V65H113V56L121 49L129 56V68H136V42L141 33L146 42V68H160V90H0Z"/>
    <g stroke="${glow}" fill="none" color="${glow}" stroke-linejoin="round" stroke-width="1.6">${stamps[slot]}
      <path d="M6 79H154M13 85H147M0 74H36M131 74H160M17 49V58M141 45V54" stroke-dasharray="7 4"/>
      <rect x="3" y="3" width="154" height="84" rx="2" stroke-width="1"/>
    </g></svg>`
}
