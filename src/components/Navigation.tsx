import { useEffect, useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "./ui/button";
import { LogOut, User, Users, FileText, ClipboardList } from "lucide-react";
import { toast } from "sonner";
import logoGlue from "@/assets/logo-glue.png";

const Navigation = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkRole = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: roles } = await supabase
          .from('user_roles')
          .select('role')
          .eq('user_id', user.id)
          .eq('role', 'admin')
          .single();
        
        setIsAdmin(!!roles);
      }
      setLoading(false);
    };

    checkRole();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(() => {
      checkRole();
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    toast.success("Disconnessione effettuata");
    navigate("/");
  };

  if (loading) return null;

  const isActive = (path: string) => location.pathname === path;

  return (
    <nav className="border-b-2 border-border bg-card shadow-[var(--shadow-soft)]">
      <div className="container mx-auto px-4 py-4">
        <div className="flex items-center justify-between">
          <Link to="/dashboard" className="flex items-center gap-2">
            <img src={logoGlue} alt="GLUE Logo" className="h-10 w-auto" />
          </Link>
          
          <div className="flex items-center gap-2">
            <Link to="/profile">
              <Button 
                variant={isActive("/profile") ? "default" : "ghost"}
                size="sm"
                className="gap-2"
              >
                <User className="h-4 w-4" />
                Profilo
              </Button>
            </Link>
            
            {isAdmin && (
              <>
                <Link to="/users">
                  <Button 
                    variant={isActive("/users") ? "default" : "ghost"}
                    size="sm"
                    className="gap-2"
                  >
                    <Users className="h-4 w-4" />
                    Utenti
                  </Button>
                </Link>
                
                <Link to="/surveys-admin">
                  <Button 
                    variant={isActive("/surveys-admin") ? "default" : "ghost"}
                    size="sm"
                    className="gap-2"
                  >
                    <FileText className="h-4 w-4" />
                    Survey Admin
                  </Button>
                </Link>
              </>
            )}
            
            <Link to="/surveys">
              <Button 
                variant={isActive("/surveys") ? "default" : "ghost"}
                size="sm"
                className="gap-2"
              >
                <ClipboardList className="h-4 w-4" />
                Compila Survey
              </Button>
            </Link>
            
            <Button 
              variant="outline"
              size="sm"
              onClick={handleLogout}
              className="gap-2"
            >
              <LogOut className="h-4 w-4" />
              Esci
            </Button>
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navigation;
