export const SITE = {
  name: 'HomeOffice Tools',
  domain: 'homeoffice-ai.com',
  origin: 'https://homeoffice-ai.com',
  tagline: 'Free tools for healthier screen work',
  email: 'ovsvoyager@gmail.com',
} as const;

export const NAV = [
  { href: '/20-20-20-rule', label: '20-20-20 Rule' },
  { href: '/tools/focus-timer', label: 'Focus Timer' },
  { href: '/tools/break-timer', label: 'Break Timer' },
  { href: '/color-temperature-chart', label: 'Color Temperature' },
] as const;

export const TRUST_NAV = [
  { href: '/privacy', label: 'Privacy' },
  { href: '/cookies', label: 'Cookies' },
  { href: '/terms', label: 'Terms' },
  { href: '/contact', label: 'Contact' },
] as const;

export function canonical(path: string): string {
  if (path === '/') return `${SITE.origin}/`;
  return `${SITE.origin}${path.replace(/\/+$/, '')}`;
}

export function titleTag(pageTitle: string): string {
  return `${pageTitle} | ${SITE.name}`;
}