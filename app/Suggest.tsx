'use client';

import { useState, type FormEvent } from 'react';

const endpoint = 'https://curio-suggestions.ashiquvava381.workers.dev/suggest';

export default function Suggest() {
  const [url, setUrl] = useState('');
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState({ text: '', failed: false });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setFeedback({ text: '', failed: false });
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        credentials: 'omit',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: url.trim() }),
        signal: AbortSignal.timeout(10000),
      });
      const result = await response.json();
      if (!response.ok || !result.accepted) {
        setFeedback({ text: result.error || 'Could not submit the suggestion.', failed: true });
        return;
      }
      setUrl('');
      setFeedback({
        text: result.repeated ? 'This link has already been suggested from your network today.' : 'Suggestion received for review.',
        failed: false,
      });
    } catch {
      setFeedback({ text: 'Could not reach the suggestions queue. Try again shortly.', failed: true });
    } finally {
      setPending(false);
    }
  }

  return <section className="suggest-panel">
    <h1>Suggest a link</h1>
    <p>Found a public YouTube video, playlist or channel worth sharing? Send it for review.</p>
    <form onSubmit={submit}>
      <label htmlFor="suggest-url">YouTube link</label>
      <input id="suggest-url" type="url" value={url} onChange={event => setUrl(event.target.value)}
        placeholder="https://www.youtube.com/…" maxLength={1024} required />
      <button className="primary" type="submit" disabled={pending}>{pending ? 'Sending…' : 'Suggest link'}</button>
    </form>
    <p role="status" className={feedback.failed ? 'suggest-error' : ''}>{feedback.text}</p>
  </section>;
}
