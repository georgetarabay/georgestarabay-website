// Imports George's Bazaar Magazine columns into /public/writing as on-site pages.
// Run by .github/workflows/import-articles.yml (needs network access to bazaar.town).
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const ids = JSON.parse(await readFile('scripts/articles.json', 'utf8'));
const API = 'https://bazaar.town/wp-json/wp/v2/posts';

const decode = s => s
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#039;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&hellip;/g, '…');
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Keep only simple text formatting from the original article HTML.
const ALLOWED = new Set(['p', 'h2', 'h3', 'h4', 'strong', 'b', 'em', 'i', 'ul', 'ol', 'li', 'blockquote', 'br', 'a']);
function clean(html) {
  html = html.replace(/<(script|style|iframe|figure|noscript|form)[\s\S]*?<\/\1>/gi, '')
             .replace(/<!--[\s\S]*?-->/g, '');
  html = html.replace(/<\/?([a-z0-9]+)([^>]*)>/gi, (m, tag, attrs) => {
    tag = tag.toLowerCase();
    if (!ALLOWED.has(tag)) return '';
    const closing = m.startsWith('</');
    if (closing) return `</${tag}>`;
    if (tag === 'a') {
      const href = (attrs.match(/href\s*=\s*"([^"]+)"/i) || [])[1];
      if (!href || !/^https?:/i.test(href)) return '<a>';
      return `<a href="${esc(decode(href))}" target="_blank" rel="noopener">`;
    }
    if (tag === 'h2' || tag === 'h4') tag = 'h3';
    return `<${tag}>`;
  });
  html = html.replace(/<a>([\s\S]*?)<\/a>/g, '$1')
             .replace(/<p>\s*(&nbsp;|\s)*<\/p>/g, '')
             .replace(/\n{2,}/g, '\n');
  return html.trim();
}

const fmt = d => new Date(d).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
const shell = (title, desc, body, depth) => `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)} · Georges Tarabay</title>
  <meta name="description" content="${esc(desc)}">
  <meta name="theme-color" content="#F4F9F8">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Sora:wght@100..800&family=Instrument+Sans:ital,wght@0,400;0,500;0,600;1,400&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="${depth}style.css?v=13">
  <link rel="stylesheet" href="${depth}writing/writing.css">
  <script>document.documentElement.dataset.theme = localStorage.getItem("theme") || "mint";</script>
</head>
<body class="reading">
<div class="atmos" aria-hidden="true"><i class="o1"></i><i class="o2"></i><i class="o3"></i></div>
<header class="nav">
  <a class="wordmark" href="${depth}"><i class="slot" aria-hidden="true"></i><span><b>Georges Tarabay</b><small>Media Synergist</small></span></a>
  <nav class="menu menu-simple" aria-label="Main">
    <a href="${depth}writing/">All writing</a>
    <a href="${depth}#contact" class="menu-cta">Hire me</a>
  </nav>
</header>
<main id="main" class="read-wrap">
${body}
</main>
<footer class="footer"><p>© ${new Date().getFullYear()} Georges Tarabay</p></footer>
</body>
</html>
`;

const posts = [];
for (let i = 0; i < ids.length; i += 20) {
  const chunk = ids.slice(i, i + 20);
  const r = await fetch(`${API}?include=${chunk.join(',')}&per_page=20&_fields=id,slug,date,title,content,excerpt`);
  if (!r.ok) throw new Error(`Bazaar API ${r.status}`);
  posts.push(...await r.json());
}
posts.sort((a, b) => (a.date < b.date ? 1 : -1));

const toTitle = t => {
  const s = decode(t.replace(/<[^>]+>/g, '')).trim();
  if (s !== s.toUpperCase()) return s;
  // All-caps titles become sentence case, keeping names and brands capitalised
  const KEEP = { george: 'George', tiktok: 'TikTok', pete: 'Pete', corona: 'Corona' };
  const low = s.charAt(0) + s.slice(1).toLowerCase();
  return low.replace(/\b[a-z]+\b/g, w => KEEP[w] || w);
};

await mkdir('public/writing', { recursive: true });
const index = [];
for (const p of posts) {
  const title = toTitle(p.title.rendered);
  const excerpt = decode(p.excerpt.rendered.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim().slice(0, 180);
  const body = `  <article class="article">
    <p class="when"><a href="../">Writing</a> · ${fmt(p.date)}</p>
    <h1>${esc(title)}</h1>
    <div class="prose">
${clean(p.content.rendered)}
    </div>
    <p class="origin">First published in Bazaar Magazine, Kuwait.</p>
  </article>`;
  await mkdir(`public/writing/${p.slug}`, { recursive: true });
  await writeFile(`public/writing/${p.slug}/index.html`, shell(title, excerpt, body, '../../'));
  index.push({ slug: p.slug, title, date: p.date, excerpt });
}

const list = index.map(a => `      <li><a href="${a.slug}/"><span class="d">${fmt(a.date)}</span><span class="t">${esc(a.title)}</span><span class="x">${esc(a.excerpt)}…</span></a></li>`).join('\n');
await writeFile('public/writing/index.html', shell('Writing', 'Columns by Georges Tarabay on marketing, self-help and life, first published in Bazaar Magazine.', `  <section class="article">
    <h1>Writing</h1>
    <p class="lede">${index.length} columns on marketing, work, fear, love and everything in between. First published in Bazaar Magazine, Kuwait.</p>
    <ul class="article-list">
${list}
    </ul>
  </section>`, '../'));
await writeFile('public/writing/articles.json', JSON.stringify(index.slice(0, 3).map(({ slug, title, date }) => ({ slug, title, date })), null, 2));
console.log(`Imported ${index.length} articles`);
