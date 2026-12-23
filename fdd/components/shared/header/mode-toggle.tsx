'use client';

import { useSyncExternalStore } from 'react';
import { useTheme } from 'next-themes';
import { MoonIcon, SunIcon, SunMoon } from 'lucide-react';
import { themeNames } from '@/lib/themes';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuCheckboxItem,
  DropdownMenuSeparator,
  DropdownMenuContent,
} from '@/components/ui/dropdown-menu';

const swatches: Record<string, string> = {
  blue: 'bg-blue-700',
  green: 'bg-emerald-700',
  red: 'bg-red-800',
  vanilla: 'bg-[#f3e1c5]',
};

function ThemeIcon({ name }: { name?: string }) {
  if (name === 'light') return <SunIcon />;
  if (name === 'dark') return <MoonIcon />;
  if (!name || name === 'system') return <SunMoon />;
  return <span aria-hidden className={`size-3.5 rounded-full border border-current/30 ${swatches[name]}`} />;
}

export default function ModeToggle() {
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const current = mounted ? theme : undefined;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" size="icon" aria-label="Choose theme" />}
      >
        <ThemeIcon name={current} />
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuGroup>
          <DropdownMenuLabel>Appearance</DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        {[...themeNames, 'system'].map((name) => (
          <DropdownMenuCheckboxItem
            key={name}
            checked={current === name}
            onClick={() => setTheme(name)}
          >
            <ThemeIcon name={name} />
            {name[0].toUpperCase() + name.slice(1)}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
