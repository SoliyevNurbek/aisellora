"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "../lib/api";
import { getToken } from "../lib/auth";
import { Button, Input, Panel, Textarea } from "./ui/shell";

type ResourceField = {
  key: string;
  label: string;
  type?: "text" | "number" | "textarea" | "checkbox" | "array" | "json";
};

type FormValue = string | number | boolean | string[] | Record<string, string | number | boolean>;
type FormState = Record<string, FormValue>;

function normalizeFormValue(value: unknown, fallback: FormValue): FormValue {
  if (Array.isArray(fallback)) {
    if (!Array.isArray(value)) {
      return fallback;
    }

    return value.filter((entry): entry is string => typeof entry === "string");
  }

  if (typeof fallback === "object" && fallback !== null) {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      return fallback;
    }

    return value as Record<string, string | number | boolean>;
  }

  if (typeof fallback === "number") {
    return typeof value === "number" ? value : fallback;
  }

  if (typeof fallback === "boolean") {
    return typeof value === "boolean" ? value : fallback;
  }

  return typeof value === "string" ? value : fallback;
}

function normalizeFormState(item: Record<string, unknown>, initialState: FormState): FormState {
  return Object.fromEntries(
    Object.entries(initialState).map(([key, fallback]) => [key, normalizeFormValue(item[key], fallback)]),
  ) as FormState;
}

export function ResourceManager({
  title,
  endpoint,
  fields,
  initialState,
}: {
  title: string;
  endpoint: string;
  fields: ResourceField[];
  initialState: FormState;
}) {
  const [items, setItems] = useState<Record<string, unknown>[]>([]);
  const [form, setForm] = useState(initialState);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    const token = getToken();
    if (!token) {
      return;
    }
    try {
      setError("");
      const data = await apiFetch<Record<string, unknown>[]>(endpoint, {}, token);
      setItems(data);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Failed to load data");
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function submit() {
    const token = getToken();
    if (!token) {
      return;
    }

    setLoading(true);
    try {
      setError("");
      await apiFetch(editingId ? `${endpoint}/${editingId}` : endpoint, {
        method: editingId ? "PUT" : "POST",
        body: JSON.stringify(form),
      }, token);
      setForm(initialState);
      setEditingId(null);
      await load();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Failed to save item");
    } finally {
      setLoading(false);
    }
  }

  async function remove(id: string) {
    const token = getToken();
    if (!token) {
      return;
    }
    try {
      setError("");
      await apiFetch(`${endpoint}/${id}`, { method: "DELETE" }, token);
      await load();
    } catch (removeError) {
      setError(removeError instanceof Error ? removeError.message : "Failed to delete item");
    }
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[360px_1fr]">
      <Panel>
        <h2 className="text-xl font-semibold">{title}</h2>
        {error ? <p className="mt-3 text-sm text-red-300">{error}</p> : null}
        <div className="mt-5 space-y-4">
          {fields.map((field) => {
            const value = form[field.key];
            if (field.type === "textarea") {
              return (
                <Textarea
                  key={field.key}
                  placeholder={field.label}
                  value={Array.isArray(value) ? value.join(", ") : typeof value === "object" && value !== null ? JSON.stringify(value, null, 2) : String(value ?? "")}
                  onChange={(e) => setForm((current) => ({ ...current, [field.key]: e.target.value }))}
                />
              );
            }

            if (field.type === "array") {
              return (
                <Textarea
                  key={field.key}
                  placeholder={`${field.label} (comma separated)`}
                  value={Array.isArray(value) ? value.join(", ") : String(value ?? "")}
                  onChange={(e) =>
                    setForm((current) => ({
                      ...current,
                      [field.key]: e.target.value
                        .split(",")
                        .map((entry) => entry.trim())
                        .filter(Boolean),
                    }))
                  }
                />
              );
            }

            if (field.type === "json") {
              return (
                <Textarea
                  key={field.key}
                  placeholder={`${field.label} (JSON)`}
                  value={typeof value === "object" && value !== null && !Array.isArray(value) ? JSON.stringify(value, null, 2) : "{}"}
                  onChange={(e) => {
                    try {
                      const parsed = JSON.parse(e.target.value) as Record<string, string | number | boolean>;
                      setForm((current) => ({ ...current, [field.key]: parsed }));
                      setError("");
                    } catch {
                      setError(`${field.label} JSON noto'g'ri formatda.`);
                    }
                  }}
                />
              );
            }

            if (field.type === "checkbox") {
              return (
                <label key={field.key} className="flex items-center gap-3 text-sm text-mist">
                  <input
                    type="checkbox"
                    checked={Boolean(value)}
                    onChange={(e) => setForm((current) => ({ ...current, [field.key]: e.target.checked }))}
                  />
                  {field.label}
                </label>
              );
            }

            return (
              <Input
                key={field.key}
                placeholder={field.label}
                type={field.type === "number" ? "number" : "text"}
                value={Array.isArray(value) ? value.join(", ") : typeof value === "object" && value !== null ? JSON.stringify(value) : String(value ?? "")}
                onChange={(e) =>
                  setForm((current) => ({
                    ...current,
                    [field.key]: field.type === "number" ? Number(e.target.value) : e.target.value,
                  }))
                }
              />
            );
          })}
          <Button onClick={submit} disabled={loading} className="w-full">
            {loading ? "Saving..." : editingId ? "Update" : "Add"}
          </Button>
          {editingId ? (
            <button
              onClick={() => {
                setEditingId(null);
                setForm(initialState);
              }}
              className="w-full text-sm text-mist"
            >
              Cancel edit
            </button>
          ) : null}
        </div>
      </Panel>
      <Panel>
        <h3 className="text-lg font-semibold">Saved Items</h3>
        <div className="mt-5 space-y-3">
          {items.map((item) => (
            <div key={String(item.id)} className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1 text-sm">
                  {fields.slice(0, 4).map((field) => (
                    <p key={field.key}>
                      <span className="text-mist">{field.label}:</span>{" "}
                      {Array.isArray(item[field.key])
                        ? (item[field.key] as string[]).join(", ")
                        : typeof item[field.key] === "object" && item[field.key] !== null
                          ? JSON.stringify(item[field.key])
                          : String(item[field.key] ?? "-")}
                    </p>
                  ))}
                </div>
                <div className="space-y-2 text-right text-sm">
                  <button
                    onClick={() => {
                      setEditingId(String(item.id));
                      setForm(normalizeFormState(item, initialState));
                    }}
                    className="block text-glow"
                  >
                    Edit
                  </button>
                  <button onClick={() => remove(String(item.id))} className="block text-red-300">
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
          {items.length === 0 ? <p className="text-sm text-mist">Nothing added yet.</p> : null}
        </div>
      </Panel>
    </div>
  );
}
