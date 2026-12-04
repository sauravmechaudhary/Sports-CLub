// Membership plans shown on the Home page.
// Prices are examples for the prototype. Change them here.
export const PLANS = [
  { key: 'monthly', price: 45, months: 1, badge: null },
  { key: 'm3', price: 125, months: 3, badge: null, save: 10 },
  { key: 'm6', price: 235, months: 6, badge: 'popular', save: 35 },
  { key: 'year', price: 420, months: 12, badge: 'best', save: 120, shirt: true },
];

// Texts in English and Finnish
export const MEMBERSHIP_TEXT = {
  en: {
    kicker: 'Membership',
    title: 'Choose your membership',
    lead: 'One price for all trainings at your level. The longer you join, the less you pay per month.',
    names: { monthly: 'Monthly', m3: '3 months', m6: '6 months', year: '1 year' },
    perMonth: '€ / month',
    total: '€ total',
    approx: '≈ {{n}} € / month',
    stopAnyTime: 'Stop any time',
    trainings: 'All trainings for your level',
    equipment: 'Club equipment to borrow',
    save: 'Save {{n}} €',
    shirt: 'Club T-shirt included',
    popular: 'Most popular',
    best: 'Best value',
    choose: 'Choose',
    selected: 'Selected',
    note: 'Prices are examples. Payment is not part of this prototype.',
  },
  fi: {
    kicker: 'Jäsenyys',
    title: 'Valitse jäsenyytesi',
    lead: 'Yksi hinta kaikkiin oman tasosi treeneihin. Mitä pidempään liityt, sitä vähemmän maksat kuukaudessa.',
    names: { monthly: 'Kuukausi', m3: '3 kuukautta', m6: '6 kuukautta', year: '1 vuosi' },
    perMonth: '€ / kk',
    total: '€ yhteensä',
    approx: '≈ {{n}} € / kk',
    stopAnyTime: 'Lopeta milloin vain',
    trainings: 'Kaikki oman tasosi treenit',
    equipment: 'Seuran välineet lainaan',
    save: 'Säästä {{n}} €',
    shirt: 'Seuran T-paita mukana',
    popular: 'Suosituin',
    best: 'Edullisin',
    choose: 'Valitse',
    selected: 'Valittu',
    note: 'Hinnat ovat esimerkkejä. Maksaminen ei kuulu tähän prototyyppiin.',
  },
};
