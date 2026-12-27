// Régions du monde pour ranger les regards dans la rosace.
// Découpage proche des régions géographiques de l'ONU (M49), regroupées en 9 pétales :
// https://unstats.un.org/unsd/methodology/m49/
// La France et les instances internationales sont au cœur de la rosace (index -1).
import type { Regard } from "./types";

export interface Region {
  nom: string;
  court: string;
  codes: string[];
}

export const REGIONS: Region[] = [
  { nom: "Europe du Nord et de l'Ouest", court: "Europe du Nord-Ouest", codes: ["GB", "IE", "DE", "NL", "BE", "LU", "CH", "AT", "LI", "MC", "SE", "NO", "FI", "DK", "IS", "EE", "LV", "LT"] },
  { nom: "Europe du Sud", court: "Europe du Sud", codes: ["IT", "ES", "PT", "GR", "HR", "MK", "SI", "RS", "BA", "ME", "AL", "MT", "SM", "VA", "AD"] },
  { nom: "Europe de l'Est, Russie et Asie centrale", court: "Europe de l'Est", codes: ["RU", "PL", "CZ", "SK", "HU", "RO", "BG", "UA", "BY", "MD", "AM", "AZ", "GE", "KZ", "UZ", "TJ", "KG", "TM"] },
  { nom: "Amérique du Nord", court: "Amérique du Nord", codes: ["US", "CA"] },
  { nom: "Amérique latine et Caraïbes", court: "Amérique latine", codes: ["MX", "GT", "HN", "SV", "NI", "CR", "PA", "CU", "HT", "DO", "JM", "TT", "CO", "VE", "EC", "PE", "BO", "BR", "PY", "UY", "AR", "CL"] },
  { nom: "Afrique subsaharienne", court: "Afrique subsaharienne", codes: ["SN", "CI", "ML", "BF", "NE", "GN", "GH", "TG", "BJ", "NG", "CM", "CD", "CG", "GA", "CF", "TD", "ET", "ER", "KE", "UG", "TZ", "RW", "BI", "SO", "DJ", "MG", "MU", "MZ", "ZW", "ZM", "AO", "NA", "BW", "ZA", "SZ", "LS", "MW", "SS", "SD", "GM", "SL", "LR", "MR", "CV"] },
  { nom: "Afrique du Nord et Moyen-Orient", court: "Maghreb, Moyen-Orient", codes: ["MA", "DZ", "TN", "LY", "EG", "IL", "PS", "LB", "SY", "JO", "IQ", "IR", "TR", "SA", "YE", "OM", "AE", "QA", "BH", "KW", "CY"] },
  { nom: "Asie de l'Est", court: "Asie de l'Est", codes: ["CN", "JP", "KR", "KP", "TW", "HK", "MO", "MN"] },
  { nom: "Asie du Sud, du Sud-Est et Océanie", court: "Asie du Sud, Océanie", codes: ["IN", "PK", "BD", "NP", "LK", "BT", "AF", "MM", "TH", "LA", "KH", "VN", "MY", "SG", "ID", "PH", "TL", "AU", "NZ", "WS", "FJ", "PG"] },
];

/** Regards sans code de pays (zones, peuples, instances) : rattachement explicite. */
const SANS_CODE: Record<string, number> = {
  "Monde arabe": 6,
  Maghreb: 6,
  "Al-Andalus (monde arabe)": 6,
  "Mésopotamie": 6,
  "Mésoamérique (Mayas)": 4,
  "Pays-Bas et Flandre belge": 0,
  "Portugal et Brésil": 1,
  "Royaume-Uni et États-Unis": 0,
  "États baltes et Pologne": 2,
  "Afrique (point de vue publié par Al Jazeera)": 5,
};

/** Index de la région d'un regard ; -1 pour le cœur (France, instances internationales, inconnu). */
export function regionDe(r: Regard): number {
  if (r.code === "FR") return -1;
  if (r.code) return REGIONS.findIndex((reg) => reg.codes.includes(r.code!));
  return SANS_CODE[r.pays] ?? -1;
}
