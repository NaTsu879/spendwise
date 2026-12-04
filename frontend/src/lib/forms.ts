import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { toast } from "sonner";

import { ApiError } from "./api";

/**
 * Show server-side validation errors on the matching form fields; anything that doesn't match a field
 * (or a non-400 error) becomes a toast.
 */
export function handleFormError<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly Path<T>[],
) {
  if (error instanceof ApiError && error.status === 400) {
    let unmatched: string | undefined;
    for (const [field, messages] of Object.entries(error.fieldErrors)) {
      const message = Array.isArray(messages) ? messages.join(" ") : String(messages);
      if ((fields as readonly string[]).includes(field)) {
        setError(field as Path<T>, { type: "server", message });
      } else {
        unmatched ??= message;
      }
    }
    if (unmatched) toast.error(unmatched);
    return;
  }
  toast.error(error instanceof Error ? error.message : "Something went wrong. Please try again.");
}
