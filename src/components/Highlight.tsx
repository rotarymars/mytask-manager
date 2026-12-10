import { Fragment } from 'react';
import { marks } from '../lib/search';

export function Highlight({ text, words }: { text: string; words: string[] }) {
  if (words.length === 0) return text;
  return marks(text, words).map((part, i) =>
    part.hit ? <mark key={i}>{part.text}</mark> : <Fragment key={i}>{part.text}</Fragment>,
  );
}
