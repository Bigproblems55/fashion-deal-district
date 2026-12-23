import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import PolicyTabs from './policy-tabs';

export const metadata = { title: 'Legal Policies' };
export const dynamic = 'force-dynamic';

async function loadPolicies() {
  const directory = path.join(process.cwd(), 'content/legal');
  const files = await readdir(directory, { withFileTypes: true });
  const pdfs = await readdir(path.join(process.cwd(), 'public/pdfs/legal'));

  return Promise.all(files
    .filter(entry => entry.isFile() && !entry.name.startsWith('.') && /\.md$/i.test(entry.name))
    .sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }))
    .map(async ({ name: file }) => {
      const base = file.slice(0, -3);
      const markdown = await readFile(path.join(directory, file), 'utf8');
      const heading = markdown.match(/^#[ \t]+(.+)$/m)?.[1].trim();
      const title = heading || base.replace(/[-_]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
      const pdf = pdfs.find(name => name.toLowerCase() === base.toLowerCase() + '.pdf');
      const url = pdf && '/pdfs/legal/' + encodeURIComponent(pdf);

      return {
        file,
        title,
        content: (
          <article className="space-y-4 leading-7 wrap-anywhere [&_a]:underline [&_a]:underline-offset-4 [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:font-semibold [&_ul]:list-disc [&_ol]:list-decimal [&_ul]:pl-6 [&_ol]:pl-6 [&_blockquote]:border-l-2 [&_blockquote]:pl-4 [&_td]:border [&_th]:border [&_td]:p-2 [&_th]:p-2 [&_pre]:overflow-auto">
            {url && (
              <div className="flex gap-5 text-sm font-medium">
                <a href={url} target="_blank" rel="noopener noreferrer">View PDF</a>
                <a href={url} download>Download PDF</a>
              </div>
            )}
            {!heading && <h2>{title}</h2>}
            <Markdown
              remarkPlugins={[remarkGfm]}
              components={{
                h1: ({ children }) => <h2>{children}</h2>,
                table: ({ children }) => <div className="overflow-x-auto"><table>{children}</table></div>,
              }}
            >
              {markdown}
            </Markdown>
          </article>
        ),
      };
    }));
}

export default async function LegalPoliciesPage() {
  const policies = await loadPolicies();
  return (
    <div className="mx-auto max-w-5xl space-y-6 py-6">
      <h1 className="h1-bold">Legal Policies</h1>
      <div className="rounded-xl border bg-card text-card-foreground shadow-sm">
        {policies.length ? <PolicyTabs policies={policies} /> : (
          <p className="p-6 text-muted-foreground">No policies have been published yet.</p>
        )}
      </div>
    </div>
  );
}
