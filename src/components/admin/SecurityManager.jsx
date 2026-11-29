import { useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, LoaderCircle, MailPlus, RefreshCw, Shield, UserRoundCog } from "lucide-react";
import { supabase } from "../../lib/supabase";

export default function SecurityManager({ currentUserId }) {
  const [users, setUsers] = useState([]);
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState("editor");
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const invoke = async (body) => {
    const { data, error: invokeError } = await supabase.functions.invoke("admin-management", { body });
    if (invokeError) throw invokeError;
    if (data?.error) throw new Error(data.error);
    return data;
  };

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const data = await invoke({ action: "list" });
      setUsers(data.users || []);
    } catch (loadError) { setError(loadError.message || "Could not load administrator accounts."); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function invite(event) {
    event.preventDefault(); setWorking(true); setError(""); setSuccess("");
    try {
      await invoke({ action: "invite", email: email.trim(), fullName: fullName.trim(), role });
      setSuccess(`Invitation sent to ${email.trim()}. The account will appear after Supabase creates the invited user.`);
      setEmail(""); setFullName("");
      await load();
    } catch (inviteError) { setError(inviteError.message || "Invitation could not be sent."); }
    finally { setWorking(false); }
  }

  async function updateRole(user, nextRole) {
    if (user.id === currentUserId) { setError("You cannot change your own administrator role."); return; }
    if (!window.confirm(`Change ${user.email}'s role to ${nextRole.replace("_"," ")}?`)) return;
    setWorking(true); setError(""); setSuccess("");
    try { await invoke({ action: "set_role", userId: user.id, role: nextRole }); setSuccess("Administrator role updated."); await load(); }
    catch (updateError) { setError(updateError.message || "Role could not be updated."); }
    finally { setWorking(false); }
  }

  async function setAccess(user, suspended) {
    if (user.id === currentUserId) { setError("You cannot suspend your own account."); return; }
    if (!window.confirm(`${suspended ? "Suspend" : "Restore"} access for ${user.email}?`)) return;
    setWorking(true); setError(""); setSuccess("");
    try { await invoke({ action: suspended ? "suspend" : "restore", userId: user.id }); setSuccess(suspended ? "Account access suspended." : "Account access restored."); await load(); }
    catch (accessError) { setError(accessError.message || "Account access could not be changed."); }
    finally { setWorking(false); }
  }

  return <div>
    <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-[#a52d36]">Super Admin workspace</p><h1 className="mt-2 text-3xl font-bold">Security & administration</h1><p className="mt-2 text-sm text-[#68716b]">Invite administrators, assign roles and suspend or restore access.</p></div><button onClick={load} className="inline-flex items-center gap-2 rounded-lg border bg-white px-3 py-2.5 text-sm font-semibold"><RefreshCw size={16}/> Refresh</button></div>
    {error && <div className="mt-5 flex gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700"><AlertCircle size={17}/>{error}</div>}
    {success && <div className="mt-5 flex gap-2 rounded-lg bg-green-50 p-3 text-sm text-green-800"><CheckCircle2 size={17}/>{success}</div>}
    <form onSubmit={invite} className="mt-7 rounded-xl border bg-white p-5"><div className="flex items-center gap-2"><MailPlus size={19} className="text-[#a52d36]"/><h2 className="font-bold">Invite an administrator</h2></div><p className="mt-2 text-xs leading-5 text-[#929991]">The invitation is sent by a protected Supabase Edge Function. The invited person sets up their account through Supabase's invitation flow.</p><div className="mt-4 grid gap-4 md:grid-cols-3"><label className="text-sm font-semibold">Full name<input required maxLength={120} value={fullName} onChange={e=>setFullName(e.target.value)} className="mt-2 w-full rounded-lg border px-3 py-2.5 text-sm" /></label><label className="text-sm font-semibold">Email address<input required type="email" value={email} onChange={e=>setEmail(e.target.value)} className="mt-2 w-full rounded-lg border px-3 py-2.5 text-sm" /></label><label className="text-sm font-semibold">Role<select value={role} onChange={e=>setRole(e.target.value)} className="mt-2 w-full rounded-lg border bg-white px-3 py-2.5 text-sm"><option value="editor">Editor</option><option value="super_admin">Super Admin</option></select></label></div><button disabled={working} className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#a52d36] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{working?<LoaderCircle size={16} className="animate-spin"/>:<MailPlus size={16}/>} Send invitation</button></form>
    <section className="mt-8"><div className="flex items-center gap-2"><UserRoundCog size={19}/><h2 className="font-bold">Administrator accounts</h2></div>{loading?<div className="flex justify-center py-12"><LoaderCircle size={26} className="animate-spin text-[#a52d36]"/></div>:users.length?<div className="mt-3 overflow-x-auto rounded-xl border bg-white"><table className="w-full min-w-[720px] text-left text-sm"><thead className="bg-[#f7f6f2] text-xs uppercase text-[#68716b]"><tr><th className="p-4">Administrator</th><th className="p-4">Role</th><th className="p-4">Status</th><th className="p-4">Actions</th></tr></thead><tbody>{users.map(user=><tr key={user.id} className="border-t"><td className="p-4"><p className="font-semibold">{user.fullName || user.email}</p><p className="text-xs text-[#929991]">{user.email}</p></td><td className="p-4"><span className="rounded-full bg-[#f8e9e9] px-2.5 py-1 text-xs font-bold">{user.role?.replace("_"," ") || "unassigned"}</span></td><td className="p-4"><span className={`text-xs font-semibold ${user.suspended?"text-red-700":"text-green-700"}`}>{user.suspended?"Suspended":user.confirmed?"Active":"Invitation pending"}</span></td><td className="p-4"><div className="flex flex-wrap gap-2">{user.id!==currentUserId && <><select aria-label={`Change role for ${user.email}`} value={user.role || "editor"} disabled={working} onChange={e=>updateRole(user,e.target.value)} className="rounded-lg border bg-white px-2 py-1.5 text-xs"><option value="editor">Editor</option><option value="super_admin">Super Admin</option></select><button disabled={working} onClick={()=>setAccess(user,!user.suspended)} className="rounded-lg border px-2.5 py-1.5 text-xs font-semibold">{user.suspended?"Restore":"Suspend"}</button></>}</div></td></tr>)}</tbody></table></div>:<p className="mt-3 rounded-lg border border-dashed p-8 text-center text-sm text-[#929991]">No administrator accounts were returned.</p>}</section>
    <div className="mt-6 rounded-lg bg-[#f7f6f2] p-4 text-xs leading-5 text-[#68716b]"><Shield size={16} className="mb-2 text-[#a52d36]"/>Role changes and account suspension are performed server-side. Do not expose the Supabase service-role key in frontend environment variables.</div>
  </div>;
}
