// Original decorative line art. No external images or user-provided SVG.
const paths = [
  'M24 59h72l-6 28H30z M20 59h80 M37 51c-10-12 10-13 0-25 M59 51c-10-12 10-13 0-25 M81 51c-10-12 10-13 0-25 M24 67H12m84 0h12',
  'M21 57q3 35 39 35t39-35z M16 57h88 M68 57l23-30 M91 27q-4-10 5-15t11 6q0 8-16 9 M29 95h62 M28 46l7-9 M48 40l4-13',
  'M17 76q43-14 86 0 M17 76q43 29 86 0 M26 76q-3-15 12-20 1-15 17-11 13-19 27-1 16-2 17 20 M32 48l-4-9 M58 33v-11 M85 37l8-8'
];
export function doodle(index) {
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path');
  for(const [k,v] of Object.entries({viewBox:'0 0 120 108',class:'doodle','aria-hidden':'true',fill:'none',stroke:'currentColor','stroke-width':'2','stroke-linecap':'round','stroke-linejoin':'round'}))svg.setAttribute(k,v);
  p.setAttribute('d',paths[index%paths.length]);svg.append(p);return svg;
}
