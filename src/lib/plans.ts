import type { PlanCode } from '@/lib/types';

export const PLAN_META: Record<PlanCode, {
  name: string;
  price: number;
  annual: number;
  setup: number;
  blurb: string;
  features: string[];
  limits: string;
  accent: string;
}> = {
  essential: {
    name: 'Essential',
    price: 2900,
    annual: 29000,
    setup: 0,
    blurb: 'One counter, one shop, the whole till and naya potha.',
    features: ['POS + barcode + receipts', 'Stock + low stock', 'Credit book + customers', 'AI brief + 2 chats/day', 'VAT reports'],
    limits: '1 shop · 1 login · 100 products',
    accent: 'text-ink',
  },
  growth: {
    name: 'Growth',
    price: 6900,
    annual: 69000,
    setup: 9900,
    blurb: 'Staff, suppliers, credit reminders and the AI Daily Brief.',
    features: ['Everything in Essential', 'AI brief + 50 chats/day', 'Supplier accounts + purchases', 'Credit reminders + CRM', 'Owner + manager + 2 cashiers'],
    limits: '1 shop · 4 logins · 1,000 products',
    accent: 'text-blue',
  },
  pro: {
    name: 'Pro',
    price: 13900,
    annual: 139000,
    setup: 29900,
    blurb: 'Multi-store control, workforce, news, weather and API.',
    features: ['Everything in Growth', 'AI brief + 500 chats/day', 'News AI analysis', '3 shops + store switcher', 'Up to 25 users'],
    limits: '3 shops · 25 logins · unlimited products',
    accent: 'text-teal',
  },
};

export const PLAN_ORDER: PlanCode[] = ['essential', 'growth', 'pro'];
