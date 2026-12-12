import type { HtmlTagDescriptor, Plugin } from 'vite';
import pkg from '../package.json' with { type: 'json' };

const editor = pkg.homepage;
const repo = 'https://github.com/jeeanribeiro/iconfit';
const author = {
  '@type': 'Person',
  '@id': 'https://jeanribeiro.dev/#jean-ribeiro',
  name: 'Jean Ribeiro',
  url: 'https://jeanribeiro.dev/',
};
const application = {
  '@type': 'WebApplication',
  '@id': editor + '#app',
  name: 'Iconfit',
  url: editor,
  sameAs: repo,
  applicationCategory: 'DeveloperApplication',
  operatingSystem: 'Any',
  browserRequirements: 'Requires JavaScript',
  softwareVersion: pkg.version,
  license: repo + '/blob/main/LICENSE',
  author: { '@id': author['@id'] },
  isAccessibleForFree: true,
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
};

export function pageMetadata(): Plugin {
  return {
    name: 'iconfit-page-metadata',
    transformIndexHtml(html, context) {
      const guide = context.path.includes('/guide/');
      const url = guide ? editor + 'guide/' : editor;
      const title = /<title>([^<]+)<\/title>/.exec(html)?.[1];
      const description = /name="description"\s+content="([^"]+)"/.exec(html)?.[1];
      if (!title || !description)
        throw new Error('Missing page title or description in ' + context.path);

      const image = editor + (guide ? 'guide.png' : 'iconfit.png');
      const alt = guide
        ? 'An off-center SVG ring fitted to a 24 × 24 grid with 2 px padding.'
        : 'An SVG paper plane before and after centering and resizing with Iconfit.';
      const meta = {
        author: author.name,
        robots: 'index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1',
        'theme-color': '#3956e8',
        'og:type': guide ? 'article' : 'website',
        'og:site_name': 'Iconfit',
        'og:locale': 'en_US',
        'og:url': url,
        'og:title': title,
        'og:description': description,
        'og:image': image,
        'og:image:type': 'image/png',
        'og:image:width': '1200',
        'og:image:height': '630',
        'og:image:alt': alt,
        'twitter:card': 'summary_large_image',
        'twitter:creator': '@jeeanribeiro',
        'twitter:title': title,
        'twitter:description': description,
        'twitter:image': image,
        'twitter:image:alt': alt,
      };
      const tags: HtmlTagDescriptor[] = [{ tag: 'link', attrs: { rel: 'canonical', href: url } }];
      for (const [key, content] of Object.entries(meta)) {
        tags.push({
          tag: 'meta',
          attrs: { [key.startsWith('og:') ? 'property' : 'name']: key, content },
        });
      }

      const page = {
        '@type': 'WebPage',
        '@id': url + '#page',
        url,
        name: title,
        description,
        inLanguage: 'en',
        image,
        mainEntity: { '@id': guide ? url + '#article' : application['@id'] },
      };
      const article = {
        '@type': 'TechArticle',
        '@id': url + '#article',
        url,
        headline: /<h1>([^<]+)<\/h1>/.exec(html)?.[1] ?? title,
        author: { '@id': author['@id'] },
        description,
        image,
        inLanguage: 'en',
        about: { '@id': application['@id'] },
        mainEntityOfPage: { '@id': page['@id'] },
        datePublished: '2026-12-12',
        dateModified: '2026-12-12',
        citation: [repo + '/blob/v3.1.0/src/core.ts', repo + '/tree/v3.1.0/tests'],
      };
      const breadcrumb = {
        '@type': 'BreadcrumbList',
        '@id': url + '#breadcrumbs',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: author.name, item: author.url },
          { '@type': 'ListItem', position: 2, name: application.name, item: editor },
          { '@type': 'ListItem', position: 3, name: 'Guide', item: url },
        ],
      };
      const graph = guide
        ? [
            author,
            application,
            { ...page, breadcrumb: { '@id': breadcrumb['@id'] } },
            article,
            breadcrumb,
          ]
        : [author, { ...application, description, image }, page];
      tags.push({
        tag: 'script',
        attrs: { type: 'application/ld+json' },
        children: JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replaceAll(
          '<',
          '\\u003c',
        ),
      });
      // Keep the charset declaration at the very start of the document.
      return tags.map((tag) => ({ ...tag, injectTo: 'head' as const }));
    },
  };
}
