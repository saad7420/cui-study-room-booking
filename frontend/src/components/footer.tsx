import { STUDENT } from '@/lib/config';

export default function Footer() {
  return (
    <footer className="mt-12 border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-5xl flex-wrap justify-between gap-2 px-4 py-4 text-sm text-slate-600">
        <span>
          <strong>{STUDENT.name}</strong> · Reg. No. <strong>{STUDENT.regNo}</strong>
        </span>
        <span>CSC337 Advanced Web Technologies · Lab Final · Variant 2 (Study room / Booking)</span>
      </div>
    </footer>
  );
}
