// Native DOM helpers for the compiled pages; no design-tool runtime.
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
