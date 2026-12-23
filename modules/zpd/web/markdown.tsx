import { Fragment, type ReactNode } from "react";

function renderInline(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const tokenRe = /(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\(https?:\/\/[^)\s]+\))/g;
  let last = 0;
  let key = 0;
  for (const match of text.matchAll(tokenRe)) {
    const idx = match.index ?? 0;
    if (idx > last) nodes.push(text.slice(last, idx));
    const token = match[0];
    if (token.startsWith("`") && token.endsWith("`")) {
      nodes.push(
        <code key={key++} className="rounded-mark bg-bg-sunk px-1.5 py-0.5 font-mono text-[0.88em] text-ink">
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith("**") && token.endsWith("**")) {
      nodes.push(
        <strong key={key++} className="font-semibold text-ink">
          {token.slice(2, -2)}
        </strong>,
      );
    } else {
      const linkMatch = /^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/.exec(token);
      if (linkMatch) {
        nodes.push(
          <a
            key={key++}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="text-accent underline decoration-line-strong underline-offset-2 transition-colors hover:text-accent-ink"
          >
            {linkMatch[1]}
          </a>,
        );
      } else {
        nodes.push(token);
      }
    }
    last = idx + token.length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

export function ZpdMarkdown({ source }: { source: string }) {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;
  let k = 0;

  while (i < lines.length) {
    const line = lines[i] ?? "";
    if (!line.trim()) {
      i++;
      continue;
    }

    if (line.trimStart().startsWith("```")) {
      const lang = line.trimStart().slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !(lines[i] ?? "").trimStart().startsWith("```")) {
        codeLines.push(lines[i] ?? "");
        i++;
      }
      if (i < lines.length) i++;
      blocks.push(
        <div key={k++} className="my-4 overflow-hidden rounded-control border border-line bg-bg-sunk">
          {lang && (
            <div className="border-b border-line-soft px-3 py-1 font-mono text-ui-caption-sm text-ink-4">
              {lang}
            </div>
          )}
          <pre className="overflow-x-auto p-3.5 font-mono text-ui-label leading-relaxed text-ink">
            <code>{codeLines.join("\n")}</code>
          </pre>
        </div>,
      );
      continue;
    }

    const heading = /^(#{1,4})\s+(.+)$/.exec(line);
    if (heading) {
      const level = heading[1]!.length;
      const content = renderInline(heading[2]!.trim());
      if (level <= 2) {
        blocks.push(
          <h2 key={k++} className="mt-7 mb-2.5 text-ui-heading font-semibold tracking-tight text-ink">
            {content}
          </h2>,
        );
      } else {
        blocks.push(
          <h3 key={k++} className="mt-5 mb-2 text-ui-subheading-sm font-semibold text-ink">
            {content}
          </h3>,
        );
      }
      i++;
      continue;
    }

    if (line.trimStart().startsWith("> ")) {
      const quoteLines: string[] = [];
      while (i < lines.length && (lines[i] ?? "").trimStart().startsWith("> ")) {
        quoteLines.push((lines[i] ?? "").trimStart().slice(2));
        i++;
      }
      blocks.push(
        <blockquote
          key={k++}
          className="my-4 border-l-2 border-accent bg-accent-softer px-4 py-2.5 text-ui-body-sm leading-relaxed text-ink-2"
        >
          {quoteLines.map((ql, idx) => (
            <p key={idx} className={idx > 0 ? "mt-1.5" : ""}>
              {renderInline(ql)}
            </p>
          ))}
        </blockquote>,
      );
      continue;
    }

    if (/^\s*[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i] ?? "")) {
        items.push((lines[i] ?? "").replace(/^\s*[-*]\s+/, ""));
        i++;
      }
      blocks.push(
        <ul key={k++} className="my-3.5 space-y-2 pl-5 text-ui-body leading-[1.75] text-ink-2 list-disc">
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ul>,
      );
      continue;
    }

    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i] ?? "")) {
        items.push((lines[i] ?? "").replace(/^\s*\d+\.\s+/, ""));
        i++;
      }
      blocks.push(
        <ol key={k++} className="my-3.5 space-y-2 pl-5 text-ui-body leading-[1.75] text-ink-2 list-decimal">
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ol>,
      );
      continue;
    }

    if (/^---+$/.test(line.trim())) {
      blocks.push(<hr key={k++} className="my-6 border-line" />);
      i++;
      continue;
    }

    const paraLines: string[] = [line.trim()];
    i++;
    while (
      i < lines.length
      && (lines[i] ?? "").trim()
      && !/^(#{1,4}\s+|```|>\s+|\s*[-*]\s+|\s*\d+\.\s+|---+$)/.test(lines[i] ?? "")
    ) {
      paraLines.push((lines[i] ?? "").trim());
      i++;
    }
    blocks.push(
      <p key={k++} className="my-3.5 text-ui-body leading-[1.8] text-ink-2">
        {renderInline(paraLines.join(" "))}
      </p>,
    );
  }

  return <Fragment>{blocks}</Fragment>;
}
