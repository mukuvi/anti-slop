import { Fragment, type ReactNode } from "react";
import { CopyButton } from "./ui";

const INLINE_PATTERN =
  /(\*\*[^*\n]+\*\*|`[^`\n]+`|\*[^*\n]+\*|\[[^\]\n]+\]\([^)\s]+\))/g;

function safeHref(href: string): string | null {
  if (/^https?:\/\//i.test(href) || /^mailto:/i.test(href) || href.startsWith("/")) {
    return href;
  }
  return null;
}

function renderInline(text: string, prefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let lastIndex = 0;
  let index = 0;
  const pattern = new RegExp(INLINE_PATTERN.source, "g");
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    const key = `${prefix}-i${index}`;
    index += 1;

    if (token.startsWith("**") && token.endsWith("**")) {
      nodes.push(
        <strong key={key}>{renderInline(token.slice(2, -2), `${key}-b`)}</strong>,
      );
    } else if (token.startsWith("`") && token.endsWith("`")) {
      nodes.push(<code key={key}>{token.slice(1, -1)}</code>);
    } else if (token.startsWith("*") && token.endsWith("*")) {
      nodes.push(<em key={key}>{renderInline(token.slice(1, -1), `${key}-e`)}</em>);
    } else {
      const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      if (link) {
        const href = safeHref(link[2] ?? "");
        if (href) {
          nodes.push(
            <a key={key} href={href} target="_blank" rel="noreferrer noopener">
              {renderInline(link[1] ?? "", `${key}-a`)}
            </a>,
          );
        } else {
          nodes.push(link[1] ?? "");
        }
      } else {
        nodes.push(token);
      }
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) nodes.push(text.slice(lastIndex));
  return nodes;
}

function CodeBlock({ language, code }: { language: string; code: string }) {
  return (
    <div className="group relative my-4 border border-line-dark bg-[#14170f]">
      <div className="flex items-center justify-between border-b border-white/10 px-3 py-1.5">
        <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/40">
          {language || "text"}
        </span>
        <CopyButton
          value={code}
          className="!border-white/15 !text-white/55 hover:!border-white/40 hover:!text-white"
        />
      </div>
      <pre className="!m-0 !border-0">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function splitRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  return /^\s*\|?[\s:|-]+\|[\s:|-]*\|?\s*$/.test(line) && line.includes("-");
}

export function Markdown({ content }: { content: string }) {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let index = 0;
  let key = 0;

  const nextKey = (): string => `b${key++}`;

  while (index < lines.length) {
    const line = lines[index] ?? "";

    if (line.trim() === "") {
      index += 1;
      continue;
    }

    const fence = /^```([\w-]*)\s*$/.exec(line);
    if (fence) {
      const language = fence[1] ?? "";
      const code: string[] = [];
      index += 1;
      while (index < lines.length && !/^```\s*$/.test(lines[index] ?? "")) {
        code.push(lines[index] ?? "");
        index += 1;
      }
      index += 1;
      blocks.push(
        <CodeBlock key={nextKey()} language={language} code={code.join("\n")} />,
      );
      continue;
    }

    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    if (heading) {
      const level = Math.min(6, (heading[1] ?? "#").length);
      const text = heading[2] ?? "";
      const keyId = nextKey();
      const children = renderInline(text, keyId);
      if (level === 1) blocks.push(<h1 key={keyId}>{children}</h1>);
      else if (level === 2) blocks.push(<h2 key={keyId}>{children}</h2>);
      else if (level === 3) blocks.push(<h3 key={keyId}>{children}</h3>);
      else blocks.push(<h4 key={keyId}>{children}</h4>);
      index += 1;
      continue;
    }

    if (/^\s*(?:---+|\*\*\*+)\s*$/.test(line)) {
      blocks.push(<hr key={nextKey()} />);
      index += 1;
      continue;
    }

    if (line.trimStart().startsWith("|") && index + 1 < lines.length) {
      const separator = lines[index + 1] ?? "";
      if (isTableSeparator(separator)) {
        const header = splitRow(line);
        index += 2;
        const rows: string[][] = [];
        while (
          index < lines.length &&
          (lines[index] ?? "").trim().startsWith("|")
        ) {
          rows.push(splitRow(lines[index] ?? ""));
          index += 1;
        }
        const tableKey = nextKey();
        blocks.push(
          <div key={tableKey} className="my-4 overflow-x-auto">
            <table>
              <thead>
                <tr>
                  {header.map((cell, cellIndex) => (
                    <th key={`${tableKey}-h${cellIndex}`}>
                      {renderInline(cell, `${tableKey}-h${cellIndex}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, rowIndex) => (
                  <tr key={`${tableKey}-r${rowIndex}`}>
                    {row.map((cell, cellIndex) => (
                      <td key={`${tableKey}-r${rowIndex}c${cellIndex}`}>
                        {renderInline(cell, `${tableKey}-r${rowIndex}c${cellIndex}`)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>,
        );
        continue;
      }
    }

    if (/^>\s?/.test(line)) {
      const quoted: string[] = [];
      while (index < lines.length && /^>\s?/.test(lines[index] ?? "")) {
        quoted.push((lines[index] ?? "").replace(/^>\s?/, ""));
        index += 1;
      }
      const blockKey = nextKey();
      blocks.push(
        <blockquote key={blockKey}>
          {renderInline(quoted.join(" "), blockKey)}
        </blockquote>,
      );
      continue;
    }

    const bullet = /^(\s*)([-*+])\s+(.*)$/.exec(line);
    const numbered = /^(\s*)(\d+)\.\s+(.*)$/.exec(line);
    if (bullet || numbered) {
      const ordered = Boolean(numbered);
      const items: string[] = [];
      const itemRegex = ordered ? /^\s*\d+\.\s+(.*)$/ : /^\s*[-*+]\s+(.*)$/;
      while (index < lines.length) {
        const item = itemRegex.exec(lines[index] ?? "");
        if (!item) break;
        items.push(item[1] ?? "");
        index += 1;
        // Continuation lines that are not new list items or blank.
        while (
          index < lines.length &&
          (lines[index] ?? "").trim() !== "" &&
          !/^\s*([-*+]|\d+\.)\s+/.test(lines[index] ?? "") &&
          !/^#{1,6}\s/.test(lines[index] ?? "") &&
          !/^```/.test(lines[index] ?? "")
        ) {
          items[items.length - 1] = `${items[items.length - 1]} ${(lines[index] ?? "").trim()}`;
          index += 1;
        }
      }
      const listKey = nextKey();
      blocks.push(
        ordered ? (
          <ol key={listKey}>
            {items.map((item, itemIndex) => (
              <li key={`${listKey}-${itemIndex}`}>
                {renderInline(item, `${listKey}-${itemIndex}`)}
              </li>
            ))}
          </ol>
        ) : (
          <ul key={listKey}>
            {items.map((item, itemIndex) => (
              <li key={`${listKey}-${itemIndex}`}>
                {renderInline(item, `${listKey}-${itemIndex}`)}
              </li>
            ))}
          </ul>
        ),
      );
      continue;
    }

    // Paragraph
    const paragraph: string[] = [];
    while (
      index < lines.length &&
      (lines[index] ?? "").trim() !== "" &&
      !/^#{1,6}\s/.test(lines[index] ?? "") &&
      !/^```/.test(lines[index] ?? "") &&
      !/^>\s?/.test(lines[index] ?? "") &&
      !/^\s*([-*+]|\d+\.)\s+/.test(lines[index] ?? "") &&
      !/^\s*(?:---+|\*\*\*+)\s*$/.test(lines[index] ?? "")
    ) {
      paragraph.push((lines[index] ?? "").trim());
      index += 1;
    }
    const paragraphKey = nextKey();
    blocks.push(
      <p key={paragraphKey}>{renderInline(paragraph.join(" "), paragraphKey)}</p>,
    );
  }

  return (
    <div className="md">
      {blocks.map((block, blockIndex) => (
        <Fragment key={blockIndex}>{block}</Fragment>
      ))}
    </div>
  );
}
