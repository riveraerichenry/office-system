
"use client";

import { useCallback, useEffect, useState } from "react";
import Swal from "sweetalert2";

import DVTable from "../components/disbursement-vouchers/DVTable";
import DVFormModal from "../components/disbursement-vouchers/DVFormModal";
import DVDetailsModal, {
  type DVDetailRecord,
} from "../components/disbursement-vouchers/DVDetailsModal";

import CheckAssignModal from "../components/check-issuance/CheckAssignModal";
import type { DVRecord as CheckDVRecord } from "../components/check-issuance/AvailableDV";

import type {
  DVFormData,
  DVRecord,
  OBRRecord,
} from "../components/disbursement-vouchers/types";

const API = "/budget/api/disbursement-vouchers";

const AVAILABLE_OBR_API =
  "/budget/api/disbursement-vouchers/available-obrs";

const BANK_ACCOUNTS_API =
  "/budget/api/check-issuance/bank-accounts";

// ============================================================
// TYPES
// ============================================================

type BankAccount = {
  id: string;
  account_number: string;
  account_code?: string;
  account_name: string;
  bank_id?: string;
  fund_source_id?: string;
  deposit_label?: string;
};

type CheckDV = CheckDVRecord & {
  payor?: string;
  created_at?: string;
  updated_at?: string;
  status?: string;

  obrs?: {
    id: string;
    obr_no: string;
    obr_date?: string;
    amount?: number | string;
    particulars?: string;
    payee?: string;
    status?: string;
  }[];
};

// ============================================================
// NORMALIZE API RESPONSE
// ============================================================

function getArrayResponse(json: any): any[] {
  if (Array.isArray(json)) return json;
  if (Array.isArray(json?.data)) return json.data;
  if (Array.isArray(json?.obrs)) return json.obrs;
  if (Array.isArray(json?.rows)) return json.rows;
  if (Array.isArray(json?.bank_accounts)) {
    return json.bank_accounts;
  }

  return [];
}

// ============================================================
// NORMALIZE OBR RECORD
// ============================================================

function normalizeOBR(row: any): OBRRecord {
  return {
    ...row,

    id: String(row.id ?? ""),

    obr_number: String(
      row.obr_number ?? row.obr_no ?? ""
    ),

    office_name:
      row.office_name ??
      row.office?.office_name ??
      "",

    sub_office_name:
      row.sub_office_name ??
      row.sub_office?.sub_office_name ??
      "",

    category_code:
      row.category_code ??
      row.category?.category_code ??
      "",

    category_name:
      row.category_name ??
      row.category?.category_name ??
      "",

    account_code:
      row.account_code ??
      row.account?.account_code ??
      "",

    account_name:
      row.account_name ??
      row.account?.account_name ??
      "",

    particulars: row.particulars ?? "",

    obligation_amount:
      row.obligation_amount ??
      row.total_allocation ??
      row.total_amount ??
      0,
  };
}

// ============================================================
// NORMALIZE BANK ACCOUNT
// ============================================================

function normalizeBankAccount(
  account: any
): BankAccount {
  return {
    id: String(account.id ?? ""),

    account_number: String(
      account.account_number ?? ""
    ),

    account_code:
      account.account_code ?? "",

    account_name:
      account.account_name ??
      account.name ??
      "",

    bank_id: account.bank_id,
    fund_source_id: account.fund_source_id,
    deposit_label: account.deposit_label,
  };
}

// ============================================================
// NORMALIZE DV FOR CHECK ASSIGNMENT
// ============================================================

function normalizeDVForCheck(
  detail: DVDetailRecord
): CheckDV {
  const items = Array.isArray(detail.items)
    ? detail.items
    : [];

  const obrs = items.map((item: any) => ({
    id: String(item.id ?? ""),

    obr_no: String(
      item.obr_no ??
        item.obr_number ??
        ""
    ),

    obr_date: item.obr_date ?? "",

    amount:
      item.amount ??
      item.obligation_amount ??
      0,

    particulars:
      item.particulars ?? "",

    payee:
      item.payee ?? detail.payee ?? "",

    status:
      item.status ?? "",
  }));

  /*
   * This adapter maps the DV detail response into the
   * DVRecord shape expected by CheckAssignModal.
   *
   * The cast is isolated here because the source DV
   * details and the Check Assign module use different
   * TypeScript types for their data structures.
   */
  return {
    ...detail,

    id: String(detail.id ?? ""),
    dv_no: String(detail.dv_no ?? ""),
    dv_date: detail.dv_date ?? "",
    payee: detail.payee ?? "",
    payor: detail.payor ?? "",
    particulars: detail.particulars ?? "",
    grand_total: Number(detail.grand_total ?? 0),
    status: detail.status ?? "",

    obrs,
  } as CheckDV;
}

