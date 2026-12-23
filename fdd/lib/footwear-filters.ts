import type { FootwearCategory } from './collection';
import type { Prisma } from './generated/prisma/client';

// The CJ feed splits sneakers across several departments, including Flats.
const sneakerNames = [
  'sneaker', 'trainers', 'tennis shoe', 'running shoe', 'basketball shoe',
  'jogging shoe', 'skateboard shoe', 'skateboarding shoe',
];

const sneakerFilter: Prisma.ProductWhereInput = {
  stock: { gt: 0 },
  OR: [
    { category: { equals: 'Sneakers', mode: 'insensitive' } },
    {
      OR: sneakerNames.map(contains => ({ name: { contains, mode: 'insensitive' } })),
      NOT: ['boot', 'sandal', 'slipper', 'safety shoe', 'shoe cover', 'shoe bag', 'shoe cleaner', 'insole'].map(
        contains => ({ name: { contains, mode: 'insensitive' } }),
      ),
    },
  ],
};

// Some boots are listed as hiking or children's shoes. Exclude accessories
// and non-human footwear that also mention boots in their titles.
const bootFilter: Prisma.ProductWhereInput = {
  stock: { gt: 0 },
  OR: [
    { category: { in: ['Boots', 'Man Boots', 'Woman Boots'], mode: 'insensitive' } },
    {
      name: { contains: 'boot', mode: 'insensitive' },
      OR: [
        { category: { contains: 'shoe', mode: 'insensitive' } },
        { category: { in: ['Flats', "Baby's First Walkers"], mode: 'insensitive' } },
      ],
    },
  ],
  NOT: ['doll', 'dog ', 'pet ', 'bootcut', 'boot socks', 'boot cover', 'shoelace', 'foot warmer'].map(
    contains => ({ name: { contains, mode: 'insensitive' } }),
  ),
};

// Dress shoes also appear under flats, casual shoes and children's footwear.
const dressShoeFilter: Prisma.ProductWhereInput = {
  stock: { gt: 0 },
  OR: [
    { category: { in: ['Dress Shoes', 'Formal Shoes', 'Pumps'], mode: 'insensitive' } },
    {
      category: { in: ['Flats', 'Casual Shoes', 'Vulcanize Shoe', 'Vulcanize Shoes',
        'Boys Shoes', 'Girls Shoes', "Children's Shoes", "Baby's First Walkers"], mode: 'insensitive' },
      OR: ['dress shoe', 'formal shoe', 'business', 'brogue', 'derby', 'oxford shoe',
        'loafer', 'mary jane', 'stiletto', 'pointed toe', 'pointed-toe', 'ballet flat',
        'wedding shoe', 'princess shoe'].map(contains => ({ name: { contains, mode: 'insensitive' } })),
    },
    {
      gender: 'Kids',
      category: { in: ['Boys Shoes', 'Girls Shoes', "Children's Shoes", "Baby's First Walkers"] },
      OR: ['leather shoes', 'british style', 'lace bow'].map(contains => ({ name: { contains, mode: 'insensitive' } })),
    },
  ],
  NOT: ['boot', 'sneaker', 'sandal', 'slipper', 'sport', 'running', 'shoe laces',
    'shoelace', 'insole', 'doll', 'dance', 'daddy shoes'].map(
    contains => ({ name: { contains, mode: 'insensitive' } }),
  ),
};

export const footwearFilters: Record<FootwearCategory, Prisma.ProductWhereInput> = {
  Sneakers: sneakerFilter,
  Boots: bootFilter,
  'Dress Shoes': dressShoeFilter,
};
