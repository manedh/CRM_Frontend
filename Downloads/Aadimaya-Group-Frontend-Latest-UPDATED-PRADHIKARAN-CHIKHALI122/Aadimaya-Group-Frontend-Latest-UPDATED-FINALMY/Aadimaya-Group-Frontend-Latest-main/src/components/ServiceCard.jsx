import { ArrowRight } from "lucide-react";

export default function ServiceCard({ service, onLearnMore }) {
  return (
    <article className="service-card group relative min-h-[420px] overflow-hidden rounded-[22px] border border-slate-200 bg-white shadow-[0_12px_35px_rgba(16,32,23,.06)]">
      <div className="absolute inset-0">
        <img src={service.image} alt={service.title} className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#071b10]/95 via-[#071b10]/35 to-transparent" />
      </div>
      <div className="relative z-10 flex min-h-[420px] flex-col justify-end p-6 text-white">
        <div className="mb-auto text-4xl font-extrabold text-white/35">{service.no}</div>
        <div className="mb-3 h-px w-10 bg-brand-500" />
        <h3 className="max-w-[280px] text-2xl font-extrabold uppercase tracking-[-.02em]">{service.title}</h3>
        <p className="mt-3 max-w-[300px] text-sm leading-6 text-white/75">{service.text}</p>
        <button onClick={() => onLearnMore(service)} className="mt-5 inline-flex w-fit items-center gap-2 text-[10px] font-extrabold uppercase tracking-widest text-white">
          Explore service <span className="grid h-7 w-7 place-items-center rounded-full bg-brand-600"><ArrowRight size={14}/></span>
        </button>
      </div>
    </article>
  );
}
