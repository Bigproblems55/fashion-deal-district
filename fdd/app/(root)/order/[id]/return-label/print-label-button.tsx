'use client';

import { Button } from '@/components/ui/button';

export default function PrintLabelButton() {
  return (
    <Button className="print:hidden" onClick={() => window.print()}>
      Print return label
    </Button>
  );
}
