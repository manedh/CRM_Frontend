import { Building2, ShieldCheck, Users } from "lucide-react";

export default function StatsBar() {
  const stats = [
    [ShieldCheck, "10+", "PROJECTS"],
    [Building2, "2 Mn", "SPACE", "SQ. FT."],
    [Users, "180+", "HAPPY CLIENTS"],
  ];

  return (
    <section
      aria-label="Adimaya Group experience statistics"
      className="relative z-20 bg-white shadow-[0_8px_30px_rgba(0,0,0,.06)]"
    >
      <div className="container-site grid grid-cols-3 divide-x divide-slate-200">
        {stats.map(([Icon, value, a, b]) => (
          <div
            key={value}
            className="flex items-center gap-3 px-3 py-4 sm:px-7 sm:py-5"
          >
            <Icon className="text-brand-600" size={28} strokeWidth={1.5} />
            <div>
              <div className="text-2xl font-extrabold tracking-tight text-[#102017]">
                {value}
              </div>
              <div className="text-[8px] font-bold leading-3 tracking-wider text-slate-500">
                {a}
                {b ? <><br />{b}</> : null}
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
