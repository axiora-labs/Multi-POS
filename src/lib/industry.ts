export type ModuleKey = 'catalog' | 'suppliers' | 'purchases' | 'team' | 'credit' | 'money' | 'ai' | 'news' | 'appointments' | 'tables' | 'batches';

export const MODULE_KEYS: ModuleKey[] = ['catalog', 'suppliers', 'purchases', 'team', 'credit', 'money', 'ai', 'news', 'appointments', 'tables', 'batches'];

export interface BusinessSettings {
  modules: Record<ModuleKey, boolean>;
  catalog_label: string;
  catalog_singular: string;
  unit_options: string[];
  custom_categories: string[];
  item_types: string[];
}

export interface IndustryPreset {
  value: string;
  label: string;
  catalogLabel: string;
  catalogSingular: string;
  firstItemTitle: string;
  firstItemHint: string;
  defaultKind: 'product' | 'service' | 'package';
  trackStock: boolean;
  units: string[];
  modules: Record<ModuleKey, boolean>;
}

const ALL_MODULES: Record<ModuleKey, boolean> = { catalog: true, suppliers: true, purchases: true, team: true, credit: true, money: true, ai: true, news: true, appointments: false, tables: false, batches: false };

export const INDUSTRY_PRESETS: Record<string, IndustryPreset> = {
  grocery: {
    value: 'grocery', label: 'Grocery & convenience', catalogLabel: 'Inventory', catalogSingular: 'Product',
    firstItemTitle: 'Add your first product', firstItemHint: 'Name, price and how many you have.', defaultKind: 'product', trackStock: true,
    units: ['pcs', 'kg', 'g', 'pack', 'bag', 'bottle', 'loaf', 'litre', 'box', 'dozen'], modules: { ...ALL_MODULES, batches: true },
  },
  restaurant: {
    value: 'restaurant', label: 'Restaurant & café', catalogLabel: 'Menu', catalogSingular: 'Menu item',
    firstItemTitle: 'Add your first menu item', firstItemHint: 'A dish, drink or set menu. Stock is optional.', defaultKind: 'product', trackStock: false,
    units: ['plate', 'bowl', 'portion', 'pcs', 'glass', 'bottle', 'cup'], modules: { ...ALL_MODULES, tables: true },
  },
  pharmacy: {
    value: 'pharmacy', label: 'Pharmacy', catalogLabel: 'Inventory', catalogSingular: 'Medicine',
    firstItemTitle: 'Add your first medicine', firstItemHint: 'Name, batch details can be added later.', defaultKind: 'product', trackStock: true,
    units: ['strip', 'bottle', 'box', 'pcs', 'tube', 'sachet'], modules: { ...ALL_MODULES, batches: true },
  },
  bookshop: {
    value: 'bookshop', label: 'Bookshop & stationery', catalogLabel: 'Books & stationery', catalogSingular: 'Item',
    firstItemTitle: 'Add your first book or item', firstItemHint: 'Name, price and stock.', defaultKind: 'product', trackStock: true,
    units: ['pcs', 'pack', 'dozen', 'box'], modules: { ...ALL_MODULES },
  },
  hardware: {
    value: 'hardware', label: 'Hardware & building', catalogLabel: 'Inventory', catalogSingular: 'Item',
    firstItemTitle: 'Add your first hardware item', firstItemHint: 'Name, unit, price and stock.', defaultKind: 'product', trackStock: true,
    units: ['pcs', 'kg', 'metre', 'foot', 'bag', 'box', 'litre', 'roll'], modules: { ...ALL_MODULES },
  },
  hotel: {
    value: 'hotel', label: 'Hotel & guesthouse', catalogLabel: 'Rooms & packages', catalogSingular: 'Room or package',
    firstItemTitle: 'Add your first room or package', firstItemHint: 'Room, nightly rate and what is included.', defaultKind: 'service', trackStock: false,
    units: ['night', 'room', 'package', 'guest'], modules: { ...ALL_MODULES, suppliers: false, purchases: false, appointments: true },
  },
  agriculture: {
    value: 'agriculture', label: 'Agriculture & agro-inputs', catalogLabel: 'Agro-inputs', catalogSingular: 'Item',
    firstItemTitle: 'Add your first agro-input', firstItemHint: 'Seed, fertiliser or equipment.', defaultKind: 'product', trackStock: true,
    units: ['kg', 'bag', 'bottle', 'pack', 'litre', 'pcs'], modules: { ...ALL_MODULES, batches: true },
  },
  produce: {
    value: 'produce', label: 'Vegetable & fruit', catalogLabel: 'Produce', catalogSingular: 'Produce item',
    firstItemTitle: 'Add your first produce item', firstItemHint: 'Name, unit and today’s price.', defaultKind: 'product', trackStock: true,
    units: ['kg', 'g', 'bunch', 'bag', 'box', 'pcs'], modules: { ...ALL_MODULES, batches: true },
  },
  juice_bar: {
    value: 'juice_bar', label: 'Juice bar', catalogLabel: 'Menu', catalogSingular: 'Drink or bowl',
    firstItemTitle: 'Add your first drink', firstItemHint: 'A juice, bowl or combo.', defaultKind: 'product', trackStock: false,
    units: ['glass', 'bottle', 'bowl', 'pcs', 'cup'], modules: { ...ALL_MODULES, tables: true },
  },
  boutique: {
    value: 'boutique', label: 'Boutique & apparel', catalogLabel: 'Collection', catalogSingular: 'Item',
    firstItemTitle: 'Add your first item', firstItemHint: 'Size, colour and price.', defaultKind: 'product', trackStock: true,
    units: ['pcs', 'set', 'pack', 'dozen'], modules: { ...ALL_MODULES },
  },
  electronics: {
    value: 'electronics', label: 'Electronics & phone shop', catalogLabel: 'Inventory', catalogSingular: 'Device or accessory',
    firstItemTitle: 'Add your first device', firstItemHint: 'Model, price, warranty and stock.', defaultKind: 'product', trackStock: true,
    units: ['pcs', 'box', 'set'], modules: { ...ALL_MODULES, appointments: true },
  },
  salon: {
    value: 'salon', label: 'Salon & services', catalogLabel: 'Services & packages', catalogSingular: 'Service or package',
    firstItemTitle: 'Add your first service or package', firstItemHint: 'A haircut, treatment or bundled package.', defaultKind: 'service', trackStock: false,
    units: ['session', 'package', 'pcs'], modules: { ...ALL_MODULES, suppliers: false, purchases: false, appointments: true },
  },
};

