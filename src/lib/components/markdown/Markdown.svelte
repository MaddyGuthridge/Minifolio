<script lang="ts">
  import { MediaQuery } from 'svelte/reactivity';
  import { Marked, Renderer, type Tokens } from 'marked';
  import hljs from 'highlight.js';
  import './code-theme.css';
  // Custom heading IDs using `{#id}` after heading text
  import customHeadingId from 'marked-custom-heading-id';
  // GitHub-flavoured Markdown, automatic heading IDs
  import { gfmHeadingId } from 'marked-gfm-heading-id';
  // Katex (math rendering)
  import markedKatex from 'marked-katex-extension';
  // Smartypants quotation marks and the like
  import { markedSmartypants } from 'marked-smartypants';
  import markedMermaid from '@maddyguthridge/marked-mermaid';
  import markedAbc from 'marked-abc';
  import markedFootnote from 'marked-footnote';
  import supertext from './supertext';
  import mermaid from 'mermaid';
  import { onMount } from 'svelte';
  import wikiEmbed from './wikiEmbed';

  type Props = {
    source: string,
    article?: boolean,
    relativeUrlPrefix?: string,
    absoluteUrlPrefix?: string,
  };

  const {
    source,
    article = false,
    relativeUrlPrefix = undefined,
    absoluteUrlPrefix = undefined,
  }: Props = $props();

  // https://github.com/markedjs/marked/discussions/2982#discussioncomment-6979586
  const renderer = {
    link(options: Tokens.Link) {
      const link = Renderer.prototype.link.call(this, options);
      // Only make links open in a new tab if they point to a different page
      if (options.href.startsWith('#')) {
        return link;
      } else {
        return link.replace('<a', "<a target='_blank' rel='noreferrer' ");
      }
    },
  };

  const katexOptions = {
    throwOnError: false,
  };

  const abc = markedAbc({
    abcOptions: {
      // Any wider and it starts to overflow
      staffwidth: 500,
    },
  });

  // Specifically instantiate a new `Marked` instance to avoid exceeding the call stack
  function marked() {
    return new Marked(
      gfmHeadingId(),
      customHeadingId(),
      markedSmartypants(),
      markedMermaid(),
      markedKatex(katexOptions),
      abc.extension,
      markedFootnote(),
      wikiEmbed({ relativeUrlPrefix, absoluteUrlPrefix }),
      supertext(),
      { renderer },
    );
  }

  let markdownRender: HTMLDivElement | undefined = $state();

  const rendered = $derived(marked().parse(source));

  const mermaidTheme = $derived(new MediaQuery('prefers-color-scheme: dark').current
    ? 'dark'
    : 'default');

  /**
   * Add effects to rendered Markdown. This is run on mount, and when markdown content changes. It
   * exclusively manages features which require an existing HTML element to render on:
   * - Code syntax highlighting
   * - ABC sheet music
   * - Mermaid diagrams
   */
  function addMarkdownEffects() {
    // Wait a moment before we add effects so that we can be sure the HTML has
    // updated.
    // This is honestly pretty gross but I haven't been able to find a better
    // way, since the contents of the div change after the call to this
    // function when we just subscribe to what their contents are supposed to
    // be
    setTimeout(() => {
      if (!markdownRender) return;
      markdownRender.querySelectorAll('pre code').forEach((el) => {
        hljs.highlightElement(el as HTMLElement);
      });
      abc.forceRenderAll();
      void mermaid.run()
        .then(() => {
          errorText = null;
        })
        .catch((e) => { errorText = e.str });
    });
  }

  onMount(() => {
    // FIXME: Mermaid theme is not reactive. The workaround is a freaking nightmare
    // https://github.com/mermaid-js/mermaid/issues/1945#issuecomment-1661264708
    mermaid.initialize({ theme: mermaidTheme });
    addMarkdownEffects();
  });

  $effect(() => {
    if (rendered && markdownRender) {
      addMarkdownEffects();
    }
  });

  let errorText: string | null = $state(null);
</script>

<div
  class="markdown-render"
  style={article
    ? `
        max-width: 800px;
        font-family: Garamond, serif;
      `
    : `
        max-width: 1000px;
      `}
  bind:this={markdownRender}
