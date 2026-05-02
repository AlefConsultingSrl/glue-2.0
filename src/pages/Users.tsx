import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import Navigation from "@/components/Navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Shield, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { useUserRole } from "@/hooks/useUserRole";

const Users = () => {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const { isAdmin, loading: roleLoading } = useUserRole();
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!roleLoading && !isAdmin) {
      toast.error(t("toast.accessDenied"));
      navigate("/surveys");
    }
  }, [roleLoading, isAdmin, navigate, t]);

  useEffect(() => { if (isAdmin) loadUsers(); }, [isAdmin]);

  const loadUsers = async () => {
    const { data: profiles } = await supabase.from("profiles").select("*").order("created_at", { ascending: false });
    if (profiles) {
      const usersWithRoles = await Promise.all(
        profiles.map(async (profile) => {
          const { data: roleData } = await supabase.from("user_roles").select("role").eq("user_id", profile.id);
          const isAdmin = roleData?.some((r) => r.role === "admin") || false;
          return { ...profile, isAdmin };
        })
      );
      setUsers(usersWithRoles);
    }
    setLoading(false);
  };

  const toggleAdmin = async (userId: string, currentlyAdmin: boolean) => {
    try {
      if (currentlyAdmin) {
        await supabase.from("user_roles").delete().eq("user_id", userId).eq("role", "admin");
        toast.success(t("toast.adminRoleRemoved"));
      } else {
        await supabase.from("user_roles").insert({ user_id: userId, role: "admin" });
        toast.success(t("toast.adminRoleAssigned"));
      }
      await loadUsers();
    } catch {
      toast.error(t("toast.roleUpdateError"));
    }
  };

  const deleteSelectedUsers = async () => {
    if (selectedIds.length === 0) return;
    setDeleting(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error(t("toast.notAuthenticated"));
      const response = await supabase.functions.invoke("delete-user", { body: { user_ids: selectedIds } });
      if (response.error) throw response.error;
      const result = response.data;
      if (result.success) {
        toast.success(t("toast.usersDeleted", { count: result.deleted }));
      } else if (result.partial) {
        const failed = result.results.filter((r: any) => !r.success).length;
        toast.warning(t("toast.usersDeletedPartial", { ok: result.results.length - failed, fail: failed }));
      }
      setSelectedIds([]);
      await loadUsers();
    } catch (error: any) {
      toast.error(t("toast.deleteError", { msg: error.message || t("toast.unknownError") }));
    } finally {
      setDeleting(false);
      setDeleteDialogOpen(false);
    }
  };

  const filteredUsers = users.filter(
    (user) =>
      user.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.full_name?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const toggleSelect = (userId: string) => {
    setSelectedIds((prev) => prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]);
  };

  const toggleSelectAll = () => {
    const nonAdminIds = filteredUsers.filter((u) => !u.isAdmin).map((u) => u.id);
    const allSelected = nonAdminIds.every((id) => selectedIds.includes(id));
    setSelectedIds(allSelected ? [] : nonAdminIds);
  };

  const dateLocale = i18n.language?.startsWith("en") ? "en-US" : "it-IT";

  if (loading || roleLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <h1 className="text-4xl font-bold text-primary animate-pulse">GLUE</h1>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-muted/20 to-background">
      <Navigation />
      <div className="container mx-auto px-4 py-8">
        <div className="space-y-6">
          <h1 className="text-4xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
            {t("users.title")}
          </h1>

          <Card className="border-2 shadow-[var(--shadow-medium)]">
            <CardHeader>
              <div className="flex items-center justify-between gap-4 flex-wrap">
                <CardTitle>{t("users.registered")}</CardTitle>
                <div className="flex items-center gap-2">
                  {selectedIds.length > 0 && (
                    <Button variant="destructive" size="sm" onClick={() => setDeleteDialogOpen(true)} disabled={deleting}>
                      <Trash2 className="h-4 w-4 mr-1" />
                      {t("users.deleteSelected", { count: selectedIds.length })}
                    </Button>
                  )}
                  <Input placeholder={t("users.searchPlaceholder")} value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="max-w-xs border-2" />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12">
                      <Checkbox
                        checked={
                          filteredUsers.filter((u) => !u.isAdmin).length > 0 &&
                          filteredUsers.filter((u) => !u.isAdmin).every((u) => selectedIds.includes(u.id))
                        }
                        onCheckedChange={toggleSelectAll}
                      />
                    </TableHead>
                    <TableHead>{t("users.name")}</TableHead>
                    <TableHead>{t("users.email")}</TableHead>
                    <TableHead>{t("users.registrationDate")}</TableHead>
                    <TableHead>{t("users.role")}</TableHead>
                    <TableHead className="text-right">{t("common.actions")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredUsers.map((user) => (
                    <TableRow key={user.id} className={selectedIds.includes(user.id) ? "bg-muted/50" : ""}>
                      <TableCell>
                        <Checkbox checked={selectedIds.includes(user.id)} onCheckedChange={() => toggleSelect(user.id)} disabled={user.isAdmin} />
                      </TableCell>
                      <TableCell className="font-medium">{user.full_name || "-"}</TableCell>
                      <TableCell>{user.email}</TableCell>
                      <TableCell>{new Date(user.created_at).toLocaleDateString(dateLocale)}</TableCell>
                      <TableCell>
                        {user.isAdmin ? (
                          <Badge variant="default" className="bg-secondary">
                            <Shield className="h-3 w-3 mr-1" />
                            {t("users.admin")}
                          </Badge>
                        ) : (
                          <Badge variant="outline">{t("users.user")}</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button variant="outline" size="sm" onClick={() => toggleAdmin(user.id, user.isAdmin)}>
                            <Shield className="h-4 w-4" />
                          </Button>
                          <Button variant="destructive" size="sm" disabled={user.isAdmin}
                            onClick={() => { setSelectedIds([user.id]); setDeleteDialogOpen(true); }}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      </div>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("users.confirmDeleteTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("users.confirmDeleteDesc", { count: selectedIds.length })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={deleteSelectedUsers} disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {deleting ? t("common.deleting") : t("common.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default Users;
