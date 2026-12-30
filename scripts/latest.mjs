// Writes latest.json, which installed apps read to find the newest version: node scripts/latest.mjs <folder> <tag> <owner/repo>
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [dir, tag, repo] = process.argv.slice(2);
const files = readdirSync(dir);
const entry = (end) => {
  const found = files.filter((f) => f.endsWith(end));
  if (found.length !== 1 || !files.includes(`${found[0]}.sig`)) throw new Error(`one signed *${end} is needed, found: ${files.join(', ')}`);
  return { signature: readFileSync(join(dir, `${found[0]}.sig`), 'utf8').trim(), url: `https://github.com/${repo}/releases/download/${tag}/${encodeURIComponent(found[0])}` };
};
const mac = entry('.app.tar.gz');
const platforms = { 'linux-x86_64': entry('.AppImage'), 'windows-x86_64': entry('-setup.exe'), 'darwin-aarch64': mac, 'darwin-x86_64': mac };
writeFileSync(join(dir, 'latest.json'), `${JSON.stringify({ version: tag.replace(/^v/, ''), pub_date: new Date().toISOString(), platforms }, null, 2)}\n`);
