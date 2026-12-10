// Shared site navigation sections (Shop / Sell / About / Help).
// Plain data module (NOT a client component) so both the client Header and
// the server Footer can import it. Every link goes to a real CreateNest page.
export const MENU_SECTIONS: { title: string; links: [string, string][] }[] = [
  { title: 'Shop', links: [['/marketplace', 'Marketplace'], ['/explore', 'Explore'], ['/categories', 'Categories'], ['/wishlist', 'Favourites']] },
  { title: 'Sell', links: [['/sell', 'Sell on CreateNest'], ['/seller', 'Seller dashboard'], ['/faq', 'Selling FAQ']] },
  { title: 'About', links: [['/about', 'About CreateNest'], ['/contact', 'Contact'], ['/terms', 'Terms'], ['/privacy', 'Privacy']] },
  { title: 'Help', links: [['/faq', 'FAQ'], ['/tracking', 'Track shipment'], ['/shipping', 'Shipping policy'], ['/refund', 'Refund policy'], ['/contact', 'Contact us']] },
];
