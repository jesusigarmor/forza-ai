"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useTransition } from "react";

/**
 * Table state (filters, sort, page, selected row) lives in the URL: shareable links,
 * back button works, and the server renders the right page directly.
 */
export function useUrlState() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();

  const update = useCallback(
    (changes: Record<string, string | null | undefined>, options: { resetPage?: boolean } = {}) => {
      const next = new URLSearchParams(params.toString());
      for (const [key, value] of Object.entries(changes)) {
        if (value == null || value === "") next.delete(key);
        else next.set(key, value);
      }
      if (options.resetPage) next.delete("page");
      const query = next.toString();
      startTransition(() => router.replace(`${pathname}${query ? `?${query}` : ""}`, { scroll: false }));
    },
    [params, pathname, router],
  );

  return { params, update, pending };
}
