// "Choose your membership" on the Home page: 4 plan cards.
// Clicking a card only marks it as selected. It does not open any other page.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PLANS, MEMBERSHIP_TEXT } from '../../data/membership.js';

// Put a number into a text, e.g. 'Save {{n}} €' -> 'Save 10 €'
const fill = (text, n) => text.replace('{{n}}', n);

export default function MembershipPlans() {
  const { i18n } = useTranslation();
  const lang = i18n.language?.startsWith('fi') ? 'fi' : 'en';
  const T = MEMBERSHIP_TEXT[lang];
  const [selected, setSelected] = useState(null); // key of the chosen plan

  // Price per month with 2 decimals (Finnish uses a comma)
  const monthly = (plan) => {
    const n = Math.round((plan.price / plan.months) * 100) / 100;
    return lang === 'fi' ? String(n).replace('.', ',') : String(n);
  };

  return (
    <section className="pb-16 sm:pb-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mb-8 flex max-w-2xl flex-col gap-2">
          <span className="kicker">{T.kicker}</span>
          <h2 className="font-serif text-3xl font-semibold sm:text-4xl">{T.title}</h2>
          <p className="text-lg leading-relaxed text-gray-500">{T.lead}</p>
        </div>

        <div className="grid gap-5 pt-3 sm:grid-cols-2 lg:grid-cols-4">
          {PLANS.map((plan) => {
            const isSelected = selected === plan.key;
            const features = [T.trainings, T.equipment];
            if (plan.save) features.push(fill(T.save, plan.save));
            if (plan.shirt) features.push(T.shirt);

            return (
              <button
                key={plan.key}
                type="button"
                onClick={() => setSelected(plan.key)}
                aria-pressed={isSelected}
                className={`relative flex flex-col rounded-2xl border bg-white p-6 text-left transition duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-pitch-500 ${
                  isSelected
                    ? '-translate-y-1 border-2 border-brand shadow-xl'
                    : 'border-line hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-md'
                }`}
              >
                {/* Label on top of the card */}
                {plan.badge && (
                  <span
                    className={`absolute -top-3 left-6 rounded-full px-3 py-0.5 text-xs font-bold ${
                      plan.badge === 'best' ? 'bg-pitch-500 text-ink' : 'bg-brand text-white'
                    }`}
                  >
                    {T[plan.badge]}
                  </span>
                )}

                {/* Round tick in the corner */}
                <span
                  className={`absolute right-5 top-5 grid h-6 w-6 place-items-center rounded-full border-2 text-xs font-bold text-white ${
                    isSelected ? 'border-brand bg-brand' : 'border-gray-300'
                  }`}
                >
                  {isSelected && '✓'}
                </span>

                <span className="text-lg font-bold">{T.names[plan.key]}</span>

                <span className="mt-3 flex items-baseline gap-1.5">
                  <b className="font-serif text-5xl leading-none">{plan.price}</b>
                  <span className="text-sm text-gray-500">{plan.months === 1 ? T.perMonth : T.total}</span>
                </span>

                <span className="mt-1.5 min-h-[20px] text-sm font-bold text-pitch-600">
                  {plan.months === 1 ? T.stopAnyTime : fill(T.approx, monthly(plan))}
                </span>

                <ul className="my-5 flex flex-1 flex-col gap-2 text-[15px] text-gray-600">
                  {features.map((f) => (
                    <li key={f} className="flex gap-2">
                      <span className="font-bold text-pitch-500">✓</span>
                      {f}
                    </li>
                  ))}
                </ul>

                <span
                  className={`rounded-full border py-2.5 text-center font-bold ${
                    isSelected ? 'border-brand bg-brand text-white' : 'border-gray-300 text-ink'
                  }`}
                >
                  {isSelected ? T.selected : T.choose}
                </span>
              </button>
            );
          })}
        </div>

        <p className="mt-5 text-sm text-gray-400">{T.note}</p>
      </div>
    </section>
  );
}
