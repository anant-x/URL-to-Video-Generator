import { VideoGeneratorForm } from "@/components/VideoGeneratorForm";

export default function Home() {
  return (
    <main className="min-h-screen px-4 py-10 text-[#17201c] sm:px-6">
      <section className="mx-auto flex min-h-[calc(100vh-5rem)] w-full max-w-2xl items-center">
        <VideoGeneratorForm />
      </section>
    </main>
  );
}
