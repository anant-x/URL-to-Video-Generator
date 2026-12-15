import Link from "next/link";
import { LoginForm } from "./LoginForm";

export default function LoginPage() {
  return (
    <main className="min-h-screen px-4 py-10 text-[#17201c] sm:px-6">
      <section className="mx-auto w-full max-w-md">
        <div className="mb-6 flex items-center justify-between gap-4">
          <Link className="text-sm font-semibold text-[#1f7a4b] hover:text-[#17633c]" href="/">
            Home
          </Link>
          <Link className="text-sm font-semibold text-[#1f7a4b] hover:text-[#17633c]" href="/library">
            Library
          </Link>
        </div>
        <LoginForm />
      </section>
    </main>
  );
}
