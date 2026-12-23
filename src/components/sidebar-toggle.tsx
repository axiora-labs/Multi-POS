'use client';
import { useEffect, useState } from 'react';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';

export function SidebarToggle() {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    const saved = localStorage.getItem('ax_sidebar') === 'hidden';
    setHidden(saved);
    document.documentElement.dataset.sidebar = saved ? 'hidden' : 'open';
  }, []);
  function toggle() {
    const next = !hidden;
    setHidden(next);
    document.documentElement.dataset.sidebar = next ? 'hidden' : 'open';
    localStorage.setItem('ax_sidebar', next ? 'hidden' : 'open');
  }
  return (
    <button onClick={toggle} aria-label={hidden ? 'Show navigation' : 'Hide navigation'} title={hidden ? 'Show navigation' : 'Hide navigation'} className="hidden h-8 w-8 items-center justify-center rounded-full text-muted transition hover:bg-soft hover:text-ink lg:flex">
      {hidden ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
    </button>
  );
}
