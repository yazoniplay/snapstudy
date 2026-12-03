/**
 * Serializes a generated lesson before marking its quota reservation complete.
 * If serialization throws, the caller's reservation remains refundable.
 */
export function serializeStudyResponse<T extends object>(
  result: T,
  usage: unknown,
  onSerialized?: () => void,
): string {
  const serialized = JSON.stringify({ ...result, usage });
  if (typeof serialized !== "string") {
    throw new Error("Could not serialize the generated study response");
  }
  onSerialized?.();
  return serialized;
}
