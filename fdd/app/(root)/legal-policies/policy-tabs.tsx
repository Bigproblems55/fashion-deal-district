'use client';

import { Tabs } from '@base-ui/react/tabs';
import type { ReactNode } from 'react';

type Policy = { file: string; title: string; content: ReactNode };

export default function PolicyTabs({ policies }: { policies: Policy[] }) {
  return (
    <Tabs.Root defaultValue={policies[0].file}>
      <Tabs.List aria-label="Legal policies" className="flex flex-wrap gap-2 border-b p-4">
        {policies.map(({ file, title }) => (
          <Tabs.Tab
            key={file}
            value={file}
            className="cursor-pointer rounded-md px-4 py-2 text-sm font-medium wrap-anywhere hover:bg-accent data-active:bg-primary data-active:text-primary-foreground"
          >
            {title}
          </Tabs.Tab>
        ))}
      </Tabs.List>
      {policies.map(({ file, content }) => (
        <Tabs.Panel key={file} value={file} className="mx-auto max-w-3xl px-5 py-8 sm:px-8">
          {content}
        </Tabs.Panel>
      ))}
    </Tabs.Root>
  );
}
