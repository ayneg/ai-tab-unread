// Packs dist/ into release/ai-tab-unread-<version>.zip plus a SHA-256 file.
// Run through `npm run package`, which builds first. Refuses anything that must
// not ship. The same commit always gives the same bytes: entries are stored
// uncompressed, sorted, with a fixed date.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { crc32 } from 'node:zlib';

const EXPECTED = [
  '_locales/en/messages.json',
  '_locales/ja/messages.json',
  'background.js',
  'consent.html',
  'consent.js',
  'content.js',
  'icons/icon-128.png',
  'icons/icon-16.png',
  'icons/icon-32.png',
  'icons/icon-48.png',
  'manifest.json',
];
const names = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile())
  .map((e) => `${e.parentPath}/${e.name}`.replaceAll('\\', '/').replace(/^dist\//, ''))
  .sort();
const text = (path) => readFileSync(path, 'utf8');
const manifest = JSON.parse(text('dist/manifest.json'));

const problems = [];
if (names.join() !== EXPECTED.join()) problems.push(`unexpected file list: ${names.join(', ')}`);
if (manifest.version !== JSON.parse(text('package.json')).version) problems.push('manifest and package.json versions differ');
if (!/\([0-9a-f]{12}\)$/.test(manifest.version_name)) problems.push(`not built from a clean commit: ${manifest.version_name}`);
if (/dev/i.test(manifest.name)) problems.push('development name');
if (manifest.permissions?.join() !== 'storage') problems.push(`permissions: ${manifest.permissions}`);
if (manifest.optional_permissions?.join() !== 'notifications,scripting') problems.push(`optional permissions: ${manifest.optional_permissions}`);
if (manifest.optional_host_permissions?.join() !== 'https://chatgpt.com/*') problems.push(`optional hosts: ${manifest.optional_host_permissions}`);
for (const key of ['host_permissions', 'externally_connectable', 'web_accessible_resources'])
  if (key in manifest) problems.push(`manifest has ${key}`);
const banned = /ai-tab-unread-dev|blockedDataImages|\bconsole\.|\bfetch\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|document\.cookie|localStorage|indexedDB|\beval\(|new Function/;
// Every Chrome API each script may use.
const NOTIFY = ['contains', 'request', 'remove', 'onAdded', 'onRemoved'].map((n) => `chrome.permissions.${n}`).concat(['create', 'clear', 'getAll'].map((n) => `chrome.notifications.${n}`), 'chrome.notifications?.onClicked');
const APIS = {
  'content.js': ['chrome.runtime?.id', 'chrome.runtime.id', 'chrome.runtime.sendMessage', 'chrome.runtime.onMessage', 'chrome.runtime?.onMessage', 'chrome.storage.local'],
  'background.js': ['chrome.runtime.onInstalled', 'chrome.runtime.onStartup', 'chrome.runtime.openOptionsPage', 'chrome.runtime.onMessage', 'chrome.runtime.id', 'chrome.runtime.getURL', 'chrome.i18n.getMessage', 'chrome.storage.local', 'chrome.storage.session', 'chrome.tabs.sendMessage', 'chrome.tabs.update', 'chrome.windows.update', 'chrome.scripting.getRegisteredContentScripts', 'chrome.scripting.registerContentScripts', 'chrome.action.setBadgeText', 'chrome.action.setBadgeBackgroundColor', ...NOTIFY],
  'consent.js': ['chrome.tabs.query', 'chrome.tabs.sendMessage', 'chrome.tabs.update', 'chrome.tabs.getCurrent', 'chrome.windows.update', 'chrome.i18n.getMessage', 'chrome.storage.local', 'chrome.storage.session', ...NOTIFY],
};
for (const [name, allowed] of Object.entries(APIS)) {
  const code = text(`dist/${name}`);
  const hit = banned.exec(code);
  if (hit) problems.push(`${name} contains "${hit[0]}"`);
  for (const [api] of code.matchAll(/\bchrome\b(\??\.\w+){0,2}/g)) if (!allowed.includes(api)) problems.push(`${name} uses ${api}`);
}
if (problems.length) {
  console.error(`Not packaged:\n- ${problems.join('\n- ')}`);
  process.exit(1);
}

const locals = [];
const central = [];
let offset = 0;
for (const name of names) {
  const data = readFileSync(`dist/${name}`);
  const fields = Buffer.alloc(26);
  fields.writeUInt16LE(20, 0); // version needed
  fields.writeUInt16LE(0x21, 8); // 1980-01-01
  fields.writeUInt32LE(crc32(data), 10);
  fields.writeUInt32LE(data.length, 14);
  fields.writeUInt32LE(data.length, 18);
  fields.writeUInt16LE(name.length, 22);
  const tail = Buffer.alloc(14);
  tail.writeUInt32LE(offset, 10);
  locals.push(Buffer.from('PK\x03\x04', 'latin1'), fields, Buffer.from(name), data);
  central.push(Buffer.from('PK\x01\x02\x14\x00', 'latin1'), fields, tail, Buffer.from(name));
  offset += 30 + name.length + data.length;
}
const directory = Buffer.concat(central);
const end = Buffer.alloc(22);
end.write('PK\x05\x06', 'latin1');
end.writeUInt16LE(names.length, 8);
end.writeUInt16LE(names.length, 10);
end.writeUInt32LE(directory.length, 12);
end.writeUInt32LE(offset, 16);

const file = `ai-tab-unread-${manifest.version}.zip`;
const zip = Buffer.concat([...locals, directory, end]);
const sum = `${createHash('sha256').update(zip).digest('hex')}  ${file}\n`;
rmSync('release', { recursive: true, force: true });
mkdirSync('release');
writeFileSync(`release/${file}`, zip);
writeFileSync(`release/${file}.sha256`, sum);
console.log(`${manifest.version_name}\n${sum}`);
