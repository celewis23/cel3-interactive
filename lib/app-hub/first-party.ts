import applications from "./first-party.json";
export const FIRST_PARTY_APPS = applications;

export function firstPartyApp(slug: string) {
  return FIRST_PARTY_APPS.find(app => app.slug === slug || app.webSlug === slug || `${app.slug}-windows` === slug);
}
