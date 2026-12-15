import { VideoGeneratorForm } from "@/components/VideoGeneratorForm";
import Link from "next/link";

export default function Home() {
  return (
    <main className="min-h-screen px-4 py-10 text-[#17201c] sm:px-6">
      <section className="mx-auto flex min-h-[calc(100vh-5rem)] w-full max-w-2xl flex-col justify-center">
        <div className="mb-5 flex justify-end gap-4">
          <Link className="text-sm font-semibold text-[#1f7a4b] hover:text-[#17633c]" href="/generate">
            Async generator
          </Link>
          <Link className="text-sm font-semibold text-[#1f7a4b] hover:text-[#17633c]" href="/library">
            Library
          </Link>
        </div>
        <VideoGeneratorForm />
      </section>
    </main>
  );
}
