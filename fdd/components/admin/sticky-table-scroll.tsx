'use client';

import { useEffect, useRef, type ReactNode } from 'react';

export default function StickyTableScroll({ children }: { children: ReactNode }) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const topScrollRef = useRef<HTMLDivElement>(null);
  const topScrollContentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const topScroll = topScrollRef.current;
    const topScrollContent = topScrollContentRef.current;
    const tableScroll = wrapper?.querySelector<HTMLElement>('[data-slot="table-container"]');
    const table = wrapper?.querySelector<HTMLElement>('[data-slot="table"]');
    if (!wrapper || !topScroll || !topScrollContent || !tableScroll || !table) return;

    let syncing = false;
    const updateWidth = () => {
      topScrollContent.style.width = `${table.scrollWidth}px`;
      topScroll.style.display = table.scrollWidth > tableScroll.clientWidth ? 'block' : 'none';
    };
    const syncFromTop = () => {
      if (syncing) return;
      syncing = true;
      tableScroll.scrollLeft = topScroll.scrollLeft;
      syncing = false;
    };
    const syncFromTable = () => {
      if (syncing) return;
      syncing = true;
      topScroll.scrollLeft = tableScroll.scrollLeft;
      syncing = false;
    };

    updateWidth();
    topScroll.addEventListener('scroll', syncFromTop, { passive: true });
    tableScroll.addEventListener('scroll', syncFromTable, { passive: true });
    const resizeObserver = new ResizeObserver(updateWidth);
    resizeObserver.observe(wrapper);
    resizeObserver.observe(table);

    return () => {
      topScroll.removeEventListener('scroll', syncFromTop);
      tableScroll.removeEventListener('scroll', syncFromTable);
      resizeObserver.disconnect();
    };
  }, []);

  return (
    <div ref={wrapperRef}>
      <div
        ref={topScrollRef}
        className="sticky top-0 z-30 mb-1 overflow-x-auto overflow-y-hidden border-y bg-background"
        aria-label="Scroll product table horizontally"
        role="region"
      >
        <div ref={topScrollContentRef} className="h-2" />
      </div>
      {children}
    </div>
  );
}
