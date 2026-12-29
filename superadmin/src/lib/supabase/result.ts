/** Small helpers to read Supabase answers the same way everywhere. Server-only. */

/** The parts of a Supabase answer we use. */
interface Answer {
  data: unknown;
  error: { message: string; code?: string } | null;
}
/** The data type of a successful answer. */
type DataOf<A extends Answer> = Extract<A, { error: null }>["data"];

/** Returns the data, or throws with the function's name (the page then shows the error screen). */
export function must<A extends Answer>(what: string, answer: A): DataOf<A> {
  if (answer.error) throw new Error(`${what}: ${answer.error.code ?? ""} ${answer.error.message}`);
  return answer.data as DataOf<A>;
}

/**
 * For database functions that refuse with a known word (`raise exception 'mentor_full'`):
 * returns that word when it is in `known`, null when all went well, and throws for anything else.
 */
export function refusal<K extends string>(what: string, answer: Answer, known: readonly K[]): K | null {
  if (!answer.error) return null;
  const word = known.find((k) => answer.error?.message === k);
  if (word) return word;
  throw new Error(`${what}: ${answer.error.code ?? ""} ${answer.error.message}`);
}

/** Database time (text) to milliseconds. */
export function toMs(value: string): number {
  return new Date(value).getTime();
}

/** Same, for a time that may be empty. */
export function toMsOrNull(value: string | null | undefined): number | null {
  return value ? new Date(value).getTime() : null;
}
