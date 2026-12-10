
import SOEDashboard from "../components/soe/SOEDashboard";

export const metadata = {
  title: "Statement of Expenditures",
};

export default function SOEPage() {
  return (
    <main className="min-h-screen bg-gray-50 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto w-full max-w-[1600px]">
        <SOEDashboard />
      </div>
    </main>
  );
}
