// Bundles the front end and pre-renders the public pages to static HTML for speed and SEO.
import * as esbuild from 'esbuild';
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import '../server/lib/env.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(root, 'dist');
const siteUrl = (process.env.SITE_URL || 'http://localhost:5000').replace(/\/+$/, '');
const gaId = process.env.GA_MEASUREMENT_ID || '';
const verification = process.env.GOOGLE_SITE_VERIFICATION || '';
const watch = process.argv.includes('--watch');

rmSync(dist, { recursive: true, force: true });
mkdirSync(path.join(dist, 'assets'), { recursive: true });
cpSync(path.join(root, 'public'), dist, { recursive: true });

const escape = (value) => String(value).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// Render the React site components with Node.
const ssrFile = path.join(root, 'dist/.ssr.mjs');
await esbuild.build({
  entryPoints: [path.join(root, 'src/site/Site.jsx')],
  bundle: true, platform: 'node', format: 'esm', jsx: 'automatic', outfile: ssrFile,
  external: ['react', 'react/jsx-runtime'],
});
const { default: Site, PAGES, COMPANY } = await import(pathToFileURL(ssrFile).href);
rmSync(ssrFile);

const options = {
  entryPoints: {
    portal: path.join(root, 'src/portal/main.jsx'),
    enquiry: path.join(root, 'src/site/enquiry.js'),
    'portal-style': path.join(root, 'src/portal.css'),
    'site-style': path.join(root, 'src/site.css'),
  },
  bundle: true, format: 'esm', jsx: 'automatic', minify: !watch,
  outdir: path.join(dist, 'assets'), entryNames: '[name]-[hash]', metafile: true,
  define: { 'process.env.NODE_ENV': JSON.stringify(watch ? 'development' : 'production') },
  logLevel: 'info',
};

// Makes the website's Back links go back one page when the visitor came from this site; otherwise they open the home page.
const backScript = `<script>document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('[data-back]');if(!a)return;try{if(history.length>1&&document.referrer&&new URL(document.referrer).origin===location.origin){e.preventDefault();history.back()}}catch(_){}})</script>`;

const html = ({ title, description, url, body, css, script, index = true, analytics = false, site = false }) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)}</title>
<meta name="description" content="${escape(description)}">
<meta name="robots" content="${index ? 'index, follow' : 'noindex, nofollow'}">
${url ? `<link rel="canonical" href="${escape(url)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${COMPANY.name}">
<meta property="og:title" content="${escape(title)}">
<meta property="og:description" content="${escape(description)}">
<meta property="og:url" content="${escape(url)}">
<meta property="og:image" content="${siteUrl}/og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">` : ''}
${verification && url ? `<meta name="google-site-verification" content="${escape(verification)}">` : ''}
<meta name="theme-color" content="#04130d">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600&family=Barlow+Semi+Condensed:wght@600;700&display=swap">
<link rel="stylesheet" href="${css}">
${analytics && gaId ? `<script async src="https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config',${JSON.stringify(gaId)});</script>` : ''}
${script ? `<script type="module" src="${script}"></script>` : ''}
</head>
<body>${body}${site ? backScript : ''}</body>
</html>
`;

function writePages(metafile) {
  const asset = (name) => {
    const file = Object.keys(metafile.outputs).find((out) => path.basename(out).startsWith(`${name}-`));
    return `/assets/${path.basename(file)}`;
  };
  const siteCss = asset('site-style');
  const organisation = JSON.stringify({
    '@context': 'https://schema.org', '@type': 'Organization', name: COMPANY.name, url: siteUrl, email: COMPANY.email,
  });

  for (const [route, meta] of Object.entries(PAGES)) {
    const folder = path.join(dist, route);
    mkdirSync(folder, { recursive: true });
    writeFileSync(path.join(folder, 'index.html'), html({
      ...meta,
      url: siteUrl + (route === '/' ? '/' : route),
      css: siteCss,
      script: route === '/contact' ? asset('enquiry') : null,
      analytics: true,
      site: true,
      body: renderToStaticMarkup(createElement(Site, { path: route }))
        + (route === '/' ? `<script type="application/ld+json">${organisation}</script>` : ''),
    }));
  }
  writeFileSync(path.join(dist, '404.html'), html({
    title: `Page not found | ${COMPANY.name}`, description: 'Page not found.', css: siteCss, index: false, site: true,
    body: renderToStaticMarkup(createElement(Site, { path: '/404' })),
  }));
  writeFileSync(path.join(dist, 'portal.html'), html({
    title: `Inventory portal | ${COMPANY.name}`, description: 'Inventory management portal.', index: false,
    css: asset('portal-style'), script: asset('portal'), body: '<div id="root"></div>',
  }));

  // Canonical URLs have no trailing slash; the server must not redirect them (see app.js).
  const urls = Object.keys(PAGES).map((route) => `  <url><loc>${escape(siteUrl + route)}</loc></url>`).join('\n');
  writeFileSync(path.join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
  writeFileSync(path.join(dist, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /employee\nDisallow: /api/\n\nSitemap: ${siteUrl}/sitemap.xml\n`);
}

if (watch) {
  const context = await esbuild.context({
    ...options,
    plugins: [{ name: 'pages', setup: (build) => build.onEnd((r) => r.metafile && writePages(r.metafile)) }],
  });
  await context.watch();
  console.log('Watching portal files. Restart this command after editing the public site.');
} else {
  const { metafile } = await esbuild.build(options);
  writePages(metafile);
  console.log('Build complete: client/dist');
}
