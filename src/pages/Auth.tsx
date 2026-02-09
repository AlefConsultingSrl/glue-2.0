import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import logoGlue from "@/assets/logo-glue.png";

const USER_DEFAULT_PASSWORD = "glue_user_default_2024!";

const Auth = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  
  // Admin login state
  const [adminForm, setAdminForm] = useState({ email: "", password: "" });
  
  // User login state
  const [userEmail, setUserEmail] = useState("");

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: adminForm.email,
        password: adminForm.password,
      });

      if (error) throw error;

      toast.success("Accesso effettuato con successo!");
      navigate("/dashboard");
    } catch (error: any) {
      toast.error(error.message || "Si è verificato un errore");
    } finally {
      setLoading(false);
    }
  };

  const handleUserLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Try to sign in first
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: userEmail,
        password: USER_DEFAULT_PASSWORD,
      });

      if (signInError) {
        // If user doesn't exist, sign up automatically
        if (signInError.message.includes("Invalid login credentials")) {
          const { error: signUpError } = await supabase.auth.signUp({
            email: userEmail,
            password: USER_DEFAULT_PASSWORD,
          });

          if (signUpError) throw signUpError;

          // Auto-confirm is enabled, so sign in immediately
          const { error: retryError } = await supabase.auth.signInWithPassword({
            email: userEmail,
            password: USER_DEFAULT_PASSWORD,
          });

          if (retryError) throw retryError;
        } else {
          throw signInError;
        }
      }

      toast.success("Accesso effettuato!");
      navigate("/surveys");
    } catch (error: any) {
      toast.error(error.message || "Si è verificato un errore");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-background via-muted/30 to-background px-4">
      <Card className="w-full max-w-md shadow-[var(--shadow-medium)] border-2">
        <CardHeader className="space-y-1">
          <div className="text-center mb-6">
            <img src={logoGlue} alt="GLUE Logo" className="h-24 w-auto mx-auto mb-4" />
          </div>
          <CardTitle className="text-2xl text-center">Accedi</CardTitle>
          <CardDescription className="text-center">
            Scegli come accedere alla piattaforma
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="user" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="user">Compila Survey</TabsTrigger>
              <TabsTrigger value="admin">Amministratore</TabsTrigger>
            </TabsList>

            <TabsContent value="user" className="space-y-4 mt-4">
              <p className="text-sm text-muted-foreground text-center">
                Inserisci la tua email per accedere e compilare le survey attive
              </p>
              <form onSubmit={handleUserLogin} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="userEmail">Email</Label>
                  <Input
                    id="userEmail"
                    type="email"
                    placeholder="nome@esempio.com"
                    value={userEmail}
                    onChange={(e) => setUserEmail(e.target.value)}
                    required
                    className="border-2"
                  />
                </div>

                <Button 
                  type="submit" 
                  className="w-full" 
                  variant="hero"
                  disabled={loading}
                >
                  {loading ? "Caricamento..." : "Accedi"}
                </Button>
              </form>
            </TabsContent>

            <TabsContent value="admin" className="space-y-4 mt-4">
              <p className="text-sm text-muted-foreground text-center">
                Accesso riservato agli amministratori
              </p>
              <form onSubmit={handleAdminLogin} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="adminEmail">Email</Label>
                  <Input
                    id="adminEmail"
                    type="email"
                    placeholder="admin@esempio.com"
                    value={adminForm.email}
                    onChange={(e) => setAdminForm({ ...adminForm, email: e.target.value })}
                    required
                    className="border-2"
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="adminPassword">Password</Label>
                  <Input
                    id="adminPassword"
                    type="password"
                    placeholder="••••••••"
                    value={adminForm.password}
                    onChange={(e) => setAdminForm({ ...adminForm, password: e.target.value })}
                    required
                    minLength={6}
                    className="border-2"
                  />
                </div>

                <Button 
                  type="submit" 
                  className="w-full" 
                  variant="hero"
                  disabled={loading}
                >
                  {loading ? "Caricamento..." : "Accedi"}
                </Button>
              </form>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
};

export default Auth;
