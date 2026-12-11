import { marked } from 'marked';

export interface StripMarkdownOptions {
	/**
	 * Keep line breaks between blocks (paragraphs, headings, quotes, code blocks,
	 * tables) and list items instead of collapsing everything to one line.
	 * Use it for long-form text people copy or download as plain text.
	 * @default false
	 */
	preserveLineBreaks?: boolean;
}

// Block-level tags that get a blank line around them.
const BLOCK_TAGS = new Set([
	'address',
	'article',
	'aside',
	'blockquote',
	'details',
	'div',
	'dl',
	'figure',
	'footer',
	'form',
	'h1',
	'h2',
	'h3',
	'h4',
	'h5',
	'h6',
	'header',
	'hr',
	'main',
	'nav',
	'ol',
	'p',
	'pre',
	'section',
	'table',
	'ul',
]);

// Tags whose content goes on a line of its own, without a blank line.
const LINE_TAGS = new Set(['caption', 'dd', 'dt', 'figcaption', 'summary']);

function decodeEntities(text: string): string {
	return text
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&quot;/g, '"')
		.replace(/&#39;/g, "'")
		.replace(/&amp;/g, '&'); // last, so &amp;lt; doesn't double-decode
}

function preserveAltText(html: string): string {
	return html.replace(/<img[^>]+alt="([^"]*)"[^>]*>/g, '$1');
}

export function stripMarkdown(text: string, options?: StripMarkdownOptions): string {
	if (!text) {
		return '';
	}
	// Full block parsing so heading/list/quote markers are stripped too,
	// not just inline spans.
	const html = preserveAltText(marked.parse(text) as string);

	// Optional chaining so a JavaScript caller passing null still gets the
	// default output, and a strict check so a non-boolean like 'false' does too.
	if (options?.preserveLineBreaks === true) {
		return htmlToPlainText(html);
	}

	return decodeEntities(
		html
			// Line breaks carry no surrounding whitespace of their own, so they have
			// to become one before the tags go; every other block tag marked emits is
			// already newline-separated.
			.replace(/<br\s*\/?>/g, ' ')
			.replace(/<[^>]*>/g, '')
	)
		.replace(/\s+/g, ' ')
		.trim();
}

