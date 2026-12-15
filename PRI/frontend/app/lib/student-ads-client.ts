// PLACEHOLDER

export type StudentAd = {
  id: string;
  userId: string;
  firstName: string;
  lastName: string;
  about: string;
  skills: string;
  interests: string;
};

export type StudentAdFilters = {
  search: string;
  skill: string;
};

export type StudentAdInput = {
  about: string;
  skills: string;
  interests: string;
};

export type StudentAdAuthor = {
  id: string;
  firstName: string;
  lastName: string;
};

const sampleAds: StudentAd[] = [
  {
    id: "sample-1",
    userId: "sample-1",
    firstName: "Anna",
    lastName: "Przykładowa",
    about:
      "Szukam zespołu do projektu z aplikacją webową. Mam doświadczenie w pracy w małych grupach.",
    skills: "React, TypeScript, Figma",
    interests: "interfejsy użytkownika, dostępność",
  },
  {
    id: "sample-2",
    userId: "sample-2",
    firstName: "Bartek",
    lastName: "Testowy",
    about:
      "Interesuje mnie część serwerowa i bazy danych. Chętnie dołączę do grupy, która ma już pomysł.",
    skills: "Node.js, PostgreSQL, Docker",
    interests: "bazy danych, automatyzacja",
  },
  {
    id: "sample-3",
    userId: "sample-3",
    firstName: "Celina",
    lastName: "Wzorcowa",
    about:
      "Wolę pracować nad projektami z elementami uczenia maszynowego. Mogę prowadzić dokumentację.",
    skills: "Python, analiza danych",
    interests: "uczenie maszynowe, dokumentacja",
  },
  {
    id: "sample-4",
    userId: "sample-4",
    firstName: "Dawid",
    lastName: "Próbny",
    about: "Szukam grupy mobilnej. Piszę w Kotlinie i znam podstawy Fluttera.",
    skills: "Kotlin, Flutter",
    interests: "aplikacje mobilne",
  },
];

// Ogłoszenia opublikowane
let publishedAds: StudentAd[] = [];

export function fetchStudentAds(
  filters: StudentAdFilters,
): Promise<StudentAd[]> {
  const search = filters.search.trim().toLowerCase();
  const skill = filters.skill.trim().toLowerCase();

  return Promise.resolve(
    [...publishedAds, ...sampleAds].filter((ad) => {
      const text =
        `${ad.firstName} ${ad.lastName} ${ad.about} ${ad.interests}`.toLowerCase();

      return text.includes(search) && ad.skills.toLowerCase().includes(skill);
    }),
  );
}

// jeden student jedno ogłoszenie
export function publishStudentAd(
  author: StudentAdAuthor,
  input: StudentAdInput,
): Promise<StudentAd> {
  const ad: StudentAd = {
    id: `own-${author.id}`,
    userId: author.id,
    firstName: author.firstName,
    lastName: author.lastName,
    ...input,
  };

  publishedAds = [ad, ...publishedAds.filter((item) => item.userId !== author.id)];

  return Promise.resolve(ad);
}

export function withdrawStudentAd(userId: string): Promise<void> {
  publishedAds = publishedAds.filter((ad) => ad.userId !== userId);

  return Promise.resolve();
}