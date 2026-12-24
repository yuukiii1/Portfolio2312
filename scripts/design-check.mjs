// Enforces the checkable rules in DESIGN.md. Usage: npm run design
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const HOUSE = ['Merchant Copy', 'Merchant Copy Wide', 'Merchant Copy Doublesize', 'Jacquard 12'];
const walk = (dir) => readdirSync(dir, { withFileTypes: true })
  .flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : join(dir, e.name)));
const files = ['index.html', ...walk('src')].filter((f) => /\.(html|css|js)$/.test(f));

const css = [
  [/border-radius/, 'rounded corners'],
  [/gradient\(/, 'gradient'],
  [/backdrop-filter|filter:\s*blur/, 'frosted glass or blur'],
  [/letter-spacing/, 'letter-spacing'],
  [/background-clip:\s*text/, 'gradient text'],
  [/font-weight:(?!\s*400)|\bfont:\s*(italic|bold|[5-9]00)/, 'faked weight or italic'],
  [/transition:(?!\s*none)|animation:/, 'animated page control'],
  [/(box|text)-shadow:\s*0 0 [1-9]/, 'glow']
];
const any = [
  [/@fontsource|fonts\.googleapis|lucide|heroicons|font-?awesome/i, 'outside font or icon library'],
  [/\b(Inter|Geist|Space Grotesk|Playfair|Fraunces|Roboto|Barlow)\b/, 'banned typeface'],
  [/\b(seamless|elevate|unlock|unleash|supercharge|empower|delve|game-changer)/i, 'hype word'],
  [/not just .{1,40}, it['’]s/i, '"not just X, it\'s Y"'],
  [/[\u{1F300}-\u{1FAFF}\u2728\u2192\u2197]/u, 'emoji or arrow']
];
const missing = /[₹α·\u0900-\u097F]/;

const problems = [];
for (const file of files) {
  readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
    const flag = (what) => problems.push(`${file}:${i + 1}  ${what}`);
    for (const [re, what] of any) if (re.test(line)) flag(what);
    if (file.endsWith('.css')) {
      for (const [re, what] of css) if (re.test(line)) flag(what);
      const family = line.match(/font-family:\s*'([^']+)'/)?.[1];
      if (family && !HOUSE.includes(family)) flag(`typeface not in public/fonts: ${family}`);
    }
    // assets.js is where missing characters get spelled out
    if (!file.endsWith('assets.js') && missing.test(line)) flag('character the house fonts lack');
  });
}
if (problems.length) {
  console.error(`${problems.length} design rule(s) broken. See DESIGN.md.\n${problems.join('\n')}`);
  process.exit(1);
}
console.log(`Design rules hold across ${files.length} files.`);
