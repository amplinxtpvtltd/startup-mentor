/**
 * Safe handling of session notes (Mentor PRD M-20).
 *
 * Notes are written in a small rich-text editor, so they are stored as a text with a few HTML tags.
 * That text could be tampered with, so it is NEVER put into the page as raw HTML. Instead it is read
 * by the strict reader below, which keeps ONLY these tags and nothing else:
 *   <strong> <em> <ul> <ol> <li> <p> <br>      (<b> becomes <strong>, <i> becomes <em>, <div> becomes <p>)
 * Every attribute (links, styles, event handlers) is dropped, <script> / <style> and similar tags are
 * dropped together with their content, and unknown tags keep only their text.
 *
 * The result is a small tree (`NoteNode`) that React draws as ordinary elements. No `dangerouslySetInnerHTML`.
 * The database refuses notes with any other tag or attribute (check on `session_notes`).
 */

export type NoteTag = "strong" | "em" | "ul" | "ol" | "li" | "p" | "br";

export type NoteNode = { text: string } | { tag: NoteTag; children: NoteNode[] };

/** Tag names we accept, and the tag they become. */
const ALLOWED: Record<string, NoteTag> = { b: "strong", strong: "strong", i: "em", em: "em", ul: "ul", ol: "ol", li: "li", p: "p", div: "p", br: "br" };

/** These are removed together with everything inside them. */
const DROPPED = new Set(["script", "style", "template", "iframe", "object"]);

/** Longest text we read. Anything beyond is ignored (the editor limit is 2,000 characters of plain text). */
const MAX_HTML_LENGTH = 60_000;

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

/** "&amp;" becomes "&" (only the few entities an editor produces, plus numbers). */
function decodeEntities(text: string): string {
  return text.replace(/&(#\d{1,6}|#x[0-9a-f]{1,5}|[a-z]+);/gi, (whole, name: string) => {
    if (name.startsWith("#")) {
      const code = name[1] === "x" || name[1] === "X" ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
      return code > 0 && code < 0x110000 ? String.fromCodePoint(code) : "";
    }
    return ENTITIES[name.toLowerCase()] ?? whole;
  });
}

/** Reads a text with HTML tags and returns only the allowed structure. */
export function parseNotes(html: string): NoteNode[] {
  const root: NoteNode[] = [];
  const stack: Array<{ tag: NoteTag; children: NoteNode[] }> = [];
  const target = () => stack[stack.length - 1]?.children ?? root;
  let dropping: string | null = null; // name of the dropped tag we are inside, if any

  const pattern = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][a-zA-Z0-9]*)\b[^>]*?(\/?)>|[^<]+|</g;
  for (const match of html.slice(0, MAX_HTML_LENGTH).matchAll(pattern)) {
    const [token, closing, rawName, selfClosing] = match;
    if (rawName === undefined) {
      // A comment, a piece of text, or a lone "<".
      if (!dropping && !token.startsWith("<!--")) {
        const text = token === "<" ? "<" : decodeEntities(token);
        if (text) target().push({ text });
      }
      continue;
    }
    const name = rawName.toLowerCase();
    if (dropping) {
      if (closing && name === dropping) dropping = null;
      continue;
    }
    if (DROPPED.has(name)) {
      if (!closing && !selfClosing) dropping = name;
      continue;
    }
    const tag = ALLOWED[name];
    if (!tag) continue; // unknown tag: its text is kept by the lines above
    if (tag === "br") {
      if (!closing) target().push({ tag: "br", children: [] });
      continue;
    }
    if (!closing) {
      const element = { tag, children: [] as NoteNode[] };
      target().push(element);
      stack.push(element);
    } else {
      // Close the nearest open tag of the same kind (and anything left open inside it).
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i]?.tag === tag) {
          stack.length = i;
          break;
        }
      }
    }
  }
  return root;
}

const escapeText = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Turns a clean tree back into the text we store. Text is escaped, so the result can never contain anything extra. */
export function notesToHtml(nodes: NoteNode[]): string {
  return nodes
    .map((node) => {
      if ("text" in node) return escapeText(node.text);
      return node.tag === "br" ? "<br>" : `<${node.tag}>${notesToHtml(node.children)}</${node.tag}>`;
    })
    .join("");
}

/** Reads and rewrites in one step: the clean text to store. */
export const cleanNotesHtml = (html: string) => notesToHtml(parseNotes(html));

/** The plain text of a tree (for counting characters). */
export function notesText(nodes: NoteNode[]): string {
  return nodes.map((node) => ("text" in node ? node.text : node.tag === "br" ? "\n" : notesText(node.children))).join("");
}

/** Builds real page elements from a clean tree (used to fill the editor). Text goes in as text. */
export function appendNotes(parent: Node, nodes: NoteNode[]): void {
  for (const node of nodes) {
    if ("text" in node) parent.appendChild(document.createTextNode(node.text));
    else {
      const element = document.createElement(node.tag);
      appendNotes(element, node.children);
      parent.appendChild(element);
    }
  }
}
