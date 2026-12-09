// Builds the final Peekaboo + secret Herb icon SVGs from the sketch page's drawing code.
// usage: node build-icons.js <repoRoot> <outDirForSizedSvgs>
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const [repo, tmp] = process.argv.slice(2);
const html = fs.readFileSync(path.join(repo, '.impeccable/mascot-sketches/index.html'), 'utf8');
const js = html.split('<script>')[1].split('// ---------- page ----------')[0];
const ctx = {};
vm.createContext(ctx);
vm.runInContext(js + ';this.api={beet,at,peekHands,BEETPAL,H,W};', ctx);
const { beet, at, peekHands, BEETPAL, H, W } = ctx.api;

const FILTER = (id, r) => `<filter id="${id}" x="-25%" y="-25%" width="150%" height="150%">
  <feMorphology in="SourceAlpha" operator="dilate" radius="${r}" result="d"/>
  <feFlood flood-color="#fff"/><feComposite in2="d" operator="in" result="o"/>
  <feMerge><feMergeNode in="o"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;

const character = (pal, edge) =>
  at(50, 85, 1.45, beet({ pal, tuftFace: pal === BEETPAL, face: 'hi', faceY: -14, feet: false, arms: { front: peekHands(pal, edge) } }));

// iOS / store icon: full square, opaque herb ground (iOS rounds the corners itself)
const icon = `<rect width="100" height="100" fill="${H}"/><g filter="url(#stk)">${character(BEETPAL, W)}</g>`;
// Android adaptive foreground: 108dp canvas, transparent, character scaled so the hands sit
// on the edge of the visible 72dp area and the leaves stay inside the 66dp safe circle
const ADAPT = 'translate(54 54) scale(.72) translate(-50 -50)';
const adaptive = `<g transform="${ADAPT}"><g filter="url(#stk)">${character(BEETPAL, W)}</g></g>`;
// Android 13+ themed icon: alpha-only silhouette, face cut out
const MASKPAL = { body: '#fff', deep: '#fff', leaf: '#fff', vein: '#000', ink: '#000', hl: '#fff', blush: 'none', shine: 'none', heart: '#000' };
const mono = `<mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="108" height="108"><g transform="${ADAPT}">${character(MASKPAL, '#000')}</g></mask>
  <rect width="108" height="108" fill="${H}" mask="url(#m)"/>`;
// favicon: the icon with its corners rounded, transparent outside
const favicon = `<clipPath id="r"><rect width="100" height="100" rx="22"/></clipPath><g clip-path="url(#r)">${icon}</g>`;

const files = [
  { name: 'icon', vb: 100, body: icon, out: 'icon.png', px: 1024 },
  { name: 'adaptive-icon', vb: 108, body: adaptive, out: 'adaptive-icon.png', px: 1024 },
  { name: 'monochrome-icon', vb: 108, body: mono, out: 'monochrome-icon.png', px: 1024 },
  { name: 'favicon', vb: 100, body: favicon, out: 'favicon.png', px: 196 },
];
const svg = (f, px) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f.vb} ${f.vb}"${px ? ` width="${px}" height="${px}"` : ''}>
<defs>${FILTER('stk', 3)}</defs>
${f.body}
</svg>
`;
fs.mkdirSync(path.join(repo, 'assets/brand'), { recursive: true });
fs.mkdirSync(tmp, { recursive: true });
for (const f of files) {
  fs.writeFileSync(path.join(repo, 'assets/brand', f.name + '.svg'), svg(f));
  fs.writeFileSync(path.join(tmp, f.name + '.svg'), svg(f, f.px));
}
console.log(JSON.stringify(files.map(f => ({ svg: path.join(tmp, f.name + '.svg'), out: f.out, px: f.px }))));
