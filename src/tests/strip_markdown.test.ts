import { describe, it, expect } from 'vitest';
import { stripMarkdown } from '../index.js';

describe('stripMarkdown', () => {
	it('returns empty string for empty input', () => {
		expect(stripMarkdown('')).toBe('');
	});

	it('returns plain text unchanged', () => {
		expect(stripMarkdown('What is your name?')).toBe('What is your name?');
	});

	describe('bold', () => {
		it('strips **bold**', () => {
			expect(stripMarkdown('**What is your name?**')).toBe('What is your name?');
		});

		it('strips bold mid-sentence', () => {
			expect(stripMarkdown('Please enter your **full name** below')).toBe(
				'Please enter your full name below'
			);
		});

		it('strips multiple bold spans', () => {
			expect(stripMarkdown('**First** and **last** name')).toBe('First and last name');
		});

		it('leaves unmatched ** unchanged', () => {
			expect(stripMarkdown('hello ** world')).toBe('hello ** world');
		});
	});

	describe('italic', () => {
		it('strips *italic*', () => {
			expect(stripMarkdown('*Please answer honestly*')).toBe('Please answer honestly');
		});

		it('strips italic mid-sentence', () => {
			expect(stripMarkdown('Rate your *overall* experience')).toBe(
				'Rate your overall experience'
			);
		});

		it('strips multiple italic spans', () => {
			expect(stripMarkdown('*First* or *last* name')).toBe('First or last name');
		});
	});

	describe('links', () => {
		it('strips [text](url) to text', () => {
			expect(stripMarkdown('[click here](https://example.com)')).toBe('click here');
		});

		it('strips link mid-sentence', () => {
			expect(
				stripMarkdown('See our [privacy policy](https://example.com/privacy) for details')
			).toBe('See our privacy policy for details');
		});
	});

	describe('images', () => {
		it('strips ![alt](url) to alt text', () => {
			expect(stripMarkdown('![Survey logo](https://example.com/logo.png)')).toBe(
				'Survey logo'
			);
		});

		it('strips image with empty alt to empty string', () => {
			expect(stripMarkdown('![](https://example.com/logo.png)')).toBe('');
		});
	});

	describe('block-level markdown', () => {
		it('strips heading markers', () => {
			expect(stripMarkdown('# What is your name?')).toBe('What is your name?');
		});

		it('strips deeper heading markers', () => {
			expect(stripMarkdown('### Rate our service')).toBe('Rate our service');
		});

		it('strips list markers', () => {
			expect(stripMarkdown('- first\n- second')).toBe('first second');
		});

		it('strips ordered list markers', () => {
			expect(stripMarkdown('1. first\n2. second')).toBe('first second');
		});

		it('strips blockquote markers', () => {
			expect(stripMarkdown('> quoted text')).toBe('quoted text');
		});

		it('collapses multiple paragraphs to a single line', () => {
			expect(stripMarkdown('First line\n\nSecond line')).toBe('First line Second line');
		});

		it('strips inline code', () => {
			expect(stripMarkdown('`code` span')).toBe('code span');
		});

		it('strips heading with inline formatting', () => {
			expect(stripMarkdown('# What is your **name**?')).toBe('What is your name?');
		});
	});

	describe('code blocks', () => {
		it('strips a fenced code block', () => {
			expect(stripMarkdown('```\nconst x = 1;\n```')).toBe('const x = 1;');
		});

		it('strips a fenced code block with a language', () => {
			expect(stripMarkdown('```js\nif (a < b) { }\n```')).toBe('if (a < b) { }');
		});

		it('joins the lines of a multi-line code block', () => {
			expect(stripMarkdown('```\nline one\nline two\n```')).toBe('line one line two');
		});
	});

	describe('tables', () => {
		it('flattens header and body cells to their text', () => {
			expect(stripMarkdown('| a | b |\n| --- | --- |\n| 1 | 2 |')).toBe('a b 1 2');
		});
	});

	describe('raw html', () => {
		it('strips inline tags', () => {
			expect(stripMarkdown('<b>bold</b> text')).toBe('bold text');
		});

		it('strips block tags', () => {
			expect(stripMarkdown('<div>block</div>')).toBe('block');
		});

		// The result is rendered as text, never as HTML, so the tags going away
		// is the whole job — the contents stay behind as inert characters.
		it('leaves the contents of a stripped tag as plain text', () => {
			expect(stripMarkdown('<span onclick="x()">click</span>')).toBe('click');
		});
	});

	describe('line breaks', () => {
		// A hard break renders as <br> carrying no whitespace of its own, so
		// dropping the tag outright would run the two lines together.
		it('separates the two sides of a hard line break', () => {
			expect(stripMarkdown('line1  \nline2')).toBe('line1 line2');
		});

		it('separates the two sides of a raw <br>', () => {
			expect(stripMarkdown('line1<br>line2')).toBe('line1 line2');
		});

		it('separates the two sides of a self-closing <br />', () => {
			expect(stripMarkdown('line1<br />line2')).toBe('line1 line2');
		});
	});

	describe('html entities', () => {
		it('leaves a bare ampersand alone', () => {
			expect(stripMarkdown('AT&T')).toBe('AT&T');
		});

		it('decodes a literal &amp; entity', () => {
			expect(stripMarkdown('AT&amp;T')).toBe('AT&T');
		});

		it('decodes literal angle-bracket entities', () => {
			expect(stripMarkdown('&lt;b&gt;bold&lt;/b&gt;')).toBe('<b>bold</b>');
		});

		it('decodes literal quote entities', () => {
			expect(stripMarkdown('&quot;quoted&quot; and it&#39;s')).toBe('"quoted" and it\'s');
		});

		// &amp; is decoded last precisely so an escaped entity stays text: a title
		// that reads "&lt;b&gt;" must not silently become "<b>". Decoding &amp;
		// first would rewrite &amp;lt; to &lt; and then to a bare "<".
		it('does not double-decode an escaped entity', () => {
			expect(stripMarkdown('&amp;lt;b&amp;gt;')).toBe('&lt;b&gt;');
		});

		it('decodes an escaped ampersand exactly once', () => {
			expect(stripMarkdown('&amp;amp;')).toBe('&amp;');
		});
	});

	describe('mixed formatting', () => {
		it('strips bold and italic together', () => {
			expect(stripMarkdown('**Bold** and *italic* text')).toBe('Bold and italic text');
		});

		it('handles a realistic question title', () => {
			expect(stripMarkdown('**How satisfied** are you with our *service*?')).toBe(
				'How satisfied are you with our service?'
			);
		});
	});
});
