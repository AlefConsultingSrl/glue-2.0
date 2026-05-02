import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Languages } from "lucide-react";

const LanguageSwitcher = ({ className = "" }: { className?: string }) => {
  const { i18n, t } = useTranslation();
  const current = i18n.language?.startsWith("en") ? "en" : "it";

  const toggle = () => {
    const next = current === "it" ? "en" : "it";
    i18n.changeLanguage(next);
  };

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={toggle}
      className={`gap-2 rounded-full font-semibold ${className}`}
      aria-label={t("language.switchTo")}
      title={t("language.switchTo")}
    >
      <Languages className="h-4 w-4" />
      <span className={current === "it" ? "text-primary" : "text-muted-foreground"}>IT</span>
      <span className="text-muted-foreground">/</span>
      <span className={current === "en" ? "text-primary" : "text-muted-foreground"}>EN</span>
    </Button>
  );
};

export default LanguageSwitcher;
