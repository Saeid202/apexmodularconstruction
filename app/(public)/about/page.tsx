import { Metadata } from "next";
import Image from "next/image";
import { createServerClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui/PageHeader";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "About Us",
  description: "Apex Modular Construction is a Canadian construction and manufacturing solutions company with an office in China — connecting your building projects with China's manufacturing capabilities.",
};

export default async function AboutPage() {
  let cmsContent: string | null = null;

  try {
    const supabase = await createServerClient();
    const { data } = await supabase
      .from("page_contents" as any)
      .select("content")
      .eq("slug", "about")
      .single();
    const row = data as { content: string } | null;
    if (row?.content && row.content.trim() !== "" && row.content !== "<p></p>") {
      cmsContent = row.content;
    }
  } catch {
    // Fall through to static content
  }

  // Strip redundant top-level "About *" headings injected by the CMS editor
  if (cmsContent) {
    cmsContent = cmsContent
      .replace(/<h[123][^>]*>\s*About\s+Us\s*<\/h[123]>/gi, "")
      .replace(/<h[123][^>]*>\s*About\s+Shanghai\s+Cargo\s+Plus\s*<\/h[123]>/gi, "")
      .replace(/<h[123][^>]*>\s*About\s+Apex\s+Modular\s+Construction\s*<\/h[123]>/gi, "");
  }

  const content = cmsContent ?? `
    <div class="relative aspect-video rounded-xl overflow-hidden mb-8">
      <img src="https://images.unsplash.com/photo-1504307651254-35680f356dfd?w=1200&q=80" alt="Construction site" class="object-cover w-full h-full" />
    </div>
    <p class="lead"><strong>Apex Modular Construction</strong><br/>Building Across Borders. From China to Your Site.</p>
    <p><strong>Apex Modular Construction</strong> is a Canadian construction and manufacturing solutions company with an office in China. We help businesses, developers, contractors, and property owners bring their building projects to life by connecting them with China's manufacturing capabilities.</p>
    <p>From project design and engineering coordination to factory selection, manufacturing, quality control, and international shipping, Apex manages the process of turning building concepts into manufactured products delivered directly to your project site.</p>

    <h2>What We Do</h2>
    <p>We make it easier to build with China's manufacturing industry.</p>
    <p>Our team works with customers to understand their project requirements, identify suitable manufacturers, coordinate production, and arrange delivery to the destination site.</p>
    <p>Our services include:</p>
    <ul>
      <li><strong>Project Design &amp; Configuration:</strong> Helping customers define their building requirements, layouts, dimensions, and specifications.</li>
      <li><strong>Manufacturing Coordination:</strong> Connecting projects with suitable factories and managing the manufacturing process.</li>
      <li><strong>Building Materials &amp; Components:</strong> Sourcing and coordinating the production of structural systems, insulated panels, doors, windows, kitchens, bathrooms, and other building components.</li>
      <li><strong>Quality Control:</strong> Coordinating inspections and production quality checks.</li>
      <li><strong>International Logistics:</strong> Managing shipping and delivery from China to the customer's project site.</li>
    </ul>

    <h2>Canada-Based. Connected to China.</h2>
    <p>Apex operates from Canada with an office in China, giving our customers access to manufacturing capabilities, local coordination, and international supply chains.</p>
    <p>We bridge the gap between customers in international markets and manufacturers in China, making cross-border construction projects simpler, more accessible, and more efficient.</p>

    <h2>From Your Project to Your Site.</h2>
    <p>Whether you are planning a modular home, a villa, or a small residential building, Apex helps coordinate the journey from initial requirements to factory production and final delivery.</p>
    <p class="text-center font-bold" style="color: #1F2937; margin-top: 2rem; font-size: 1.25rem;">
      You bring the project. We connect the manufacturing, coordinate the process, and deliver to your site.
    </p>
    <p class="text-center text-sm text-gray-500">
      Apex Modular Construction — Configure. Manufacture. Deliver.
    </p>
  `;

  return (
    <>
      <PageHeader
        eyebrow="Our Story"
        title={<>About <span style={{ color: '#1F2937' }}>Apex Modular Construction</span></>}
        subtitle="Building Across Borders. From China to Your Site."
      />
      <div className="container mx-auto px-6 py-12 max-w-4xl">
        <div
          className="prose prose-lg max-w-none"
          dangerouslySetInnerHTML={{ __html: content }}
        />
      </div>
    </>
  );
}
