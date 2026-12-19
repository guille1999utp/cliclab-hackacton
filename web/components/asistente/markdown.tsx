"use client";

import Link from "next/link";
import { memo } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

/** El texto del asistente. Sin HTML ni imágenes, y solo con enlaces a pantallas del panel. */
export const Markdown = memo(function Markdown({ text }: { text: string }) {
  return (
    <div className="grid gap-2.5 text-pretty leading-relaxed break-words">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        disallowedElements={["img"]}
        components={{
          h1: ({ children }) => <p className="font-semibold">{children}</p>,
          h2: ({ children }) => <p className="font-semibold">{children}</p>,
          h3: ({ children }) => <p className="font-semibold">{children}</p>,
          ul: ({ children }) => <ul className="grid list-disc gap-1 pl-5 marker:text-ink-faint">{children}</ul>,
          ol: ({ children }) => <ol className="grid list-decimal gap-1 pl-5 marker:text-ink-soft">{children}</ol>,
          strong: ({ children }) => <strong className="font-semibold tabular-nums">{children}</strong>,
          code: ({ children }) => <span>{children}</span>,
          pre: ({ children }) => <p className="whitespace-pre-wrap">{children}</p>,
          table: ({ children }) => (
            <div className="overflow-x-auto rounded-2xl bg-card px-4 py-1">
              <table className="w-full text-sm [&_td]:border-t [&_td]:border-line [&_td]:py-2 [&_td]:pr-4 [&_th]:py-2 [&_th]:pr-4 [&_th]:text-left [&_th]:font-medium [&_th]:text-ink-soft">{children}</table>
            </div>
          ),
          a: ({ href, children }) =>
            href?.startsWith("/") && !href.startsWith("//") ? (
              <Link href={href} className="font-medium text-indigo underline underline-offset-2">{children}</Link>
            ) : (
              <span>{children}</span>
            ),
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
});
