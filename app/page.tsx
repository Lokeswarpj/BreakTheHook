import { EmergencyHelp } from "@/components/EmergencyHelp";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { Hero } from "@/components/Hero";
import { ScamAnalyzer } from "@/components/ScamAnalyzer";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main id="main-content" className="flex-1 pb-8">
        <Hero />
        <ScamAnalyzer />
        <EmergencyHelp />
      </main>
      <Footer />
    </div>
  );
}
