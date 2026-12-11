import { describe, it, expect } from 'vitest';
import { stripMarkdown, type StripMarkdownOptions } from '../index.js';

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

	// Expected strings are what stripMarkdown returned before preserveLineBreaks
	// existed. Some are odd ("blockinline", "a d -->b"), but the default output
	// must not change, so they are pinned exactly as they were.
	// cspell:ignore blockinline termdef
	describe('default output is unchanged', () => {
		const cases: [string, string][] = [
			['# Title\n\nFirst **para**\n\nSecond *para*', 'Title First para Second para'],
			['- a\n- b\n\n1. one\n2. two', 'a b one two'],
			['> quoted\n\nafter', 'quoted after'],
			['```js\nif (a < b) {\n    return 1;\n}\n```', 'if (a < b) { return 1; }'],
			['    indented code\n    second line', 'indented code second line'],
			['| a | b |\n| --- | --- |\n| 1<br>2 | 3 |', 'a b 1 2 3'],
			['line1<br>line2<br />line3  \nline4\nline5', 'line1 line2 line3 line4 line5'],
			['![alt &amp; text](y.png) and ![](z.png)', 'alt & text and'],
			['<img src="x.png" alt="raw alt">', 'raw alt'],
			[
				'&lt;b&gt; &amp;amp; &amp;lt; &quot;q&quot; it&#39;s AT&T &nbsp;',
				'<b> &amp; &lt; "q" it\'s AT&T &nbsp;',
			],
			['<div>block</div>\n\n<span title="t">inline</span>', 'blockinline'],
			['<pre>a\n  b</pre>', 'a b'],
			['a</pre>\n\nline1\nline2', 'a line1 line2'],
			['<ol start="3"><li>x</li></ol><ol data-start="9"><li>y</li></ol>', 'xy'],
			['<dl><dt>term</dt><dd>def</dd></dl>', 'termdef'],
			['<details><summary>S</summary>Body</details>', 'SBody'],
			['a<!-- c > d -->b', 'a d -->b'],
			['5 * 3 = 15 and snake_case_name', '5 * 3 = 15 and snake_case_name'],
			['ab', 'ab'],
			['  \t spaced \t  out \r\n\r\n text  ', 'spaced out text'],
			['- a\n\n  second para\n- b', 'a second para b'],
			['---\n\nafter rule', 'after rule'],
		];

		it.each(cases)('%j', (input, expected) => {
			expect(stripMarkdown(input)).toBe(expected);
			expect(stripMarkdown(input, {})).toBe(expected);
			expect(stripMarkdown(input, { preserveLineBreaks: false })).toBe(expected);
		});

		it('ignores a null options argument from a JavaScript caller', () => {
			const nullOptions = null as unknown as StripMarkdownOptions;
			expect(stripMarkdown('# T\n\nx', nullOptions)).toBe('T x');
		});

		it('only switches modes for a literal true', () => {
			const stringOption = { preserveLineBreaks: 'false' } as unknown as StripMarkdownOptions;
			expect(stripMarkdown('# T\n\nx', stringOption)).toBe('T x');
		});
	});

	describe('preserveLineBreaks', () => {
		const plain = (text: string) => stripMarkdown(text, { preserveLineBreaks: true });

		it('matches the default output when the option is false or omitted', () => {
			const text = '# Title\n\nFirst **para**\n\n- a\n- b';
			expect(stripMarkdown(text, {})).toBe(stripMarkdown(text));
			expect(stripMarkdown(text, { preserveLineBreaks: false })).toBe(stripMarkdown(text));
		});

		it('returns empty string for empty input', () => {
			expect(plain('')).toBe('');
		});

		it('returns plain text unchanged', () => {
			expect(plain('What is your name?')).toBe('What is your name?');
		});

		it('handles the example from the issue', () => {
			expect(
				plain(
					'## Key themes\n\nMost people liked the **new layout**.\n\n- Faster checkout\n- Clearer pricing'
				)
			).toBe(
				'Key themes\n\nMost people liked the new layout.\n\n- Faster checkout\n- Clearer pricing'
			);
		});

		describe('blocks', () => {
			it('separates paragraphs with one blank line', () => {
				expect(plain('First line\n\n\n\nSecond line')).toBe('First line\n\nSecond line');
			});

			it('separates a heading from the next paragraph', () => {
				expect(plain('# Title\nBody')).toBe('Title\n\nBody');
			});

			it('separates a block quote', () => {
				expect(plain('Before\n\n> quoted text\n\nAfter')).toBe(
					'Before\n\nquoted text\n\nAfter'
				);
			});

			it('keeps the indentation and spacing inside a code block', () => {
				expect(plain('```py\ndef f():\n    return  1\n```')).toBe(
					'def f():\n    return  1'
				);
			});

			it('keeps the indentation of a code block at the start of the text', () => {
				expect(plain('```\n    x\n  y\n```')).toBe('    x\n  y');
			});

			it('keeps blank lines inside a code block', () => {
				expect(plain('```\na\n\n\nb\n```')).toBe('a\n\n\nb');
			});

			it('keeps the whitespace of a raw <pre>', () => {
				expect(plain('<pre>a\n  b</pre>')).toBe('a\n  b');
			});

			it('ignores a stray closing </pre>', () => {
				expect(plain('a</pre>\n\nline1\nline2')).toBe('a\n\nline1 line2');
			});

			it('puts definition terms and descriptions on their own lines', () => {
				expect(plain('<dl><dt>term</dt><dd>def</dd></dl>')).toBe('term\ndef');
			});

			it('puts a details summary on its own line', () => {
				expect(plain('<details><summary>S</summary>Body</details>')).toBe('S\nBody');
			});

			it('drops an html comment that contains >', () => {
				expect(plain('a<!-- c > d -->b')).toBe('ab');
			});

			it('keeps the lines of a code block', () => {
				expect(plain('Intro\n\n```js\nline one\nline two\n```\n\nOutro')).toBe(
					'Intro\n\nline one\nline two\n\nOutro'
				);
			});

			it('puts each table row on its own line', () => {
				expect(plain('Intro\n\n| a | b |\n| --- | --- |\n| 1 | 2 |\n\nOutro')).toBe(
					'Intro\n\na | b\n1 | 2\n\nOutro'
				);
			});

			it('separates a raw html block', () => {
				expect(plain('<div>block</div>\n\ntext')).toBe('block\n\ntext');
			});

			it('separates content around a horizontal rule', () => {
				expect(plain('above\n\n---\n\nbelow')).toBe('above\n\nbelow');
			});
		});

		describe('lists', () => {
			it('prefixes unordered list items with a dash', () => {
				expect(plain('- first\n- second')).toBe('- first\n- second');
			});

			it('normalizes other bullet markers to a dash', () => {
				expect(plain('* first\n+ second')).toBe('- first\n\n- second');
			});

			it('numbers ordered list items', () => {
				expect(plain('1. first\n1. second\n1. third')).toBe(
					'1. first\n2. second\n3. third'
				);
			});

			it('keeps the start number of an ordered list', () => {
				expect(plain('3. third\n4. fourth')).toBe('3. third\n4. fourth');
			});

			it('restarts numbering for a new list', () => {
				expect(plain('1. a\n2. b\n\nBreak\n\n1. c')).toBe('1. a\n2. b\n\nBreak\n\n1. c');
			});

			it('keeps a loose list to one item per line', () => {
				expect(plain('- first\n\n- second')).toBe('- first\n- second');
			});

			it('indents nested lists', () => {
				expect(plain('- a\n  1. b\n  2. c\n- d')).toBe('- a\n  1. b\n  2. c\n- d');
			});

			it('indents a nested list under an ordered item', () => {
				expect(plain('1. a\n   - b\n2. c')).toBe('1. a\n   - b\n2. c');
			});

			it('indents a second paragraph in a list item', () => {
				expect(plain('- a\n\n  second para\n- b')).toBe('- a\n  second para\n- b');
			});

			it('indents a second paragraph in an ordered list item', () => {
				expect(plain('1. a\n\n   more\n2. b')).toBe('1. a\n   more\n2. b');
			});

			it('indents a code block in a list item', () => {
				expect(plain('1. step\n\n   ```\n   run\n     it\n   ```\n2. next')).toBe(
					'1. step\n   run\n     it\n2. next'
				);
			});

			it('indents a line break in a list item', () => {
				expect(plain('- a<br>b\n- c')).toBe('- a\n  b\n- c');
			});

			it('reads the start number only from a real start attribute', () => {
				expect(plain('<ol data-x="start=9"><li>x</li></ol>')).toBe('1. x');
				expect(plain('<ol data-start="9"><li>y</li></ol>')).toBe('1. y');
				expect(plain("<ol start='4'><li>z</li></ol>")).toBe('4. z');
			});

			it('strips formatting inside list items', () => {
				expect(plain('- **bold** item\n- [link](https://example.com)')).toBe(
					'- bold item\n- link'
				);
			});
		});

		describe('line breaks', () => {
			it('turns a raw <br> into a newline', () => {
				expect(plain('line1<br>line2')).toBe('line1\nline2');
			});

			it('turns a self-closing <br /> into a newline', () => {
				expect(plain('line1<br />line2')).toBe('line1\nline2');
			});

			it('turns a hard line break into a newline', () => {
				expect(plain('line1  \nline2')).toBe('line1\nline2');
			});

			it('keeps a table row on one line when a cell has a <br>', () => {
				expect(plain('| a<br>b | c |\n|---|---|\n| 1 | 2 |')).toBe('a b | c\n1 | 2');
			});

			it('joins a soft line break with a space, as markdown renders it', () => {
				expect(plain('line1\nline2')).toBe('line1 line2');
			});
		});

		describe('whitespace', () => {
			it('collapses spaces and tabs within a line', () => {
				expect(plain('a  \t  b')).toBe('a b');
			});

			it('trims leading and trailing whitespace', () => {
				expect(plain('\n\n   hello   \n\n')).toBe('hello');
			});
		});

		describe('html entities', () => {
			it('decodes literal entities', () => {
				expect(plain('AT&amp;T &lt;b&gt; &quot;q&quot; it&#39;s')).toBe(
					'AT&T <b> "q" it\'s'
				);
			});

			it('does not double-decode an escaped entity', () => {
				expect(plain('&amp;lt;b&amp;gt;')).toBe('&lt;b&gt;');
			});

			it('decodes an escaped ampersand exactly once', () => {
				expect(plain('&amp;amp;')).toBe('&amp;');
			});

			it('decodes entities inside a code block without treating them as tags', () => {
				expect(plain('```\nif (a < b && c) {}\n```')).toBe('if (a < b && c) {}');
			});
		});

		it('keeps literal asterisks and underscores', () => {
			expect(plain('5 * 3 = 15 and snake_case_name')).toBe('5 * 3 = 15 and snake_case_name');
		});

		it('keeps private-use characters the user wrote', () => {
			expect(plain('ab')).toBe('ab');
			expect(plain('- a\n  - b')).toBe('- a\n  - b');
		});

		it('keeps image alt text', () => {
			expect(plain('![Survey logo](https://example.com/logo.png)')).toBe('Survey logo');
		});

		it('handles a mixed multi-paragraph document', () => {
			const text = [
				'# Survey snapshot',
				'',
				'Responses were **mostly positive** &amp; *consistent*.',
				'',
				'## Top requests',
				'',
				'1. Faster checkout',
				'2. Clearer pricing<br>with examples',
				'',
				'> "Love it" \u2014 a respondent',
				'',
				'| Score | Count |',
				'| ----- | ----- |',
				'| 5     | 12    |',
				'',
				'Thanks for reading.',
			].join('\n');
			expect(plain(text)).toBe(
				[
					'Survey snapshot',
					'',
					'Responses were mostly positive & consistent.',
					'',
					'Top requests',
					'',
					'1. Faster checkout',
					'2. Clearer pricing',
					'   with examples',
					'',
					'"Love it" \u2014 a respondent',
					'',
					'Score | Count',
					'5 | 12',
					'',
					'Thanks for reading.',
				].join('\n')
			);
		});
	});
});
