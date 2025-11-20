import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

const Index = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        navigate("/dashboard");
      } else {
        setLoading(false);
      }
    };
    checkSession();
  }, [navigate]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="text-center">
          <h1 className="text-4xl font-bold text-primary animate-pulse">GLUE</h1>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-background via-muted/30 to-background px-4">
      <div className="text-center space-y-8 max-w-2xl animate-in fade-in duration-700">
        <div className="space-y-4">
          <h1 className="text-7xl md:text-8xl font-bold bg-gradient-to-r from-primary via-accent to-secondary bg-clip-text text-transparent">
            GLUE
          </h1>
          <p className="text-xl md:text-2xl text-muted-foreground font-medium tracking-wide">
            Sticking together like GLUE
          </p>
        </div>
        
        <div className="pt-8">
          <Button 
            variant="hero" 
            size="lg"
            onClick={() => navigate("/auth")}
            className="text-lg px-12 py-6 h-auto rounded-2xl"
          >
            Inizia
          </Button>
        </div>
      </div>
    </div>
  );
};

export default Index;
