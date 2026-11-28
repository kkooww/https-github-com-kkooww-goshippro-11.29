import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import { useQueryClient } from "@tanstack/react-query";

/** Sign out and drop every cached private query. */
export function useSignOut() {
  const { clear } = useInternetIdentity();
  const queryClient = useQueryClient();
  return () => {
    void queryClient.cancelQueries();
    queryClient.clear();
    clear();
  };
}
