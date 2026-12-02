// Password rules for "Create account". Change or add rules here, and add the text to
// "auth.rules" in src/locales/en.json and fi.json (same key as below).
export const PASSWORD_RULES = [
  { key: 'length', test: (pw) => pw.length >= 8 }, // at least 8 characters
  { key: 'case', test: (pw) => /\p{Ll}/u.test(pw) && /\p{Lu}/u.test(pw) }, // upper and lower case letters (also Ä, Ö, Å)
  { key: 'number', test: (pw) => /\d/.test(pw) }, // at least one number
  { key: 'special', test: (pw) => /[^\p{L}\p{N}]/u.test(pw) }, // one character that is not a letter or number, e.g. ! ? # @
];

// true when every rule is met
export const isStrongPassword = (pw) => PASSWORD_RULES.every((rule) => rule.test(pw));
