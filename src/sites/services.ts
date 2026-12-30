/** Names of the services, by the host of the page. */
export const SERVICES = ['Claude', 'Cursor', 'ChatGPT'] as const;
export type Service = (typeof SERVICES)[number];

const HOSTS: Readonly<Record<string, Service>> = { 'claude.ai': 'Claude', 'cursor.com': 'Cursor', 'www.cursor.com': 'Cursor', 'chatgpt.com': 'ChatGPT' };
export const serviceOf = (host: string): Service | undefined => (Object.hasOwn(HOSTS, host) ? HOSTS[host] : undefined);
