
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

 // Retained for compatibility with existing code.
 export type DVDeductionType =
   | "CWT"
   | "WITHHOLDING_VAT"
   | "LIQUIDATED_DAMAGES"
   | "RETENTION"
   | "OTHER";

 // Retained for compatibility with existing code.
 export type DVDeductionMode =
   | "COMPUTED"
   | "MANUAL";

 // Computation method used by the deduction modal.
 export type DVDeductionComputationMethod =
   | "PERCENTAGE"
   | "FIXED";

 // ============================================================
 // SOE DEDUCTION MAPPING
 // ============================================================

 // Data returned by:
 // GET /budget/api/soe/management/deduction-mappings

 export type SOEDeductionMapping = {
   // soe_deduction_mappings
   id: string;
   deduction_type: string;
   reporting_line_id: string;
   is_active: boolean;

   created_at?: string;
   updated_at?: string;

   // soe_reporting_lines
   line_code: string;
   line_name: string;
   line_type: string;
   function_id: string;

   // soe_functions
   function_code: string;
   function_name: string;

   // soe_sectors
   sector_code: string;
   sector_name: string;
 };

 // ============================================================
 // DV DEDUCTION COMPUTATION
 // ============================================================

 export type DVDeductionComputation = {
   id: string;

   dv_item_id: string | null;

   computation_method:
     DVDeductionComputationMethod;

   basis_amount: number | null;
   rate: number | null;

   computed_amount: number;

   remarks?: string;
 };

 // ============================================================
 // FRONTEND DEDUCTION
 // ============================================================

 // deduction_name:
 //   soe_deduction_mappings.deduction_type
 //
 // deduction_type:
 //   PERCENTAGE or FIXED
 //
 // deduction_mapping_id:
 //   soe_deduction_mappings.id
 //
 // soe_reporting_line_id:
 //   soe_reporting_lines.id
 //
 // soe_reporting_line_code:
 //   soe_reporting_lines.line_code

 export type DVDeduction = {
   id: string;

   // Deduction classification
   deduction_name: string;

   // Computation method
   deduction_type:
     DVDeductionComputationMethod;

   // Selected SOE deduction mapping
   deduction_mapping_id: string;

   // SOE reporting line
   soe_reporting_line_id: string;
   soe_reporting_line_code: string;

   // Optional reporting information
   soe_reporting_line_name?: string;
   soe_reporting_line_type?: string;

   soe_function_id?: string;
   soe_function_code?: string;
   soe_function_name?: string;

   soe_sector_code?: string;
   soe_sector_name?: string;

   // Deduction computation
   basis_amount: number;
   rate: number;
   deduction_amount: number;

   remarks?: string;
 };

 // ============================================================
 // API DEDUCTION PAYLOAD
 // ============================================================

 export type DVDeductionPayload = {
   // Deduction classification
   deduction_type: string;

   // Selected mapping
   soe_deduction_mapping_id: string;

   // Reporting line information
   soe_reporting_line_id: string;
   soe_reporting_line_code: string;

   // Computation method
   computation_mode:
     DVDeductionComputationMethod;

   // Computation details
   basis_amount: number;
   rate: number;

   // Actual deduction amount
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

   // OBR items
   items: DVItemPayload[];

   // Gross DV amount
   grand_total: number;

   // Deductions
   deductions: DVDeductionPayload[];

   total_deductions: number;

   // Net amount after deductions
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
