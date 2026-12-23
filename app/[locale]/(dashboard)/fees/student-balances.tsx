"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Link } from "@/i18n/navigation";

export type StudentBalanceRow = {
  id: string;
  name: string;
  totalDue: number;
  totalPaid: number;
  balance: number;
};

const PAGE_SIZE = 25;
const numberFormat = new Intl.NumberFormat("fr-FR");

/** Paginated on purpose: rendering every student at once takes many seconds. */
export function StudentBalances({ rows }: { rows: StudentBalanceRow[] }) {
  const tCommon = useTranslations("common");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? rows.filter((r) => r.name.toLowerCase().includes(q)) : rows;
  }, [rows, query]);

  const totalPages = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * PAGE_SIZE;
  const pageItems = matches.slice(start, start + PAGE_SIZE);

  return (
    <div className="flex flex-col gap-4">
      <div className="relative w-full sm:max-w-xs">
        <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
        <Input
          placeholder={tCommon("search")}
          aria-label={tCommon("search")}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(1);
          }}
          className="pl-8"
        />
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Élève</TableHead>
            <TableHead>Dû</TableHead>
            <TableHead>Versé</TableHead>
            <TableHead>Solde</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {pageItems.length === 0 && (
            <TableRow>
              <TableCell
                colSpan={4}
                className="text-center text-muted-foreground"
              >
                {rows.length === 0 ? "Aucun élève." : tCommon("noResults")}
              </TableCell>
            </TableRow>
          )}
          {pageItems.map((r) => (
            <TableRow key={r.id}>
              <TableCell className="font-medium">
                <Link href={`/students/${r.id}`} className="hover:underline">
                  {r.name}
                </Link>
              </TableCell>
              <TableCell>{numberFormat.format(r.totalDue)} FCFA</TableCell>
              <TableCell>{numberFormat.format(r.totalPaid)} FCFA</TableCell>
              <TableCell
                className={r.balance > 0 ? "text-destructive font-medium" : ""}
              >
                {numberFormat.format(r.balance)} FCFA
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground">
            {tCommon("pageOf", { page: safePage, total: totalPages })}
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(safePage - 1)}
              disabled={safePage <= 1}
            >
              <ChevronLeft className="size-4" />
              {tCommon("previous")}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(safePage + 1)}
              disabled={safePage >= totalPages}
            >
              {tCommon("next")}
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
