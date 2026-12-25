// Idempotent official registry integration. No release publication or key creation.
import { readFileSync } from 'node:fs';
const apps = JSON.parse(readFileSync(new URL('../lib/app-hub/first-party.json', import.meta.url), 'utf8'));
const origin = process.env.HUB_PUBLIC_ORIGIN ?? 'https://cel3interactive.com';
if (new URL(origin).protocol !== 'https:') throw Error('HTTPS Hub origin required');
const apply = process.argv.includes('--apply');
async function api(path, method = 'GET', body) {
  const headers = { Origin: origin, 'Content-Type': 'application/json' };
  if (process.env.HUB_OPERATOR_COOKIE) headers.Cookie = process.env.HUB_OPERATOR_COOKIE;
  else if (process.env.HUB_PUBLISHER_KEY) headers.Authorization = `Bearer ${process.env.HUB_PUBLISHER_KEY}`;
  else throw Error('Set HUB_OPERATOR_COOKIE or an organization-scoped HUB_PUBLISHER_KEY');
  const response = await fetch(`${origin}/api/app-hub/${path}`, { method, headers, redirect: 'error', body: body ? JSON.stringify(body) : undefined });
  const result = await response.json();
  if (!response.ok) throw Error(`Hub ${path}: ${response.status} ${result.error?.message ?? ''}`);
  return result;
}
const { applications } = await api('apps');
for (const app of apps) for (const platform of ['android', 'web']) {
  const slug = platform === 'android' ? app.slug : app.webSlug;
  const existing = applications.find(item => item.slug === slug);
  const packageConflict = platform === 'android' && applications.find(item => item.package_name === app.packageName && item.slug !== slug);
  if (packageConflict) throw Error(`Existing package listing ${packageConflict.slug} must be reconciled before registering ${slug}`);
  if (existing) {
    if (existing.platform !== platform || (platform === 'android' && existing.package_name !== app.packageName)) throw Error(`Registry identity mismatch: ${slug}`);
    console.log(`Reuse ${existing.slug}: ${existing.id} (${existing.visibility}/${existing.status})`);
    continue;
  }
  const input = {
    slug, name: app.name + (platform === 'web' ? ' · PWA' : ''),
    subtitle: platform === 'android' ? 'Android app' : 'Home Screen app for Android, iPhone and iPad',
    description: app.description + (platform === 'web' ? ' PWAs do not receive automatic APK updates. Visit App Hub for releases; live web content refreshes from the website.' : ''),
    publisher: 'CEL3 Interactive', category: 'Business', platform,
    visibility: platform === 'android' ? 'internal' : 'public',
    status: platform === 'android' ? 'draft' : 'available',
    package_name: platform === 'android' ? app.packageName : null,
    launch_url: `${origin}${app.path}`, icon_url: `${origin}/icon-192.png`,
    features: platform === 'android' ? ['Persistent device sign-in', 'User-confirmed verified updates', 'Background notification checks'] : ['Install from your browser', 'Android, iPhone and iPad', 'Client data stays with your account'],
  };
  if (!apply) { console.log(`Would register ${slug}: ${input.visibility}/${input.status}`); continue; }
  const created = await api('apps', 'POST', input);
  console.log(`Registered ${slug}: ${created.id} (${created.visibility}/${created.status})`);
}
