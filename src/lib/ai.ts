import type { Brief, BriefAction, WeatherData } from '@/lib/types';
import { lkr } from '@/lib/utils';

export type BriefSnapshot = {
  store: string; city: string; date: string;
  product_count?: number; customer_count?: number;
  yesterday_sales: number; yesterday_count: number;
  seven_day_sales: number; seven_day_count: number;
  gross_profit_7d: number; stockouts: number;
  low_stock: { name: string; qty: number; reorder: number }[];
  credit_outstanding: number; overdue_count: number;
  top_products: { name: string; qty: number; revenue: number }[];
  products?: { name: string; category: string; unit: string; price: number; stock: number }[];
  customers_due?: { name: string; phone: string | null; balance: number }[];
  recent_sales?: { receipt: string; total: number; method: string; at: string }[];
};

type DeepSeekResult = { content: string; total_tokens: number; model: string };

async function deepseek(messages: { role: string; content: string }[], json = true): Promise<DeepSeekResult | null> {
  const key = process.env.DEEPSEEK_API_KEY;
  if (!key) return null;
  const base = process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com';
  const preferred = process.env.DEEPSEEK_MODEL || 'deepseek-chat';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);

  async function attempt(model: string) {
    return fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.3,
        max_tokens: 1100,
        ...(json ? { response_format: { type: 'json_object' } } : {}),
      }),
      signal: controller.signal,
    });
  }

  try {
    let res = await attempt(preferred);
    // Newer aliases may not exist on every DeepSeek account. Fall back to the stable chat model.
    if (!res.ok && preferred !== 'deepseek-chat') res = await attempt('deepseek-chat');
    if (!res.ok) return null;
    const data = await res.json();
    return {
      content: data.choices?.[0]?.message?.content || '',
      total_tokens: data.usage?.total_tokens || 0,
      model: data.model || preferred,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function money(n: number) { return `LKR ${Math.round(n).toLocaleString('en-LK')}`; }
function clean(s: unknown, fallback: string) { return typeof s === 'string' && s.trim() ? s.trim() : fallback; }

function fallbackBrief(s: BriefSnapshot, w: WeatherData, tenant: string, ownerName?: string): Brief {
  const actions: BriefAction[] = [];
  const low = s.low_stock?.[0];
  if (s.seven_day_count === 0 && (s.product_count || 0) === 0) {
    return {
      greeting: `Good morning, ${(ownerName || tenant).split(' ')[0]}.`,
      headline: 'Your shop is ready. Let’s make the first sale.',
      summary: 'There are no sales yet. Add a real product, then ring your first bill. Axiora will start learning your shop from there.',
      actions: [
        { title: 'Add your first product', detail: 'Open Stock and add one thing you sell — the name, the price and how many you have. You can add the rest later.', impact: 'This is the only thing needed to start billing.', type: 'stock', link: '/app/inventory' },
        { title: 'Ring your first bill', detail: 'Open the till, tap the product and take cash, card, QR or credit. A receipt is created automatically.', impact: 'Your dashboard and AI brief start from this first sale.', type: 'other', link: '/app/sell' },
        { title: 'Add a customer or supplier', detail: 'Optional. Add a regular customer if you give credit, or a supplier if you want reorder reminders.', impact: 'Makes the next steps faster.', type: 'credit', link: '/app/customers' },
      ],
      numbers: [
        { label: 'Sales today', value: 'LKR 0' },
        { label: 'Products', value: '0' },
        { label: 'Customers', value: '0' },
        { label: 'Credits', value: 'LKR 0' },
      ],
      confidence: 'low',
      generated_at: new Date().toISOString(),
      model: 'local-rules',
    };
  }
  if (s.seven_day_count === 0 && (s.product_count || 0) > 0) {
    return {
      greeting: `Good morning, ${(ownerName || tenant).split(' ')[0]}.`,
      headline: 'Your products are in. Now ring the first bill.',
      summary: `You have ${s.product_count} real product${s.product_count === 1 ? '' : 's'} in your shop, but no sales yet. Open the till and complete one bill so Axiora can start reading your shop.`,
      actions: [
        { title: 'Ring your first bill', detail: 'Open the till, tap a product and take cash, card, QR or credit. The dashboard and stock update automatically.', impact: 'This gives Axiora its first real data point.', type: 'other', link: '/app/sell' },
        { title: 'Check the price and stock', detail: 'Make sure the price is right and the opening stock matches what is on the shelf. You can edit it in Stock.', impact: 'Keeps the first report honest.', type: 'stock', link: '/app/inventory' },
        { title: 'Add one regular customer', detail: 'Optional. If you give credit or want a purchase history, add one customer now.', impact: 'Makes the next sale faster.', type: 'credit', link: '/app/customers' },
      ],
      numbers: [
        { label: 'Products', value: String(s.product_count || 0) },
        { label: 'Customers', value: String(s.customer_count || 0) },
        { label: 'Sales today', value: 'LKR 0' },
        { label: 'Credit', value: 'LKR 0' },
      ],
      confidence: 'low',
      generated_at: new Date().toISOString(),
      model: 'local-rules',
    };
  }

  if (s.stockouts > 0 || low) {
    actions.push({
      title: s.stockouts > 0 ? `Fix ${s.stockouts} stockout${s.stockouts === 1 ? '' : 's'} before the rush` : `Reorder ${low?.name || 'your fastest mover'}`,
      detail: low ? `${low.name} is at ${low.qty} ${low.qty === 1 ? 'unit' : 'units'} against a reorder level of ${low.reorder}. Check the reorder list and place a purchase order before 9am.` : 'Review the low-stock list and place a purchase order before the first rush.',
      impact: 'Protect sales you would otherwise lose at the counter.',
      type: 'order', link: '/app/purchases',
    });
  }
  if (s.credit_outstanding > 0 || s.overdue_count > 0) {
    actions.push({
      title: `Collect ${money(s.credit_outstanding)} in credit`,
      detail: `${s.overdue_count} charge${s.overdue_count === 1 ? ' is' : 's are'} past their due date. Open the credit book and send the prepared WhatsApp reminders to the top four balances.`,
      impact: 'Improves cash before the week closes.',
      type: 'credit', link: '/app/credit',
    });
  }
  const wet = w.days.slice(0, 2).some((d) => d.rain >= 60);
  if (wet) {
    actions.push({
      title: 'Move staff to delivery this afternoon',
      detail: `Rain is ${Math.max(...w.days.slice(0, 2).map((d) => d.rain))}% likely in ${s.city}. Expect softer footfall and more delivery calls between 2pm and 7pm.`,
      impact: 'Protects the afternoon basket and response time.',
      type: 'staff', link: '/app/employees',
    });
  }
  if (actions.length < 3) {
    actions.push({
      title: 'Review today’s fast movers',
      detail: s.top_products?.length ? `${s.top_products[0].name} is your top seller over 30 days. Make sure it is front-facing and not near a stockout.` : 'Check the top-selling items and make sure they are easy for the cashier to find.',
      impact: 'Small merchandising moves, measured tomorrow.',
      type: 'stock', link: '/app/inventory',
    });
  }
  if (actions.length < 3) {
    actions.push({
      title: 'Read the business news',
      detail: 'Check today’s curated news for fuel, tax or weather changes that affect your shop. Ask Axiora what it means for your business.',
      impact: 'Turns a headline into a decision.',
      type: 'other', link: '/app/news',
    });
  }
  return {
    greeting: `Good morning, ${(ownerName || tenant).split(' ')[0]}.`,
    headline: s.stockouts > 0 ? 'Three things worth doing before the shop gets busy.' : 'A steady day. Three small moves to protect the margin.',
    summary: `Yesterday: ${money(s.yesterday_sales)} across ${s.yesterday_count} bills. Last seven days: ${money(s.seven_day_sales)}. Credit outstanding is ${money(s.credit_outstanding)}.`,
    actions: actions.slice(0, 3),
    numbers: [
      { label: 'Yesterday', value: money(s.yesterday_sales) },
      { label: '7-day sales', value: money(s.seven_day_sales) },
      { label: '7-day gross profit', value: money(s.gross_profit_7d), tone: 'good' },
      { label: 'Credit outstanding', value: money(s.credit_outstanding), tone: s.credit_outstanding > 0 ? 'warn' : 'good' },
    ],
    confidence: s.seven_day_count > 25 ? 'high' : s.seven_day_count > 8 ? 'medium' : 'low',
    generated_at: new Date().toISOString(),
    model: 'local-rules',
  };
}

export async function generateBrief(snapshot: BriefSnapshot, weather: WeatherData, tenantName: string, ownerName?: string, options: { language?: string; tone?: string; includeWeather?: boolean; includeNews?: boolean } = {}): Promise<Brief> {
  const fallback = fallbackBrief(snapshot, weather, tenantName, ownerName);
  const language = options.language === 'si' ? 'Sinhala' : options.language === 'ta' ? 'Tamil' : 'English';
  const tone = options.tone === 'friendly' ? 'warm and encouraging' : options.tone === 'detailed' ? 'thorough but still concise' : 'calm and direct';
  const prompt = `You are Axiora, the AI chief of staff for a Sri Lankan SMB owner. Write a short, practical daily brief. Use only the numbers and product/customer lists in the JSON. Never invent a number, supplier, customer or product. If the question asks about products, list the actual names and stock from the products array. Return strict JSON with keys: greeting, headline, summary, actions (exactly 3 objects with title, detail, impact, type), confidence (high|medium|low). type must be one of order, credit, staff, promo, price, stock, other. Each action must be specific, feasible today and grounded in the data. Write in ${language}. Keep the tone ${tone}. Use LKR. One or two sentences per action. The owner may read this on a phone before opening the shop. If seven_day_count is 0, treat it as a brand-new shop and guide the first product and first sale instead of inventing trends.

DATA:
${JSON.stringify({ shop: tenantName, owner: ownerName, snapshot, weather: options.includeWeather === false ? null : { district: weather.district, today: weather.current, hours: weather.hours.slice(0, 12), days: weather.days.slice(0, 3) } })}`;
  const result = await deepseek([
    { role: 'system', content: 'Return only valid JSON. You are a grounded business analyst, not a generic chatbot.' },
    { role: 'user', content: prompt },
  ]);
  if (!result) return fallback;
  try {
    const parsed = JSON.parse(result.content);
    const actions = Array.isArray(parsed.actions) ? parsed.actions.slice(0, 3).map((a: any, i: number) => ({
      title: clean(a?.title, fallback.actions[i]?.title || 'Next action'),
      detail: clean(a?.detail, fallback.actions[i]?.detail || 'Review the data and take one small action.'),
      impact: clean(a?.impact, fallback.actions[i]?.impact || ''),
      type: ['order','credit','staff','promo','price','stock','other'].includes(a?.type) ? a.type : 'other',
      link: fallback.actions[i]?.link,
    })) : [];
    while (actions.length < 3) actions.push(fallback.actions[actions.length]);
    return {
      greeting: clean(parsed.greeting, fallback.greeting),
      headline: clean(parsed.headline, fallback.headline),
      summary: clean(parsed.summary, fallback.summary),
      actions,
      numbers: fallback.numbers,
      confidence: ['high','medium','low'].includes(parsed.confidence) ? parsed.confidence : fallback.confidence,
      generated_at: new Date().toISOString(),
      model: result.model,
    };
  } catch {
    return fallback;
  }
}

export async function chatWithAxiora(question: string, snapshot: BriefSnapshot, weather: WeatherData, history: { role: string; content: string }[] = [], options: { language?: string; tone?: string; includeWeather?: boolean; includeNews?: boolean } = {}) {
  const fallback = localAnswer(question, snapshot, weather);
  const language = options.language === 'si' ? 'Sinhala' : options.language === 'ta' ? 'Tamil' : 'English';
  const tone = options.tone === 'friendly' ? 'warm and practical' : options.tone === 'detailed' ? 'clear and thorough' : 'short and direct';
  const result = await deepseek([
    { role: 'system', content: `You are Axiora, a grounded business analyst for a Sri Lankan SMB. Answer in ${language}, in a ${tone} tone. Answer in 2-5 short sentences. Use only the numbers in the context. Never invent numbers. If the data is insufficient, say so. Suggest one concrete next action.` },
    { role: 'user', content: `Context: ${JSON.stringify({ snapshot, weather: options.includeWeather === false ? null : { current: weather.current, hours: weather.hours.slice(0, 12), days: weather.days.slice(0, 3) } })}\n\nPrevious conversation: ${history.slice(-4).map(h => `${h.role}: ${h.content}`).join('\n')}\n\nQuestion: ${question}` },
  ], false);
  return result?.content?.trim() || fallback;
}

function localAnswer(question: string, s: BriefSnapshot, w: WeatherData) {
  const q = question.toLowerCase();
  if (s.seven_day_count === 0 && !s.low_stock?.length && s.credit_outstanding === 0) {
    return 'Your shop is new, so there is nothing to analyse yet. Add your first real product in Stock, then ring one bill in Sell. After that I can show you what is selling, what to reorder and who owes you money.';
  }
  if (q.includes('credit') || q.includes('owe') || q.includes('naya') || q.includes('collect')) {
    return `You have ${money(s.credit_outstanding)} in outstanding credit, with ${s.overdue_count} overdue charges. The fastest next step is to open the credit book, sort by oldest due date and send the prepared reminders to the top four balances.`;
  }
  if (q.includes('order') || q.includes('stock') || q.includes('reorder')) {
    const low = s.low_stock?.[0];
    return low ? `${low.name} is at ${low.qty} against a reorder level of ${low.reorder}. Start with the low-stock list, confirm the supplier lead time and place the purchase order before the next rush.` : 'There are no urgent low-stock items right now. Review your top sellers and confirm that fast movers are front-facing.';
  }
  if (q.includes('weather') || q.includes('rain')) {
    return `The next three days in ${s.city} show up to ${Math.max(...w.days.slice(0,3).map(d => d.rain))}% rain. Plan delivery cover for the afternoon and expect softer walk-in footfall.`;
  }
  if (q.includes('sale') || q.includes('revenue') || q.includes('profit')) {
    return `Yesterday was ${money(s.yesterday_sales)} across ${s.yesterday_count} bills. Over the last seven days you did ${money(s.seven_day_sales)} in sales and ${money(s.gross_profit_7d)} in gross profit. The useful next step is to protect the top-selling items from stockouts.`;
  }
  return `Your last seven days: ${money(s.seven_day_sales)} in sales, ${money(s.gross_profit_7d)} gross profit, and ${money(s.credit_outstanding)} outstanding credit. Ask me about stock, credit, sales or the weather and I will point to one next action.`;
}

export async function newsImpact(post: { title: string; summary: string | null; body: string | null; category: string; source_name: string | null }, tenantName: string, category: string, snapshot: BriefSnapshot, weather: WeatherData, language = 'en') {
  const fallback = `This ${post.category.toLowerCase()} update matters most through cost and demand. For ${tenantName}, review the affected costs, check the items most exposed in your stock, and decide whether to adjust a price, a delivery charge or a supplier order. Keep the action small and measure it this week.`;
  const result = await deepseek([
    { role: 'system', content: `You are Axiora. Explain a business news item to one Sri Lankan shop. Be specific, practical and concise. Use only the shop data provided. Return strict JSON with keys: impact (string, 2-3 sentences), actions (array of 3 short strings), confidence (high|medium|low). Write the response in ${language === 'si' ? 'Sinhala' : language === 'ta' ? 'Tamil' : 'English'}.` },
    { role: 'user', content: `Shop: ${tenantName}. Category: ${category}. News: ${JSON.stringify(post)}. Shop snapshot: ${JSON.stringify(snapshot)}. Weather: ${JSON.stringify(weather.current)}.` },
  ]);
  if (result) {
    try { return JSON.parse(result.content); } catch {}
  }
  return { impact: fallback, actions: ['Review exposed costs and stock.', 'Decide one price or order change.', 'Measure the impact this week.'], confidence: 'medium' };
}

export function estimateBriefCost(tokens: number) {
  // planning rate: ~USD 0.30/M input, USD 1.20/M output, blended; FX 330
  return Math.round(tokens / 1_000_000 * 1.5 * 330 * 100) / 100;
}
