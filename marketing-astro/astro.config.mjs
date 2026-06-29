import { defineConfig } from 'astro/config';
import tailwind from '@astrojs/tailwind';
import react from '@astrojs/react';
import node from '@astrojs/node';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// Custom cross-platform sitemap generator integration to bypass Windows path bugs in sitemap module
const customSitemap = () => ({
  name: 'custom-sitemap',
  hooks: {
    'astro:build:done': async ({ dir, routes }) => {
      const outDir = fileURLToPath(dir);
      
      // Filter for static HTML pages generated during build
      const sitemapUrls = routes
        .filter(r => r.type === 'page')
        .map(r => {
          // Normalize paths to relative URLs
          let urlPath = r.route;
          if (urlPath.startsWith('/')) {
            urlPath = urlPath.slice(1);
          }
          // Remove index files suffix
          if (urlPath.endsWith('index')) {
            urlPath = urlPath.slice(0, -5);
          }
          return `  <url>
    <loc>https://plg-saas.com/${urlPath}</loc>
    <lastmod>${new Date().toISOString().split('T')[0]}</lastmod>
    <changefreq>daily</changefreq>
    <priority>0.8</priority>
  </url>`;
        });

      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapUrls.join('\n')}
</urlset>`.trim();

      fs.writeFileSync(path.join(outDir, 'sitemap-index.xml'), xml);
      console.log('✓ Custom Sitemap generated successfully: sitemap-index.xml');
    }
  }
});

// https://astro.build/config
export default defineConfig({
  site: 'https://plg-saas.com',
  outDir: './dist',
  output: 'hybrid',
  adapter: node({
    mode: 'standalone'
  }),
  integrations: [
    tailwind({
      configFile: '../config/tailwind.config.ts',
      applyBaseStyles: false
    }),
    react(),
    customSitemap()
  ],
  i18n: {
    defaultLocale: 'en',
    locales: ['en'],
    routing: {
      prefixDefaultLocale: false
    }
  },
  prefetch: {
    prefetchAll: true,
    defaultStrategy: 'viewport'
  }
});
