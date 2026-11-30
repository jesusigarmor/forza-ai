/** Link to a new coach chat that asks `question` straight away. */
export function askCoachHref(question: string) {
  return `/coach?q=${encodeURIComponent(question)}`;
}