// ============================================================
// FETCH WITH TIMEOUT
// ============================================================

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = 15000
): Promise<Response> {
  const controller = new AbortController();

  const timeout = setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
    });
  } catch (error) {
    if (
      error instanceof Error &&
      error.name === "AbortError"
    ) {
      throw new Error(
        `Request timed out after ${timeoutMs / 1000} seconds.`
      );
    }

    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

// ============================================================
// PAGE
// ============================================================

export default function DisbursementVouchersPage() {
  const [rows, setRows] = useState<DVRecord[]>([]);
  const [obrs, setObrs] = useState<OBRRecord[]>([]);

  const [bankAccounts, setBankAccounts] =
    useState<BankAccount[]>([]);

  const [loading, setLoading] = useState(true);
  const [loadingObrs, setLoadingObrs] =
    useState(false);

  const [loadingDetails, setLoadingDetails] =
    useState(false);

  const [loadingBankAccounts, setLoadingBankAccounts] =
    useState(false);

  const [open, setOpen] = useState(false);

  const [selectedDV, setSelectedDV] =
    useState<DVDetailRecord | null>(null);

  const [checkDV, setCheckDV] =
    useState<CheckDV | null>(null);

  const [checkModalOpen, setCheckModalOpen] =
    useState(false);

  // ============================================================
  // FETCH DV LIST
  // ============================================================

  const fetchRows = useCallback(async () => {
    setLoading(true);

    try {
      const res = await fetchWithTimeout(
        API,
        {
          method: "GET",
          cache: "no-store",
        }
      );

      const json = await res.json();

      if (!res.ok || json.success === false) {
        throw new Error(
          json.message ||
            json.error ||
            "Unable to load disbursement vouchers."
        );
      }

      setRows(getArrayResponse(json));
    } catch (error) {
      await Swal.fire(
        "Unable to load",
        error instanceof Error
          ? error.message
          : "Request failed.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  // ============================================================
  // FETCH AVAILABLE OBRS
  // ============================================================

  const fetchObrs = useCallback(async () => {
    setLoadingObrs(true);

    try {
      const res = await fetchWithTimeout(
        AVAILABLE_OBR_API,
        {
          method: "GET",
          credentials: "include",
          cache: "no-store",
        }
      );

      const json = await res.json();

      if (!res.ok || json.success === false) {
        throw new Error(
          json.message ||
            json.error ||
            "Unable to load available OBR records."
        );
      }

      const records = getArrayResponse(json)
        .map(normalizeOBR)
        .filter(
          (obr) =>
            obr.id &&
            obr.obr_number &&
            Number(obr.obligation_amount) > 0
        );

      setObrs(records);

      if (!records.length) {
        throw new Error(
          "There are no available OBRs for a new disbursement voucher."
        );
      }
    } finally {
      setLoadingObrs(false);
    }
  }, []);

  // ============================================================
  // FETCH DV DETAILS
  // ============================================================

  const fetchDVDetails = useCallback(
    async (
      dvId: string
    ): Promise<DVDetailRecord> => {
      const res = await fetchWithTimeout(
        `${API}?id=${encodeURIComponent(dvId)}`,
        {
          method: "GET",
          cache: "no-store",
        }
      );

      const json = await res.json();

      if (!res.ok || !json.success) {
        throw new Error(
          json.message ||
            json.error ||
            "Unable to load voucher details."
        );
      }

      const detail = json.data;

      if (
        !detail ||
        !Array.isArray(detail.items)
      ) {
        throw new Error(
          "The server did not return the attached OBR records."
        );
      }

      return detail as DVDetailRecord;
    },
    []
  );

  // ============================================================
  // VIEW DV DETAILS
  // ============================================================

  const viewDV = async (row: DVRecord) => {
    setLoadingDetails(true);
    setSelectedDV(null);

    try {
      const detail = await fetchDVDetails(
        row.id
      );

      setSelectedDV(detail);
    } catch (error) {
      await Swal.fire({
        icon: "error",
        title: "Unable to open voucher",
        text:
          error instanceof Error
            ? error.message
            : "Request failed.",
      });
    } finally {
      setLoadingDetails(false);
    }
  };

  // ============================================================
  // FETCH BANK ACCOUNTS
  // Uses the existing Check Assign module API.
  // ============================================================

  const fetchBankAccounts = useCallback(
    async (): Promise<BankAccount[]> => {
      setLoadingBankAccounts(true);

      try {
        const res = await fetchWithTimeout(
          BANK_ACCOUNTS_API,
          {
            method: "GET",
            credentials: "include",
            cache: "no-store",
          }
        );

        const json = await res.json();

        if (!res.ok || json.success === false) {
          throw new Error(
            json.message ||
              json.error ||
              "Failed to load bank accounts."
          );
        }

        const accounts = getArrayResponse(json)
          .map(normalizeBankAccount)
          .filter((account) => account.id);

        setBankAccounts(accounts);

        return accounts;
      } finally {
        setLoadingBankAccounts(false);
      }
    },
    []
  );

  // ============================================================
  // ISSUE CHECK
  // Triggered from DVDetailsModal.
  // ============================================================

  const handleIssueCheck = async (
    detail: DVDetailRecord
  ) => {
    try {
      let accounts = bankAccounts;

      if (!accounts.length) {
        accounts = await fetchBankAccounts();
      }

      if (!accounts.length) {
        await Swal.fire({
          icon: "warning",
          title: "No Bank Accounts",
          text:
            "No registered bank accounts are available for check assignment.",
        });

        return;
      }

      const normalizedDV =
        normalizeDVForCheck(detail);

      setCheckDV(normalizedDV);
      setCheckModalOpen(true);
    } catch (error) {
      console.error(
        "Open check assignment error:",
        error
      );

      await Swal.fire({
        icon: "error",
        title: "Unable to open Assign Check",
        text:
          error instanceof Error
            ? error.message
            : "Unable to initialize check assignment.",
      });
    }
  };

  // ============================================================
  // CLOSE CHECK ASSIGNMENT
  // ============================================================

  const closeCheckModal = () => {
    setCheckModalOpen(false);
    setCheckDV(null);
  };

  // ============================================================
  // CHECK ASSIGNMENT SUCCESS
  // ============================================================

  const handleAssignmentSuccess =
    async () => {
      setCheckModalOpen(false);
      setCheckDV(null);

      // Refresh DV list so the status reflects assignment.
      await fetchRows();

      // Refresh the currently opened DV details.
      if (selectedDV?.id) {
        try {
          const detail = await fetchDVDetails(
            selectedDV.id
          );

          setSelectedDV(detail);
        } catch (error) {
          console.error(
            "Refresh DV details error:",
            error
          );
        }
      }
    };

  // ============================================================
  // INITIAL LOAD
  // ============================================================

  useEffect(() => {
    void fetchRows();
  }, [fetchRows]);

  // ============================================================
  // CREATE DV
  // ============================================================

  const createDV = async (
    data: DVFormData
  ) => {
    const res = await fetchWithTimeout(
      API,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      },
      20000
    );

    const json = await res.json();

    if (!res.ok || !json.success) {
      throw new Error(
        json.message ||
          json.error ||
          "Unable to save DV."
      );
    }

    setOpen(false);

    await fetchRows();

    await Swal.fire({
      icon: "success",
      title: "DV saved",
      text:
        "Disbursement voucher has been recorded. No check was issued.",
      timer: 1800,
      showConfirmButton: false,
    });
  };

  // ============================================================
  // OPEN CREATE MODAL
  // ============================================================

  const openCreate = async () => {
    try {
      await fetchObrs();
      setOpen(true);
    } catch (error) {
      await Swal.fire(
        "Unable to load OBRs",
        error instanceof Error
          ? error.message
          : "Request failed.",
        "info"
      );
    }
  };

  // ============================================================
  // UI
  // ============================================================

  return (
    <main className="space-y-5 p-4 sm:p-6">
      <DVTable
        rows={rows}
        loading={loading}
        onCreate={() => void openCreate()}
        onRefresh={() => void fetchRows()}
        onView={(row) => void viewDV(row)}
      />

      {/* CREATE DV */}

      {open && (
        <DVFormModal
          obrs={obrs}
          onClose={() => setOpen(false)}
          onSave={createDV}
        />
      )}

      {/* VIEW DV DETAILS */}

      {selectedDV && (
        <DVDetailsModal
          data={selectedDV}
          onClose={() => setSelectedDV(null)}
          onIssueCheck={handleIssueCheck}
        />
      )}

      {/* CHECK ASSIGNMENT MODAL */}

      <CheckAssignModal
        open={checkModalOpen}
        dv={checkDV}
        bankAccounts={bankAccounts}
        onClose={closeCheckModal}
        onSuccess={handleAssignmentSuccess}
      />

      {/* LOADING AVAILABLE OBRS */}

      {loadingObrs && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/30 p-4">
          <div className="rounded-lg bg-white px-6 py-5 text-sm font-medium text-slate-700 shadow-xl">
            Loading available OBR records...
          </div>
        </div>
      )}

      {/* LOADING DV DETAILS */}

      {loadingDetails && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/30 p-4">
          <div className="rounded-lg bg-white px-6 py-5 text-sm font-medium text-slate-700 shadow-xl">
            Loading voucher details...
          </div>
        </div>
      )}

      {/* LOADING BANK ACCOUNTS */}

      {loadingBankAccounts && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/30 p-4">
          <div className="rounded-lg bg-white px-6 py-5 text-sm font-medium text-slate-700 shadow-xl">
            Loading bank accounts...
          </div>
        </div>
      )}
    </main>
  );
}
