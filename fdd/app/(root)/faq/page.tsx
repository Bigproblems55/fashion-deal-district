import { readFile } from 'node:fs/promises';
import path from 'node:path';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet';

export const metadata = { title: 'Frequently Asked Questions' };
export const dynamic = 'force-dynamic';

export default async function FAQPage() {
  const source = await readFile(path.join(process.cwd(), 'content/faq/faq.md'), 'utf8');
  const questions = source.split(/^##[ \t]+/m).slice(1).map(section => {
    const [question, ...lines] = section.split(/\r?\n/);
    return { question: question.trim(), answer: lines.join('\n').trim() };
  }).filter(({ question, answer }) => question && answer);

  return (
    <div className="mx-auto max-w-3xl space-y-6 py-6">
      <h1 className="h1-bold">Frequently Asked Questions</h1>
      <div className="divide-y overflow-hidden rounded-xl border bg-card text-card-foreground shadow-sm">
        {questions.map(({ question, answer }) => (
          <Sheet key={question}>
            <SheetTrigger className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-5 text-left font-medium hover:bg-accent hover:text-accent-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">
              {question}
              <ChevronRight aria-hidden className="size-5 shrink-0 text-muted-foreground" />
            </SheetTrigger>
            <SheetContent side="right" className="overflow-y-auto p-6 pt-16 data-[side=right]:w-full data-[side=right]:sm:max-w-md">
              <SheetTitle className="text-xl tracking-normal normal-case">{question}</SheetTitle>
              <div className="mt-4 space-y-4 text-base leading-7 wrap-anywhere [&_a]:font-medium [&_a]:underline [&_a]:underline-offset-4 [&_ul]:list-disc [&_ol]:list-decimal [&_ul]:pl-6 [&_ol]:pl-6">
                <Markdown remarkPlugins={[remarkGfm]}>{answer}</Markdown>
              </div>
            </SheetContent>
          </Sheet>
        ))}
      </div>
      <p>Still have a question? <Link className="font-medium underline underline-offset-4" href="/contact-us">Contact us</Link></p>
    </div>
  );
}
