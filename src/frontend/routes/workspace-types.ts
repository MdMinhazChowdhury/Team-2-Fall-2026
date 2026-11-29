import type { LucideIcon } from 'lucide-react';

export type View =
  | 'tasks'
  | 'calendar'
  | 'reports'
  | 'notifications'
  | 'settings'
  | 'admin'
  | 'data'
  | 'trash';

export type NavItem = { value: View; label: string; icon: LucideIcon };
