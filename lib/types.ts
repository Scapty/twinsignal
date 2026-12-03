export const SIGNS = ["Aries","Taurus","Gemini","Cancer","Leo","Virgo","Libra","Scorpio","Sagittarius","Capricorn","Aquarius","Pisces"] as const;
export const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"] as const;
export const LISTENS = ["Morning","Afternoon","Evening","Night"] as const;

/** What a Wrapped card says about someone's twin. */
export type TwinCard = {
  city: string; // as printed on the card, e.g. "Auckland, New Zealand"
  age: number;
  sign: string;
  listens: string | null;
  joinedMonth: number | null; // 1-12
  joinedYear: number | null;
  artists: string[]; // the artists that connect the two twins (optional)
};

/** What a person says about themselves. */
export type SelfInfo = {
  city: string; // "Paris, FR"
  lat: number;
  lon: number;
  age: number;
  sign: string;
  joinedMonth: number | null;
  joinedYear: number | null;
};

export type Signal = {
  id: string;
  token: string;
  email: string;
  created_at: string;
  twin_city: string;
  twin_lat: number | null;
  twin_lon: number | null;
  twin_cc: string | null; // country code, known even when the city name is not
  twin_age: number;
  twin_sign: string;
  twin_listens: string | null;
  twin_joined_month: number | null;
  twin_joined_year: number | null;
  artists: string[];
  shared_count: number | null; // "N of your top artists are the same"
  genre: string | null; // shared top genre
  instagram: string | null; // handle without the @, shown to the twin once both have confirmed
  note: string | null; // shown to the twin once both have confirmed
  listed: boolean; // twin description visible on the public wall
  self_city: string;
  self_lat: number;
  self_lon: number;
  self_age: number;
  self_sign: string;
  self_joined_month: number | null;
  self_joined_year: number | null;
};

export type Match = {
  id: string;
  a_id: string;
  b_id: string;
  score: number;
  a_confirmed: boolean;
  b_confirmed: boolean;
  created_at: string;
};
