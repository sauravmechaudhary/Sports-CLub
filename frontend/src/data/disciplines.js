// Details for the "What we teach" pop-up, in English and Finnish.
// Keys match DISCIPLINES in clubInfo.js.

export const DISCIPLINE_INFO = {
  en: {
    longsword: {
      era: 'Late Middle Ages · 14th–16th century',
      weapon: 'Longsword (two-handed sword)',
      text: 'The longsword is a straight, double-edged sword used with both hands. We study the German and Italian traditions from surviving fencing manuscripts: how to stand, cut, thrust and control the opponent\'s blade.',
      train: ['Guards and stances', 'Cuts and thrusts', 'Footwork and distance', 'Binding and winding the blades'],
      sources: 'Johannes Liechtenauer tradition (14th c.), Fiore dei Liberi (c. 1400)',
    },
    sidesword: {
      era: 'Renaissance · 16th century',
      weapon: 'Side sword (one-handed), often with a buckler',
      text: 'The side sword is a one-handed sword from 16th century Italy. The Bolognese masters taught it alone or with a second item, such as a small round shield called a buckler, a dagger or a cloak.',
      train: ['Guards of the Bolognese school', 'Cuts, thrusts and parries', 'Sword and buckler', 'Footwork and timing'],
      sources: 'Antonio Manciolino (1531), Achille Marozzo (1536)',
    },
    rapier: {
      era: 'Late Renaissance · 16th–17th century',
      weapon: 'Rapier (long thrusting sword)',
      text: 'The rapier is a long, slender sword made mainly for thrusting. It was the sword of civilians and duels in 16th and 17th century Europe, and its fencing is all about measure, timing and controlling the opponent\'s blade.',
      train: ['Lines and guards', 'Measure (distance) and tempo (timing)', 'Thrusts, parries and counter-attacks', 'Rapier with dagger'],
      sources: 'Salvator Fabris (1606), Ridolfo Capoferro (1610)',
    },
    saber: {
      era: '18th–19th century',
      weapon: 'Military saber (curved, one-handed)',
      text: 'The saber is a curved, one-handed sword used by cavalry and infantry officers. Saber fencing is fast and direct, with strong cuts, quick parries and powerful footwork.',
      train: ['Cuts and moulinets', 'Parries and ripostes', 'Footwork and lunges', 'Thrusts with the point'],
      sources: 'Military saber manuals of the 18th–19th century',
    },
    messer: {
      era: 'Late Middle Ages · 15th–16th century',
      weapon: 'Messer (single-edged "knife" sword)',
      text: 'The messer, German for "knife", is a single-edged sword with a small side nail on the guard. It was a common weapon of ordinary people, and German masters wrote whole manuals about fighting with it.',
      train: ['Guards and strikes', 'Displacements (parries)', 'Grabs and disarms', 'Footwork and distance'],
      sources: 'Johannes Lecküchner (1478)',
    },
    gekiken: {
      era: 'Japan · 19th century',
      weapon: 'Shinai (bamboo sword) with armour (bōgu)',
      text: 'Gekiken is Japanese sword fencing with bamboo swords and protective armour, practised in the 19th century and a forerunner of modern kendo. The armour allows full-speed strikes in safe sparring.',
      train: ['Posture and footwork', 'Basic strikes: head, wrist and body', 'Distance and timing', 'Sparring in armour'],
      sources: 'Edo-period sword schools, e.g. Tennen Rishin-ryū',
    },
    wrestling: {
      era: 'Late Middle Ages · 15th–16th century',
      weapon: 'No weapon (unarmed), also against a dagger',
      text: 'Historical wrestling is the base of all medieval fighting arts. The masters taught throws, locks and holds that were also used in armoured and sword fighting.',
      train: ['Stance and balance', 'Grips and holds', 'Throws and takedowns', 'Safe falling'],
      sources: 'Hans Ott (15th c.), Fabian von Auerswald (1539)',
    },
  },

  fi: {
    longsword: {
      era: 'Myöhäiskeskiaika · 1300–1500-luku',
      weapon: 'Pitkämiekka (kaksikätinen miekka)',
      text: 'Pitkämiekka on suora, kaksiteräinen miekka, jota käytetään kahdella kädellä. Opiskelemme saksalaista ja italialaista perinnettä säilyneistä miekkailukäsikirjoituksista: miten seistään, lyödään, pistetään ja hallitaan vastustajan terää.',
      train: ['Asennot ja suojat', 'Lyönnit ja pistot', 'Jalkatyö ja etäisyys', 'Terien sidonta ja kierto'],
      sources: 'Johannes Liechtenauerin perinne (1300-l.), Fiore dei Liberi (n. 1400)',
    },
    sidesword: {
      era: 'Renessanssi · 1500-luku',
      weapon: 'Sivumiekka (yhden käden), usein pienen kilven kanssa',
      text: 'Sivumiekka on yhden käden miekka 1500-luvun Italiasta. Bolognalaiset mestarit opettivat sitä yksin tai toisen välineen kanssa, kuten pienen pyöreän kilven (buckler), tikarin tai viitan.',
      train: ['Bolognalaisen koulukunnan asennot', 'Lyönnit, pistot ja torjunnat', 'Miekka ja pieni kilpi', 'Jalkatyö ja ajoitus'],
      sources: 'Antonio Manciolino (1531), Achille Marozzo (1536)',
    },
    rapier: {
      era: 'Myöhäisrenessanssi · 1500–1600-luku',
      weapon: 'Rapiiri (pitkä pistomiekka)',
      text: 'Rapiiri on pitkä ja kapea miekka, joka on tehty pääasiassa pistämiseen. Se oli siviilien ja kaksintaistelujen miekka 1500- ja 1600-luvun Euroopassa, ja sen miekkailussa tärkeintä on etäisyys, ajoitus ja vastustajan terän hallinta.',
      train: ['Linjat ja asennot', 'Etäisyys ja tempo (ajoitus)', 'Pistot, torjunnat ja vastahyökkäykset', 'Rapiiri ja tikari'],
      sources: 'Salvator Fabris (1606), Ridolfo Capoferro (1610)',
    },
    saber: {
      era: '1700–1800-luku',
      weapon: 'Sotilassapeli (käyrä, yhden käden)',
      text: 'Sapeli on käyrä, yhden käden miekka, jota ratsuväen ja jalkaväen upseerit käyttivät. Sapelimiekkailu on nopeaa ja suoraa: voimakkaita lyöntejä, nopeita torjuntoja ja vahvaa jalkatyötä.',
      train: ['Lyönnit ja moulinetit', 'Torjunnat ja vastaiskut', 'Jalkatyö ja syöksyt', 'Pistot kärjellä'],
      sources: '1700–1800-luvun sotilassapelin oppaat',
    },
    messer: {
      era: 'Myöhäiskeskiaika · 1400–1500-luku',
      weapon: 'Messer (yksiteräinen "veitsimiekka")',
      text: 'Messer, saksaksi "veitsi", on yksiteräinen miekka, jonka kahvassa on pieni sivunaula. Se oli tavallisten ihmisten yleinen ase, ja saksalaiset mestarit kirjoittivat sen käytöstä kokonaisia oppaita.',
      train: ['Asennot ja iskut', 'Torjunnat', 'Otteet ja aseista riisunta', 'Jalkatyö ja etäisyys'],
      sources: 'Johannes Lecküchner (1478)',
    },
    gekiken: {
      era: 'Japani · 1800-luku',
      weapon: 'Shinai (bambumiekka) ja suojavarustus (bōgu)',
      text: 'Gekiken on japanilaista miekkailua bambumiekoilla ja suojavarusteilla. Sitä harjoitettiin 1800-luvulla, ja se on nykyisen kendon edeltäjä. Varusteiden ansiosta iskut voi tehdä täydellä nopeudella turvallisessa ottelussa.',
      train: ['Ryhti ja jalkatyö', 'Perusiskut: pää, ranne ja vartalo', 'Etäisyys ja ajoitus', 'Ottelu suojavarusteissa'],
      sources: 'Edo-kauden miekkakoulut, esim. Tennen Rishin-ryū',
    },
    wrestling: {
      era: 'Myöhäiskeskiaika · 1400–1500-luku',
      weapon: 'Ei asetta (aseeton), myös tikaria vastaan',
      text: 'Historiallinen paini on kaikkien keskiajan kamppailutaitojen perusta. Mestarit opettivat heittoja, lukkoja ja otteita, joita käytettiin myös haarniska- ja miekkataistelussa.',
      train: ['Asento ja tasapaino', 'Otteet', 'Heitot ja kaadot', 'Turvallinen kaatuminen'],
      sources: 'Hans Ott (1400-l.), Fabian von Auerswald (1539)',
    },
  },
};

// Small labels used in the pop-up
export const POPUP_LABELS = {
  en: { era: 'Period', weapon: 'Weapon', train: 'In training', sources: 'Based on', prev: 'Previous', next: 'Next', close: 'Close', more: 'Read more' },
  fi: { era: 'Aikakausi', weapon: 'Ase', train: 'Harjoituksissa', sources: 'Perustuu', prev: 'Edellinen', next: 'Seuraava', close: 'Sulje', more: 'Lue lisää' },
};