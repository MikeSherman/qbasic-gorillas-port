import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// index.html is read by people and chatbots that do not run the game, so the
// head and the noscript line say what the project is and where the source lives.
// With JavaScript on, the body still holds only the root the canvas mounts in.
const html = readFileSync('index.html', 'utf8');
const repo = 'https://github.com/MikeSherman/qbasic-gorillas-port';
const description =
  'A source-level TypeScript translation of QBasic GORILLA.BAS (1991), written by AI coding agents in Kiro Crew ' +
  "under Mike Sherman's direction and verified frame by frame against QB64 and real QBasic. " +
  'Source: github.com/MikeSherman/qbasic-gorillas-port';

const metaContent = (attr: string, value: string) =>
  new RegExp(`<meta ${attr}="${value}" content="([^"]*)"`).exec(html)?.[1];

describe('index.html', () => {
  it('describes the project and links the repo in the meta description and og:description', () => {
    expect(metaContent('name', 'description')).toBe(description);
    expect(metaContent('property', 'og:description')).toBe(description);
  });

  it('links the author and the source repo in the head', () => {
    const head = html.slice(0, html.indexOf('</head>'));
    expect(head).toContain('<link rel="author" href="https://github.com/MikeSherman" />');
    expect(head).toContain(`<link rel="code-repository" href="${repo}" />`);
  });

  it('noscript carries plain text and links to the repo and how it was built', () => {
    const noscript = /<noscript>([\s\S]*?)<\/noscript>/.exec(html)?.[1] ?? '';
    expect(noscript).toContain('This game needs JavaScript.');
    expect(noscript).toContain(`href="${repo}"`);
    expect(noscript).toContain(`href="${repo}/blob/main/docs/how-it-was-built.md"`);
    expect(noscript.replace(/<\/?a[^>]*>/g, '')).not.toMatch(/[<>]/);
  });

  it('body draws nothing but the noscript line and the root the canvas mounts in', () => {
    const body = /<body[^>]*>([\s\S]*?)<\/body>/.exec(html)?.[1] ?? '';
    const rest = body
      .replace(/<noscript>[\s\S]*?<\/noscript>/, '')
      .replace('<div id="root"></div>', '')
      .replace('<script type="module" src="/src/main.tsx"></script>', '');
    expect(rest.trim()).toBe('');
  });
});
