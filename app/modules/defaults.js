// @flow

export const categoriesById: { [key: string]: string } = {
  '1': 'Courses',
  '2': 'École',
  '3': 'Loisirs',
  '4': 'Ustensiles',
  '5': 'Enfants',
  '6': 'Voyage',
  '7': 'Trajets',
  '8': 'Assurance',
  '9': 'Vêtements',
  '10': 'Voiture',
  '11': 'Impôts',
  '12': 'Santé',
  '13': 'Logement',
  '14': 'Beauté',
  '15': 'Revenus',
  '16': 'Divers',
  '17': 'Cadeaux',
};

export const inflowCategories: Array<string> = ['15'];

const currentMonth = new Date().toISOString().slice(0, 7);

export const defaultTransactions = [
  {
    id: 1,
    description: "Courses du Trader Joe's",
    value: -423.34,
    categoryId: '1',
    date: `${currentMonth}-05`,
    frequency: 'specific',
  },
  {
    id: 2,
    description: 'Essence',
    value: -764.73,
    categoryId: '6',
    date: `${currentMonth}-06`,
    frequency: 'specific',
  },
  {
    id: 3,
    description: 'Vente eBay - guitare',
    value: 1102.0,
    categoryId: '15',
    date: `${currentMonth}-07`,
    frequency: 'specific',
  },
  {
    id: 4,
    description: 'Lait et œufs pour la fête des voisins',
    value: -2300,
    categoryId: '3',
    date: `${currentMonth}-08`,
    frequency: 'specific',
  },
  {
    id: 5,
    description: 'Courses hebdomadaires habituelles',
    value: -1100,
    categoryId: '16',
    date: `${currentMonth}-09`,
    frequency: 'specific',
  },
  {
    id: 6,
    description: 'Salaire',
    value: 5700,
    categoryId: '15',
    date: `${currentMonth}-01`,
    frequency: 'fixed',
  },
  {
    id: 7,
    description: 'Loyer',
    value: -1200,
    categoryId: '13',
    date: `${currentMonth}-01`,
    frequency: 'fixed',
  },
];
