import React from 'react';
import { marked, type Token, type Tokens } from 'marked';

interface MarkdownPreviewProps {
  content: string;
  className?: string;
  rtl?: boolean;
}

const ENTITY_MAP: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&#x27;': "'",
};

function unescapeMarked(text: string): string {
  return text.replace(/&(?:amp|lt|gt|quot|#39|#x27);/g, (m) => ENTITY_MAP[m] ?? m);
}

function isPureLtr(text: string): boolean {
  return /[A-Za-z]/.test(text) && !/[\u0600-\u06FF]/.test(text);
}

function getBidiProps(text: string): { dir?: 'ltr'; style?: React.CSSProperties } {
  if (isPureLtr(text)) {
    return { dir: 'ltr', style: { unicodeBidi: 'isolate' } };
  }
  return {};
}

function renderInlineTokens(tokens: Token[] | undefined, keyPrefix: string): React.ReactNode[] {
  if (!tokens || tokens.length === 0) return [];

  return tokens.map((token, idx) => {
    const key = `${keyPrefix}-${idx}`;
    switch (token.type) {
      case 'strong': {
        const t = token as Tokens.Strong;
        return (
          <strong key={key} className="font-bold text-white light-strong" {...getBidiProps(t.text)}>
            {renderInlineTokens(t.tokens, key)}
          </strong>
        );
      }
      case 'em': {
        const t = token as Tokens.Em;
        return (
          <em key={key} className="italic opacity-90" {...getBidiProps(t.text)}>
            {renderInlineTokens(t.tokens, key)}
          </em>
        );
      }
      case 'del': {
        const t = token as Tokens.Del;
        return (
          <del key={key} className="line-through opacity-75" {...getBidiProps(t.text)}>
            {renderInlineTokens(t.tokens, key)}
          </del>
        );
      }
      case 'codespan': {
        const t = token as Tokens.Codespan;
        return (
          <code
            key={key}
            className="px-1.5 py-0.5 mx-0.5 rounded bg-white/[0.08] text-[#38BDF8] font-mono-num text-[0.9em]"
            dir="ltr"
            style={{ unicodeBidi: 'isolate' }}
          >
            {unescapeMarked(t.text)}
          </code>
        );
      }
      case 'link': {
        const t = token as Tokens.Link;
        return (
          <span
            key={key}
            title={t.href}
            className="inline-flex items-center px-1.5 py-0.5 mx-0.5 rounded bg-[#0A66C2]/15 text-[#38BDF8] underline decoration-[#38BDF8]/50 text-[0.95em]"
            {...getBidiProps(t.text)}
          >
            {t.tokens ? renderInlineTokens(t.tokens, key) : unescapeMarked(t.text)}
          </span>
        );
      }
      case 'br':
        return <br key={key} />;
      case 'escape':
        return <React.Fragment key={key}>{unescapeMarked((token as Tokens.Escape).text)}</React.Fragment>;
      case 'html':
        return <React.Fragment key={key}>{(token as Tokens.HTML).text}</React.Fragment>;
      case 'text': {
        const t = token as Tokens.Text;
        if (t.tokens && t.tokens.length > 0) {
          return <React.Fragment key={key}>{renderInlineTokens(t.tokens, key)}</React.Fragment>;
        }
        return <React.Fragment key={key}>{unescapeMarked(t.text)}</React.Fragment>;
      }
      default: {
        const generic = token as Tokens.Generic;
        if (Array.isArray(generic.tokens) && generic.tokens.length > 0) {
          return <React.Fragment key={key}>{renderInlineTokens(generic.tokens, key)}</React.Fragment>;
        }
        return (
          <React.Fragment key={key}>
            {unescapeMarked(typeof generic.text === 'string' ? generic.text : generic.raw || '')}
          </React.Fragment>
        );
      }
    }
  });
}

function renderHeading(token: Tokens.Heading, key: string): React.ReactNode {
  const inner = renderInlineTokens(token.tokens, key);
  switch (token.depth) {
    case 1:
      return <h2 key={key} className="text-[1.2em] font-extrabold text-[#38BDF8] mt-3 mb-2">{inner}</h2>;
    case 2:
      return <h3 key={key} className="text-[1.1em] font-bold text-[#38BDF8] mt-3 mb-1.5">{inner}</h3>;
    case 3:
      return <h4 key={key} className="text-[1.02em] font-bold text-[#10B981] mt-2.5 mb-1">{inner}</h4>;
    case 4:
      return <h5 key={key} className="text-[0.98em] font-bold text-amber-400 mt-2 mb-1">{inner}</h5>;
    default:
      return <h6 key={key} className="text-[0.94em] font-bold text-zinc-200 mt-2 mb-0.5">{inner}</h6>;
  }
}

function renderListItem(item: Tokens.ListItem, key: string, rtl: boolean, isNested: boolean): React.ReactNode {
  const contentNodes = item.tokens.map((sub, si) => {
    const subKey = `${key}-s${si}`;
    if (sub.type === 'list') return renderList(sub as Tokens.List, subKey, rtl, true);
    if (sub.type === 'paragraph') {
      return <span key={subKey} className="block">{renderInlineTokens((sub as Tokens.Paragraph).tokens, subKey)}</span>;
    }
    if (sub.type === 'text') {
      const t = sub as Tokens.Text;
      return (
        <React.Fragment key={subKey}>
          {t.tokens?.length ? renderInlineTokens(t.tokens, subKey) : unescapeMarked(t.text)}
        </React.Fragment>
      );
    }
    return renderBlockToken(sub, subKey, rtl);
  });

  if (item.task) {
    const checked = Boolean(item.checked);
    return (
      <li key={key} className="leading-relaxed list-none">
        <span className="inline-flex items-start gap-2">
          <span
            className={`mt-1 w-3.5 h-3.5 rounded border inline-flex items-center justify-center text-[9px] shrink-0 ${
              checked
                ? 'bg-[#10B981] border-[#10B981] text-white keep-white'
                : 'border-white/25 bg-white/[0.04]'
            }`}
          >
            {checked ? '✓' : ''}
          </span>
          <span className={checked ? 'line-through opacity-70' : ''}>{contentNodes}</span>
        </span>
      </li>
    );
  }

  return (
    <li key={key} className={`leading-relaxed ${isNested ? 'text-[0.95em] opacity-95' : ''}`}>
      {contentNodes}
    </li>
  );
}

function renderList(token: Tokens.List, key: string, rtl: boolean, isNested = false): React.ReactNode {
  const hasAnyTask = token.items.some((it) => it.task);
  const ListTag = token.ordered ? 'ol' : 'ul';
  const listClass = hasAnyTask
    ? `${isNested ? 'mt-1.5 mb-1 ' + (rtl ? 'mr-4' : 'ml-4') : 'my-2 pr-1 pl-1'} space-y-1.5 list-none`
    : token.ordered
    ? `${isNested ? 'mt-1.5 mb-1 ' + (rtl ? 'mr-5' : 'ml-5') : 'my-2 pr-5 pl-2'} space-y-1.5 list-decimal`
    : `${isNested ? 'mt-1.5 mb-1 ' + (rtl ? 'mr-5 list-[circle]' : 'ml-5 list-[circle]') : 'my-2 pr-5 pl-2 list-disc'} space-y-1.5`;

  return (
    <ListTag
      key={key}
      start={token.ordered && typeof token.start === 'number' && token.start !== 1 ? token.start : undefined}
      className={listClass}
    >
      {token.items.map((item, idx) => renderListItem(item, `${key}-i${idx}`, rtl, isNested))}
    </ListTag>
  );
}

function renderBlockToken(token: Token, key: string, rtl: boolean): React.ReactNode {
  switch (token.type) {
    case 'space':
      return null;
    case 'heading':
      return renderHeading(token as Tokens.Heading, key);
    case 'paragraph':
      return <p key={key} className="my-1.5 leading-relaxed">{renderInlineTokens((token as Tokens.Paragraph).tokens, key)}</p>;
    case 'code':
      return (
        <pre
          key={key}
          dir="ltr"
          className="my-2 p-3 rounded-xl bg-black/45 border border-white/10 font-mono-num text-[0.85em] overflow-x-auto text-zinc-200"
        >
          {(token as Tokens.Code).text}
        </pre>
      );
    case 'hr':
      return <hr key={key} className="my-3 border-white/10" />;
    case 'blockquote':
      return (
        <blockquote
          key={key}
          className="my-2 px-3.5 py-2 rounded-xl bg-[#0A66C2]/10 border-r-2 border-[#38BDF8] text-zinc-200"
        >
          {(token as Tokens.Blockquote).tokens.map((sub, si) => renderBlockToken(sub, `${key}-bq${si}`, rtl))}
        </blockquote>
      );
    case 'list':
      return renderList(token as Tokens.List, key, rtl, false);
    case 'table': {
      const t = token as Tokens.Table;
      return (
        <div key={key} className="my-2.5 overflow-x-auto rounded-xl border border-white/10 bg-black/25">
          <table className="w-full text-[0.9em] border-collapse">
            <thead>
              <tr className="bg-white/[0.06] border-b border-white/10">
                {t.header.map((cell, ci) => (
                  <th
                    key={ci}
                    style={{ textAlign: t.align[ci] || (rtl ? 'right' : 'left') }}
                    className="px-3 py-2 font-bold text-white light-strong whitespace-nowrap"
                  >
                    {renderInlineTokens(cell.tokens, `${key}-th${ci}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {t.rows.map((row, ri) => (
                <tr key={ri} className="border-b last:border-b-0 border-white/[0.06] hover:bg-white/[0.03]">
                  {row.map((cell, ci) => (
                    <td
                      key={ci}
                      style={{ textAlign: t.align[ci] || (rtl ? 'right' : 'left') }}
                      className="px-3 py-2 text-zinc-200 align-top leading-relaxed"
                    >
                      {renderInlineTokens(cell.tokens, `${key}-r${ri}c${ci}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    case 'html':
      return <p key={key} className="my-1.5 leading-relaxed whitespace-pre-wrap">{(token as Tokens.HTML).text}</p>;
    case 'text': {
      const t = token as Tokens.Text;
      return (
        <p key={key} className="my-1.5 leading-relaxed">
          {t.tokens?.length ? renderInlineTokens(t.tokens, key) : unescapeMarked(t.text)}
        </p>
      );
    }
    default: {
      const generic = token as Tokens.Generic;
      if (typeof generic.raw === 'string' && generic.raw.trim()) {
        return <p key={key} className="my-1.5 leading-relaxed">{generic.raw}</p>;
      }
      return null;
    }
  }
}

const MarkdownPreviewInner: React.FC<MarkdownPreviewProps> = ({ content, className = '', rtl = true }) => {
  if (!content?.trim()) return null;
  const tokens = marked.lexer(content.replace(/\r\n/g, '\n'), { gfm: true, breaks: true });
  return (
    <div className={`${rtl ? 'rtl-content' : 'ltr-content'} markdown-preview space-y-1 ${className}`}>
      {tokens.map((tok, i) => renderBlockToken(tok, `b-${i}`, rtl))}
    </div>
  );
};

export const MarkdownPreview = React.memo(MarkdownPreviewInner);
