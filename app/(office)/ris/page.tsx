"use client";

import { useEffect, useMemo, useState } from "react";
import axios from "axios";

import RISTable from "@/components/ris/RISTable";
import RISDetailsModal from "@/components/ris/RISDetailsModal";
import RegisterRISModal from "@/components/ris/RegisterRISModal";

export default function RISPage() {
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [openRegister, setOpenRegister] = useState(false);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const ROWS_PER_PAGE = 10;

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      setLoading(true);

      const res = await axios.get("/api/ris");

      setRows(res.data.data ?? []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  const filtered = useMemo(() => {
    const keyword = search.toLowerCase();

    return rows.filter(
      (r) =>
        r.ris_no?.toLowerCase().includes(keyword) ||
        r.accountable_officer?.toLowerCase().includes(keyword) ||
        r.status?.toLowerCase().includes(keyword)
    );
  }, [rows, search]);

  useEffect(() => {
    setPage(1);
  }, [search]);

  const totalPages = Math.ceil(filtered.length / ROWS_PER_PAGE);

  const paginated = filtered.slice(
    (page - 1) * ROWS_PER_PAGE,
    page * ROWS_PER_PAGE
  );

  return (
    <>
      <div className="space-y-6">
        <RISTable
          data={paginated}
          loading={loading}
          search={search}
          page={page}
          totalPages={totalPages}
          onSearch={setSearch}
          onPageChange={(p) => {
            if (p < 1 || p > totalPages) return;
            setPage(p);
          }}
          onSelect={setSelected}
          onRequest={() => setOpenRegister(true)}
        />
      </div>

      <RISDetailsModal
        open={!!selected}
        request={selected}
        onClose={() => setSelected(null)}
      />

      <RegisterRISModal
        open={openRegister}
        onClose={() => setOpenRegister(false)}
        onSuccess={async () => {
          setOpenRegister(false);
          await loadData();
        }}
      />
    </>
  );
}