function getAttribute(attrs: string, name: string): string | undefined {
	for (const [, key, ...values] of attrs.matchAll(
		/([^\s"'=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g
	)) {
		if (key.toLowerCase() === name) {
			return values.find((value) => value !== undefined) ?? '';
		}
	}
	return undefined;
}

// Returns `count` private-use characters that don't occur in `text`, so they
// can stand in for whitespace without colliding with anything the user wrote.
function unusedChars(text: string, count: number): string[] {
	const chars: string[] = [];
	for (let code = 0xe000; chars.length < count; code++) {
		const char = String.fromCharCode(code);
		if (!text.includes(char)) {
			chars.push(char);
		}
	}
	return chars;
}

/**
 * Walks the rendered HTML one tag or text run at a time, dropping every tag but
 * turning the structural ones into line breaks and list markers.
 */
function htmlToPlainText(rawHtml: string): string {
	// Comments can contain '>', which would end a tag early and leak the rest.
	const html = rawHtml.replace(/<!--[\s\S]*?-->/g, '');

	// Stand-ins for whitespace that must survive the final pass, which collapses
	// spaces and tabs and trims every line: list indents and code block content.
	const [SPACE, TAB, NEWLINE] = unusedChars(html, 3);
	const protect = (str: string) =>
		str.replace(/ /g, SPACE).replace(/\t/g, TAB).replace(/\n/g, NEWLINE);

	const lists: { ordered: boolean; next: number }[] = [];
	// Indent for continuation lines of each open list item: its marker's indent
	// plus the marker's width, so the lines line up with the item's text.
	const itemIndents: string[] = [];
	const currentIndent = () => itemIndents[itemIndents.length - 1] ?? '';

	let out = '';
	// Newlines owed before the next text: 1 for a line break, 2 for a blank line.
	// Deferring them lets adjacent block tags share one separator.
	let pendingBreak = 0;
	// Set right after a list marker, so a <p> inside a loose list item doesn't
	// push the item's text onto the line below its marker.
	let atItemStart = false;
	let preDepth = 0;
	let cellDepth = 0;
	let cellIndex = 0;

	const requestBreak = (lines: number) => {
		if (!atItemStart) {
			pendingBreak = Math.max(pendingBreak, lines);
		}
	};

	// `indent` overrides the list indent added at the start of a new line.
	const emit = (str: string, indent = currentIndent()) => {
		if (pendingBreak && out) {
			out += '\n'.repeat(pendingBreak) + indent;
		}
		pendingBreak = 0;
		atItemStart = false;
		out += str;
	};

	for (const [token] of html.matchAll(/<[^>]*>|[^<]+|</g)) {
		const tag = /^<(\/?)([a-zA-Z][\w-]*)([^>]*)>$/.exec(token);

		if (!tag) {
			if (token.startsWith('<') && token.endsWith('>')) {
				continue; // declarations and other markup without a tag name
			}
			const content = decodeEntities(token);
			if (preDepth > 0) {
				emit(protect(content).replace(new RegExp(NEWLINE, 'g'), NEWLINE + currentIndent()));
			} else if (content.trim()) {
				// Soft line breaks render as spaces in markdown.
				emit(content.replace(/\s+/g, ' '));
			} else if (!pendingBreak && !atItemStart && out) {
				out += ' ';
			}
			continue;
		}

		const closing = tag[1] === '/';
		const name = tag[2].toLowerCase();

		if (name === 'br') {
			if (cellDepth > 0) {
				// A row has to stay on one line, so a break inside a cell is a space.
				if (!pendingBreak && out) {
					out += ' ';
				}
			} else if (preDepth > 0) {
				emit(NEWLINE + currentIndent());
			} else {
				requestBreak(1);
			}
		} else if (name === 'li') {
			atItemStart = false;
			requestBreak(1);
			if (!closing) {
				const list = lists[lists.length - 1];
				const marker = list?.ordered ? `${list.next++}.` : '-';
				const indent = currentIndent();
				emit(`${marker} `, indent);
				itemIndents.push(indent + SPACE.repeat(marker.length + 1));
				atItemStart = true;
			} else {
				itemIndents.pop();
			}
		} else if (name === 'tr') {
			cellIndex = 0;
			requestBreak(1);
		} else if (name === 'td' || name === 'th') {
			if (closing) {
				cellDepth = Math.max(cellDepth - 1, 0);
			} else {
				cellDepth++;
				if (cellIndex++ > 0) {
					emit(' | ');
				}
			}
		} else if (LINE_TAGS.has(name)) {
			requestBreak(1);
		} else if (BLOCK_TAGS.has(name)) {
			const isList = name === 'ul' || name === 'ol';
			if (isList && closing) {
				lists.pop();
			}
			if (name === 'pre' && closing && preDepth > 0) {
				// marked ends every code block with a newline; the block break
				// that follows already provides it.
				out = out.replace(new RegExp(`(?:${NEWLINE}[${SPACE}${TAB}]*)+$`), '');
			}
			// Inside a list, blocks only start a new line so items stay together.
			// Measured after a list closes and before one opens, so a top-level
			// list is set off from its surroundings by a blank line.
			requestBreak(lists.length > 0 ? 1 : 2);
			if (isList && !closing) {
				const start = Number.parseInt(getAttribute(tag[3], 'start') ?? '', 10);
				lists.push({ ordered: name === 'ol', next: Number.isNaN(start) ? 1 : start });
			}
			if (name === 'pre') {
				// Clamped so a stray </pre> in raw HTML can't leave it negative.
				preDepth = Math.max(preDepth + (closing ? -1 : 1), 0);
			}
		}
	}

	return (
		out
			.split('\n')
			.map((line) => line.replace(/[ \t]+/g, ' ').trim())
			.join('\n')
			.replace(/\n{3,}/g, '\n\n')
			// Trimmed while the protected whitespace is still placeholders, so a
			// code block at the very start keeps its first line's indent.
			.trim()
			.split(SPACE)
			.join(' ')
			.split(TAB)
			.join('\t')
			.split(NEWLINE)
			.join('\n')
			// Indented blank lines inside a code block in a list item.
			.replace(/[ \t]+$/gm, '')
	);
}
