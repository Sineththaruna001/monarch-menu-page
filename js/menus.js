/*
 * Monarch Imperial – menu catalogue.
 *
 * This is the only file you need to edit to change the menus shown on the page.
 *   slug        – short web-safe id, used in the page address (#menu/<slug>). Lowercase, hyphens only.
 *   name        – name shown on the card and in the viewer.
 *   kind        – 'Restaurant' or 'Collection' (beverages, desserts, cakes…).
 *   cuisine     – short label shown above the name.
 *   description – one or two sentences for the card.
 *   pdf         – path of the PDF inside the /menus folder.
 *   cover       – small cover image shown on the card (page 1 of the PDF).
 *   pages, sizeMB – shown on the card so guests know what they are opening.
 *
 * Only PDFs listed here can be opened by the page; nothing is loaded from the address bar or from uploads.
 */
window.MONARCH_MENUS = Object.freeze([
  {
    slug: 'island-spice',
    name: 'Island Spice',
    kind: 'Restaurant',
    cuisine: 'Sri Lankan',
    description: 'Ceylonese flavours: traditional Sri Lankan starters, curries, seafood, hoppers and kottu.',
    pdf: 'menus/island-spice.pdf',
    cover: 'images/covers/island-spice.jpg',
    pages: 12,
    sizeMB: 8.8
  },
  {
    slug: 'imperial-palace',
    name: 'Imperial Palace',
    kind: 'Restaurant',
    cuisine: 'Chinese',
    description: 'Authentic Chinese cuisine, from appetiser platters and spring rolls to classic mains.',
    pdf: 'menus/imperial-palace.pdf',
    cover: 'images/covers/imperial-palace.jpg',
    pages: 23,
    sizeMB: 1.7
  },
  {
    slug: 'lanna-thai',
    name: 'Lanna Thai',
    kind: 'Restaurant',
    cuisine: 'Thai',
    description: 'Authentic Thai dishes with fragrant herbs and the bold, balanced flavours of Thailand.',
    pdf: 'menus/lanna-thai.pdf',
    cover: 'images/covers/lanna-thai.jpg',
    pages: 20,
    sizeMB: 3.3
  },
  {
    slug: 'tarka',
    name: 'Tarka',
    kind: 'Restaurant',
    cuisine: 'North Indian',
    description: 'North Indian cuisine full of aromatic spices and much-loved classics.',
    pdf: 'menus/tarka.pdf',
    cover: 'images/covers/tarka.jpg',
    pages: 12,
    sizeMB: 2.2
  },
  {
    slug: 'kamakura',
    name: 'Kamakura',
    kind: 'Restaurant',
    cuisine: 'Japanese',
    description: 'Authentic Japanese dishes, from refreshing starters to signature mains.',
    pdf: 'menus/kamakura.pdf',
    cover: 'images/covers/kamakura.jpg',
    pages: 34,
    sizeMB: 17.4
  },
  {
    slug: 'capital-tavern',
    name: 'Capital Tavern',
    kind: 'Restaurant',
    cuisine: 'International',
    description: 'Tapas, salads, soups, sandwiches and wraps, hearty mains, pasta and sharing platters.',
    pdf: 'menus/capital-tavern.pdf',
    cover: 'images/covers/capital-tavern.jpg',
    pages: 1,
    sizeMB: 1.9
  },
  {
    slug: 'beverage',
    name: 'The Beverage Collection',
    kind: 'Collection',
    cuisine: 'Beverages',
    description: 'Signature cocktails and the full Monarch Imperial beverage collection.',
    pdf: 'menus/beverage.pdf',
    cover: 'images/covers/beverage.jpg',
    pages: 22,
    sizeMB: 0.2
  },
  {
    slug: 'dessert-menu',
    name: 'Dessert Selection',
    kind: 'Collection',
    cuisine: 'Desserts',
    description: "A sweet selection of desserts, including the chef's special Imperial biscuit pudding.",
    pdf: 'menus/dessert-menu.pdf',
    cover: 'images/covers/dessert-menu.jpg',
    pages: 14,
    sizeMB: 6.3
  },
  {
    slug: 'cake-menu',
    name: 'Cake Menu',
    kind: 'Collection',
    cuisine: 'Celebration Cakes',
    description: 'Whole cakes for every celebration, from caramel and ribbon cake to black forest.',
    pdf: 'menus/cake-menu.pdf',
    cover: 'images/covers/cake-menu.jpg',
    pages: 6,
    sizeMB: 3.2
  }
]);
