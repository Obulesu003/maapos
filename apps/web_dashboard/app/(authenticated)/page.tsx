"use client";

import Link from 'next/link';
import { ChefHat, Users, BarChart3, ArrowRight, Monitor, Shield, BookOpen } from 'lucide-react';

export default function Home() {
  const modules = [
    {
      name: "Inventory",
      desc: "Recipes, Suppliers, Costing",
      href: "/inventory/recipe",
      icon: ChefHat,
      color: "text-emerald-400",
      bg: "bg-emerald-500/10",
      ariaLabel: "Open Inventory module for recipes, suppliers, and costing management"
    },
    {
      name: "CRM",
      desc: "Segments, Campaigns",
      href: "/crm/segments",
      icon: Users,
      color: "text-blue-400",
      bg: "bg-blue-500/10",
      ariaLabel: "Open CRM module for customer segments and campaigns"
    },
    {
      name: "Analytics",
      desc: "Leakage, TAT, Reports",
      href: "/analytics/leakage",
      icon: BarChart3,
      color: "text-purple-400",
      bg: "bg-purple-500/10",
      ariaLabel: "Open Analytics module for leakage reports and turn around time"
    },
    {
      name: "Stock Reports",
      desc: "Detailed Sold History",
      href: "/admin/stock-reports",
      icon: BarChart3,
      color: "text-indigo-400",
      bg: "bg-indigo-500/10",
      ariaLabel: "Open Stock Reports for detailed sold history"
    },
    {
      name: "KDS Management",
      desc: "Kitchen Display, Stations, Analytics",
      href: "/kds-manage",
      icon: Monitor,
      color: "text-orange-400",
      bg: "bg-orange-500/10",
      ariaLabel: "Open KDS Management for kitchen display system, station management, and analytics"
    },
    {
      name: "Audit Logs",
      desc: "Compliance, Activity Trail",
      href: "/audit-logs",
      icon: Shield,
      color: "text-rose-400",
      bg: "bg-rose-500/10",
      ariaLabel: "Open Audit Logs for compliance and activity trail"
    },
    {
      name: "Khata Book",
      desc: "Credit Ledger, Payments",
      href: "/khata-book",
      icon: BookOpen,
      color: "text-amber-400",
      bg: "bg-amber-500/10",
      ariaLabel: "Open Khata Book for credit ledger and payment tracking"
    },
  ];

  return (
    <main
      className="min-h-screen p-8 flex flex-col items-center justify-center"
      role="main"
      aria-label="Dashboard home page"
    >
      <div className="max-w-4xl w-full">
        <h1 className="text-5xl font-bold mb-4 bg-clip-text text-transparent bg-gradient-to-r from-indigo-400 to-cyan-400 font-display">
          Maa Prime
        </h1>
        <p className="text-slate-400 text-xl mb-12">
          Restaurant Owner Dashboard
        </p>

        {/* Module Cards */}
        <nav aria-label="Dashboard modules">
          <ul className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 list-none p-0 m-0">
            {modules.map((m) => {
              const Icon = m.icon;
              return (
                <li key={m.name}>
                  <Link
                    href={m.href}
                    className="group block p-8 rounded-3xl border border-white/10 bg-white/5 backdrop-blur-xl hover:bg-white/10 transition-all hover:scale-105 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 focus:ring-offset-slate-900"
                    aria-label={m.ariaLabel}
                  >
                    <div
                      className={`w-14 h-14 rounded-2xl flex items-center justify-center mb-6 ${m.bg} ${m.color}`}
                      aria-hidden="true"
                    >
                      <Icon size={32} aria-hidden="true" />
                    </div>
                    <h2 className="text-2xl font-bold mb-2">{m.name}</h2>
                    <p className="text-slate-400 mb-6">{m.desc}</p>
                    <div className="flex items-center text-sm font-bold text-white group-hover:gap-2 transition-all">
                      Open Module
                      <ArrowRight size={16} className="ml-1" aria-hidden="true" />
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Skip to content link for keyboard users */}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-indigo-600 focus:text-white focus:rounded"
        >
          Skip to main content
        </a>
      </div>
    </main>
  );
}
