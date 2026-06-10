import { Link, useNavigate, useLocation } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "./ui/button";
import { LogOut, User, Users, FileText, ClipboardList } from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { useUserRole } from "@/hooks/useUserRole";
import LanguageSwitcher from "./LanguageSwitcher";

const Navigation = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useTranslation();
  const { isSuperAdmin, isAnyAdmin, loading } = useUserRole();
  const handleLogout = async () => {
    await supabase.auth.signOut();
    toast.success(t("toast.logoutSuccess"));
    navigate("/");
  };
  if (loading) return null;
  const isActive = (path: string) => location.pathname === path;
  return (
    <nav className="border-b-2 border-border bg-card shadow-[var(--shadow-soft)]">
      <div className="container mx-auto px-4 py-4">
        <div className="flex items-center justify-between">
          <Link to={isAdmin ? "/dashboard" : "/surveys"} className="flex items-center gap-2">
            <img alt="GLUE Logo" className="h-10 w-auto" src="/lovable-uploads/5be2e1de-839f-494c-a1c9-86f8dd6d0404.png" />
          </Link>

          <div className="flex items-center gap-2">
          <Link to={isAnyAdmin ? "/dashboard" : "/surveys"} className="flex items-center gap-2">
            <img alt="GLUE Logo" className="h-10 w-auto" src="/lovable-uploads/5be2e1de-839f-494c-a1c9-86f8dd6d0404.png" />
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

            {isSuperAdmin && (
              <Link to="/users">
                <Button variant={isActive("/users") ? "default" : "ghost"} size="sm" className="gap-2">
                  <Users className="h-4 w-4" />
                  {t("nav.users")}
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
