// Facts about the club shown on the public pages (Home, About us, Contact us).
// Change them here. All the sentences around them are in src/locales/en.json and fi.json under "public".

export const CLUB = {
  founded: 2022,
  street: 'Kenttätie 4',
  city: '00510 Helsinki',
  email: 'info@sportsclub.fi',
  phone: '+358 40 123 4567',
};

// What the club teaches. The names shown on the site are in the language files under "public.disciplines".
export const DISCIPLINES = ['longsword', 'sidesword', 'rapier', 'saber', 'messer', 'gekiken', 'wrestling'];

export const initials = (name) => name.split(' ').map((part) => part[0]).join('');
