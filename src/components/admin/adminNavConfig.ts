import {
  CalendarDays,
  ListChecks,
  Clock,
  BarChart3,
  UsersRound,
  Sparkles,
  BookOpen,
  MessageSquare,
  Settings,
  CreditCard,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";

export type AdminNavItem = {
  label: string;
  to: string;
  icon: LucideIcon;
  /** Slug do add-on em addon_definitions; quando inativo, mostra badge "Add-on" e redireciona */
  addonSlug?: string;
  /** Quando true, o item navega normalmente mesmo sem o add-on (a própria tela lida com o estado bloqueado/upgrade). */
  lockedInPage?: boolean;
  /** Lógica customizada de "ativo" baseada em pathname e hash */
  matchActive: (pathname: string, hash: string) => boolean;
};

export type AdminNavGroup = {
  label: string;
  items: AdminNavItem[];
};

export const ADMIN_NAV: AdminNavGroup[] = [
  {
    label: "Operação",
    items: [
      {
        label: "Agenda",
        to: "/admin",
        icon: CalendarDays,
        matchActive: (p, h) => p === "/admin" && h !== "#reservas",
      },
      {
        label: "Reservas",
        to: "/admin#reservas",
        icon: ListChecks,
        matchActive: (p, h) => p === "/admin" && h === "#reservas",
      },
    ],
  },
  {
    label: "Fila",
    items: [
      {
        label: "Fila de Espera",
        to: "/admin/waitlist",
        icon: Clock,
        matchActive: (p) => p.startsWith("/admin/waitlist"),
      },
    ],
  },
  {
    label: "Inteligência",
    items: [
      {
        label: "Analytics",
        to: "/admin/analytics",
        icon: BarChart3,
        matchActive: (p) => p.startsWith("/admin/analytics"),
      },
      {
        label: "CRM",
        to: "/admin/customers",
        icon: UsersRound,
        matchActive: (p) => p.startsWith("/admin/customers"),
      },
    ],
  },
  {
    label: "Produtos",
    items: [
      {
        label: "Experiências",
        to: "/admin/experiences",
        icon: Sparkles,
        matchActive: (p) => p.startsWith("/admin/experiences"),
      },
      {
        label: "Cardápio Digital",
        to: "/admin/menu-digital",
        icon: BookOpen,
        addonSlug: "digital-menu",
        matchActive: (p) => p.startsWith("/admin/menu-digital"),
      },
      {
        label: "Taxa de Reserva Garantida",
        to: "/admin/guarantee",
        icon: ShieldCheck,
        addonSlug: "guarantee-fee",
        lockedInPage: true,
        matchActive: (p) => p.startsWith("/admin/guarantee"),
      },
    ],
  },
  {
    label: "Sistema",
    items: [
      {
        label: "Comunicação",
        to: "/admin/settings#comunicacao",
        icon: MessageSquare,
        matchActive: (p, h) => p === "/admin/settings" && h === "#comunicacao",
      },
      {
        label: "Configurações",
        to: "/admin/settings",
        icon: Settings,
        matchActive: (p, h) => p.startsWith("/admin/settings") && h !== "#comunicacao",
      },
      {
        label: "Plano",
        to: "/admin/subscription",
        icon: CreditCard,
        matchActive: (p) => p === "/admin/subscription",
      },
    ],
  },
];