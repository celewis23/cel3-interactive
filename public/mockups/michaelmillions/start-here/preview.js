const base='/mockups/michaelmillions';
if(new URLSearchParams(location.search).get('view')==='mobile'&&innerWidth>600){document.addEventListener('DOMContentLoaded',()=>{const iframe=document.createElement('iframe');iframe.title='Phone preview';iframe.src=location.pathname;iframe.style='display:block;width:390px;max-width:100%;height:calc(100vh - 70px);margin:20px auto;border:1px solid #555;background:#111';document.body.replaceChildren(iframe);document.body.style.background='#333';const a=document.createElement('a');a.href=base;a.textContent='← Start here';a.style='color:white;padding:16px;display:block';document.body.prepend(a)})}
function enhance(){const root=document.querySelector('#dc-root');if(!root)return;
root.querySelectorAll('a[href^="https:"]').forEach(a=>{a.target='_blank';a.rel='noopener'});
if(!document.querySelector('.preview-nav')){const nav=document.createElement('nav');nav.className='preview-nav';nav.setAttribute('aria-label','Mockup preview');nav.innerHTML=`<a href="${base}">Start here</a><a href="${base}/a/website" aria-label="Direction A · Pressed Leather"><span class="preview-long">A · Pressed Leather</span><span class="preview-short">A</span></a><a href="${base}/b/website" aria-label="Direction B · Contact Sheet"><span class="preview-long">B · Contact Sheet</span><span class="preview-short">B</span></a><a href="${base}/admin">Admin console</a><a href="${base}/admin/phone">Admin phone</a><a href="${base}/proposal">Proposal</a>`;document.body.prepend(nav)}
if(document.querySelector('#merch,#b-merch')&&!root.querySelector('[data-demo-checkout]')){const b=document.createElement('button');b.dataset.demoCheckout='true';b.textContent='View demo cart';b.className='demo-cart-open';b.onclick=()=>window.MichaelCart.open();root.querySelector('#merch,#b-merch').append(b)}
}
new MutationObserver(enhance).observe(document.body,{childList:true,subtree:true});enhance();

// Delegate navigation events so the exported view can update cart and player state.
document.addEventListener('click', event => {
  const toggle = event.target.closest('.menu-toggle');
  const nav = event.target.closest('.artist-nav');
  if (!nav) return;
  const button = nav.querySelector('.menu-toggle');
  if (toggle) {
    const open = toggle.getAttribute('aria-expanded') !== 'true';
    toggle.setAttribute('aria-expanded', String(open));
    toggle.textContent = open ? 'Close' : 'Menu';
    nav.classList.toggle('menu-open', open);
  } else if (event.target.closest('.artist-links a')) {
    nav.classList.remove('menu-open');
    button.setAttribute('aria-expanded', 'false');
    button.textContent = 'Menu';
  }
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  const nav = document.querySelector('.artist-nav.menu-open');
  if (!nav) return;
  nav.classList.remove('menu-open');
  const button = nav.querySelector('.menu-toggle');
  button.setAttribute('aria-expanded', 'false');
  button.textContent = 'Menu';
  button.focus();
});

