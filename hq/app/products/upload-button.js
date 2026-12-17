'use client';
import { useFormStatus } from 'react-dom';

export default function UploadButton() {
  const { pending } = useFormStatus();
  return <button disabled={pending} aria-live="polite">{pending ? 'Uploading… please wait' : 'Upload'}</button>;
}
