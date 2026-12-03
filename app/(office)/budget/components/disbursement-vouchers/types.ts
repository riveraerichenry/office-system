
 // ============================================================
 // OBR TYPES
 // ============================================================

export type NewOBRData = {
  obr_number: string;
  obr_date: string;
  payee: string;
  particulars: string;

  office_id: string;
  sub_office_id: string | null;
  category_id: string;
  account_id: string;

  obligation_amount: number;
  remarks: string;

  office_name?: string;
  sub_office_name?: string | null;
  category_name?: string;
  category_code?: string;
  account_name?: string;
  account_code?: string;

  [key: string]: unknown;
};

export type OBRRecord = {
  id: string;
  obr_number: string;

  obr_date?: string | null;
  payee?: string | null;
  particulars?: string | null;

  office_id?: string | null;
  sub_office_id?: string | null;
  category_id?: string | null;
  account_id?: string | null;

  office_name?: string | null;
  sub_office_name?: string | null;
  category_code?: string | null;
  category_name?: string | null;
  account_code?: string | null;
  account_name?: string | null;

  obligation_amount?: number | string | null;
  total_allocation?: number | string | null;
  total_amount?: number | string | null;
  available_amount?: number | string | null;
  status?: string | null;

  new_obr?: NewOBRData;
  [key: string]: unknown;
};

// ============================================================
// DV ITEM TYPES
// ============================================================

export type DVItem = {
  id: string;
  obr_id: string;
  obr_no: string;
  payee: string;

  office_name: string;
  sub_office_name: string;
  category_code: string;
  category_name: string;
  account_code: string;
  account_name: string;
  particulars: string;
  obligation_amount: number;
  total_debit: string;
  new_obr?: NewOBRData;
};

export type DVItemPayload = {
  obr_id: string;
  obr_no: string;
  account_code: string;
  particulars: string;
  total_debit: number;
  new_obr?: NewOBRData;
};

// ============================================================
// DV DEDUCTION TYPES
// ============================================================

// Retained for compatibility with existing code
export type DVDeductionType =
  | "CWT"
  | "WITHHOLDING_VAT"
  | "LIQUIDATED_DAMAGES"
  | "RETENTION"
  | "OTHER";

// Retained for compatibility with existing code
export type DVDeductionMode = "COMPUTED" | "MANUAL";

// Application-level computation method
export type DVDeductionComputationMethod =
  | "PERCENTAGE"
  | "FIXED";

// Retained computation record
export type DVDeductionComputation = {
  id: string;
  dv_item_id: string | null;
  computation_method: DVDeductionComputationMethod;
  basis_amount: number | null;
  rate: number | null;
  computed_amount: number;
  remarks?: string;
};

// ============================================================
// FRONTEND DEDUCTION
// ============================================================

// Used by DVDeductionModal and DVFormModal state.
// deduction_type here represents the computation method.
export type DVDeduction = {
  id: string;

  deduction_name: string;
  deduction_type: DVDeductionComputationMethod;

  basis_amount: number;
  rate: number;
  deduction_amount: number;

  remarks?: string;
};

// ============================================================
// API DEDUCTION PAYLOAD
// ============================================================

// This is the structure sent to the POST DV API.
// deduction_type = VAT, EWT, RETENTION, etc.
// computation_mode = PERCENTAGE or FIXED
// total_deduction_amount = actual peso deduction
export type DVDeductionPayload = {
  deduction_type: string;
  computation_mode: DVDeductionComputationMethod;
  total_deduction_amount: number;
  remarks?: string | null;
};

// ============================================================
// DV FORM TYPES
// ============================================================

export type DVFormData = {
  dv_no: string;
  dv_date: string;
  payee: string;
  payor: string;
  particulars: string;

  items: DVItemPayload[];

  grand_total: number;

  deductions: DVDeductionPayload[];

  total_deductions: number;
  net_amount_due: number;
};

// ============================================================
// DV RECORD TYPES
// ============================================================

export type DVRecord = {
  id: string;
  dv_no: string;
  dv_date: string;
  payee: string;
  payor?: string;
  particulars?: string;
  grand_total: number | string;
  total_deductions: number | string;
  net_amount: number | string;
  status: string;
};
