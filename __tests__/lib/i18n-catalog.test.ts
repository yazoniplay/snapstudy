import { CATALOGS } from "../../lib/i18n/translate";

const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort().join();

test.each(Object.entries(CATALOGS))("%s keeps every placeholder", (_language, catalog) => {
  const broken = Object.entries(catalog).filter(([english, translated]) => placeholders(english) !== placeholders(translated));
  expect(broken).toEqual([]);
});
