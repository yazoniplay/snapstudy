import {
  assertEquals,
  assertThrows,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import { serializeStudyResponse } from "./study-response.ts";

Deno.test("serializes the lesson and completes the quota reservation afterward", () => {
  let reservationCompleted = false;

  const body = serializeStudyResponse(
    { topic: "Cells", partial: true },
    { remaining: 4 },
    () => {
      reservationCompleted = true;
    },
  );

  assertEquals(JSON.parse(body), {
    topic: "Cells",
    partial: true,
    usage: { remaining: 4 },
  });
  assertEquals(reservationCompleted, true);
});

Deno.test("does not complete the quota reservation when serialization fails", () => {
  const circular: { self?: unknown } = {};
  circular.self = circular;
  let reservationCompleted = false;

  assertThrows(
    () => serializeStudyResponse(circular, null, () => {
      reservationCompleted = true;
    }),
    TypeError,
  );

  assertEquals(reservationCompleted, false);
});
