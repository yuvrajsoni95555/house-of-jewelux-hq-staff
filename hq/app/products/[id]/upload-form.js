'use client';
import { useState, useTransition } from 'react';
import { upload } from '@vercel/blob/client';

export default function UploadForm({ slug, maxMb, attach }) {
  const [message, setMessage] = useState(''), [sending, setSending] = useState(false), [saving, start] = useTransition();
  const busy = sending || saving;
  async function send(event) {
    event.preventDefault();
    const form = event.currentTarget, files = [...form.photos.files].slice(0, 10);
    const bad = files.find(f => !['image/jpeg', 'image/png', 'image/webp'].includes(f.type) || f.size > maxMb * 1024 * 1024);
    if (bad) return setMessage(`${bad.name}: use a JPG, PNG or WebP photo up to ${maxMb} MB`);
    setSending(true);
    try {
      const keys = [];
      for (const [i, file] of files.entries()) {
        const done = await upload(`originals/${slug}.${file.type.split('/')[1]}`, file, {
          access: 'private', handleUploadUrl: '/photos/upload', contentType: file.type,
          onUploadProgress: p => setMessage(`Photo ${i + 1} of ${files.length}: ${Math.round(p.percentage)}%`),
        });
        keys.push(done.pathname);
      }
      setMessage('Preparing…');
      form.reset();
      start(async () => { await attach(keys); setMessage(''); });
    } catch {
      setMessage('Upload failed. Check the internet connection and try again');
    } finally {
      setSending(false);
    }
  }
  return <form onSubmit={send}>
    <input type="file" name="photos" accept="image/jpeg,image/png,image/webp" multiple required disabled={busy} aria-label="Photos" /><button disabled={busy}>{busy ? 'Please wait…' : 'Upload'}</button>
    <small>JPG, PNG or WebP, up to {maxMb} MB each. Originals are kept safe.</small>
    <span role="status">{message}</span>
  </form>;
}
