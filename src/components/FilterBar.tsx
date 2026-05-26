"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useCallback } from "react";
import { Input, Select } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const SORTS = [
  { value: "default", label: "Recommended" },
  { value: "deadline", label: "Deadline soonest" },
  { value: "highest-payout", label: "Highest payout" },
  { value: "recently-added", label: "Recently added" },
  { value: "no-proof", label: "No proof first" },
];

export function FilterBar({ categories }: { categories: string[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const setParam = useCallback(
    (key: string, value: string | null) => {
      const next = new URLSearchParams(params.toString());
      if (value === null || value === "") next.delete(key);
      else next.set(key, value);
      router.push(`${pathname}?${next.toString()}`);
    },
    [params, pathname, router]
  );

  const toggle = (key: string, value: string) =>
    setParam(key, params.get(key) === value ? null : value);

  const active = (key: string, value: string) => params.get(key) === value;

  // Rendered via function call (not <Chip/>) so it stays a helper, not a nested component.
  const chip = (k: string, v: string, label: string) => (
    <button
      key={`${k}:${v}`}
      type="button"
      onClick={() => toggle(k, v)}
      className={cn(
        "rounded-full border px-3 py-1 text-xs transition-colors",
        active(k, v)
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-card text-foreground hover:bg-muted"
      )}
    >
      {label}
    </button>
  );

  return (
    <div className="mb-6 flex flex-col gap-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          placeholder="Search settlements, brands, products, companies, categories"
          defaultValue={params.get("q") ?? ""}
          onKeyDown={(e) => {
            if (e.key === "Enter") setParam("q", (e.target as HTMLInputElement).value);
          }}
          className="sm:flex-1"
        />
        <Select
          value={params.get("sort") ?? "default"}
          onChange={(e) => setParam("sort", e.target.value)}
          className="sm:w-56"
        >
          {SORTS.map((s) => (
            <option key={s.value} value={s.value}>
              Sort: {s.label}
            </option>
          ))}
        </Select>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {chip("open", "1", "Open claims only")}
        {chip("proof", "no", "No proof required")}
        {chip("proof", "yes", "Proof required")}
        {chip("deadline", "7", "Deadline ≤ 7 days")}
        {chip("deadline", "30", "Deadline ≤ 30 days")}
        {chip("location", "nationwide", "Nationwide")}
        {chip("location", "state", "State-specific")}
        <Select
          value={params.get("category") ?? ""}
          onChange={(e) => setParam("category", e.target.value || null)}
          className="h-8 w-auto text-xs"
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </Select>
        {params.toString() && (
          <button
            type="button"
            onClick={() => router.push(pathname)}
            className="text-xs text-muted-foreground underline hover:text-foreground"
          >
            Clear filters
          </button>
        )}
      </div>
    </div>
  );
}
