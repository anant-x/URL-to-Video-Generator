import { GenerateForm } from "./GenerateForm";
import Link from "next/link";

export default function GeneratePage() {
  return (
    <main className="min-h-screen px-4 py-10 text-[#17201c] sm:px-6">
      <section className="mx-auto w-full max-w-3xl">
        <div className="mb-6 flex items-center justify-between gap-4">
          <Link className="text-sm font-semibold text-[#1f7a4b] hover:text-[#17633c]" href="/">
            Home
          </Link>
          <div className="flex items-center gap-4">
            <Link className="text-sm font-semibold text-[#1f7a4b] hover:text-[#17633c]" href="/login?next=/generate">
              Sign in
            </Link>
            <Link className="text-sm font-semibold text-[#1f7a4b] hover:text-[#17633c]" href="/library">
              Library
            </Link>
          </div>
        </div>
        <GenerateForm />
      </section>
    </main>
  );
}