export function industryPreset(category: string): IndustryPreset {
  return INDUSTRY_PRESETS[category] || INDUSTRY_PRESETS.grocery;
}

export function defaultSettings(category: string): BusinessSettings {
  const p = industryPreset(category);
  return {
    modules: { ...p.modules },
    catalog_label: p.catalogLabel,
    catalog_singular: p.catalogSingular,
    unit_options: [...p.units],
    custom_categories: [],
    item_types: p.defaultKind === 'product' ? ['product', 'service', 'package'] : ['service', 'package', 'product'],
  };
}

export function mergeSettings(raw: unknown, category: string): BusinessSettings {
  const base = defaultSettings(category);
  const value = (raw && typeof raw === 'object' ? raw : {}) as Partial<BusinessSettings>;
  return {
    modules: { ...base.modules, ...(value.modules || {}) },
    catalog_label: value.catalog_label || base.catalog_label,
    catalog_singular: value.catalog_singular || base.catalog_singular,
    unit_options: Array.isArray(value.unit_options) && value.unit_options.length ? value.unit_options : base.unit_options,
    custom_categories: Array.isArray(value.custom_categories) ? value.custom_categories : [],
    item_types: Array.isArray(value.item_types) && value.item_types.length ? value.item_types : base.item_types,
  };
}

export function moduleOn(settings: BusinessSettings, key: ModuleKey) {
  return settings.modules?.[key] !== false;
}

export function kindLabel(kind: string) {
  return kind === 'service' ? 'Service' : kind === 'package' ? 'Package' : 'Product';
}
