// The shop starts empty. This file only defines the trade vocabulary used to
// label the first screen; it does not seed products, customers or suppliers.
export const VERTICALS = [
  { value: 'grocery', label: 'Grocery & convenience' },
  { value: 'restaurant', label: 'Restaurant & café' },
  { value: 'pharmacy', label: 'Pharmacy' },
  { value: 'bookshop', label: 'Bookshop & stationery' },
  { value: 'hardware', label: 'Hardware & building' },
  { value: 'hotel', label: 'Hotel & guesthouse' },
  { value: 'agriculture', label: 'Agriculture & agro-inputs' },
  { value: 'produce', label: 'Vegetable & fruit' },
  { value: 'juice_bar', label: 'Juice bar' },
  { value: 'boutique', label: 'Boutique & apparel' },
  { value: 'electronics', label: 'Electronics & phone shop' },
  { value: 'salon', label: 'Salon & services' },
];

export function verticalLabel(value: string) {
  return VERTICALS.find((v) => v.value === value)?.label || 'Shop';
}

export const DISTRICTS = [
  'Colombo','Gampaha','Kalutara','Kandy','Matale','Nuwara Eliya','Galle','Matara','Hambantota',
  'Jaffna','Kilinochchi','Mannar','Vavuniya','Mullaitivu','Batticaloa','Ampara','Trincomalee',
  'Kurunegala','Puttalam','Anuradhapura','Polonnaruwa','Badulla','Monaragala','Ratnapura','Kegalle',
];

const CATEGORY_MAP: Record<string, string[]> = {
  grocery: ['Groceries','Fresh produce','Dairy','Bakery','Beverages','Snacks','Household','Personal care','Other'],
  restaurant: ['Mains','Short eats','Drinks','Dessert','Sides','Other'],
  pharmacy: ['Medicine','Wellness','First aid','Hygiene','Devices','Other'],
  bookshop: ['School','Stationery','Office','Gift','Other'],
  hardware: ['Building','Paint','Plumbing','Electrical','Fasteners','Tools','Other'],
  hotel: ['Rooms','Food & beverage','Transport','Services','Other'],
  agriculture: ['Seed','Fertiliser','Crop care','Equipment','Packaging','Other'],
  produce: ['Vegetables','Fruit','Herbs','Other'],
  juice_bar: ['Juice','Bowls','Drinks','Dessert','Other'],
  boutique: ['Tops','Bottoms','Dresses','Traditional','Accessories','Other'],
  electronics: ['Accessories','Audio','Power','Storage','Devices','Other'],
  salon: ['Hair','Skin','Nails','Wellness','Packages','Other'],
};
export function categoryOptions(vertical: string) {
  return CATEGORY_MAP[vertical] || ['General','Food','Drinks','Household','Other'];
}

export function categoryOptionsFor(vertical: string, custom: string[] = []) {
  return Array.from(new Set([...custom, ...categoryOptions(vertical)]));
}
