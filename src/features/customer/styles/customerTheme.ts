export const CUSTOMER_THEME = {
  gradients: {
    heroBanner:
      "bg-gradient-to-r from-purple-700 via-purple-800 to-indigo-900 text-white",
    modalHeader:
      "bg-gradient-to-r from-purple-700 to-indigo-700 text-white",
  },

  surfaces: {
    card: "rounded-3xl border border-purple-200/80 bg-white/95 shadow-lg dark:border-slate-800 dark:bg-slate-900/95",
    cardSubtle:
      "rounded-2xl border border-slate-200/80 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-800/60",
    modalBackdrop:
      "fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-3 backdrop-blur-sm sm:p-5",
    modalShell:
      "relative flex w-full flex-col overflow-hidden rounded-3xl border border-purple-200/80 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900",
    dropzone:
      "rounded-2xl border-2 border-dashed border-purple-200/90 bg-purple-50/30 dark:border-slate-800 dark:bg-slate-800/30",
    headerBar:
      "sticky top-0 z-40 w-full border-b border-purple-100 bg-white/90 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-950/90",
  },

  buttons: {
    base: "inline-flex cursor-pointer items-center justify-center gap-2 font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500 disabled:cursor-not-allowed disabled:opacity-55",
    sizes: {
      sm: "rounded-xl px-3.5 py-2 text-xs",
      md: "rounded-xl px-4 py-2.5 text-xs sm:text-sm",
      lg: "rounded-2xl px-6 py-3.5 text-sm font-extrabold",
    },
    variants: {
      primary:
        "bg-purple-700 text-white shadow-lg shadow-purple-700/25 hover:bg-purple-800",
      indigo:
        "bg-indigo-600 text-white shadow-lg shadow-indigo-600/25 hover:bg-indigo-700",
      dark:
        "bg-slate-900 text-white hover:bg-slate-800 dark:bg-purple-700 dark:hover:bg-purple-800",
      softPurple:
        "border border-purple-200 bg-purple-50 text-purple-800 hover:bg-purple-100 dark:border-purple-800 dark:bg-purple-950/50 dark:text-purple-200 dark:hover:bg-purple-900/60",
      outline:
        "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700",
      danger:
        "bg-red-600 text-white hover:bg-red-700",
      success:
        "bg-emerald-600 text-white hover:bg-emerald-700",
      white:
        "bg-white text-purple-900 shadow-lg hover:bg-purple-50",
    },
  },

  badges: {
    base: "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold",
    variants: {
      purple:
        "bg-purple-100 text-purple-800 dark:bg-purple-950/70 dark:text-purple-300",
      indigo:
        "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300",
      emerald:
        "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300",
      amber:
        "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
      red:
        "bg-red-100 text-red-700 dark:bg-red-950/70 dark:text-red-300",
      neutral:
        "rounded-md bg-slate-100 font-mono text-slate-700 dark:bg-slate-800 dark:text-slate-300",
      glass:
        "bg-white/15 text-white font-semibold",
    },
  },

  alerts: {
    base: "flex items-start gap-2.5 rounded-2xl border p-3.5 text-xs font-medium",
    variants: {
      error:
        "border-red-200 bg-red-50 font-semibold text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300",
      warning:
        "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200",
      info:
        "border-purple-200 bg-purple-50/80 text-purple-900 dark:border-purple-900/50 dark:bg-purple-950/40 dark:text-purple-200",
      success:
        "border-emerald-200 bg-emerald-50/80 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300",
    },
  },

  inputs: {
    field:
      "w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900 placeholder:font-sans placeholder:font-normal placeholder:normal-case placeholder:tracking-normal focus:border-purple-600 focus:outline-none disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-white",
    select:
      "w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-900 focus:border-purple-600 focus:outline-none disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-white",
    label:
      "mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400",
  },

  iconBoxes: {
    purple:
      "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300",
    indigo:
      "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300",
    red:
      "flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-red-100 text-red-600 dark:bg-red-950/60 dark:text-red-400",
  },
} as const;

export type CustomerButtonVariant = keyof typeof CUSTOMER_THEME.buttons.variants;
export type CustomerButtonSize = keyof typeof CUSTOMER_THEME.buttons.sizes;
export type CustomerBadgeVariant = keyof typeof CUSTOMER_THEME.badges.variants;
export type CustomerAlertVariant = keyof typeof CUSTOMER_THEME.alerts.variants;