>
  <!--
    We only render markdown specifically from the `data/` directory, so
    this is safe.
  -->
  <!-- eslint-disable-next-line svelte/no-at-html-tags -->
  {@html rendered}
  {#if errorText !== null}
    <pre>
      {errorText}
    </pre>
  {/if}
</div>

<style>
  /* Better text readability */
  .markdown-render {
    /* Larger font size */
    font-size: 1.2rem;
    color: #111;
    /* Paragraph spacing */
    line-height: 1.5;
    /* Prevent overflow */
    width: 100%;
  }
  .markdown-render :global(p) {
    /* Justify text */
    text-align: justify;
    /* Hyphenate text in paragraphs if needed */
    hyphens: auto;
  }

  .markdown-render :global(h1),
  .markdown-render :global(h2),
  .markdown-render :global(h3) {
    /* Less spacing on headings */
    line-height: 1.2;
  }

  /* Make images fit in their allocated space */
  .markdown-render :global(img) {
    width: 100%;
    border-radius: 10px;
  }

  /*
    Inline code

    It's pretty annoying needing to select all of these manually so many times. I wonder if there's
    a better way...
  */
  .markdown-render :global(p code),
  .markdown-render :global(ol code),
  .markdown-render :global(ul code) {
    padding: 2px 5px;
    border-radius: 3px;
  }
  .markdown-render :global(p code),
  .markdown-render :global(ol code),
  .markdown-render :global(ul code),
  /* Specifically exclude mermaid */
  .markdown-render :global(pre:not(.mermaid)) {
    background-color: #F6F6F6;
    border-color: #D6D6D6;
    border-style: solid;
    border-width: 1px;
    /* Kinda bold but not obnoxiously so */
    font-weight: 600;
  }
  /* Code blocks */
  .markdown-render :global(pre:not(.mermaid)) {
    padding: 1em;
    border-radius: 5px;
    line-height: 1.2;
  }
  /*
    hljs adds its own padding in the themes which conflicts with our own definitions, causing
    annoying visual glitches.
  */
  .markdown-render :global(pre code.hljs) {
    padding: 0 !important;
  }

  /*
    Pretty block-quotes
    Source: https://css-tricks.com/snippets/css/simple-and-nice-blockquote-styling/
  */
  .markdown-render :global(blockquote) {
    background: #f9f9f973;
    border-left: 5px solid #ccccccc2;
    margin: 1.5em 10px;
    padding: 0.5em 10px;
  }
  .markdown-render :global(blockquote:before) {
    color: #ccccccc2;
    content: '\201C';
    font-size: 4em;
    line-height: 0.1em;
    margin-right: 0.25em;
    vertical-align: -0.4em;
  }
  .markdown-render :global(blockquote p) {
    display: inline;
  }

  /*
    Table formatting
    https://www.w3schools.com/css/css_table.asp
    https://stackoverflow.com/a/3084318/6335363
  */
  /* Borders */
  .markdown-render :global(table),
  .markdown-render :global(th),
  .markdown-render :global(td) {
    border: 1px solid #00000040;
    border-collapse: collapse;
  }
  /* Padding around cells */
  .markdown-render :global(th),
  .markdown-render :global(td) {
    padding: 5px;
  }
  /* Color alternating lines */
  .markdown-render :global(tr:nth-child(even)) {
    background-color: #00000010;
  }
  /* Extra emphasis for headings */
  .markdown-render :global(th) {
    padding: 5px 15px;
    background-color: #00000010;
    font-size: large;
  }

  /*
    Make links not have an underline unless hovered.

    This is disabled when high contrast is enabled, which improves visibility.
  */
  @media not (prefers-contrast) {
    .markdown-render :global(a) {
      text-decoration: none;
    }
    .markdown-render :global(a):hover {
      text-decoration: underline;
    }
  }

  @media (prefers-color-scheme: dark) {
    .markdown-render {
      color: white;
    }
    .markdown-render :global(p code),
    .markdown-render :global(ol code),
    .markdown-render :global(ul code),
    /* Specifically exclude mermaid */
    .markdown-render :global(pre:not(.mermaid)) {
      background-color: #1C1B1B;
      border-color: #3C3B3B;
    }
    .markdown-render :global(blockquote) {
      background: #1C1B1BC2;
      border-left-color: #5C5B5BC2;
    }
    .markdown-render :global(blockquote:before) {
      color: #5C5B5BC2;
    }
    .markdown-render :global(table),
    .markdown-render :global(th),
    .markdown-render :global(td) {
      border-color: #ffffff40;
    }
    .markdown-render :global(tr:nth-child(even)) {
      background-color: #ffffff10;
    }
    .markdown-render :global(th) {
      background-color: #ffffff10;
    }
  }

  /*
    YouTube embeds:
    - Force 16:9 aspect ratio
    - Override provided width and height
  */
  :global(iframe[title="YouTube video player"]) {
    aspect-ratio: 16 / 9 !important;
    max-width: 100%;
    width: 500px !important;
    height: auto !important;
  }
</style>
