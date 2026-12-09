// Compile the locally extracted design exports; only ordinary HTML, CSS and JS ship.
// Usage: node scripts/build-sayswhatshewants.mjs [extracted-source-directory]
import fs from 'node:fs/promises';
import path from 'node:path';
import { parse } from 'parse5';
import sharp from 'sharp';

const sources = path.resolve(process.argv[2] || '.tmp/sayswhatshewants-sources');
const dest = path.resolve('public/mockups/sayswhatshewants');
const base = '/mockups/sayswhatshewants';
const routes = { StartHere: '', Main: 'a', WebsiteB: 'b' };
for (const option of ['A', 'B']) {
  for (const page of ['Services', 'About', 'Book', 'Workshops']) routes[option + page] = `${option.toLowerCase()}/${page.toLowerCase()}`;
  routes[`App${option}Proto`] = `${option.toLowerCase()}/app`;
  routes[`App${option}`] = `${option.toLowerCase()}/app/overview`;
  routes[`Admin${option}`] = `${option.toLowerCase()}/admin`;
}
const photos = {
  b341d8ae87b577814546fd1c343b2dad: 'char-hero.jpg',
  '1d4d244244d9a3c96db1cac3863aa4cb': 'char-seated.jpg',
  '50617cbec2d21ca5084b35918703eb6c': 'char-community.jpg',
  '68aaf7cca352a9cf4778bf179557be8f': 'char-closeup.jpg',
};
async function walk(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  return (await Promise.all(entries.map(e => e.isDirectory() ? walk(path.join(dir, e.name)) : path.join(dir, e.name)))).flat();
}
const files = await walk(sources);
await fs.mkdir(path.join(dest, 'start-here/images'), { recursive: true });
for (const [id, name] of Object.entries(photos)) {
  const image = files.find(f => path.basename(f).startsWith(id));
  if (!image) throw new Error(`Missing portrait: ${name}`);
  await sharp(image).rotate().resize({ width: 1600, withoutEnlargement: true }).jpeg({ quality: 82, mozjpeg: true }).toFile(path.join(dest, 'start-here/images', name));
}
function rewrite(value) {
  for (const [name, route] of Object.entries(routes)) value = value.replaceAll(`${name}.dc.html`, base + (route ? '/' + route : ''));
  for (const [id, name] of Object.entries(photos)) value = value.replace(new RegExp(`(?:\\./assets/|/_blob/)${id}(?:\\.jpg)?`, 'g'), `${base}/start-here/images/${name}`);
  return value.replace(/https:\/\/claude\.ai\/artifact\/[^"\s<]+/g, `${base}/proposal`);
}
function social(title) {
  const image = `https://www.cel3interactive.com${base}/start-here/images/char-hero.jpg`;
  return `<meta property="og:title" content="${title}"><meta property="og:type" content="website"><meta property="og:image" content="${image}"><meta property="og:image:alt" content="Char Curry"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${title}"><meta name="twitter:image" content="${image}">`;
}
const attrs = n => Object.fromEntries((n.attrs || []).map(a => [a.name, a.value]));
const children = n => n.childNodes || [];
function find(n, tag) { if (n.tagName === tag) return n; for (const c of children(n)) { const found = find(c, tag); if (found) return found; } }
function textContent(n) { return n.nodeName === '#text' ? n.value : children(n).map(textContent).join(''); }
function expression(s, locals) {
  s = s.trim();
  if (/^(true|false|null|\d+)$/.test(s)) return s;
  const root = s.split('.')[0];
  if (!/^[a-zA-Z_$][\w$]*(?:\.[\w$]+)*$/.test(s)) throw new Error(`Unexpected expression ${s}`);
  return locals.includes(root) ? s : `v.${s}`;
}
function interpolate(s, locals) {
  const parts = []; let last = 0;
  for (const m of s.matchAll(/{{(.*?)}}/gs)) {
    if (m.index > last) parts.push(JSON.stringify(s.slice(last, m.index)));
    parts.push(`(${expression(m[1], locals)})`); last = m.index + m[0].length;
  }
  if (last < s.length || !parts.length) parts.push(JSON.stringify(s.slice(last)));
  return parts.join(' + ');
}
function compile(n, locals = []) {
  if (n.nodeName === '#text') return interpolate(rewrite(n.value), locals);
  if (!n.tagName || n.tagName === 'helmet') return 'null';
  const a = attrs(n);
  if (a.style?.includes('gap:16px;padding:12px 14px')) a.class = `${a.class || ''} session-row`;
  const contents = scope => `[${children(n).map(c => compile(c, scope)).join(',')}]`;
  if (n.tagName === 'sc-if') return `(${expression(a.value.slice(2, -2), locals)} ? ${contents(locals)} : [])`;
  if (n.tagName === 'sc-for') return `${expression(a.list.slice(2, -2), locals)}.map((${a.as}) => ${contents([...locals, a.as])})`;
  const props = Object.entries(a).filter(([key]) => !key.startsWith('hint-')).map(([key, value]) => `${JSON.stringify(key)}:${interpolate(rewrite(value), locals)}`);
  return `h(${JSON.stringify(n.tagName)},{${props.join(',')}},${contents(locals)})`;
}
const runtime = `// Native DOM helpers for the compiled pages; no design-tool runtime.
export function h(tag, attrs, children) {
  const svg = ['svg','path','circle','rect','line','polyline','polygon','ellipse','g','defs','linearGradient','stop'];
  const node = svg.includes(tag) ? document.createElementNS('http://www.w3.org/2000/svg',tag) : document.createElement(tag);
  for (const [key,value] of Object.entries(attrs)) {
    if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2).toLowerCase(), value);
    else if (value !== false && value != null) node.setAttribute(key,value);
  }
  node.append(...children.flat(Infinity).filter(x => x != null && x !== false));
  return node;
}
export function mount(initial, values, view, admin) {
  let state = initial;
  const root = document.getElementById('preview');
  const valid = ['dashboard','calendar','clients','messages','email','billing','forms'];
  const readView = () => { const view = new URL(location.href).searchParams.get('view'); state.page = valid.includes(view) ? view : 'dashboard'; };
  if (admin) readView();
  function setState(patch) {
    state = {...state,...patch};
    if (admin && patch.page) { const url = new URL(location.href); url.searchParams.set('view',patch.page); history.pushState({},'',url); }
    render();
  }
  function render() {
    const active = root.contains(document.activeElement) ? document.activeElement : null;
    const buttons = [...root.querySelectorAll('button,a')];
    const focusIndex = buttons.indexOf(active);
    root.replaceChildren(...view(values(state,setState)).flat(Infinity).filter(x => x != null && x !== false));
    if (focusIndex >= 0) root.querySelectorAll('button,a')[focusIndex]?.focus({preventScroll:true});
    root.querySelectorAll('form').forEach(form => form.addEventListener('submit',e => e.preventDefault()));
    if (admin) root.querySelectorAll('a,button').forEach(el => {
      if (el.hasAttribute('onclick')) return;
      const target = {'View all':'clients','Remind':'billing','Reply':'email','Open calendar':'calendar','Create invoice':'billing','Compose':'email','Review':'forms'}[el.textContent.trim()];
      if (target && (!el.hasAttribute('href') || el.getAttribute('href') === '#')) el.addEventListener('click', e => {e.preventDefault();setState({page:target});});
    });
  }
  window.addEventListener('popstate', () => { if (admin) {readView(); render();} });
  render();
}
`;
await fs.writeFile(path.join(dest, 'preview.js'), runtime);
const commonCSS = `*{box-sizing:border-box}img{max-width:100%}button,input,textarea,select{font:inherit}button,a,input,textarea,select{touch-action:manipulation}:focus-visible{outline:3px solid #da8395;outline-offset:3px}#preview{min-width:0}#preview>div{max-width:100%}@media(max-width:760px){#preview main{padding:24px 16px!important}#preview section{max-width:100%}#preview aside{max-width:100%!important}#preview nav{padding-left:20px!important;padding-right:20px!important}.navlinks{display:flex!important;flex-wrap:wrap;gap:16px!important;order:3;width:100%}#preview [style*="grid-template-columns:repeat(3,"]{grid-template-columns:1fr!important}}`;
for (const file of files.filter(f => f.endsWith('.dc.html'))) {
  const name = path.basename(file, '.dc.html');
  const route = routes[name];
  if (route === undefined) throw new Error(`Unmapped artboard ${name}`);
  const raw = await fs.readFile(file, 'utf8');
  const tree = parse(raw);
  const template = find(tree, 'x-dc');
  const helmet = find(template, 'helmet');
  const title = name === 'StartHere' ? 'SaysWhatSheWants — Website, App & Admin Console Mockups' : textContent(find(tree, 'title'));
  const css = children(helmet).filter(n => n.tagName === 'style').map(textContent).join('\n');
  const script = raw.match(/<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/)[1];
  const body = script.slice(script.indexOf('renderVals()') + 'renderVals()'.length).trim().replace(/^\{/, '').replace(/\}\s*\}\s*$/, '');
  const initial = script.match(/this\.state\s*=\s*(\{[^;]*\})/)?.[1] || '{}';
  const logic = body.replaceAll('this.state', 'state').replaceAll('this.setState', 'setState');
  const outputDir = path.join(dest, route || 'start-here');
  await fs.mkdir(outputDir, {recursive:true});
  const fontDir = path.join(dest, 'fonts', name);
  await fs.mkdir(fontDir, {recursive:true});
  if (!await fs.stat(path.join(fontDir, 'fonts.css')).catch(() => null)) {
    await fs.cp(path.join(path.dirname(file), 'vendor/google-fonts'), fontDir, {recursive:true});
  }
  let markup = children(template).filter(n => n.tagName !== 'helmet').map(n => compile(n)).join(',');
  const phone = name.endsWith('Proto');
  const overview = /^App[AB]$/.test(name);
  const admin = name.startsWith('Admin');
  let extraCSS = commonCSS;
  if (overview) extraCSS += `#preview>div{width:100%!important;height:auto!important;min-height:100dvh;flex-wrap:wrap;justify-content:center}.ph{max-width:100%}#preview>div>div{min-width:0;max-width:100%}@media(max-width:600px){#preview>div{padding:24px 12px!important}.ph{width:min(390px,calc(100vw - 24px))!important}}`;
  if (phone) extraCSS += `body{background:#eae6e3;min-height:100dvh;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px;gap:14px}.overview-link{font:14px system-ui;color:#4e4545}#preview{width:390px;height:844px;flex:none}#preview>div{width:100%!important;height:100%!important}@media(max-width:600px){body{padding:0;gap:0;display:block}.overview-link{display:none}#preview{width:100%;height:100dvh}#preview>div{border-radius:0!important;border:0!important}}`;
  if (admin) extraCSS += `#preview main,#preview section{min-width:0}#preview [style*="overflow-x:auto"]{max-width:100%;overscroll-behavior-x:contain}#preview table{min-width:580px}@media(max-width:760px){#preview>div>aside{flex-basis:100%!important;width:100%;flex-direction:row!important;flex-wrap:wrap}#preview>div>aside>button{width:auto!important;gap:8px}#preview [style*="grid-template-columns:repeat(4,"]{grid-template-columns:repeat(2,minmax(0,1fr))!important}.session-row{display:grid!important;grid-template-columns:72px minmax(0,1fr);gap:12px!important}.session-row>span{justify-self:start}.session-row>button{justify-self:start}}`;
  const back = phone ? `<a class="overview-link" href="${base}/${route[0]}/app/overview">← Back to overview</a>` : overview ? `<nav style="padding:16px;font:14px system-ui;background:#eee"><a href="${base}">← Start here</a> · <a href="${base}/${route[0]}/app">Try the interactive app →</a></nav>` : '';
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex, nofollow"><title>${title}</title>${name === 'StartHere' ? social(title) : ''}<link rel="stylesheet" href="${base}/fonts/${name}/fonts.css"><style>${css}\n${extraCSS}</style></head><body>${back}<div id="preview"></div><script type="module" src="${base}/${route || 'start-here'}/page.js"></script></body></html>`;
  await fs.writeFile(path.join(outputDir, 'index.html'), html);
  const valueArgs = logic.includes('setState') ? 'state,setState' : logic.includes('state') ? 'state' : '';
  await fs.writeFile(path.join(outputDir, 'page.js'), `// Compiled ${name} page. State exists only for this page visit.\nimport {h,mount} from '${base}/preview.js';\nfunction values(${valueArgs}){${logic}\n}\nfunction view(${markup.includes('v.') ? 'v' : ''}){return [${markup}];}\nmount(${initial},values,view,${admin});\n`);
  console.log(`${base}${route ? '/' + route : ''} ← ${path.relative(sources,file)}`);
}
// The proposal is ordinary standalone HTML already; retain its layout and interactions.
let proposal = await fs.readFile(path.join(sources, 'Say What You Want/index.html'), 'utf8');
proposal = proposal.replace(/<title>.*?<\/title>/, '<title>Say What You Want — Proposal</title>')
  .replace(/<link rel="stylesheet" href="https:\/\/fonts.googleapis.com[^>]*>/, `<link rel="stylesheet" href="${base}/fonts/StartHere/fonts.css">`)
  .replace('</head>', `<meta name="robots" content="noindex, nofollow">${social('Say What You Want — Proposal')}</head>`)
  .replace('src="char.jpg"', `src="${base}/proposal/char.jpg"`)
  .replace('<script>\n{', `<script type="module">\nimport { PAY } from '${base}/payments.js';\n{`)
  .replace(/const PAY = \{[\s\S]*?\n\};/, '')
  .replace('pay.textContent = (mode', 'pay.textContent = !link ? "Checkout link coming from C.L. Text him to lock in your choice." : (mode')
  .replace("pay.setAttribute('aria-disabled', !ok);", "pay.setAttribute('aria-disabled', !ok); pay.tabIndex = ok ? 0 : -1;")
  .replace("if (!PAY[sel][mode", "if (!$('agree').checked || !PAY[sel][mode")
  .replace("b.setAttribute('aria-checked', b.dataset.id === sel)", "{ b.setAttribute('aria-checked', b.dataset.id === sel); b.tabIndex = b.dataset.id === sel ? 0 : -1; }")
  .replace('<header class="wrap hero">', `<div class="wrap" style="padding-top:16px"><a href="${base}">← Back to overview</a></div><header class="wrap hero">`);
await fs.mkdir(path.join(dest, 'proposal'), {recursive:true});
await fs.writeFile(path.join(dest, 'proposal/index.html'), proposal);
await fs.copyFile(path.join(sources, 'Say What You Want/char.jpg'), path.join(dest, 'proposal/char.jpg'));
console.log(`${base}/proposal ← Say What You Want/index.html`);
