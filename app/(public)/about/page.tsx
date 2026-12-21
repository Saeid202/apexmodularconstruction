import { Metadata } from "next";
import { PageHeader } from "@/components/ui/PageHeader";
import {
  Compass,
  Factory,
  Boxes,
  ShieldCheck,
  Ship,
  MapPin,
  Globe2,
} from "lucide-react";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "About Us",
  description:
    "Apex Modular Construction is a Canadian construction and manufacturing solutions company with an office in China — connecting your building projects with China's manufacturing capabilities.",
};

const GOLD = "#D4AF37";
const PURPLE = "#4B1D8F";

const services = [
  {
    icon: Compass,
    title: "Project Design & Configuration",
    description:
      "Helping customers define their building requirements, layouts, dimensions, and specifications.",
  },
  {
    icon: Factory,
    title: "Manufacturing Coordination",
    description:
      "Connecting projects with suitable factories and managing the manufacturing process.",
  },
  {
    icon: Boxes,
    title: "Building Materials & Components",
    description:
      "Sourcing and coordinating the production of structural systems, insulated panels, doors, windows, kitchens, bathrooms, and other building components.",
  },
  {
    icon: ShieldCheck,
    title: "Quality Control",
    description:
      "Coordinating inspections and production quality checks.",
  },
  {
    icon: Ship,
    title: "International Logistics",
    description:
      "Managing shipping and delivery from China to the customer's project site.",
  },
];

export default function AboutPage() {
  return (
    <main className="bg-[#FAF9FC] text-gray-900">
      <PageHeader
        eyebrow="Our Story"
        title={
          <>
            About <span style={{ color: PURPLE }}>Apex Modular Construction</span>
          </>
        }
        subtitle="Building Across Borders. From China to Your Site."
      />

      {/* Intro — wide two-column layout */}
      <section className="container mx-auto max-w-7xl px-6 py-14">
        <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
          <div>
            <span
              className="mb-4 inline-block rounded-full border px-3 py-1 text-xs font-black uppercase tracking-widest"
              style={{ color: PURPLE, borderColor: `${PURPLE}20`, backgroundColor: `${PURPLE}0A` }}
            >
              Canadian Company · China Office
            </span>
            <h2 className="text-3xl font-black tracking-tight text-gray-900 sm:text-4xl">
              Building Across Borders. From China to Your Site.
            </h2>
            <p className="mt-5 text-base leading-relaxed text-gray-600">
              <strong className="font-bold text-gray-900">Apex Modular Construction</strong> is a
              Canadian construction and manufacturing solutions company with an office in China. We
              help businesses, developers, contractors, and property owners bring their building
              projects to life by connecting them with China&apos;s manufacturing capabilities.
            </p>
            <p className="mt-4 text-base leading-relaxed text-gray-600">
              From project design and engineering coordination to factory selection, manufacturing,
              quality control, and international shipping, Apex manages the process of turning
              building concepts into manufactured products delivered directly to your project site.
            </p>
          </div>

          <div className="relative overflow-hidden rounded-3xl shadow-lg">
            <img
              src="https://images.unsplash.com/photo-1504307651254-35680f356dfd?w=1200&q=80"
              alt="Construction site"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/30 to-transparent" />
          </div>
        </div>
      </section>

      {/* What We Do — full-width band with card grid */}
      <section className="border-y border-gray-100 bg-white py-16">
        <div className="container mx-auto max-w-7xl px-6">
          <div className="mb-10 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <p
                className="mb-2 text-xs font-bold uppercase tracking-[0.3em]"
                style={{ color: GOLD }}
              >
                What We Do
              </p>
              <h2 className="text-3xl font-black tracking-tight text-gray-900 sm:text-4xl">
                We make it easier to build with China&apos;s manufacturing industry.
              </h2>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-gray-500">
              Our team works with customers to understand their project requirements, identify
              suitable manufacturers, coordinate production, and arrange delivery to the
              destination site.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((s) => {
              const Icon = s.icon;
              return (
                <div
                  key={s.title}
                  className="group rounded-2xl border border-gray-100 bg-[#FAF9FC] p-6 shadow-sm transition-all duration-300 hover:border-[#D4AF37]/40 hover:shadow-lg"
                >
                  <span
                    className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl border border-gray-100 bg-white shadow-sm"
                  >
                    <Icon className="h-5 w-5" style={{ color: PURPLE }} />
                  </span>
                  <h3 className="text-lg font-black tracking-tight text-gray-900">{s.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-gray-500">{s.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Canada-Based. Connected to China. — two-column split */}
      <section className="container mx-auto max-w-7xl px-6 py-16">
        <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
          <div>
            <div className="mb-4 flex items-center gap-3">
              <MapPin className="h-5 w-5" style={{ color: GOLD }} />
              <p className="text-xs font-black uppercase tracking-widest" style={{ color: PURPLE }}>
                Where We Operate
              </p>
            </div>
            <h2 className="text-3xl font-black tracking-tight text-gray-900 sm:text-4xl">
              Canada-Based. Connected to China.
            </h2>
            <p className="mt-5 text-base leading-relaxed text-gray-600">
              Apex operates from Canada with an office in China, giving our customers access to
              manufacturing capabilities, local coordination, and international supply chains.
            </p>
            <p className="mt-4 text-base leading-relaxed text-gray-600">
              We bridge the gap between customers in international markets and manufacturers in
              China, making cross-border construction projects simpler, more accessible, and more
              efficient.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
              <Globe2 className="mb-3 h-6 w-6" style={{ color: GOLD }} />
              <h3 className="text-base font-black text-gray-900">Canada</h3>
              <p className="mt-2 text-sm leading-relaxed text-gray-500">
                Headquarters and project coordination for customers across international markets.
              </p>
            </div>
            <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
              <Factory className="mb-3 h-6 w-6" style={{ color: GOLD }} />
              <h3 className="text-base font-black text-gray-900">China</h3>
              <p className="mt-2 text-sm leading-relaxed text-gray-500">
                Local office and manufacturing coordination at the source of production.
              </p>
            </div>
            <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm sm:col-span-2">
              <Ship className="mb-3 h-6 w-6" style={{ color: GOLD }} />
              <h3 className="text-base font-black text-gray-900">Cross-Border Delivery</h3>
              <p className="mt-2 text-sm leading-relaxed text-gray-500">
                International shipping managed from the factory floor to your project site.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Closing band */}
      <section
        className="relative overflow-hidden py-20"
        style={{ background: "linear-gradient(135deg, #1D0A3A, #351368)" }}
      >
        <div className="container mx-auto max-w-7xl px-6 text-center">
          <p
            className="mb-3 text-xs font-black uppercase tracking-[0.3em]"
            style={{ color: GOLD }}
          >
            From Your Project to Your Site
          </p>
          <h2 className="mx-auto max-w-4xl text-3xl font-black tracking-tight text-white sm:text-4xl">
            You bring the project. We connect the manufacturing, coordinate the process, and
            deliver to your site.
          </h2>
          <p className="mx-auto mt-5 max-w-3xl text-base leading-relaxed text-gray-300">
            Whether you are planning a modular home, a villa, or a small residential building, Apex
            helps coordinate the journey from initial requirements to factory production and final
            delivery.
          </p>
          <p className="mt-8 text-sm font-bold uppercase tracking-[0.25em] text-white/80">
            Apex Modular Construction — Configure. Manufacture. Deliver.
          </p>
        </div>
      </section>
    </main>
  );
}
