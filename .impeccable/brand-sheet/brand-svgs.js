// Renders every illustration on the mascot sketch page to its own standalone SVG file.
// usage: node brand-svgs.js <sketchHtml> <outDir>
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const [src, out] = process.argv.slice(2);
const html = fs.readFileSync(src, 'utf8');
const js = html.split('<script>')[1].split('// ---------- page ----------')[0];
const ctx = {};
vm.createContext(ctx);
vm.runInContext(`${js};this.api={svg,at,beet,herb,peek,ICONS,EXPR,PAPER,sceneTag,sceneCart,sceneList,sceneCook,sceneImport,sceneReceipt,sceneWelcome,STATES,splash,household,castCard,adaptiveCard,BEETPAL,H};`, ctx);
const a = ctx.api;
fs.mkdirSync(out, { recursive: true });

const files = [];
const put = (name, markup) => {
  const clean = markup.replace(/ class="[^"]*"/, '');
  fs.writeFileSync(path.join(out, `${name}.svg`), clean);
  files.push(name);
};
const one = (w, h, draw, r = 3) => a.svg(w, h, w * 3, draw, { r });

put('icon-secret-herb', one(100, 100, a.ICONS[1].draw));
put('icon-peekaboo', one(100, 100, a.ICONS[0].draw));
put('icon-monochrome', one(100, 100, a.ICONS[2].draw));
// adaptive preview: pull the svg out of the card markup
put('icon-adaptive', a.adaptiveCard().match(/<svg[\s\S]*<\/svg>/)[0]);
put('cast', a.castCard().match(/<svg[\s\S]*?<\/svg>/)[0]);
for (const [f] of a.EXPR) {
  put(`beet-${f}`, one(100, 100, (stk) => `<rect width="100" height="100" fill="${a.PAPER}"/>${stk(a.at(50, 62, 1.05, a.beet({ face: f })))}`, 2.6));
  put(`herb-${f}`, one(100, 100, (stk) => `<rect width="100" height="100" fill="${a.PAPER}"/>${stk(a.at(50, 57, 1.1, a.herb({ face: f })))}`, 2.6));
}
const scenes = { tag: a.sceneTag, cart: a.sceneCart, cook: a.sceneCook, import: a.sceneImport, receipt: a.sceneReceipt, welcome: a.sceneWelcome };
for (const [k, fn] of Object.entries(scenes)) put(`action-${k}`, one(200, 170, fn, 3.4));
put('action-list', one(200, 175, a.sceneList, 3.4));
a.STATES.forEach((s, i) => put(`state-${i}`, one(180, 300, s.d, 2.8)));
put('splash', one(180, 380, a.splash, 3));
put('household', one(180, 380, a.household, 2.6));
console.log(files.length, 'files');
