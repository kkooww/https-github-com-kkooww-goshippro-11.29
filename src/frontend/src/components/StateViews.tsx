import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { errorText } from "@/lib/format";
import { COMMON_LABEL } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { AlertTriangle, Inbox } from "lucide-react";
import type { ReactNode } from "react";

export function LoadingState({
  rows = 5,
  label = COMMON_LABEL.loading,
  className,
}: {
  rows?: number;
  label?: string;
  className?: string;
}) {
  const ids = Array.from({ length: rows }, (_, i) => `loading-row-${i}`);
  return (
    <div
      data-ocid="list.loading_state"
      aria-busy="true"
      className={cn("space-y-2 p-4", className)}
    >
      <span className="sr-only">{label}</span>
      {ids.map((id) => (
        <Skeleton key={id} className="h-9 w-full" />
      ))}
    </div>
  );
}

export function EmptyState({
  title = COMMON_LABEL.empty,
  description,
  action,
  icon,
  className,
}: {
  title?: string;
  description?: string;
  action?: ReactNode;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <div
      data-ocid="list.empty_state"
      className={cn(
        "flex flex-col items-center justify-center gap-2 px-4 py-12 text-center",
        className,
      )}
    >
      <div className="flex size-10 items-center justify-center rounded-md bg-muted text-muted-foreground">
        {icon ?? <Inbox className="size-5" aria-hidden="true" />}
      </div>
      <p className="font-display text-sm font-semibold">{title}</p>
      {description && (
        <p className="max-w-sm text-sm text-muted-foreground">{description}</p>
      )}
      {action}
    </div>
  );
}

export function ErrorState({
  error,
  onRetry,
  className,
}: {
  error?: unknown;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div
      role="alert"
      data-ocid="list.error_state"
      className={cn(
        "flex flex-col items-center justify-center gap-2 px-4 py-12 text-center",
        className,
      )}
    >
      <div className="flex size-10 items-center justify-center rounded-md bg-destructive/10 text-destructive">
        <AlertTriangle className="size-5" aria-hidden="true" />
      </div>
      <p className="font-display text-sm font-semibold">{COMMON_LABEL.error}</p>
      {error !== undefined && (
        <p className="max-w-md break-words text-sm text-muted-foreground">
          {errorText(error)}
        </p>
      )}
      {onRetry && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          data-ocid="list.retry_button"
          onClick={onRetry}
        >
          {COMMON_LABEL.retry}
        </Button>
      )}
    </div>
  );
}

interface QueryLike<T> {
  data: T | undefined;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  refetch: () => unknown;
}

/** Renders loading, error and empty states around a query, then `children(data)`. */
export function QueryBoundary<T>({
  query,
  isEmpty,
  emptyTitle,
  emptyDescription,
  emptyAction,
  rows,
  children,
}: {
  query: QueryLike<T>;
  isEmpty?: (data: T) => boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
  rows?: number;
  children: (data: T) => ReactNode;
}) {
  if (query.isLoading) return <LoadingState rows={rows} />;
  if (query.isError) {
    return (
      <ErrorState
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
      />
    );
  }
  if (query.data === undefined) return <LoadingState rows={rows} />;
  if (isEmpty?.(query.data)) {
    return (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
        action={emptyAction}
      />
    );
  }
  return <>{children(query.data)}</>;
}
