import { ArrowRight } from 'lucide-react';
import heroAtelierImg from '../assets/images/hero_seraphim_atelier_1795810950014.jpg';

interface HeroSectionProps {
  onExploreCatalog: () => void;
  totalProducts: number;
}

export function HeroSection({ onExploreCatalog, totalProducts }: HeroSectionProps) {
  return (
    <section className="border-b border-[#E5E2DC] bg-[#FAF9F6]">
      <div className="mx-auto grid max-w-7xl grid-cols-1 items-stretch lg:grid-cols-12">
        {/* Left editorial column */}
        <div className="flex flex-col justify-between px-4 py-12 sm:px-6 lg:col-span-5 lg:px-8 lg:py-16">
          <div>
            <p className="text-xs font-medium tracking-widest text-[#6B6963] uppercase">
              Autumn Edition · Architectural Objects
            </p>
            <h1 className="mt-4 font-serif text-[clamp(2.4rem,4vw,3.75rem)] font-medium leading-[1.06] tracking-tight text-[#141413] text-balance">
              Objects of Quiet Permanence
            </h1>
            <p className="mt-5 max-w-md text-[15px] leading-relaxed text-[#57534E]">
              Carved alabaster luminaires, high-fire stoneware vessels, and precision-milled
              acoustic instruments crafted in small numbered studio runs.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onExploreCatalog}
                className="inline-flex items-center gap-2.5 rounded-md bg-[#141413] px-6 py-3 text-sm font-medium text-[#FAF9F6] transition-all duration-150 hover:bg-[#2C2A27] cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#141413]"
              >
                <span>Explore Catalog</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="mt-10 grid grid-cols-3 gap-4 border-t border-[#E5E2DC] pt-6">
            <div>
              <p className="font-mono text-lg font-medium tabular-nums text-[#141413]">
                {totalProducts}
              </p>
              <p className="mt-0.5 text-xs text-[#6B6963]">Curated Editions</p>
            </div>
            <div>
              <p className="font-mono text-lg font-medium tabular-nums text-[#141413]">$400+</p>
              <p className="mt-0.5 text-xs text-[#6B6963]">Free Courier</p>
            </div>
            <div>
              <p className="font-mono text-lg font-medium tabular-nums text-[#141413]">48h</p>
              <p className="mt-0.5 text-xs text-[#6B6963]">Atelier Dispatch</p>
            </div>
          </div>
        </div>

        {/* Right full-bleed architectural photography */}
        <div className="relative min-h-[300px] bg-[#ECE8DF] lg:col-span-7 lg:min-h-[520px]">
          <img
            src={heroAtelierImg}
            alt="Seraphim architectural travertine console with brushed bronze table lamp and stoneware vessel"
            referrerPolicy="no-referrer"
            fetchPriority="high"
            decoding="sync"
            className="h-full w-full object-cover lg:h-full"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent lg:bg-gradient-to-r lg:from-black/10 lg:via-transparent lg:to-transparent" />
          <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between text-xs text-white/95 sm:bottom-6 sm:left-6 sm:right-6">
            <span className="bg-black/45 px-3 py-1.5 backdrop-blur-xs rounded-sm">
              Monolith Alabaster Lamp · Kuro Vessel · Roman Travertine Console
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
