import { PublicHeader } from "@/components/PublicHeader";
import { LandingHero } from "@/components/landing/LandingHero";
import { LandingHowItWorks } from "@/components/landing/LandingHowItWorks";
import { LandingFeatureHighlight } from "@/components/landing/LandingFeatureHighlight";
import { LandingFooterCta } from "@/components/landing/LandingFooterCta";

const softwareApplicationJsonLd = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Ocht",
  applicationCategory: "SportsApplication",
  operatingSystem: "Web",
  description:
    "Trace hybrid race splits, find time leaks and build a realistic next target.",
};

export default function LandingPage() {
  return (
    <>
      <PublicHeader />
    <main id="main-content" className="landing-page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(softwareApplicationJsonLd),
        }}
      />

      <LandingHero />
      <LandingHowItWorks />
      <LandingFeatureHighlight />
      <LandingFooterCta />
    </main>
    </>
  );
}
