"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "../lib/api";
import { getToken } from "../lib/auth";
import { Panel } from "./ui/shell";

export function DataTable({
  title,
  endpoint,
  columns,
}: {
  title: string;
  endpoint: string;
  columns: Array<{ key: string; label: string }>;
}) {
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    const token = getToken();
    if (!token) {
      return;
    }

    void apiFetch<Record<string, unknown>[]>(endpoint, {}, token)
      .then((data) => {
        setError("");
        setRows(data);
      })
      .catch((loadError) => {
        setError(loadError instanceof Error ? loadError.message : "Failed to load records");
      });
  }, []);

  return (
    <Panel>
      <h1 className="text-2xl font-semibold">{title}</h1>
      {error ? <p className="mt-3 text-sm text-red-300">{error}</p> : null}
      <div className="mt-6 overflow-x-auto">
        <table className="min-w-full text-left text-sm">
          <thead className="text-mist">
            <tr>
              {columns.map((column) => (
                <th key={column.key} className="border-b border-white/10 pb-3 pr-6 font-medium">
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={index} className="border-b border-white/5">
                {columns.map((column) => (
                  <td key={column.key} className="py-4 pr-6 text-white/90">
                    {String(resolveValue(row, column.key) ?? "-")}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 ? <p className="mt-4 text-sm text-mist">No records yet.</p> : null}
      </div>
    </Panel>
  );
}

function resolveValue(row: Record<string, unknown>, key: string) {
  return key.split(".").reduce<unknown>((acc, part) => {
    if (!acc || typeof acc !== "object") {
      return undefined;
    }
    return (acc as Record<string, unknown>)[part];
  }, row);
}
