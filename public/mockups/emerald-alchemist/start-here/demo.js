// Demo state only. This file never calls a payment or recording API.
(() => {
  const route = location.pathname;
  const isAdmin = route.includes('/admin');
  const isWebsite = route.includes('/website');
  const isApp = route.includes('/app');
  let dialog;
  function show(title, message, form = '') {
    if (!dialog) {
      dialog = document.createElement('dialog'); dialog.className = 'demo-dialog';
      document.body.append(dialog);
      dialog.addEventListener('click', e => { if (e.target.matches('[data-close]')) dialog.close(); });
      dialog.addEventListener('submit', e => { e.preventDefault(); show('Saved in this demo', 'Your change is visible for this preview session. No booking, payment or message was sent.'); });
    }
    dialog.innerHTML = '<h2></h2><p></p>' + form + '<button type="button" data-close>Close</button>';
    dialog.querySelector('h2').textContent = title; dialog.querySelector('p').textContent = message;
    dialog.showModal();
  }
  const bookingForm = '<form><label>Client<select><option>Jasmine T.</option><option>Monique R.</option><option>Dana W.</option><option>Rochelle P.</option><option>Keisha L.</option><option>Tanya B.</option><option>Andrea M.</option><option>Lena S.</option></select></label><label>Date<input type="date" value="2027-01-13" min="2027-01-01" max="2027-01-31" required></label><label>Time<select><option>11:00 AM</option><option>12:30 PM</option><option>2:00 PM</option><option>3:30 PM</option><option>5:00 PM</option><option>6:30 PM</option></select></label><button>Save demo booking</button></form>';
  document.addEventListener('click', e => {
    const control = e.target.closest('button,a');
    if (!control || control.closest('dialog') || control.closest('.preview-bar')) return;
    const text = (control.textContent || '').trim();
    const aria = control.getAttribute('aria-label') || '';
    if (/Continue to payment|Pay & confirm/.test(text) && isWebsite) {
      const selected = [...document.querySelectorAll('button[aria-pressed="true"]')].map(x => x.textContent.trim()).join(' · ');
      const service = document.querySelector('select')?.value || '';
      show('Demo checkout', selected + ' ' + service + '. This preview does not charge a card. Confirm to see the booking result.', '<button type="button" data-demo-confirm>Confirm demo booking</button>');
      dialog.querySelector('[data-demo-confirm]').onclick = () => show('Booked!', 'Demo confirmation only. Your session would appear in your client app, with a private Zoom link after payment.');
    } else if (/Join Zoom|Start Zoom/.test(text)) {
      show('Your private Zoom room', 'This is a demo session for Jasmine T. · Wednesday, January 13, 2027 at 2:00 PM ET. A live booking would open a private Zoom link.');
    } else if (/Reschedule/.test(text)) {
      const book = [...document.querySelectorAll('button')].find(x => x.textContent.trim() === 'Book');
      if (book && isApp) book.click(); else show('Reschedule session', 'Choose another January appointment.', bookingForm);
    } else if (/Block time off|New booking|^\+ Booking$/.test(text)) {
      show(text, 'Changes here are for the demo only.', /Block/.test(text) ? '<form><label>Date<input type="date" value="2027-01-14" required></label><label>Reason<input placeholder="Personal time" required></label><button>Block demo time</button></form>' : bookingForm);
    } else if (/Record reply|^Reply$/.test(text)) {
      const recording = control.getAttribute('aria-pressed') === 'true';
      control.setAttribute('aria-pressed', String(!recording)); control.textContent = recording ? 'Reply sent (demo)' : 'Recording… tap to send';
    } else if (/Play|Pause/.test(aria)) {
      const playing = control.getAttribute('aria-pressed') === 'true';
      control.setAttribute('aria-pressed', String(!playing));
      control.setAttribute('aria-label', (playing ? 'Play' : 'Pause') + aria.replace(/^(Play|Pause)/, ''));
      control.innerHTML = playing ? '▶' : 'Ⅱ';
      control.title = 'Demo voice player — no audio recording supplied';
    } else if (/Notifications/.test(aria)) show('Notifications', 'Your Call Back My Power session is today at 2:00 PM ET. You also have a new voice reply from Extasis.');
    else if (isAdmin && control.closest('nav[aria-label="Admin"]')) {
      const target = text==='Clients'?'Clients':text==='Voice'?'Voice inbox':text==='Payments'?'Stripe':text==='Calendar'||text==='Today'?'Week of Jan 13':'';
      const heading=[...document.querySelectorAll('h1,h2,h3,p')].find(x=>target&&x.textContent.trim()===target);
      if(heading)heading.scrollIntoView({behavior:'smooth'});
      if(text==='Settings')show('Settings','Eastern time · Richmond studio · Zoom video · Voice messages. Notifications and reminders are enabled in this demo.');
    }
    else if (control.tagName === 'A' && control.getAttribute('href') === '#') {
      e.preventDefault();
      if (isAdmin) {
        const target = /Calendar|Dashboard/.test(text) ? 'Good afternoon' : /Voice/.test(text) ? 'Voice messages awaiting reply' : /Availability/.test(text) ? 'Weekly availability' : /Bookings|View all/.test(text) ? 'Upcoming bookings' : '';
        const heading = [...document.querySelectorAll('h1,h2')].find(x => target && x.textContent.includes(target));
        if (heading) heading.scrollIntoView({behavior:'smooth'});
        else show(text, /Payments|Stripe/.test(text) ? '$1,900 paid this week. Next payout: Fri Jan 15. Account: Magdalena’s Botanica. This demo never opens a live Stripe dashboard.' : 'Demo workspace for The Emerald Alchemist. Client changes stay in this preview.', /Services/.test(text) ? '<form><label>Spiritual Consultation price<input type="number" value="150" required></label><label>Call Back My Power price<input type="number" value="250" required></label><button>Save demo prices</button></form>' : '');
      } else show(text, /Policies/.test(text) ? '[Rescheduling and cancellation policy]' : /Receipts/.test(text) ? 'Call Back My Power · $250 · January 13, 2027. Demo receipt.' : /Payment methods/.test(text) ? 'Visa ending in 4242 · sample card only. No payment information is stored.' : /Profile/.test(text) ? 'Jasmine T. · Richmond, Virginia. This is a sample client account.' : /Notifications/.test(text) ? 'Booking confirmations, session reminders and voice reply alerts are enabled in this demo.' : 'A sister practice of Magdalena’s Botanica. External shopping is outside this preview.');
    }
  });
  document.addEventListener('input', e => {
    if (e.target.matches('input[type=search]')) {
      for (const row of e.target.closest('section').querySelectorAll('tbody tr')) row.hidden = !row.textContent.toLowerCase().includes(e.target.value.toLowerCase());
    }
  });
  // The runtime mounts the React templates after DOMContentLoaded.
  const observer = new MutationObserver(() => {
    if (document.querySelector('#dc-root button')) {
      if (!document.querySelector('.demo-notice') && (isApp || isWebsite || isAdmin)) {
        const notice=document.createElement('div'); notice.className='demo-notice'; notice.textContent='Interactive demo · no payments, recordings or messages are sent';
        if (isApp) document.querySelector('#dc-root main')?.prepend(notice); else document.querySelector('#dc-root')?.prepend(notice);
      }
    }
  });
  observer.observe(document.body, {childList:true,subtree:true});
})();
