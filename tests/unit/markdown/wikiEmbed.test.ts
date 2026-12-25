import { fullRegex } from '#lib/components/markdown/wikiEmbed.js';
import { expect, it } from 'vitest';

const matches = [
  '![[filename.txt]]',
  '![[https://absolute.url]]',
  '![[/directory/filename.txt]]',
  '![[filename.txt|Some alt text]]',
  '![[/directory/filename.txt|Some alt text]]',
];

const noMatches = [
  '[[filename.txt]]',
  '[[filename.txt]',
  '[[filename.txt]]',
];

it.each(matches)('matches link formats', (text) => {
  expect(fullRegex.test(text)).toStrictEqual(true);
});

it.each(noMatches)('does not match non-link formats', (text) => {
  expect(fullRegex.test(text)).toStrictEqual(false);
});

it('gives filename in first capture group', () => {
  expect(fullRegex.exec('![[filename.txt]]')![1]).toStrictEqual('filename.txt');
  expect(fullRegex.exec('![[filename.txt|Alt text]]')![1]).toStrictEqual('filename.txt');
});

it('gives alt text in second capture group', () => {
  expect(fullRegex.exec('![[filename.txt|Alt text]]')![2]).toStrictEqual('Alt text');
});

it('gives no alt text if none provided', () => {
  expect(fullRegex.exec('![[filename.txt]]')![2]).toStrictEqual(undefined);
});
