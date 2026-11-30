import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { extractJson } from "../_shared/extract-json.ts";

Deno.test("extractJson preserves escaped quotes and braces inside strings", () => {
  assertEquals(extractJson(String.raw`{"summary":"He wrote \"}\" ok"}`), String.raw`{"summary":"He wrote \"}\" ok"}`);
});

Deno.test("extractJson handles nested objects containing braces in strings", () => {
  const input = String.raw`{"outer":{"summary":"a } brace","nested":{"value":"{ still text"}},"ok":true}`;
  assertEquals(extractJson(input), input);
});

Deno.test("extractJson repairs a real trailing comma outside strings", () => {
  assertEquals(extractJson(`{"items":[1,2,],"summary":"value,}" ,}`), `{"items":[1,2],"summary":"value,}" }`);
});
