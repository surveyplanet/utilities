import { marked } from 'marked';

export function stripMarkdown(text: string): string {
	if (!text) {
		return '';
	}
	// Full block parsing so heading/list/quote markers are stripped too,
	// not just inline spans.
	const html = marked.parse(text) as string;
	return (
		html
			.replace(/<img[^>]+alt="([^"]*)"[^>]*>/g, '$1') // preserve alt text
			// Line breaks carry no surrounding whitespace of their own, so they have
			// to become one before the tags go; every other block tag marked emits is
			// already newline-separated.
			.replace(/<br\s*\/?>/g, ' ')
			.replace(/<[^>]*>/g, '')
			.replace(/&lt;/g, '<')
			.replace(/&gt;/g, '>')
			.replace(/&quot;/g, '"')
			.replace(/&#39;/g, "'")
			.replace(/&amp;/g, '&') // last, so &amp;lt; doesn't double-decode
			.replace(/\s+/g, ' ')
			.trim()
	);
}
