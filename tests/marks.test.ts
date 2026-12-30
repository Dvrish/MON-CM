import { expect, test } from "vitest";
import { marks, numbers } from "../src/lib/marks";

test("le surlignage ne change jamais le texte", () => {
  const t = "En mars, 180 couverts servis à l'heure.";
  const m = marks(t, ["180 couverts", "couverts servis", "absent du texte", "", "En"]);
  expect(m.map((x) => x.text).join("")).toBe(t);
  expect(m.filter((x) => x.on).map((x) => x.text)).toEqual(["En", "180 couverts servis"]);
  expect(marks(t, undefined)).toEqual([{ text: t, on: false }]);
  expect(marks("", ["x"])).toEqual([]);
});
test("sans IA, les nombres sont repérés avec leur mot", () => {
  expect(numbers("À 9 h, 180 couverts, 48 % de reste")).toEqual(["9 h", "180 couverts", "48 %"]);
  expect(numbers("rien")).toEqual([]);
});
