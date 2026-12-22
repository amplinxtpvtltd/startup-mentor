import { Fragment, type ReactNode } from "react";
import { parseNotes, type NoteNode } from "@/lib/mentor/notesHtml";

/** Draws a clean notes tree as ordinary page elements (no raw HTML is ever inserted). */
function renderNodes(nodes: NoteNode[]): ReactNode {
  return nodes.map((node, index) => {
    if ("text" in node) return <Fragment key={index}>{node.text}</Fragment>;
    switch (node.tag) {
      case "br":
        return <br key={index} />;
      case "strong":
        return <strong key={index}>{renderNodes(node.children)}</strong>;
      case "em":
        return <em key={index}>{renderNodes(node.children)}</em>;
      case "ul":
        return <ul key={index}>{renderNodes(node.children)}</ul>;
      case "ol":
        return <ol key={index}>{renderNodes(node.children)}</ol>;
      case "li":
        return <li key={index}>{renderNodes(node.children)}</li>;
      default:
        return <p key={index}>{renderNodes(node.children)}</p>;
    }
  });
}

/**
 * The saved notes of a session. `html` is read by the strict reader in `parseNotes`, which keeps only
 * bold, italic, lists, paragraphs and line breaks and drops everything else.
 */
export function NotesView({ html, className = "" }: { html: string; className?: string }) {
  return <div className={`notes ${className}`}>{renderNodes(parseNotes(html))}</div>;
}
