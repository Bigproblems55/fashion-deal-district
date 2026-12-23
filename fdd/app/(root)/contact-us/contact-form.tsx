'use client';

import { Star } from 'lucide-react';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { createContactFeedback } from '@/lib/actions/contact-feedback.actions';
import { cn } from '@/lib/utils';

const reasons = [
  ['question', 'Question'],
  ['complaint', 'Complaint'],
  ['concern', 'Concern'],
  ['comment', 'Comment'],
  ['advertiser', 'Advertiser'],
  ['technical', 'Technical Difficulty'],
] as const;

export default function ContactForm({ userName }: { userName: string }) {
  const [reason, setReason] = useState('');
  const [rating, setRating] = useState(0);
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [isPending, startTransition] = useTransition();

  const submit = () => startTransition(async () => {
    const result = await createContactFeedback({
      reason: reason ? reason as typeof reasons[number][0] : undefined,
      rating,
      message,
    });

    if (!result.success) {
      toast.error(result.message);
      return;
    }

    setSubmitted(true);
    toast.success(result.message);
  });

  if (submitted) {
    return (
      <div className="border bg-muted p-8 text-center" role="status">
        <h2 className="text-xl font-semibold">Thank you for contacting us, {userName}.</h2>
        <p className="mt-2 text-sm text-muted-foreground">Your feedback has been sent to our team.</p>
      </div>
    );
  }

  return (
    <section className="space-y-6 border p-6">
      <div>
        <h1 className="h1-bold">Contact us</h1>
        <p className="mt-1 text-muted-foreground">Hi {userName}, we’d love to hear from you.</p>
      </div>

      <label className="block text-sm font-medium">
        Contact reason <span className="font-normal text-muted-foreground">(optional)</span>
        <select
          className="mt-2 h-10 w-full border-b bg-transparent"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        >
          <option value="">Select a reason</option>
          {reasons.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>

      <fieldset>
        <legend className="text-sm font-medium">How well are we doing?</legend>
        <div className="mt-2 flex gap-1" role="radiogroup" aria-label="How well are we doing?">
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={rating === value}
              aria-label={`${value} star${value === 1 ? '' : 's'}`}
              className="rounded p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              onClick={() => setRating(value)}
            >
              <Star className={cn('size-8', value <= rating && 'fill-yellow-400 text-yellow-500')} />
            </button>
          ))}
        </div>
      </fieldset>

      <label className="block text-sm font-medium">
        Tell us how we can help
        <Textarea
          className="mt-2 min-h-32"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          maxLength={350}
          placeholder="Explain your question, feedback, or concern."
        />
        <span className="mt-1 block text-right text-xs text-muted-foreground">{message.length}/350</span>
      </label>

      <Button disabled={isPending || rating === 0 || message.trim().length === 0} onClick={submit}>
        {isPending ? 'Sending…' : 'Send message'}
      </Button>
    </section>
  );
}