// Local merch walkthrough. Sample prices and delivery; never calls a payment API.
(() => {
  let lines = [];
  let dialog;
  let opener;
  let step = 'cart';
  let shipping = 6;
  let toastTimer;
  let lastAddedButton;
  const toast = document.createElement('aside');
  toast.className = 'demo-cart-toast';
  toast.hidden = true;
  toast.setAttribute('aria-label', 'Cart notification');
  const toastMessage = document.createElement('p');
  toastMessage.setAttribute('role', 'status');
  toastMessage.setAttribute('aria-atomic', 'true');
  toast.append(toastMessage);
  document.body.append(toast);
  const hideToast = () => { clearTimeout(toastTimer); toast.hidden = true; };
  const scheduleToast = () => {
    clearTimeout(toastTimer);
    if (!toast.matches(':hover') && !toast.contains(document.activeElement)) toastTimer = setTimeout(hideToast, 6000);
  };
  toast.addEventListener('pointerenter', () => clearTimeout(toastTimer));
  toast.addEventListener('pointerleave', scheduleToast);
  toast.addEventListener('focusin', () => clearTimeout(toastTimer));
  toast.addEventListener('focusout', scheduleToast);
  const money = value => '$' + value.toFixed(2);
  const count = () => lines.reduce((sum, line) => sum + line.quantity, 0);
  const sync = () => { if (window.MichaelCartCount) window.MichaelCartCount(count()); };
  const el = (tag, text, parent) => { const node = document.createElement(tag); if (text) node.textContent = text; if (parent) parent.append(node); return node; };
  const button = (text, action, parent) => { const node = el('button', text, parent); node.type = 'button'; node.onclick = action; return node; };
  button('View cart', () => { hideToast(); lastAddedButton?.focus(); window.MichaelCart.open(); }, toast);
  button('×', () => { hideToast(); lastAddedButton?.focus(); }, toast).setAttribute('aria-label', 'Dismiss cart notification');
  function render() {
    dialog.replaceChildren();
    const header = el('div', '', dialog); header.className = 'demo-cart-header';
    el('h2', step === 'done' ? 'Demo order complete' : step === 'checkout' ? 'Demo checkout' : 'Your demo cart', header).id = 'demo-cart-title';
    dialog.querySelector('h2').tabIndex = -1;
    button('Keep exploring', () => dialog.close(), header);
    el('p', 'No payment is collected and no order is placed. Prices and delivery are examples only.', dialog);
    if (step === 'done') {
      el('p', 'This is where your order confirmation and receipt would appear. A live store would email your receipt and delivery updates.', dialog);
      button('Continue shopping', () => dialog.close(), dialog); return;
    }
    if (!lines.length) { el('p', 'Your cart is empty. Pick a design and size to get started.', dialog); return; }
    const list = el('ul', '', dialog); list.className = 'demo-cart-lines';
    lines.forEach((line, index) => {
      const row = el('li', '', list);
      const img = el('img', '', row); img.src = line.image; img.alt = line.name;
      const details = el('div', '', row); el('h3', line.name, details);
      el('p', (line.size ? 'Size ' + line.size + ' · ' : '') + money(line.price) + ' each (sample)', details);
      if (step === 'cart') {
        const controls = el('div', '', details); controls.className = 'demo-cart-quantity';
        const change = amount => { line.quantity += amount; if (!line.quantity) lines.splice(index, 1); sync(); render(); dialog.querySelector('.demo-cart-header button').focus(); };
        button('−', () => change(-1), controls).setAttribute('aria-label', 'Decrease quantity of ' + line.name);
        el('span', 'Quantity: ' + line.quantity, controls);
        button('+', () => change(1), controls).setAttribute('aria-label', 'Increase quantity of ' + line.name);
        button('Remove', () => { lines.splice(index, 1); sync(); render(); dialog.querySelector('.demo-cart-header button').focus(); }, controls).setAttribute('aria-label', 'Remove ' + line.name);
      } else el('p', 'Quantity: ' + line.quantity, details);
      el('strong', money(line.price * line.quantity), details);
    });
    const subtotal = lines.reduce((sum, line) => sum + line.price * line.quantity, 0);
    el('p', 'Sample subtotal: ' + money(subtotal), dialog);
    if (step === 'cart') {
      el('p', 'Delivery is selected next. Taxes are not calculated in this demo.', dialog);
      button('Continue to demo checkout', () => { step = 'checkout'; render(); dialog.querySelector('h2').focus(); }, dialog);
    } else {
      el('h3', '1. Contact & delivery', dialog);
      el('p', 'Sample customer · fan@example.com · 123 Example Street, Richmond, VA 23220. A live checkout would collect your contact and shipping details here.', dialog);
      const label = el('label', 'Sample delivery option ', dialog); const select = el('select', '', label);
      for (const [value, text] of [['6','Standard shipping · $6.00 (sample)'], ['0','Local pickup · Free (sample)']]) { const option = el('option', text, select); option.value = value; }
      select.value = String(shipping); select.onchange = () => { shipping = Number(select.value); render(); dialog.querySelector('select').focus(); };
      el('p', 'Sample delivery: ' + money(shipping) + ' · Tax not calculated', dialog);
      el('h3', '2. Review & payment', dialog);
      el('p', 'Sample total: ' + money(subtotal + shipping), dialog);
      el('p', 'A live store would open secure payment here. This walkthrough uses no payment details.', dialog);
      button('Simulate placing order', () => { lines = []; sync(); step = 'done'; render(); dialog.querySelector('h2').focus(); }, dialog);
      button('Back to cart', () => { step = 'cart'; render(); }, dialog);
    }
    dialog.querySelector('h2').tabIndex = -1;
  }
  window.MichaelCart = {
    add(target) {
      const card = target.closest('article'); if (!card) return;
      const name = card.querySelector('h3').textContent;
      const size = card.querySelector('[aria-pressed="true"]')?.textContent || '';
      const image = card.querySelector('img').src;
      const price = /hoodie/i.test(name) ? 65 : /tee/i.test(name) ? 30 : /print/i.test(name) ? 20 : 35;
      const existing = lines.find(line => line.name === name && line.size === size);
      if (existing) existing.quantity++; else lines.push({name, size, image, price, quantity:1});
      sync();
      lastAddedButton = target;
      toast.hidden = false;
      toastMessage.textContent = name + (size ? ' · Size ' + size : '') + ' added. ' + count() + ' in your demo cart.';
      scheduleToast();
    },
    open() {
      hideToast();
      opener = document.activeElement; step = 'cart';
      dialog = el('dialog', '', document.body); dialog.className = 'demo-cart'; dialog.setAttribute('aria-labelledby','demo-cart-title');
      dialog.addEventListener('close', () => { dialog.remove(); opener?.focus(); }); render(); dialog.showModal();
    }
  };
  document.addEventListener('click', event => {
    const link = event.target.closest('.artist-nav a[href="#merch"],.artist-nav a[href="#b-merch"]');
    if (link && /cart|merch \(/i.test(link.textContent)) { event.preventDefault(); window.MichaelCart.open(); }
  });
})();
