// Writes the beetbox brand sheet canvas (project/canvas.json + one .dc.html per artboard)
// from the uploaded illustration urls. usage: node build-canvas.js
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, 'root', 'project');
fs.mkdirSync(root, { recursive: true });
const ids = JSON.parse(fs.readFileSync(path.join(__dirname, 'urls.json'), 'utf8'));
const u = (k) => `/_blob/${ids[k]}`;

const INK = '#203828', BEET = '#b3134f', PAPER = '#f6f7f5', MUTED = '#4b5a50';
const card = `background: #ffffff; border: 2px solid ${INK}; border-radius: 16px; padding: 16px; box-sizing: border-box; display: flex; flex-direction: column; gap: 8px`;
const pill = (t) => `<span style="font-size: 12px; font-weight: 700; color: #ffffff; background: ${BEET}; border-radius: 99px; padding: 2px 9px">${t}</span>`;
const h3 = (t, tag) => `<h3 style="margin: 0; font-size: 17px; font-weight: 800; display: flex; gap: 8px; align-items: center">${t}${tag ? pill(tag) : ''}</h3>`;
const note = (t) => `<p style="margin: 0; font-size: 14px; line-height: 1.45; color: ${MUTED}">${t}</p>`;
const img = (k, w, h, alt, extra = '') => `<img src="${u(k)}" alt="${alt}" style="width: ${w}px; height: ${h}px; display: block; flex: none${extra}">`;
const head = (title, sub) => `<div style="display: flex; flex-direction: column; gap: 6px">
<h1 style="margin: 0; font-size: 40px; line-height: 1.05; font-weight: 900; letter-spacing: -0.01em">${title}</h1>
${sub ? `<p style="margin: 0; font-size: 16px; line-height: 1.5; color: ${MUTED}; max-width: 760px">${sub}</p>` : ''}
</div>`;

