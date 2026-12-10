// This public design preview only uses sample data and local component state.
const adminBanner = document.createElement('aside');
adminBanner.className = 'admin-demo-banner';
adminBanner.setAttribute('aria-label', 'Admin preview information');
adminBanner.innerHTML = '<strong>Admin console preview</strong><span>Sample data. Changes reset when you reload. Publishing, payments, emails and shipping are simulated.</span>';
const previewNav = document.querySelector('.preview-nav');
if (previewNav) previewNav.after(adminBanner); else document.body.prepend(adminBanner);
const adminStatus = document.createElement('p');
adminStatus.className = 'admin-demo-status';
adminStatus.setAttribute('role', 'status');
adminBanner.append(adminStatus);
document.addEventListener('submit', event => event.preventDefault());
document.addEventListener('click', event => {
  const button = event.target.closest('#dc-root button');
  if (!button) return;
  const text = button.textContent.trim();
  const messages = {
    '+ Add release': 'Release creation will be available in the finished console. This preview includes the three current EPs.',
    'Add show': 'Show creation is a preview here. RSVP open/close controls work with sample shows.',
    Upload: 'The finished console will accept photos and alt text. No files are uploaded from this preview.',
    Connect: 'Email service setup is part of the finished build. No account is connected in this preview.',
    Invite: 'The finished console will invite team members with appropriate access. No invitation is sent here.',
    'Send test to me': 'Test email simulated. No message was sent.'
  };
  if (messages[text]) adminStatus.textContent = messages[text];
});
