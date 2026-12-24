/** "Egyesült Királyság" -> "egyesult-kiralysag": the country's address under /orszagok/. */
export const countrySlug = (name: string) =>
  name
    .toLocaleLowerCase("hu")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "-");

export const countryPath = (name: string) => `/orszagok/${countrySlug(name)}/`;
