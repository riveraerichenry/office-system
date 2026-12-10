
"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus,
  Search,
  Pencil,
  X,
  ListTree,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Power,
  Filter,
  ChevronRight,
} from "lucide-react";

import SOEPageHeader from "../../../components/soe-management/SOEPageHeader";
import SOEDataTable, {
  SOEColumn,
} from "../../../components/soe-management/SOEDataTable";

type SOEFunction = {
  id: string;
  function_code: string;
  function_name: string;
  sector_id: string;
  sector_code?: string;
  sector_name?: string;
  is_active: boolean;
};

type ReportingLine = {
  id: string;
  function_id: string;
  parent_id: string | null;
  office_id: string | null;
  line_code: string | null;
  line_name: string;
  line_type: string;
  sort_order: number;
  is_active: boolean;
  function_name?: string;
  function_code?: string;
  sector_name?: string;
  parent_line_name?: string | null;
};

type ReportingLineForm = {
  function_id: string;
  parent_id: string;
  office_id: string;
  line_code: string;
  line_name: string;
  line_type: string;
  sort_order: string;
  is_active: boolean;
};

const LINE_TYPES = [
  {
    value: "personnel_services",
    label: "Personnel Services",
  },
  {
    value: "maintenance_and_other_operating_expenses",
    label: "Maintenance and Other Operating Expenses",
  },
  {
    value: "capital_outlay",
    label: "Capital Outlay",
  },
  {
    value: "trust_liability",
    label: "Trust Liability",
  },
  {
    value: "other",
    label: "Other",
  },
];

const initialForm: ReportingLineForm = {
  function_id: "",
  parent_id: "",
  office_id: "",
  line_code: "",
  line_name: "",
  line_type: "other",
  sort_order: "0",
  is_active: true,
};

function getLineTypeLabel(value: string) {
  return (
    LINE_TYPES.find((item) => item.value === value)?.label ??
    value.replaceAll("_", " ")
  );
}

