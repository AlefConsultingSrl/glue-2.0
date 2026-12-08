import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";

const LanguageSwitcher = ({ className = "" }: { className?: string }) => {
  const { i18n, t } = useTranslation();
  const current = i18n.language?.startsWith("en") ? "en" : "it";

  const change = (lang: "it" | "en") => {
    if (lang !== current) i18n.changeLanguage(lang);
  };

  return (
    <div
      className={cn(
        "inline-flex h-10 items-center rounded-xl border border-border bg-transparent p-1 font-sans text-[13px] font-medium tracking-normal",
        className,
      )}
      role="group"
      aria-label={t("language.switchTo")}
    >
      {(["it", "en"] as const).map((lang) => (
        <button
          key={lang}
          type="button"
          onClick={() => change(lang)}
          className={cn(
            "h-8 rounded-lg px-3 font-sans tracking-normal uppercase transition-colors",
            current === lang
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground",
          )}
          aria-pressed={current === lang}
        >
          {lang}
        </button>
      ))}
    </div>
  );
};

export default LanguageSwitcher;
