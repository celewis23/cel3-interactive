const BASE = '/mockups/magdalenas-redesign';
const API = '/api/mockups/magdalenas-redesign/proposal';
const view = new URLSearchParams(location.search).get('view');
if (view === 'mobile' || view === 'desktop') document.documentElement.dataset.view = view;
async function post(path, data) {
  const response = await fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Please try again.');
  return result;
}
const booking = document.querySelector('#booking-form');
if (booking) {
  const select = booking.elements.paymentPlan;
  const updatePayment = () => {
    const split = select.value === 'split';
    booking.querySelector('button[type=submit]').textContent = split ? 'Start redesign · Pay $250' : 'Purchase redesign · Pay $500';
    document.querySelector('#payment-summary').textContent = split
      ? 'Pay $250 today. The remaining $250 will be invoiced upon completion. No automatic second charge.'
      : 'Pay $500 today. No remaining balance.';
  };
  select.addEventListener('change', updatePayment);
  updatePayment();
}
booking?.addEventListener('submit', async event => {
  event.preventDefault();
  const button = booking.querySelector('button[type=submit]');
  const status = document.querySelector('#booking-status');
  button.disabled = true; status.textContent = 'Opening secure payment…';
  try {
    const data = Object.fromEntries(new FormData(booking));
    data.agreed = booking.elements.agreed.checked;
    let requestId = sessionStorage.getItem('magdalena-booking-attempt');
    if (!requestId) { requestId = crypto.randomUUID(); sessionStorage.setItem('magdalena-booking-attempt', requestId); }
    const result = await post('/checkout', { ...data, requestId });
    location.assign(result.url);
  } catch (error) { status.textContent = error.message; button.disabled = false; }
});
const question = document.querySelector('#question-form');
question?.addEventListener('submit', async event => {
  event.preventDefault();
  const button = question.querySelector('button[type=submit]');
  const status = document.querySelector('#question-status');
  button.disabled = true; status.textContent = 'Sending your question…';
  try {
    await post('/ask', Object.fromEntries(new FormData(question)));
    question.hidden = true;
    status.textContent = 'Question received. Thank you — we’ll reply by email shortly.';
  } catch (error) { status.textContent = error.message; button.disabled = false; }
});
if (booking) {
  const params = new URLSearchParams(location.search);
  if (params.get('canceled')) document.querySelector('#booking-status').textContent = 'Payment canceled. Your purchase was not completed. You can choose your direction and try again.';
  const session = params.get('session_id');
  if (session) {
    const status = document.querySelector('#booking-status');
    booking.querySelector('button[type=submit]').hidden = true;
    status.textContent = 'Checking your payment…';
    let tries = 0;
    const check = async () => {
      try {
        const response = await fetch(API + '/session?session_id=' + encodeURIComponent(session), { cache: 'no-store' });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Could not verify payment.');
        if (data.paid) {
          booking.innerHTML = '<p class="cap" style="color:#B8A893">Purchase confirmed</p><h2 class="serif" style="font-size:36px">Thank you.</h2><p>Your $500 website redesign purchase is confirmed.</p><p id="paid-summary"></p><p id="paid-direction"></p><p>Next, send your photo without the text and confirm the apostrophe in Magdalena’s. We’ll be in touch to get started.</p><a href="' + BASE + '">Back to overview</a>';
          document.querySelector('#paid-summary').textContent = data.balanceCents === 25000
            ? '$250 deposit received. The remaining $250 will be invoiced upon completion. No automatic second charge.'
            : '$500 received. Paid in full.';
          document.querySelector('#paid-direction').textContent = data.direction;
          sessionStorage.removeItem('magdalena-booking-attempt');
        } else if (++tries < 6) { status.textContent = 'Payment is still processing. Checking again…'; setTimeout(check, 2500); }
        else status.textContent = 'Payment has not been confirmed. Please check your Stripe receipt or contact CEL3 before trying again.';
      } catch (error) { status.textContent = error.message + ' Please contact CEL3 before trying another payment.'; }
    };
    check();
  }
}
// Storefront controls are explicitly demonstrations; only the proposal accepts real payment.
const dialog = document.querySelector('#preview-dialog');
if (dialog) {
  for (const link of document.querySelectorAll('main a[href="#"]')) link.addEventListener('click', event => { event.preventDefault(); dialog.showModal(); });
  for (const form of document.querySelectorAll('main form')) form.addEventListener('submit', event => { event.preventDefault(); dialog.showModal(); });
  for (const button of document.querySelectorAll('main button')) button.addEventListener('click', () => {
    if (/menu/i.test(button.getAttribute('aria-label') || button.textContent)) {
      let menu = button.closest('header').querySelector('.preview-menu');
      if (!menu) {
        menu = document.createElement('nav'); menu.className = 'preview-menu'; menu.setAttribute('aria-label', 'Mobile menu');
        for (const label of ['Shop', 'Practitioners', 'Classes', 'Rituals', 'Journal', 'About', 'Visit', 'Book a Service']) {
          const a = document.createElement('a'); a.href = '#'; a.textContent = label;
          a.addEventListener('click', event => { event.preventDefault(); dialog.showModal(); }); menu.append(a);
        }
        button.closest('header').append(menu);
      } else menu.hidden = !menu.hidden;
      button.setAttribute('aria-expanded', String(!menu.hidden));
    } else dialog.showModal();
  });
}
