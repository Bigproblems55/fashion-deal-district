'use client';

import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { saveOrderFeedback } from '@/lib/actions/feedback.actions';

export default function FeedbackForm({ orderId }: { orderId: string }) {
  const [referralSource, setReferralSource] = useState('');
  const [experience, setExperience] = useState('');
  const [questions, setQuestions] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [isPending, startTransition] = useTransition();

  const submit = () => startTransition(async () => {
    const result = await saveOrderFeedback({
      orderId,
      referralSource: referralSource as 'search' | 'social' | 'friend' | 'advertisement' | 'returning' | 'other',
      experience,
      questions,
    });
    if (!result.success) toast.error(result.message);
    else {
      setSubmitted(true);
      toast.success(result.message);
    }
  });

  if (submitted) return (
    <div className="bg-muted p-6 text-center" role="status">
      <h2 className="text-xl font-semibold">Thank you for helping us improve.</h2>
      <p className="mt-2 text-sm text-muted-foreground">Your feedback, questions, comments, and concerns have been sent to our team.</p>
    </div>
  );

  return (
    <section className="space-y-5 border p-6">
      <div>
        <h2 className="text-xl font-semibold">We’d love to hear from you</h2>
        <p className="text-sm text-muted-foreground">Your feedback helps us serve you better.</p>
      </div>
      <label className="block text-sm font-medium">
        How did you hear about us?
        <select className="mt-2 h-10 w-full border-b bg-transparent" value={referralSource} onChange={(event) => setReferralSource(event.target.value)}>
          <option value="">Select an option</option>
          <option value="search">Search engine</option>
          <option value="social">Social media</option>
          <option value="friend">Friend or family</option>
          <option value="advertisement">Advertisement</option>
          <option value="returning">Returning customer</option>
          <option value="other">Other</option>
        </select>
      </label>
      <label className="block text-sm font-medium">
        Tell us about your experience
        <Textarea className="mt-2" value={experience} onChange={(event) => setExperience(event.target.value)} maxLength={2000} placeholder="What went well, and what could we improve?" />
      </label>
      <label className="block text-sm font-medium">
        Questions, comments, or concerns
        <Textarea className="mt-2" value={questions} onChange={(event) => setQuestions(event.target.value)} maxLength={2000} placeholder="Our team will be able to review your message." />
      </label>
      <Button disabled={isPending || !referralSource} onClick={submit}>{isPending ? 'Sending…' : 'Send feedback'}</Button>
    </section>
  );
}
