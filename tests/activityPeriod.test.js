import { expect, test } from "vitest";
import { readPeriod } from "../src/components/ActivityPeriod";

test("recognizes existing cross-year and compact activity periods", () => {
  expect(readPeriod("2026/09/15 - 2027/03/20")).toEqual(["2026/09/15", "2027/03/20"]);
  expect(readPeriod("2027/01/01~2027/02/11")).toEqual(["2027/01/01", "2027/02/11"]);
  expect(readPeriod("2028-3-1 至 2028-2-29")).toEqual(["2028/02/29", "2028/03/01"]);
});

test("avoids preselecting invalid dates or free-form activity periods", () => {
  expect(readPeriod("2027/02/29 - 2027/03/10")).toEqual([]);
  expect(readPeriod("即日起至 2027/02/05")).toEqual([]);
  expect(readPeriod("")).toEqual([]);
});