const board = (title, w, h, body) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Nunito:wght@400;700;800;900&amp;display=swap" rel="stylesheet">
<style>
body{margin:0}
a{color:${BEET}}a:hover{color:#8e0f3f}
</style>
</helmet>
<div style="width: ${w}px; min-height: ${h}px; box-sizing: border-box; padding: 56px; background: ${PAPER}; color: ${INK}; font-family: Nunito, system-ui, sans-serif; display: flex; flex-direction: column; gap: 28px">
${body}
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":${w},"height":${h}}}'>
class Component extends DCLogic {
  renderVals() {
    return {};
  }
}
</script>
</body>
</html>
`;

const boards = {};
const write = (file, title, x, y, w, h, body) => {
  fs.writeFileSync(path.join(root, file), board(title, w, h, body));
  boards[file] = { x, y, w, h, title };
};

// 1. Icon
const sq = '; border-radius: 22.4%; box-shadow: 0 0 0 1px rgba(32,56,40,.18)';
const ci = '; border-radius: 50%; box-shadow: 0 0 0 1px rgba(32,56,40,.18)';
const fig = (inner, label) => `<figure style="margin: 0; display: flex; flex-direction: column; align-items: center; gap: 6px; font-size: 12px; color: ${MUTED}">${inner}<figcaption>${label}</figcaption></figure>`;
write('Main.dc.html', 'beetbox: app icon', 0, 0, 1200, 960, `
${head('beetbox', 'The brand sheet: app icon, the Beet &amp; Herb mascots, their expressions, actions for specific features, empty and error states in their screens, and the splash and household onboarding. Always written in lowercase.')}
<div style="${card}; flex-direction: row; gap: 32px; align-items: center; padding: 28px">
${img('icon-secret-herb', 240, 240, 'beetbox app icon: a beet peeking up from the bottom edge, its middle leaf is Herb with a tiny face', sq)}
<div style="display: flex; flex-direction: column; gap: 16px; flex: 1">
${h3('Peekaboo + secret Herb', 'shipped icon')}
${note('Beet pops up from the bottom edge, hands gripping it. The middle leaf of its tuft is Herb with a tiny face: close up you see the duo, at home-screen size it is just a leaf.')}
<div style="display: flex; gap: 20px; align-items: flex-end">
${fig(img('icon-secret-herb', 96, 96, 'icon at 96 px', sq), '96')}
${fig(img('icon-secret-herb', 64, 64, 'icon at 64 px', sq), '64')}
${fig(img('icon-secret-herb', 44, 44, 'icon at 44 px', sq), '44')}
${fig(img('icon-secret-herb', 29, 29, 'icon at 29 px', sq), '29')}
${fig(img('icon-secret-herb', 96, 96, 'icon in the Android circle mask', ci), 'Android circle')}
</div>
</div>
</div>
<div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 24px">
<div style="${card}">${h3('Plain Peekaboo', 'compare')}${note('The same pose without the hidden Herb face.')}${img('icon-peekaboo', 120, 120, 'plain Peekaboo icon', sq)}</div>
<div style="${card}">${h3('Themed icon', 'Android 13+')}${note('Single-colour silhouette Android tints to the wallpaper, face cut out.')}${img('icon-monochrome', 120, 120, 'monochrome themed icon', sq)}</div>
<div style="${card}">${h3('Adaptive layout', 'Android')}${note('Visible 72dp circle on the 108dp canvas; pink dashes are the safe zone.')}${img('icon-adaptive', 140, 140, 'adaptive icon layout check', '; border-radius: 12px')}</div>
</div>`);

// 2. Cast
const map = [
  ['Price drop', 'Beet with the tag, Happy'], ['Price went up', 'Beet, Price shock'], ['Empty screens', 'one pose per screen'],
  ['List finished', 'Herb, Done!'], ['Cook logged', 'Herb the chef'], ['Recipe imported', 'Herb, Starry-eyed'],
  ['Recipe cooked a lot', 'Love it'], ['Errors, offline', 'Beet, Oops'], ['Sign-in, household joined', 'high five'],
  ['Splash', 'both, cheek to cheek'], ['Household invite', 'the pair at home'],
];
write('Cast.dc.html', 'beetbox: the cast', 1280, 0, 1200, 1020, `
${head('Meet the cast', 'Same construction for both: sticker outline, stubby arms and feet, big glossy eyes, blush. Beet keeps herb-green leaves; Herb is a lighter leaf green so the two never blend.')}
<div style="display: flex; gap: 28px; align-items: flex-start">
${img('cast', 560, 350, 'Beet, a round magenta beet, and Herb, a plump green basil leaf, standing side by side', '; border-radius: 16px')}
<div style="display: flex; flex-direction: column; gap: 16px; flex: 1">
<div style="${card}">${h3('Beet', 'the eater')}${note('Round, loud, always hungry. Reacts to food and money: price drops, cravings, a full pantry.')}</div>
<div style="${card}">${h3('Herb', 'the planner')}${note('A plump basil leaf with a curled tip. Handles lists, carts, recipes and cooking.')}</div>
<div style="${card}; gap: 6px">${h3('Where they show up')}
${map.map(([k, v]) => `<div style="font-size: 14px; line-height: 1.35"><b>${k}</b>: ${v}</div>`).join('\n')}
${note('One character per screen, never on screens where you type or scan a list.')}</div>
</div>
</div>`);

// 3. Expressions
const EXPR = [['smile', 'Default'], ['joy', 'Happy'], ['love', 'Love it'], ['hungry', 'Hungry'], ['shock', 'Price shock'], ['sleepy', 'Nothing yet'], ['wink', 'Done!'], ['think', 'Hmm?'], ['oops', 'Oops'], ['proud', 'Proud'], ['star', 'Starry-eyed']];
const row = (who) => `<div style="display: flex; flex-direction: column; gap: 10px">
<h3 style="margin: 0; font-size: 17px; font-weight: 800">${who === 'beet' ? 'Beet' : 'Herb'}</h3>
<div style="display: flex; gap: 8px">
${EXPR.map(([f, l]) => fig(img(`${who}-${f}`, 88, 88, `${who === 'beet' ? 'Beet' : 'Herb'}, ${l}`, '; border-radius: 14px; background: #ffffff'), `<b style="color: ${INK}">${l}</b>`)).join('\n')}
</div></div>`;
write('Expressions.dc.html', 'beetbox: expressions', 0, 1140, 1200, 640, `
${head('Expression set', 'One body, swappable faces. Each label is the moment the face is for.')}
${row('beet')}
${row('herb')}`);

// 4. Splash + household
const phone = (k, alt) => img(k, 240, 507, alt, `; border: 6px solid #111111; border-radius: 30px; box-sizing: content-box`);
write('Splash.dc.html', 'beetbox: splash and onboarding', 1280, 1140, 1200, 880, `
${head('Splash and household onboarding', 'Best buds at full size, where the duo has room to read. The household screen is the chibi-pair idea; its copy is placeholder.')}
<div style="display: flex; gap: 40px; align-items: flex-start">
${phone('splash', 'Splash screen: Herb and Beet cheek to cheek under a heart, the beetbox wordmark below, on herb green')}
${phone('household', 'Household onboarding: Beet and Herb holding hands inside a little house, with an invite button')}
<div style="display: flex; flex-direction: column; gap: 16px; flex: 1">
<div style="${card}">${h3('Splash', 'native + JS')}${note('Android 12+ only shows a centred icon in a circle at launch, so the full art may need a short JS splash after the native one.')}</div>
<div style="${card}">${h3('Household', 'onboarding')}${note('For joining a household by invite code: the pair at home, love eyes. Copy and button are placeholders.')}</div>
</div>
</div>`);

// 5. Actions
const ACTIONS = [
  ['action-tag', 'Price drop', 'Beet', 'Product detail or a toast when a tracked price falls.', 260],
  ['action-cart', 'Shopping run', 'both', 'Shopping list header, or before the first list.', 260],
  ['action-list', 'List done', 'Herb', 'When every item on a list is ticked off.', 268],
  ['action-cook', 'Cooked it', 'Herb', 'Logging a cook on a recipe: Herb the chef stirring beet soup.', 260],
  ['action-import', 'Recipe imported', 'Herb', 'Import from a link succeeded: starry eyes, recipe card in hand.', 260],
  ['action-receipt', 'Monthly total', 'Beet', 'The expense ledger month summary, when the receipt gets long.', 260],
  ['action-welcome', 'Welcome back', 'both', 'After sign-in, or joining a household by invite code: a high five.', 260],
];
write('Actions.dc.html', 'beetbox: actions', 0, 2140, 1200, 1640, `
${head('Actions', 'Poses for specific features, each tied to the screen or moment it belongs to.')}
<div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 24px">
${ACTIONS.map(([k, t, who, n, hh]) => `<div style="${card}">${h3(t, who)}${note(n)}${img(k, 306, hh, t, '; border-radius: 12px; margin-top: 4px')}</div>`).join('\n')}
</div>`);

// 6. Empty and error states
const STATES = [
  ['state-0', 'Pantry', 'empty', 'Beet asleep in an empty box. The box is literally the beetbox.'],
  ['state-1', 'Shopping list', 'empty', 'Herb with a blank clipboard, wondering what you need.'],
  ['state-2', 'Recipes', 'empty', 'Herb the chef with an empty plate, very hungry.'],
  ['state-3', 'Products', 'empty', 'Beet searching with a magnifier, under the real search field.'],
  ['state-4', 'Product prices', 'empty', 'A blank tag on the product detail before any price is logged.'],
  ['state-5', 'Expenses', 'empty', 'A quiet month, so Beet is proud of the coin it kept.'],
  ['state-6', 'Offline or error', 'error', 'Beet holding the unplugged cable. Same face for any failed load.'],
];
write('States.dc.html', 'beetbox: empty and error states', 1280, 2140, 1200, 1440, `
${head('Empty and error states', 'Each inside its screen: herb header band, the character, the copy, and the one solid-beet action. First lines are the app&#39;s real empty-state copy; second lines and buttons are placeholders.')}
<div style="display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 24px">
${STATES.map(([k, t, tag, n]) => `<div style="${card}">${h3(t, tag)}${note(n)}${img(k, 200, 333, `${t} ${tag} state`, '; border: 4px solid #111111; border-radius: 22px; margin-top: 4px')}</div>`).join('\n')}
</div>`);

const order = ['Main.dc.html', 'Cast.dc.html', 'Expressions.dc.html', 'Splash.dc.html', 'Actions.dc.html', 'States.dc.html'];
const canvas = {
  v: 3,
  createdOnFiles: { v: 1, at: new Date().toISOString().replace(/\.\d+Z$/, 'Z') },
  title: 'beetbox brand sheet',
  launch: { view: 'canvas' },
  pages: [],
  boards,
  order,
  notes: {},
  designSystems: [],
};
fs.writeFileSync(path.join(root, 'canvas.json'), JSON.stringify(canvas, null, 2));
console.log(order.map((f) => `${f} ${boards[f].w}x${boards[f].h}`).join('\n'));
