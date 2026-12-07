import { test } from "node:test";
import assert from "node:assert/strict";
import { highlightParts, normalize, searchStops } from "./search.js";

const stops = ["Turing Terminal", "Ada Exchange", "Kernel Hub", "Hopper Hall", "Náměstí Míru"].map((name, id) => ({ id, name }));
const names = (q) => searchStops(stops, q).map((s) => s.name);

test("matches anywhere in the full name, ignoring case and diacritics", () => {
  assert.deepEqual(names("change"), ["Ada Exchange"]);
  assert.deepEqual(names("ADA"), ["Ada Exchange"]);
  assert.deepEqual(names("namesti miru"), ["Náměstí Míru"]);
  assert.equal(normalize("Náměstí"), "namesti");
});

test("all words must match, in any order", () => {
  assert.deepEqual(names("ex ada"), ["Ada Exchange"]);
  assert.deepEqual(names("ada hub"), []);
});

test("empty query returns everything in original order", () => {
  assert.equal(names("  ").length, stops.length);
});

test("prefix matches rank before matches inside words", () => {
  assert.deepEqual(names("h"), ["Hopper Hall", "Kernel Hub", "Ada Exchange"]);
});

test("highlight marks matched characters of the original name", () => {
  assert.deepEqual(highlightParts("Náměstí", "mest"), [
    { text: "Ná", match: false },
    { text: "měst", match: true },
    { text: "í", match: false },
  ]);
});
