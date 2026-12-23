'use client';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import type { Settings } from '@/lib/seo-settings';
import { saveSeoSettings } from './actions';

export default function SeoForm({
  initial,
  origin,
}: {
  initial: Settings;
  origin: string;
}) {
  const [values, setValues] = useState(initial);
  const [feedback, setFeedback] = useState('');
  const [pending, start] = useTransition();
  function field(
    key: keyof Settings,
    label: string,
    maxLength: number,
    hint?: string,
  ) {
    const Control =
      key === 'description' || key === 'keywords' ? Textarea : Input;
    return (
      <label className="block space-y-2">
        <span className="font-medium">{label}</span>
        <Control
          value={values[key]}
          required={key === 'title' || key === 'description'}
          maxLength={maxLength}
          disabled={pending}
          onChange={(event) => {
            setFeedback('');
            setValues({ ...values, [key]: event.target.value });
          }}
        />
        {hint && (
          <span className="block text-sm text-muted-foreground">{hint}</span>
        )}
      </label>
    );
  }
  return (
    <form
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        setFeedback('');
        start(async () => {
          const error = await saveSeoSettings(values).catch(
            () => 'Could not confirm the save. Check your connection and try again.',
          );
          setFeedback(error || 'SEO settings saved');
          if (error) toast.error(error);
          else toast.success('SEO settings saved');
        });
      }}
    >
      <section className="rounded-xl border bg-white p-5 text-gray-700 break-words">
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide">
          Search result preview
        </h2>
        <p className="text-sm">{origin}</p>
        <p className="text-xl text-blue-800">{values.title}</p>
        <p className="text-sm">{values.description}</p>
      </section>
      {field('title', 'Homepage title', 150)}
      {field('description', 'Homepage description', 500)}
      {field(
        'keywords',
        'Target keywords',
        1000,
        'Separate phrases with commas. Use them naturally in your copy. Google ignores the keywords tag.',
      )}
      {field(
        'image',
        'Social sharing image',
        2048,
        'Enter a public image URL or a path such as /images/Explore.webp.',
      )}
      <h2 className="text-lg font-semibold">Site verification</h2>
      <p className="text-sm">
        Paste only the content value from each service’s HTML meta tag.
      </p>
      {field('google', 'Google Search Console', 256)}
      {field('bing', 'Bing Webmaster Tools', 256)}
      <Button type="submit" disabled={pending}>
        {pending ? 'Saving…' : 'Save SEO settings'}
      </Button>
      <p role="status" className="text-sm">{feedback}</p>
    </form>
  );
}
