import type { GroupMapping } from "@/backend";
import { EmptyState } from "@/components/StateViews";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useDeleteGroupMapping } from "@/hooks/usePluginData";
import { formatDateTime } from "@/lib/format";
import { normalizeName } from "@/lib/pluginPack";
import { Pencil, Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { MappingForm } from "./MappingForm";

interface MappingTableProps {
  mappings: GroupMapping[];
  customers: string[];
  /** Mapping to open in the edit dialog, controlled by the page. */
  editing: GroupMapping | null;
  onEdit: (mapping: GroupMapping | null) => void;
}

/** Lists every mapping with edit and confirmed delete. */
export function MappingTable({
  mappings,
  customers,
  editing,
  onEdit,
}: MappingTableProps) {
  const [query, setQuery] = useState("");
  const [removing, setRemoving] = useState<GroupMapping | null>(null);
  const del = useDeleteGroupMapping();

  const rows = useMemo(() => {
    const q = normalizeName(query);
    const sorted = [...mappings].sort((a, b) =>
      b.updatedAt > a.updatedAt ? 1 : b.updatedAt < a.updatedAt ? -1 : 0,
    );
    if (q === "") return sorted;
    return sorted.filter(
      (m) =>
        normalizeName(m.groupName).includes(q) ||
        normalizeName(m.customerName).includes(q),
    );
  }, [mappings, query]);

  function confirmRemove() {
    if (!removing) return;
    del.mutate(removing.id);
    setRemoving(null);
  }

  return (
    <div>
      <div className="border-b p-3">
        <div className="relative max-w-sm">
          <Search
            className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索群名或客户"
            aria-label="搜索群名或客户"
            className="pl-8"
            data-ocid="groupmap.search_input"
          />
        </div>
      </div>
      {rows.length === 0 ? (
        <EmptyState
          title="没有匹配的对应关系"
          description="换个关键词试试,或清空搜索。"
        />
      ) : (
        <Table data-ocid="groupmap.table">
          <TableHeader>
            <TableRow>
              <TableHead>群名</TableHead>
              <TableHead>客户</TableHead>
              <TableHead className="whitespace-nowrap">更新时间</TableHead>
              <TableHead className="w-24 text-right">操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((m, i) => (
              <TableRow
                key={m.id.toString()}
                data-ocid={`groupmap.row.${i + 1}`}
              >
                <TableCell className="max-w-[16rem] break-words font-medium">
                  {m.groupName}
                </TableCell>
                <TableCell className="max-w-[14rem] break-words">
                  {m.customerName}
                </TableCell>
                <TableCell className="whitespace-nowrap text-muted-foreground tabular-nums">
                  {formatDateTime(m.updatedAt)}
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`编辑「${m.groupName}」`}
                      onClick={() => onEdit(m)}
                      data-ocid={`groupmap.edit_button.${i + 1}`}
                    >
                      <Pencil className="size-4" aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`删除「${m.groupName}」`}
                      onClick={() => setRemoving(m)}
                      data-ocid={`groupmap.delete_button.${i + 1}`}
                    >
                      <Trash2
                        className="size-4 text-destructive"
                        aria-hidden="true"
                      />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <Dialog
        open={editing !== null}
        onOpenChange={(open) => {
          if (!open) onEdit(null);
        }}
      >
        <DialogContent data-ocid="groupmap.edit_dialog">
          <DialogHeader>
            <DialogTitle>编辑群名对应</DialogTitle>
            <DialogDescription>修改后,下次导出知识包时生效。</DialogDescription>
          </DialogHeader>
          {editing && (
            <MappingForm
              key={editing.id.toString()}
              mappings={mappings}
              customers={customers}
              editing={editing}
              onSaved={() => onEdit(null)}
              onCancel={() => onEdit(null)}
            />
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={removing !== null}
        onOpenChange={(open) => {
          if (!open) setRemoving(null);
        }}
      >
        <AlertDialogContent data-ocid="groupmap.delete_dialog">
          <AlertDialogHeader>
            <AlertDialogTitle>删除这条对应关系?</AlertDialogTitle>
            <AlertDialogDescription>
              群「{removing?.groupName}」将不再对应客户「
              {removing?.customerName}
              」,重新导出知识包后,插件不会再为该群显示建议。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-ocid="groupmap.delete_cancel_button">
              取消
            </AlertDialogCancel>
            <AlertDialogAction
              data-ocid="groupmap.delete_confirm_button"
              onClick={confirmRemove}
            >
              确认删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
