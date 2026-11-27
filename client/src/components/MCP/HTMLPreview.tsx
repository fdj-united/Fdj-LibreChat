import { useMemo } from 'react';
import DOMPurify from 'dompurify';
import { useTheme } from '@librechat/client';

import { useLocalize } from '~/hooks';

const HTML_PREVIEW_TAGS = [
  'a',
  'abbr',
  'address',
  'article',
  'aside',
  'b',
  'blockquote',
  'br',
  'caption',
  'code',
  'col',
  'colgroup',
  'dd',
  'del',
  'details',
  'dfn',
  'div',
  'dl',
  'dt',
  'em',
  'figcaption',
  'figure',
  'footer',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'header',
  'hr',
  'i',
  'ins',
  'kbd',
  'li',
  'main',
  'mark',
  'ol',
  'p',
  'pre',
  'q',
  's',
  'samp',
  'section',
  'small',
  'span',
  'strong',
  'sub',
  'summary',
  'sup',
  'table',
  'tbody',
  'td',
  'tfoot',
  'th',
  'thead',
  'time',
  'tr',
  'u',
  'ul',
  'var',
] as const;

const HTML_PREVIEW_ATTRIBUTES = [
  'abbr',
  'align',
  'axis',
  'colspan',
  'datetime',
  'dir',
  'headers',
  'height',
  'lang',
  'reversed',
  'rowspan',
  'scope',
  'span',
  'start',
  'title',
  'type',
  'valign',
  'width',
] as const;

const HTML_PREVIEW_POLICY = [
  "default-src 'none'",
  "style-src 'unsafe-inline'",
  'img-src data:',
  'font-src data:',
  "object-src 'none'",
  "frame-src 'none'",
  "form-action 'none'",
  "base-uri 'none'",
].join('; ');

function getHTMLPreviewStyle(colorScheme: 'light' | 'dark'): string {
  return `
  :root {
    color-scheme: ${colorScheme};
    font-family: ui-sans-serif, system-ui, sans-serif;
  }
  body {
    margin: 0;
    padding: 1rem;
    background: Canvas;
    color: CanvasText;
    font-size: 0.875rem;
    line-height: 1.5;
    overflow-wrap: anywhere;
  }
  h1, h2, h3, h4, h5, h6 { line-height: 1.25; }
  pre, code, kbd, samp {
    font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
  }
  pre { overflow: auto; white-space: pre-wrap; }
  blockquote {
    margin-inline: 0;
    padding-inline-start: 0.75rem;
    border-inline-start: 0.25rem solid GrayText;
    color: GrayText;
  }
  table { width: 100%; border-collapse: collapse; }
  th, td {
    padding: 0.4rem;
    border: 1px solid GrayText;
    text-align: start;
    vertical-align: top;
  }
  a { color: LinkText; text-decoration: underline; }
`;
}

/**
 * Build an inert document for the sandboxed preview. URLs, inline styles, form
 * controls, media, and active content are deliberately omitted. The iframe's
 * CSP and sandbox provide a second boundary if sanitizer behavior changes.
 */
export function createHTMLPreviewDocument(
  html: string,
  colorScheme: 'light' | 'dark' = 'light',
): string {
  const sanitized = DOMPurify().sanitize(html, {
    ALLOWED_TAGS: [...HTML_PREVIEW_TAGS],
    ALLOWED_ATTR: [...HTML_PREVIEW_ATTRIBUTES],
    ALLOW_ARIA_ATTR: false,
    ALLOW_DATA_ATTR: false,
  });

  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${HTML_PREVIEW_POLICY}"><style>${getHTMLPreviewStyle(colorScheme)}</style></head><body>${sanitized}</body></html>`;
}

export default function HTMLPreview({ html, title }: { html: string; title: string }) {
  const localize = useLocalize();
  const { resolvedMode } = useTheme();
  const document = useMemo(
    () => createHTMLPreviewDocument(html, resolvedMode),
    [html, resolvedMode],
  );

  return (
    <div className="space-y-2">
      <iframe
        data-testid="mcp-html-preview"
        title={title}
        sandbox=""
        referrerPolicy="no-referrer"
        srcDoc={document}
        className="h-80 w-full rounded-md border border-border-medium bg-surface-primary"
      />
      <details className="text-xs text-text-secondary">
        <summary className="cursor-pointer select-none hover:text-text-primary">
          {localize('com_ui_mcp_confirmation_view_html_source')}
        </summary>
        <pre
          data-testid="mcp-html-source"
          className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-all rounded bg-surface-primary p-2 font-mono text-xs text-text-primary"
        >
          {html}
        </pre>
      </details>
    </div>
  );
}
