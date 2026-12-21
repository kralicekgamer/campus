import { test } from "node:test";
import assert from "node:assert/strict";
import { sections, position } from "./travel.js";

test("vehicle follows bends and waits at repeated stops", () => {
  const paths = sections(
    {
      stops: [1, 2, 1],
      points: [
        [0, 0],
        [1, 0],
        [1, 3],
        [0, 0],
      ],
    },
    [
      { id: 1, x: 0, y: 0 },
      { id: 2, x: 1, y: 3 },
    ],
    { scale: 1, offset: { x: 0, y: 0 } },
  );
  const trip = {
    stops: [
      { arrival: 0, departure: 0 },
      { arrival: 4, departure: 6 },
      { arrival: 9, departure: 9 },
    ],
  };
  assert.deepEqual(position(trip, paths, 2), [1, 1, 90]);
  assert.deepEqual(position(trip, paths, 5).slice(0, 2), [1, 3]);
  assert.deepEqual(position(trip, paths, 9).slice(0, 2), [0, 0]);
  assert.equal(position(trip, [], 2), null);
});