export default function SOEReportingLinesPage() {
  const [lines, setLines] = useState<ReportingLine[]>([]);
  const [functions, setFunctions] = useState<SOEFunction[]>([]);

  const [loading, setLoading] = useState(true);
  const [loadingFunctions, setLoadingFunctions] = useState(true);
  const [saving, setSaving] = useState(false);

  const [search, setSearch] = useState("");
  const [selectedFunction, setSelectedFunction] = useState("");
  const [includeInactive, setIncludeInactive] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingLine, setEditingLine] = useState<ReportingLine | null>(null);
  const [form, setForm] = useState<ReportingLineForm>(initialForm);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const fetchFunctions = useCallback(async () => {
    setLoadingFunctions(true);

    try {
      const response = await fetch("/budget/api/soe/management/functions", {
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to load functions.");
      }

      setFunctions(Array.isArray(result.data) ? result.data : []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load functions."
      );
    } finally {
      setLoadingFunctions(false);
    }
  }, []);

  const fetchLines = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams();

      if (includeInactive) {
        params.set("include_inactive", "true");
      }

      if (selectedFunction) {
        params.set("function_id", selectedFunction);
      }

      const response = await fetch(
        `/budget/api/soe/management/reporting-lines?${params.toString()}`,
        { cache: "no-store" }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to load reporting lines.");
      }

      setLines(Array.isArray(result.data) ? result.data : []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load reporting lines."
      );
    } finally {
      setLoading(false);
    }
  }, [includeInactive, selectedFunction]);

  useEffect(() => {
    fetchFunctions();
  }, [fetchFunctions]);

  useEffect(() => {
    fetchLines();
  }, [fetchLines]);

  const filteredLines = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    if (!keyword) return lines;

    return lines.filter((line) => {
      return (
        line.line_name?.toLowerCase().includes(keyword) ||
        line.line_code?.toLowerCase().includes(keyword) ||
        line.function_name?.toLowerCase().includes(keyword) ||
        line.function_code?.toLowerCase().includes(keyword) ||
        line.sector_name?.toLowerCase().includes(keyword) ||
        line.line_type?.toLowerCase().includes(keyword)
      );
    });
  }, [lines, search]);

  const activeCount = lines.filter((line) => line.is_active).length;
  const inactiveCount = lines.length - activeCount;
  const parentCount = lines.filter((line) => !line.parent_id).length;
  const childCount = lines.filter((line) => !!line.parent_id).length;

  const parentOptions = useMemo(() => {
    if (!form.function_id) return [];

    return lines.filter((line) => {
      if (line.function_id !== form.function_id) return false;
      if (!line.is_active) return false;
      if (editingLine && line.id === editingLine.id) return false;

      return true;
    });
  }, [lines, form.function_id, editingLine]);

  const openCreateModal = () => {
    setEditingLine(null);

    setForm({
      ...initialForm,
      function_id: selectedFunction || "",
    });

    setError("");
    setModalOpen(true);
  };

  const openEditModal = (line: ReportingLine) => {
    setEditingLine(line);

    setForm({
      function_id: line.function_id,
      parent_id: line.parent_id || "",
      office_id: line.office_id || "",
      line_code: line.line_code || "",
      line_name: line.line_name,
      line_type: line.line_type,
      sort_order: String(line.sort_order ?? 0),
      is_active: line.is_active,
    });

    setError("");
    setModalOpen(true);
  };

  const closeModal = () => {
    if (saving) return;

    setModalOpen(false);
    setEditingLine(null);
    setForm(initialForm);
  };

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!form.function_id) {
      setError("Please select a function.");
      return;
    }

    if (!form.line_name.trim()) {
      setError("Reporting line name is required.");
      return;
    }

    if (
      form.parent_id &&
      editingLine &&
      form.parent_id === editingLine.id
    ) {
      setError("A reporting line cannot be its own parent.");
      return;
    }

    const sortOrder = Number(form.sort_order);

    if (!Number.isInteger(sortOrder) || sortOrder < 0) {
      setError("Sort order must be a non-negative whole number.");
      return;
    }

    const officeId = form.office_id.trim();

    if (
      officeId &&
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        officeId
      )
    ) {
      setError("Office ID must be a valid UUID or left blank.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const payload = {
        function_id: form.function_id,
        parent_id: form.parent_id || null,
        office_id: officeId || null,
        line_code: form.line_code.trim() || null,
        line_name: form.line_name.trim(),
        line_type: form.line_type,
        sort_order: sortOrder,
        is_active: form.is_active,
      };

      const url = editingLine
        ? `/budget/api/soe/management/reporting-lines/${editingLine.id}`
        : "/budget/api/soe/management/reporting-lines";

      const response = await fetch(url, {
        method: editingLine ? "PATCH" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to save reporting line.");
      }

      setModalOpen(false);
      setEditingLine(null);
      setForm(initialForm);

      setSuccess(
        editingLine
          ? "Reporting line updated successfully."
          : "Reporting line created successfully."
      );

      await fetchLines();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save reporting line."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (line: ReportingLine) => {
    const action = line.is_active ? "deactivate" : "activate";

    if (
      !window.confirm(
        `Are you sure you want to ${action} "${line.line_name}"?`
      )
    ) {
      return;
    }

    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `/budget/api/soe/management/reporting-lines/${line.id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            is_active: !line.is_active,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || `Unable to ${action} reporting line.`
        );
      }

      setSuccess(
        `Reporting line ${line.is_active ? "deactivated" : "activated"} successfully.`
      );

      await fetchLines();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : `Unable to ${action} reporting line.`
      );
    }
  };

  const columns: SOEColumn<ReportingLine>[] = [
    {
      key: "line",
      label: "Reporting Line",
      render: (line) => {
        const parent = lines.find((item) => item.id === line.parent_id);

        return (
          <div className="min-w-0">
            <div className="flex items-start gap-2">
              {line.parent_id ? (
                <ChevronRight
                  size={15}
                  className="mt-0.5 shrink-0 text-slate-400"
                />
              ) : (
                <ListTree
                  size={15}
                  className="mt-0.5 shrink-0 text-[#6689A5]"
                />
              )}

              <div className="min-w-0">
                <p className="font-semibold text-slate-800">
                  {line.line_name}
                </p>
                <p className="mt-0.5 text-xs text-slate-400">
                  {line.line_code || "No line code"}
                </p>
                {parent && (
                  <p className="mt-1 text-xs text-slate-500">
                    Parent: {parent.line_name}
                  </p>
                )}
              </div>
            </div>
          </div>
        );
      },
    },
    {
      key: "function",
      label: "Function",
      render: (line) => (
        <div>
          <p className="font-medium text-slate-700">
            {line.function_name || "—"}
          </p>
          <p className="mt-0.5 text-xs text-slate-400">
            {line.function_code || ""}
          </p>
        </div>
      ),
    },
    {
      key: "line_type",
      label: "Line Type",
      render: (line) => (
        <span className="inline-flex rounded-md bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700">
          {getLineTypeLabel(line.line_type)}
        </span>
      ),
    },
    {
      key: "sort_order",
      label: "Order",
      render: (line) => (
        <span className="inline-flex min-w-9 justify-center rounded-md bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
          {line.sort_order}
        </span>
      ),
    },
    {
      key: "status",
      label: "Status",
      render: (line) => (
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
            line.is_active
              ? "bg-green-50 text-green-700"
              : "bg-slate-100 text-slate-500"
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              line.is_active ? "bg-green-500" : "bg-slate-400"
            }`}
          />
          {line.is_active ? "Active" : "Inactive"}
        </span>
      ),
    },
    {
      key: "actions",
      label: "Actions",
      className: "text-right",
      render: (line) => (
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => openEditModal(line)}
            title="Edit reporting line"
            className="rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:border-[#6689A5] hover:bg-slate-50 hover:text-[#557791]"
          >
            <Pencil size={15} />
          </button>

          <button
            type="button"
            onClick={() => handleToggleStatus(line)}
            title={line.is_active ? "Deactivate" : "Activate"}
            className={`rounded-lg border p-2 transition ${
              line.is_active
                ? "border-red-100 text-red-600 hover:bg-red-50"
                : "border-green-100 text-green-600 hover:bg-green-50"
            }`}
          >
            <Power size={15} />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="min-w-0 space-y-6 p-4 sm:p-6 lg:p-8">
      <SOEPageHeader
        title="SOE Reporting Lines"
        description="Configure the reporting structure under each SOE function."
        actionLabel="Add Reporting Line"
        actionIcon={<Plus size={17} />}
        onAction={openCreateModal}
      />

      {error && !modalOpen && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="flex items-start gap-2 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
          <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
          <span>{success}</span>
          <button
            type="button"
            onClick={() => setSuccess("")}
            className="ml-auto"
            aria-label="Dismiss success message"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-sm text-slate-500">Total Reporting Lines</p>
          <p className="mt-1 text-2xl font-bold text-slate-800">
            {lines.length}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-sm text-slate-500">Parent Lines</p>
          <p className="mt-1 text-2xl font-bold text-slate-800">
            {parentCount}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-sm text-slate-500">Child Lines</p>
          <p className="mt-1 text-2xl font-bold text-slate-800">
            {childCount}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-sm text-slate-500">Active Lines</p>
          <p className="mt-1 text-2xl font-bold text-green-700">
            {activeCount}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {inactiveCount} inactive
          </p>
        </div>
      </div>

      {/* Records */}
      <section className="space-y-4">
        <div>
          <h2 className="font-semibold text-slate-800">
            Reporting Line Records
          </h2>
          <p className="text-sm text-slate-500">
            {filteredLines.length} record(s) displayed
          </p>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-[minmax(220px,1fr)_minmax(220px,300px)_auto_auto]">
          <div className="relative min-w-0">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search reporting lines..."
              className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-[#6689A5] focus:ring-2 focus:ring-[#6689A5]/15"
            />
          </div>

          <div className="relative min-w-0">
            <Filter
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <select
              value={selectedFunction}
              onChange={(event) => setSelectedFunction(event.target.value)}
              disabled={loadingFunctions}
              className="w-full appearance-none rounded-lg border border-slate-200 bg-white py-2.5 pl-9 pr-8 text-sm text-slate-700 outline-none focus:border-[#6689A5] focus:ring-2 focus:ring-[#6689A5]/15 disabled:opacity-60"
            >
              <option value="">All functions</option>
              {functions.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.function_code} - {item.function_name}
                </option>
              ))}
            </select>
          </div>

          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={includeInactive}
              onChange={(event) =>
                setIncludeInactive(event.target.checked)
              }
              className="h-4 w-4 rounded border-slate-300 accent-[#6689A5]"
            />
            Include inactive
          </label>

          <button
            type="button"
            onClick={() => {
              fetchFunctions();
              fetchLines();
            }}
            disabled={loading || loadingFunctions}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={loading ? "animate-spin" : ""}
            />
            Refresh
          </button>
        </div>

        <SOEDataTable
          columns={columns}
          data={filteredLines}
          loading={loading}
          getRowKey={(line) => line.id}
          emptyMessage="No reporting lines found."
        />
      </section>

      {/* Create / Edit modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 sm:items-center sm:p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeModal();
          }}
        >
          <div className="max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-white shadow-2xl sm:max-w-xl sm:rounded-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
              <div>
                <h2 className="text-lg font-bold text-slate-800">
                  {editingLine ? "Edit Reporting Line" : "Add Reporting Line"}
                </h2>
                <p className="mt-0.5 text-sm text-slate-500">
                  Define the reporting line and its position in the hierarchy.
                </p>
              </div>

              <button
                type="button"
                onClick={closeModal}
                disabled={saving}
                className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close modal"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-5 p-5 sm:p-6">
              {error && (
                <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  <AlertCircle size={17} className="mt-0.5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Function <span className="text-red-500">*</span>
                </label>
                <select
                  value={form.function_id}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      function_id: event.target.value,
                      parent_id: "",
                    }))
                  }
                  required
                  disabled={loadingFunctions}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#6689A5] focus:ring-2 focus:ring-[#6689A5]/15 disabled:opacity-60"
                >
                  <option value="">Select function</option>
                  {functions
                    .filter(
                      (item) =>
                        item.is_active ||
                        item.id === editingLine?.function_id
                    )
                    .map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.function_code} - {item.function_name}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Parent Reporting Line
                </label>
                <select
                  value={form.parent_id}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      parent_id: event.target.value,
                    }))
                  }
                  disabled={!form.function_id}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#6689A5] focus:ring-2 focus:ring-[#6689A5]/15 disabled:bg-slate-50 disabled:text-slate-400"
                >
                  <option value="">No parent (top-level line)</option>
                  {parentOptions.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.line_code ? `${item.line_code} - ` : ""}
                      {item.line_name}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-slate-400">
                  Only active reporting lines under the selected function can
                  be selected as parents.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Line Code
                  </label>
                  <input
                    type="text"
                    value={form.line_code}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        line_code: event.target.value,
                      }))
                    }
                    placeholder="Optional code"
                    maxLength={50}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#6689A5] focus:ring-2 focus:ring-[#6689A5]/15"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Sort Order
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={form.sort_order}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        sort_order: event.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#6689A5] focus:ring-2 focus:ring-[#6689A5]/15"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Reporting Line Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={form.line_name}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      line_name: event.target.value,
                    }))
                  }
                  placeholder="Enter reporting line name"
                  required
                  maxLength={255}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#6689A5] focus:ring-2 focus:ring-[#6689A5]/15"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Line Type <span className="text-red-500">*</span>
                </label>
                <select
                  value={form.line_type}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      line_type: event.target.value,
                    }))
                  }
                  required
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#6689A5] focus:ring-2 focus:ring-[#6689A5]/15"
                >
                  {LINE_TYPES.map((type) => (
                    <option key={type.value} value={type.value}>
                      {type.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Office ID
                </label>
                <input
                  type="text"
                  value={form.office_id}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      office_id: event.target.value,
                    }))
                  }
                  placeholder="Optional office UUID"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#6689A5] focus:ring-2 focus:ring-[#6689A5]/15"
                />
                <p className="mt-1 text-xs text-slate-400">
                  Leave blank if this reporting line is not assigned to a
                  specific office.
                </p>
              </div>

              {editingLine && (
                <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.is_active}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        is_active: event.target.checked,
                      }))
                    }
                    className="h-4 w-4 rounded accent-[#6689A5]"
                  />
                  Active reporting line
                </label>
              )}

              <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={saving}
                  className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving || loadingFunctions}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#6689A5] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#557791] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving && (
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  )}
                  {saving
                    ? "Saving..."
                    : editingLine
                      ? "Save Changes"
                      : "Create Reporting Line"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
