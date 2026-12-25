// Wiki-style embeds
// =================
//
// This Marked extension takes embeds of the form `![[filename.png]]` and turns them into embedded
// content.
//
// Currently supports images only.

import * as mime from 'mrmime';
import type { MarkedExtension } from 'marked';
import { htmlEscapeAttr as escape } from '#lib/util.ts';

export const fullRegex = /^!\[\[([^|\]]+)(?:\|([^\]]+))?\]\]/;

export type WikiEmbedOptions = {
  relativeUrlPrefix: string,
  absoluteUrlPrefix: string,
};

const defaultOptions: WikiEmbedOptions = {
  relativeUrlPrefix: '/',
  absoluteUrlPrefix: '',
};

type WikiEmbedToken = {
  type: 'wikiEmbed',
  raw: string,
  filePath: string,
  alt: string | undefined,
};

type Renderer = 'image';
type RenderFunction = (path: string, alt: string | undefined) => string;

function buildRenderers(options: WikiEmbedOptions): {
  pick: (path: string) => Renderer | undefined,
  render: RenderFunction,
} {
  const renderers: Record<Renderer, RenderFunction> = {
    image(path, alt) {
      // If path is absolute, don't prefix it
      const fullPath = path.startsWith('/') ? path : `${options.relativeUrlPrefix}${path}`;
      return alt
        ? `<img src="${escape(fullPath)}" alt="${escape(alt)}"></img>`
        : `<img src="${escape(fullPath)}"></img>`;
    },
  };

  function pick(path: string) {
    const type = mime.lookup(path);
    if (!type) {
      return undefined;
    }
    if (type.startsWith('image/')) {
      return 'image';
    }
    return undefined;
  }

  return {
    pick,
    render(path, alt) {
      return renderers[pick(path)!](path, alt);
    },
  };
}

export default function (options: Partial<WikiEmbedOptions> = {}): MarkedExtension {
  const mergedOptions = { ...defaultOptions, ...options };

  const renderers = buildRenderers(mergedOptions);

  return {
    extensions: [
      {
        name: 'wikiEmbed',
        level: 'block',
        start(src) { return (/!\[\[/m.exec(src))?.index }, // Hint to Marked.js to stop and check for a match
        tokenizer(src, _tokens) {
          const match = fullRegex.exec(src);

          if (!match) return;

          if (!renderers.pick(match[1])) return;

          return {
            type: 'wikiEmbed', // Should match "name" above
            raw: match[0], // Text to consume from the source
            filePath: match[1], // Path to embed
            alt: match[2], // Alt text
          } satisfies WikiEmbedToken;
        },
        // @ts-expect-error -- Annoying that this is not type-safe
        renderer(token: WikiEmbedToken) {
          return renderers.render(token.filePath, token.alt);
        },
      },
    ],
  };
}
