import { Link, useLocation } from "react-router-dom";
import { Button } from "./ui/button";
import { LogOut, User, FileText, ClipboardList } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useUserRole } from "@/hooks/useUserRole";
import LanguageSwitcher from "./LanguageSwitcher";
import GlueMark from "./GlueMark";

const Navigation = () => {
  const location = useLocation();
  const { t } = useTranslation();
  const { isAnyAdmin, loading } = useUserRole();
  const handleLogout = () => {
    window.close();
  };
  if (loading) return null;
  const isActive = (path: string) => location.pathname === path;
  return (
    <nav className="border-b border-border">
      <div className="container mx-auto px-4 py-4">
        <div className="flex items-center justify-between gap-4">
          <Link to={isAnyAdmin ? "/dashboard" : "/surveys"} className="flex items-center gap-2">
            <GlueMark compact />
          </Link>

          <div className="flex items-center gap-2">
            {isAnyAdmin && (
              <Link to="/profile">
                <Button variant={isActive("/profile") ? "default" : "ghost"} size="sm" className="gap-2">
                  <User className="h-4 w-4" />
                  {t("nav.profile")}
                </Button>
              </Link>
            )}

            {isAnyAdmin && (
              <Link to="/surveys-admin">
                <Button variant={isActive("/surveys-admin") ? "default" : "ghost"} size="sm" className="gap-2">
                  <FileText className="h-4 w-4" />
                  {t("nav.surveysAdmin")}
                </Button>
              </Link>
            )}

            <Link to="/surveys">
              <Button variant={isActive("/surveys") ? "default" : "ghost"} size="sm" className="gap-2">
                <ClipboardList className="h-4 w-4" />
                {t("nav.fillSurvey")}
              </Button>
            </Link>

            <LanguageSwitcher />

            <Button variant="outline" size="sm" onClick={handleLogout} className="gap-2">
              <LogOut className="h-4 w-4" />
              {t("nav.logout")}
            </Button>
          </div>
        </div>
      </div>
    </nav>
  );
};
export default Navigation;
