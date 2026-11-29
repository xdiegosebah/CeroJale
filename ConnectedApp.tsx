import {
  Children,
  isValidElement,
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { COURSE_CATALOG, type CourseOffering } from "./courseCatalog";
import type { Session } from "@supabase/supabase-js";
import {
  BookOpen,
  CalendarDays,
  Clock,
  LogOut,
  Search,
  Star,
  UserRound,
  RefreshCw,
  ShieldCheck,
  GraduationCap,
  MapPin,
  Monitor,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  CircleHelp,
  LoaderCircle,
} from "lucide-react";
import { supabase, friendlyError } from "../lib/supabase";
import { CeroJaleMiniSidebar } from "./components/CeroJaleLogo";
import "../styles/accessibility.css";
import { DemoModal, DialogFeedbackContext } from "./components/DemoModal";
import { PasswordField, Confirmation, PageHeading, feedback } from "./components/Usability";

type Role = "student" | "advisor";
type Profile = { user_id: string; display_name: string; role: Role };
type Advisor = {
  user_id: string;
  display_name: string;
  specialty: string;
  courses: string[];
  price: number;
  methodology: string;
};
type Slot = {
  id: string;
  advisor_id: string;
  starts_at: string;
  modality: string;
  location: string;
  active: boolean;
};
type Booking = {
  id: string;
  student_id: string;
  advisor_id: string;
  slot_id: string;
  student_name: string;
  advisor_name: string;
  course: string;
  starts_at: string;
  modality: string;
  location: string;
  price: number;
  topic: string;
  status: "Pendiente" | "Confirmada" | "Realizada" | "Cancelada";
  proposed_slot_id: string | null;
  notice: string | null;
  course_request?: boolean;
};
type Review = {
  booking_id: string;
  advisor_id: string;
  author_name: string;
  rating: number;
  comment: string;
};
type BusySlot = { advisor_id: string; starts_at: string };
type CourseRequest = {
  location?: string;
  id: string;
  student_id: string;
  student_name: string;
  course: string;
  starts_at: string;
  modality: string;
  price: number;
  topic: string;
  status: "Pendiente" | "Asignada" | "Cancelada";
};
type Data = {
  requests: CourseRequest[];
  courses: CourseOffering[];
  catalogReady: boolean;
  profile: Profile;
  advisors: Advisor[];
  slots: Slot[];
  bookings: Booking[];
  reviews: Review[];
  busy: BusySlot[];
};
type Mutate = (
  action: string,
  payload: Record<string, unknown>,
) => Promise<boolean>;
const field =
  "mt-1.5 w-full rounded-xl border border-gray-200 bg-gray-50 p-3 text-sm font-normal text-gray-900 outline-none focus:ring-2 focus:ring-blue-400";
const primary =
  `inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#1E3A8A] px-4 py-3 text-sm font-bold text-white hover:bg-blue-800 active:bg-blue-950 ${feedback}`;
const secondary =
  `inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-gray-500 bg-white px-4 py-3 text-sm font-bold text-gray-700 hover:bg-gray-100 active:bg-gray-200 ${feedback}`;
const panel = "rounded-2xl border border-gray-200 bg-white p-5 shadow-sm";
const formatDate = (date: string) =>
  new Intl.DateTimeFormat("es-PE", {
    timeZone: "America/Lima",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(date));
const todayLima = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Lima",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
const overlaps = (a: string, b: string) =>
  Math.abs(new Date(a).getTime() - new Date(b).getTime()) < 45 * 60_000;
const ended = (b: Booking) =>
  new Date(b.starts_at).getTime() + 45 * 60_000 <= Date.now();
function Status({ children }: { children: ReactNode }) {
  const text = String(children);
  const pending = text.includes("Pendiente");
  const cancelled = text === "Cancelada";
  const style = pending ? "border-amber-200 bg-amber-50 text-amber-900" : cancelled ? "border-gray-300 bg-gray-100 text-gray-600" : "border-emerald-200 bg-emerald-50 text-emerald-900";
  return <span className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-bold ${style}`}>
    {pending ? <Clock size={13} aria-hidden="true" /> : !cancelled && <CheckCircle2 size={13} aria-hidden="true" />}{children}
  </span>;
}
function Label({ children, title }: { children: ReactNode; title: string }) {
  const required = Children.toArray(children).some(child => isValidElement<{ required?: boolean }>(child) && child.props.required);
  return (
    <label className="block text-xs font-bold text-gray-700">
      {title}{required && <span aria-hidden="true"> *</span>}
      {children}
    </label>
  );
}
function Avatar({ name }: { name: string }) {
  return (
    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-100 font-black text-[#1E3A8A]">
      {name
        .split(/\s+/)
        .slice(0, 2)
        .map((n) => n[0])
        .join("")}
    </div>
  );
}

function AuthScreen({
  recovery,
  onRecovered,
  initialError,
}: {
  initialError?: string;
  recovery: boolean;
  onRecovered: () => void;
}) {
  const [mode, setMode] = useState<"login" | "register" | "reset">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [role, setRole] = useState<Role>("student");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(initialError ?? "");
  const authHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    document.title = `${recovery ? "Nueva contraseña" : mode === "register" ? "Crear cuenta" : mode === "reset" ? "Recuperar cuenta" : "Iniciar sesión"} | CeroJale`;
    if (mode !== "login" || recovery) authHeading.current?.focus();
  }, [mode, recovery]);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!supabase || busy) return;
    setError("");
    setMessage("");
    if ((mode === "register" || recovery) && password !== confirmPassword)
      return setError("Las contraseñas no coinciden.");
    setBusy(true);
    try {
      const redirect = window.location.origin + window.location.pathname;
      if (recovery) {
        const result = await supabase.auth.updateUser({ password });
        if (result.error) throw result.error;
        window.history.replaceState({}, "", window.location.pathname);
        onRecovered();
      } else if (mode === "register") {
        const result = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { display_name: name.trim(), role },
            emailRedirectTo: redirect,
          },
        });
        if (result.error) throw result.error;
        if (!result.data.session) {
          setMessage(
            "Si el registro procede, recibirás un correo para confirmar tu cuenta. Revisa spam y luego vuelve a ingresar.",
          );
          setMode("login");
          setPassword("");
          setConfirmPassword("");
        }
      } else if (mode === "reset") {
        const result = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: redirect,
        });
        if (result.error) throw result.error;
        setMessage(
          "Si existe una cuenta con ese correo, recibirás un enlace para cambiar tu contraseña.",
        );
      } else {
        const result = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (result.error) throw result.error;
      }
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  };
  const switchMode = (next: typeof mode) => {
    setMode(next);
    setError("");
    setMessage("");
    setPassword("");
    setConfirmPassword("");
  };
  return (
    <main id="contenido" className="cj-app flex min-h-screen items-center justify-center bg-gradient-to-br from-[#003B71] to-[#0072CE] p-4">
      <div className="w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl">
        <header className="bg-[#003B71] p-7 text-center text-white">
          <div className="mx-auto mb-3 w-fit rounded-2xl bg-white p-2">
            <CeroJaleMiniSidebar size={64} />
          </div>
          <h1 className="text-3xl font-black">
            Cero<span className="text-[#28E87C]">Jale</span>
          </h1>
          <p className="mt-1 text-sm text-blue-100">
            Tu apoyo académico, en un solo lugar
          </p>
        </header>
        <span role="status" className="sr-only">{busy ? "Procesando tu solicitud…" : ""}</span>
        <form onSubmit={submit} aria-busy={busy} aria-describedby={error ? "auth-error" : undefined} className="space-y-4 p-6 sm:p-8">
          {mode !== "login" && !recovery && <button type="button" disabled={busy} onClick={() => switchMode("login")} className={secondary}>
            <ArrowLeft size={17} aria-hidden="true" />Volver al inicio de sesión
          </button>}
          <h2 ref={authHeading} tabIndex={-1} className="text-xl font-bold text-[#003B71]">
            {recovery
              ? "Elige una nueva contraseña"
              : mode === "register"
                ? "Crea tu cuenta"
                : mode === "reset"
                  ? "Recupera tu cuenta"
                  : "Inicia sesión"}
          </h2>
          <p className="text-xs text-gray-600">* Campo obligatorio. Puedes pegar tu contraseña o usar un gestor de contraseñas.</p>
          {!supabase && (
            <p role="alert" className="text-sm text-rose-700">
              Falta configurar Supabase en .env.local.
            </p>
          )}
          {mode === "register" && !recovery && (
            <>
              <Label title="Nombre para mostrar">
                <input
                  required
                  minLength={2}
                  maxLength={80}
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={field}
                />
              </Label>
              <Label title="Tipo de cuenta">
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as Role)}
                  className={field}
                >
                  <option value="student">Estudiante</option>
                  <option value="advisor">Docente / asesor</option>
                </select>
              </Label>
            </>
          )}
          {!recovery && (
            <Label title="Correo electrónico">
              <input
                required
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={field}
                placeholder="tucorreo@ejemplo.com"
              />
            </Label>
          )}
          {(mode !== "reset" || recovery) && (
            <PasswordField key={`password-${mode}-${recovery}`} label="Contraseña" value={password} onChange={setPassword}
              newPassword={mode === "register" || recovery} busy={busy} />
          )}
          {(mode === "register" || recovery) && (
            <PasswordField key={`confirm-${mode}-${recovery}`} label="Repite la contraseña" value={confirmPassword} onChange={setConfirmPassword}
              newPassword busy={busy} invalid={!!confirmPassword && password !== confirmPassword} />
          )}
          {error && (
            <p
              id="auth-error" role="alert"
              className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800"
            >
              {error}
            </p>
          )}
          {message && (
            <p
              role="status"
              className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800"
            >
              {message}
            </p>
          )}
          <button disabled={busy || !supabase} className={`${primary} w-full`}>
            {busy && <LoaderCircle size={18} className="motion-safe:animate-spin" aria-hidden="true" />}
            {busy
              ? "Procesando…"
              : recovery
                ? "Guardar contraseña"
                : mode === "register"
                  ? "Crear cuenta"
                  : mode === "reset"
                    ? "Enviar enlace"
                    : "Ingresar"}
          </button>
          {!recovery && (
            <div className="space-y-3 text-center text-sm">
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  switchMode(mode === "register" ? "login" : "register")
                }
                className={`${feedback} min-h-11 rounded-lg px-3 font-bold text-blue-800 hover:bg-blue-50`}
              >
                {mode === "register"
                  ? "Ya tengo una cuenta"
                  : "Crear una cuenta"}
              </button>
              <br />
              {mode !== "reset" && <button
                type="button"
                disabled={busy}
                onClick={() => switchMode("reset")}
                className={`${feedback} min-h-11 rounded-lg px-3 text-gray-600 hover:bg-gray-100`}
              >
                Olvidé mi contraseña
              </button>}
            </div>
          )}
        </form>
      </div>
    </main>
  );
}

export default function ConnectedApp() {
  const [session, setSession] = useState<Session | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [recovery, setRecovery] = useState(() =>
    window.location.hash.includes("type=recovery"),
  );
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(() => localStorage.getItem("cj-auto-refresh") !== "off");
  const generation = useRef(0);
  const mutationLock = useRef(false);
  const [tab, setTab] = useState("catalog");
  const [viewMode, setViewMode] = useState<Role | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  useEffect(() => {
    if (!supabase) {
      setInitializing(false);
      return;
    }
    let live = true;
    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (live) {
          if (error) setError(friendlyError(error));
          setSession(data.session);
          setInitializing(false);
        }
      })
      .catch((e) => {
        if (live) {
          setError(friendlyError(e));
          setInitializing(false);
        }
      });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, next) => {
      if (!live) return;
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
      if (event === "SIGNED_OUT") {
        generation.current++;
        setData(null);
        setMessage("");
        setTab("catalog");
        setRecovery(false);
      }
      setSession(next);
      setInitializing(false);
    });
    return () => {
      live = false;
      subscription.unsubscribe();
    };
  }, []);
  const load = useCallback(async (userId: string, quiet = false) => {
    if (!supabase) return;
    const ticket = ++generation.current;
    if (!quiet) setLoading(true);
    try {
      const responses = await Promise.all([
        supabase.from("cj_profiles").select("*").eq("user_id", userId).single(),
        supabase.from("cj_advisors").select("*"),
        supabase
          .from("cj_slots")
          .select("*")
          .eq("active", true)
          .order("starts_at"),
        supabase.from("cj_bookings").select("*").order("starts_at"),
        supabase.from("cj_reviews").select("*"),
        supabase.rpc("cj_busy_slots"),
        supabase.from("cj_course_requests").select("*").order("starts_at"),
        supabase.from("cj_courses").select("*"),
      ]);
      const failed = responses.slice(0, 6).find((r) => r.error);
      const catalogReady = !responses[6].error && !responses[7].error;
      const optionalFailure = responses
        .slice(6)
        .find((r) => r.error && !["PGRST205", "42P01"].includes(r.error.code));
      if (optionalFailure?.error) throw optionalFailure.error;
      if (failed?.error) throw failed.error;
      if (ticket !== generation.current) return;
      setData({
        catalogReady,
        requests: (responses[6].data ?? []) as CourseRequest[],
        courses: catalogReady
          ? ((responses[7].data ?? []) as CourseOffering[])
          : COURSE_CATALOG,
        profile: responses[0].data as Profile,
        advisors: (responses[1].data ?? []) as Advisor[],
        slots: (responses[2].data ?? []) as Slot[],
        bookings: [
          ...((responses[3].data ?? []) as Booking[]),
          ...((responses[6].data ?? []) as CourseRequest[])
            .filter((r) => r.student_id === userId && r.status !== "Asignada")
            .map((r) => ({
              ...r,
              advisor_id: "",
              slot_id: "",
              advisor_name: "Asesor por asignar",
              status: r.status as Booking["status"],
              location: r.location || "Por coordinar al aceptar un profesor",
              proposed_slot_id: null,
              notice: "Horario solicitado. Aún no es una sesión confirmada.",
              course_request: true,
            })),
        ].sort((a, b) => a.starts_at.localeCompare(b.starts_at)),
        reviews: (responses[4].data ?? []) as Review[],
        busy: (responses[5].data ?? []) as BusySlot[],
      });
      setError("");
    } catch (e) {
      if (ticket === generation.current) setError(friendlyError(e));
    } finally {
      if (ticket === generation.current) setLoading(false);
    }
  }, []);
  const userId = session?.user.id;
  useEffect(() => {
    if (!userId) {
      generation.current++;
      setData(null);
      setViewMode(null);
      setLoading(false);
      return;
    }
    setData(null);
    const savedView = sessionStorage.getItem(`cj-view-${userId}`);
    setViewMode(
      savedView === "advisor" || savedView === "student" ? savedView : null,
    );
    setTab("catalog");
    void load(userId);
    return () => { generation.current++; };
  }, [userId, load]);
  useEffect(() => {
    if (!userId || !autoRefresh) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible" && !mutationLock.current)
        void load(userId, true);
    }, 15000);
    const focus = () => {
      if (!mutationLock.current) void load(userId, true);
    };
    window.addEventListener("focus", focus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", focus);
    };
  }, [userId, load, autoRefresh]);
  const mutate: Mutate = async (action, payload) => {
    if (!supabase || !userId || mutationLock.current) return false;
    mutationLock.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const { error } =
        action === "teaching_enable"
          ? await supabase.rpc("cj_enable_teaching", { p_data: payload })
          : await supabase.rpc(
              action.startsWith("course_") ? "cj_course_request" : "cj_mutate",
              {
                p_action: action.startsWith("course_")
                  ? action.slice(7)
                  : action,
                p_data: payload,
              },
            );
      if (error) throw error;
      await load(userId, true);
      setMessage(
        action === "course_cancel" || action === "cancel" ? "Solicitud cancelada. Ya no ocupa tu calendario." :
        action === "slot_remove" ? "Horario eliminado de tu disponibilidad." :
        action === "profile" ? "Perfil docente guardado." :
        action === "teaching_enable" ? "Modo docente activado. Ya puedes revisar las solicitudes de los cursos que enseñas." :
        action === "confirm" || action === "course_accept" ? "Asesoría confirmada. El estudiante ya puede verla en su calendario." :
        action === "course_create"
          ? "Solicitud guardada en Mis asesorías y Calendario. Pendiente de que un profesor acepte."
          : action === "book"
            ? "Reserva guardada en Mis asesorías y Calendario. Pendiente de confirmación."
            : "Cambios guardados.",
      );
      return true;
    } catch (e) {
      setError(friendlyError(e));
      return false;
    } finally {
      mutationLock.current = false;
      setBusy(false);
    }
  };
  const logout = async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) setError(friendlyError(error));
  };
  if (initializing)
    return (
      <main className="cj-app p-10 text-center text-gray-600"><p role="status">Cargando CeroJale…</p></main>
    );
  if (!session || recovery)
    return (
      <AuthScreen
        initialError={error}
        recovery={recovery}
        onRecovered={() => {
          setRecovery(false);
          setMessage("Contraseña actualizada.");
        }}
      />
    );
  if (!data)
    return (
      <main className="cj-app mx-auto max-w-xl space-y-4 p-8">
        <h1 className="text-xl font-bold">Preparando tu cuenta</h1>
        <p role={error ? "alert" : "status"} className={error ? "text-sm text-rose-700" : "text-sm text-gray-600"}>
          {error || "Cargando tu perfil…"}
        </p>
        <p className="text-sm text-gray-600">
          Si la carga no termina, revisa tu conexión y pulsa Volver a intentar.
          Si continúa el problema, contacta al administrador de CeroJale.
        </p>
        <button
          disabled={loading}
          className={primary}
          onClick={() => void load(session.user.id)}
        >
          Volver a intentar
        </button>{" "}
        <button className={secondary} onClick={() => void logout()}>
          Cerrar sesión
        </button>
      </main>
    );
  const advisor = (viewMode ?? data.profile.role) === "advisor";
  const ownAdvisor = data.advisors.find(
    (a) => a.user_id === data.profile.user_id,
  );
  const switchView = (next: Role) => {
    setViewMode(next);
    sessionStorage.setItem(`cj-view-${data.profile.user_id}`, next);
    setTab(next === "advisor" ? "requests" : "catalog");
    setMessage("");
    setError("");
  };
  const currentTab = advisor && tab === "catalog" ? "requests" : tab;
  const nav = advisor
    ? [
        { id: "requests", label: "Confirmar asesorías", icon: BookOpen },
        { id: "availability", label: "Mi disponibilidad", icon: Clock },
        { id: "profile", label: "Mi perfil docente", icon: UserRound },
        {
          id: "teacher-calendar",
          label: "Calendario docente",
          icon: CalendarDays,
        },
      ]
    : [
        { id: "catalog", label: "Buscar asesorías", icon: Search },
        { id: "bookings", label: "Mis asesorías", icon: BookOpen },
        { id: "calendar", label: "Calendario", icon: CalendarDays },
      ];
  return (
    <DialogFeedbackContext.Provider value={error}>
    <div className="cj-app flex min-h-screen flex-col bg-[#F8FAFC] md:h-screen md:flex-row md:overflow-hidden">
      <a href="#contenido" className="cj-skip">Saltar al contenido principal</a>
      <aside
        className={`flex w-full shrink-0 flex-col text-white md:w-64 md:overflow-y-auto ${advisor ? "bg-[#4C1D95]" : "bg-[#1E3A8A]"}`}
      >
        <div className="flex items-center gap-3 border-b border-white/10 p-5">
          <div className="rounded-xl bg-white p-1">
            <CeroJaleMiniSidebar />
          </div>
          <div>
            <p className="font-black">
              Cero<span className="text-[#28E87C]">Jale</span>
            </p>
            <p className="text-xs text-white/70">
              {advisor ? "Modo docente" : "Modo estudiante"}
            </p>
          </div>
        </div>
        <div className="hidden border-b border-white/10 p-5 md:block">
          <p className="font-bold">{data.profile.display_name}</p>
          <p className="mt-1 break-all text-xs text-white/70">
            {session.user.email}
          </p>
        </div>
        <div
          className="grid grid-cols-2 gap-2 border-b border-white/10 p-3"
          role="group" aria-label="Modo de uso"
        >
          <button
            disabled={busy}
            aria-pressed={!advisor}
            onClick={() => switchView("student")}
            className={`${feedback} flex min-h-11 items-center justify-center gap-1 rounded-xl border-2 px-2 py-3 text-xs font-bold ${!advisor ? "border-emerald-400 bg-white text-[#003B71] shadow-sm" : "border-transparent bg-white/10 text-white hover:bg-white/20"}`}
          >
            {!advisor && <Check size={14} aria-hidden="true" />}Modo estudiante
          </button>
          <button
            disabled={busy}
            aria-pressed={advisor}
            onClick={() => switchView("advisor")}
            className={`${feedback} flex min-h-11 items-center justify-center gap-1 rounded-xl border-2 px-2 py-3 text-xs font-bold ${advisor ? "border-emerald-400 bg-white text-purple-900 shadow-sm" : "border-transparent bg-white/10 text-white hover:bg-white/20"}`}
          >
            {advisor && <Check size={14} aria-hidden="true" />}Modo docente
          </button>
        </div>
        <nav aria-label="Navegación principal"
          className={`grid ${advisor ? "grid-cols-2" : "grid-cols-3"} gap-1 p-2 md:flex md:flex-1 md:flex-col md:gap-2 md:p-4`}
        >
          {nav.map((item) => (
            <button
              key={item.id}
              aria-current={currentTab === item.id ? "page" : undefined}
              disabled={busy}
              onClick={() => {
                setTab(item.id);
                setMessage("");
              }}
              className={`${feedback} flex min-w-0 flex-col items-center justify-center gap-1 rounded-xl border-l-4 px-1 py-3 text-center text-xs md:flex-row md:justify-start md:gap-3 md:px-3 md:text-left md:text-sm ${currentTab === item.id ? "border-l-emerald-400 bg-white font-bold text-[#003B71] shadow-sm" : "border-l-transparent text-white/80 hover:bg-white/10"}`}
            >
              <item.icon size={18} aria-hidden="true" />
              {item.label}
            </button>
          ))}
        </nav>
        <button
          disabled={busy}
          onClick={() => void logout()}
          className="m-3 flex items-center gap-3 rounded-xl px-3 py-3 text-left text-sm hover:bg-white/10"
        >
          <LogOut size={18} />
          Cerrar sesión
        </button>
      </aside>
      <main id="contenido" tabIndex={-1} className="flex min-w-0 flex-1 flex-col md:overflow-hidden">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 bg-white px-5 py-4">
          <div>
            <PageHeading title={nav.find((n) => n.id === currentTab)?.label ?? "CeroJale"} />
            <p className="text-xs text-gray-600">
              Horarios de Lima · Sesiones de 45 minutos
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
          {currentTab !== (advisor ? "requests" : "catalog") && <button type="button" disabled={busy} className={secondary}
            onClick={() => setTab(advisor ? "requests" : "catalog")}>
            <ArrowLeft size={17} aria-hidden="true" />{advisor ? "Volver a solicitudes" : "Volver a buscar"}
          </button>}
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-gray-500 bg-white px-3 py-2 text-sm text-gray-700">
            <input type="checkbox" checked={autoRefresh} onChange={event => {
              setAutoRefresh(event.target.checked);
              localStorage.setItem("cj-auto-refresh", event.target.checked ? "on" : "off");
            }} />Actualización automática
          </label>
          <button type="button" className={secondary} onClick={() => setHelpOpen(true)}><CircleHelp size={17} aria-hidden="true" />Ayuda</button>
          <button
            aria-label="Actualizar datos"
            disabled={loading || busy}
            onClick={() => void load(session.user.id)}
            className={secondary}
          >
            <RefreshCw size={17} className={loading ? "motion-safe:animate-spin" : ""} aria-hidden="true" />
            <span className="sr-only">{loading ? "Actualizando…" : "Actualizar"}</span>
          </button>
          </div>
        </header>
        <span role="status" className="sr-only">{loading ? "Actualizando datos…" : ""}</span>
        <div data-page-content className="flex-1 space-y-5 p-4 sm:p-6 md:overflow-y-auto md:p-8">
          {helpOpen && <DemoModal title="Cómo usar CeroJale" onClose={() => setHelpOpen(false)}>
            <div className="space-y-5 p-6">
              <h2 className="text-xl font-bold text-[#003B71]">Cómo usar CeroJale</h2>
              <section><h3 className="font-bold">1. Solicita una asesoría</h3><p className="mt-2 text-sm text-gray-600">En Modo estudiante busca el curso, elige modalidad, fecha y hora de Lima, y escribe tu consulta. En Presencial indica el lugar propuesto. Revisa el resumen antes de guardar.</p></section>
              <section><h3 className="font-bold">2. Revisa la confirmación</h3><p className="mt-2 text-sm text-gray-600">Pendiente de asignación significa que falta un docente. Confirmada significa que un docente aceptó el horario. Ambas aparecen en Mis asesorías y Calendario.</p></section>
              <section><h3 className="font-bold">3. Confirma como docente</h3><p className="mt-2 text-sm text-gray-600">Activa Modo docente y selecciona los cursos que enseñas. En Confirmar asesorías verás solicitudes de otras personas para esos cursos. No aparecen tus propias solicitudes: para probar una reserva completa usa dos cuentas distintas.</p></section>
              <section><h3 className="font-bold">Actualización y accesibilidad</h3><p className="mt-2 text-sm text-gray-600">La casilla Actualización automática permite pausar la recarga de datos cada 15 segundos. Puedes actualizar cuando quieras con Actualizar datos. Usa Tab para recorrer los controles, Enter para activarlos y Escape para cerrar una ventana cuando no esté guardando. Los campos con * son obligatorios. Puedes ampliar el texto y pegar contraseñas o usar un gestor.</p></section>
              <section><h3 className="font-bold">Cambios y reprogramación</h3><p className="mt-2 text-sm text-gray-600">Puedes cancelar una solicitud pendiente desde Mis asesorías. Para una sesión confirmada, solicita Reprogramar; la fecha original se mantiene hasta que el docente acepte. El pago y el enlace de videollamada se coordinan con el asesor.</p></section>
            </div>
          </DemoModal>}
          {error && (
            <div
              role="alert"
              className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 shadow-xl"
            >
              {error}
              <button
                aria-label="Cerrar aviso"
                onClick={() => setError("")}
                className="font-bold"
              >
                Cerrar
              </button>
            </div>
          )}
          {message && (
            <div
              role="status"
              className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 shadow-sm"
            >
              <span className="flex items-center gap-2"><CheckCircle2 size={18} className="shrink-0" aria-hidden="true" />{message}</span>
              <button type="button" onClick={() => setMessage("")} aria-label="Cerrar confirmación" className={`${feedback} rounded-lg px-2 py-1`}>Cerrar</button>
            </div>
          )}
          {busy && (
            <p role="status" className="flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900">
              <LoaderCircle size={18} className="motion-safe:animate-spin" aria-hidden="true" />Guardando cambios…
            </p>
          )}
          {!advisor && currentTab === "catalog" && (
            <Catalog
              data={data}
              busy={busy}
              mutate={mutate}
              onBooked={() => setTab("bookings")}
            />
          )}
          {!advisor &&
            (currentTab === "bookings" || currentTab === "calendar") && (
              <BookingList
                data={data}
                busy={busy}
                mutate={mutate}
                calendar={currentTab === "calendar"}
              />
            )}
          {advisor && !ownAdvisor && (
            <AdvisorProfile
              key="teaching-onboarding"
              advisor={undefined}
              catalog={data.courses}
              enroll
              busy={busy}
              mutate={mutate}
            />
          )}
          {advisor && ownAdvisor && currentTab === "requests" && (
            <>
              <CourseInbox data={data} busy={busy} mutate={mutate} />
              <BookingList data={data} busy={busy} mutate={mutate} advisor />
            </>
          )}
          {advisor && ownAdvisor && currentTab === "availability" && (
            <Availability data={data} busy={busy} mutate={mutate} />
          )}
          {advisor && ownAdvisor && currentTab === "profile" && (
            <AdvisorProfile
              key={data.profile.user_id}
              advisor={ownAdvisor}
              catalog={data.courses}
              busy={busy}
              mutate={mutate}
            />
          )}
          {advisor && ownAdvisor && currentTab === "teacher-calendar" && (
            <BookingList
              data={data}
              busy={busy}
              mutate={mutate}
              advisor
              calendar
            />
          )}
          <p className="flex items-center gap-2 text-xs text-gray-600">
            <ShieldCheck size={14} />
            Los pagos y las videollamadas no están integrados. Coordina esos
            detalles con tu asesor.
          </p>
        </div>
      </main>
    </div>
    </DialogFeedbackContext.Provider>
  );
}

function freeSlots(data: Data, advisorId: string, excludeId?: string) {
  const excluded = data.bookings.find((b) => b.id === excludeId);
  return data.slots.filter(
    (s) =>
      s.advisor_id === advisorId &&
      s.active &&
      new Date(s.starts_at).getTime() > Date.now() &&
      !data.busy.some(
        (b) =>
          b.advisor_id === s.advisor_id &&
          overlaps(b.starts_at, s.starts_at) &&
          !(
            excluded &&
            b.advisor_id === excluded.advisor_id &&
            b.starts_at === excluded.starts_at
          ),
      ) &&
      !data.bookings.some(
        (b) =>
          b.id !== excludeId &&
          b.status !== "Cancelada" &&
          overlaps(b.starts_at, s.starts_at),
      ) &&
      !(excluded && s.starts_at === excluded.starts_at),
  );
}

function Catalog({
  data,
  busy,
  mutate,
  onBooked,
}: {
  data: Data;
  busy: boolean;
  mutate: Mutate;
  onBooked: () => void;
}) {
  const [search, setSearch] = useState("");
  const [price, setPrice] = useState("35");
  const [modality, setModality] = useState("");
  const [profile, setProfile] = useState<Advisor | null>(null);
  const [selected, setSelected] = useState<Advisor | null>(null);
  const [course, setCourse] = useState("");
  const [slot, setSlot] = useState("");
  const [topic, setTopic] = useState("");
  const [confirm, setConfirm] = useState(false);
  const advisors = data.advisors.filter(
    (a) =>
      a.user_id !== data.profile.user_id &&
      a.courses.length &&
      a.courses.some((c) => normalize(c).includes(normalize(search))) &&
      Number(a.price) <= Number(price) &&
      (!modality ||
        freeSlots(data, a.user_id).some((s) => s.modality === modality)),
  );
  const open = (a: Advisor) => {
    setSelected(a);
    setCourse(
      a.courses.find((c) => normalize(c).includes(normalize(search))) ??
        a.courses[0],
    );
    setSlot("");
    setTopic("");
    setConfirm(false);
    setProfile(null);
  };
  const available = selected
    ? freeSlots(data, selected.user_id).filter(
        (s) => !modality || s.modality === modality,
      )
    : [];
  const target = available.find((s) => s.id === slot);
  const reviews = (a: Advisor) =>
    data.reviews.filter((r) => r.advisor_id === a.user_id);
  const rating = (a: Advisor) => {
    const r = reviews(a);
    return r.length
      ? (r.reduce((sum, r) => sum + r.rating, 0) / r.length).toFixed(1)
      : "Sin reseñas";
  };
  return (
    <>
      <div className={`${panel} grid gap-3 sm:grid-cols-2`}>
        <Label title="Buscar curso"><input
          aria-label="Buscar curso"
          placeholder="Busca un curso…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={field}
        />
        </Label><Label title="Precio máximo"><select
          aria-label="Precio máximo"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          className={field}
        >
          <option value="25">Hasta S/25</option>
          <option value="30">Hasta S/30</option>
          <option value="35">Hasta S/35</option>
        </select></Label>
        <fieldset className="sm:col-span-2">
          <legend className="mb-2 text-xs font-bold text-gray-700">Modalidad de búsqueda</legend>
          <div className="flex flex-wrap gap-2">
            {[{ value: "", label: "Todas" }, { value: "Virtual", label: "Virtual" }, { value: "Presencial", label: "Presencial" }].map(option => <button key={option.value} type="button" aria-pressed={modality === option.value} onClick={() => setModality(option.value)}
              className={`${feedback} inline-flex min-h-11 items-center gap-2 rounded-xl border-2 px-4 py-2 text-sm font-bold ${modality === option.value ? "border-blue-800 bg-blue-800 text-white shadow-sm" : "border-gray-500 bg-white text-gray-600 hover:border-blue-700 hover:bg-blue-50"}`}>
              {modality === option.value && <Check size={16} aria-hidden="true" />}{option.label}
            </button>)}
            {(search || price !== "35" || modality) && <button type="button" className={secondary} onClick={() => { setSearch(""); setPrice("35"); setModality(""); }}>Limpiar filtros</button>}
          </div>
        </fieldset>
      </div>
      <CourseCatalog
        data={data}
        search={search}
        maxPrice={Number(price)}
        modality={modality}
        busy={busy}
        mutate={mutate}
        onBooked={onBooked}
      />
      <h2 className="text-lg font-bold text-[#003B71]">
        Reservar con un profesor
      </h2>
      {!advisors.length ? (
        <div className={`${panel} py-12 text-center text-gray-600`}>
          No hay profesores que coincidan con estos filtros. Puedes solicitar un
          curso del catálogo de arriba y elegir tu horario.
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {advisors.map((a) => {
            const slots = freeSlots(data, a.user_id);
            return (
              <article
                key={a.user_id}
                className={`${panel} flex flex-col border-t-4 border-t-[#28E87C]`}
              >
                <div className="flex items-center gap-3">
                  <Avatar name={a.display_name} />
                  <div>
                    <h2 className="font-bold text-gray-900">
                      {a.display_name}
                    </h2>
                    <p className="text-xs text-gray-600">{a.specialty}</p>
                  </div>
                </div>
                <p className="mt-3 flex items-center gap-1 text-xs text-amber-700">
                  <Star size={14} />
                  {rating(a)} · {reviews(a).length} opiniones
                </p>
                <p className="my-4 flex-1 font-bold text-[#1E3A8A]">
                  {a.courses.join(" · ")}
                </p>
                <p className="text-sm">S/{a.price} · 45 minutos</p>
                <p className="mt-2 text-xs text-emerald-700">
                  {slots[0]
                    ? `Próximo: ${formatDate(slots[0].starts_at)}`
                    : "Sin horarios disponibles"}
                </p>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <button className={secondary} onClick={() => setProfile(a)}>
                    Ver perfil
                  </button>
                  <button
                    disabled={!slots.length || busy}
                    className={primary}
                    onClick={() => open(a)}
                  >
                    Reservar
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
      {profile && (
        <DemoModal
          busy={busy}
          title={`Perfil de ${profile.display_name}`}
          onClose={() => setProfile(null)}
        >
          <div className="space-y-5 p-6 pt-10">
            <div className="flex items-center gap-3">
              <Avatar name={profile.display_name} />
              <h2 className="text-xl font-bold">{profile.display_name}</h2>
            </div>
            <p className="text-sm text-gray-600">{profile.specialty}</p>
            <p className="font-bold text-blue-900">
              {profile.courses.join(" · ")}
            </p>
            <h3 className="font-bold">Cómo enseña</h3>
            <p className="whitespace-pre-wrap text-sm text-gray-600">
              {profile.methodology}
            </p>
            <h3 className="font-bold">Opiniones · {rating(profile)}</h3>
            {reviews(profile).length ? (
              reviews(profile).map((r) => (
                <div key={r.booking_id} className="rounded-xl bg-gray-50 p-3">
                  <p className="text-xs font-bold">
                    {r.author_name} · {r.rating}/5
                  </p>
                  <p className="mt-1 break-words text-sm">{r.comment}</p>
                </div>
              ))
            ) : (
              <p className="text-sm text-gray-600">Aún no tiene reseñas.</p>
            )}
            <button
              disabled={busy || !freeSlots(data, profile.user_id).length}
              onClick={() => open(profile)}
              className={`${primary} w-full`}
            >
              Reservar asesoría
            </button>
          </div>
        </DemoModal>
      )}
      {selected && (
        <DemoModal
          busy={busy}
          title="Reservar asesoría"
          onBack={() => confirm ? setConfirm(false) : setSelected(null)}
          onClose={() => !busy && setSelected(null)}
        >
          <form
            className="space-y-4 p-6 pt-10"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!target) return;
              if (!confirm) {
                setConfirm(true);
                return;
              }
              if (await mutate("book", { slot_id: slot, course, topic })) {
                setSelected(null);
                onBooked();
              }
            }}
          >
            <h2 className="text-xl font-bold text-[#003B71]">
              {confirm
                ? "Confirma tu reserva"
                : "Reserva con " + selected.display_name}
            </h2>
            {!confirm ? (
              <>
                <Label title="Curso">
                  <select
                    required
                    value={course}
                    onChange={(e) => setCourse(e.target.value)}
                    className={field}
                  >
                    {selected.courses.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </Label>
                <Label title="Horario disponible">
                  <select
                    required
                    value={slot}
                    onChange={(e) => setSlot(e.target.value)}
                    className={field}
                  >
                    <option value="">Selecciona un horario</option>
                    {available.map((s) => (
                      <option key={s.id} value={s.id}>
                        {formatDate(s.starts_at)} · {s.modality} · {s.location}
                      </option>
                    ))}
                  </select>
                </Label>
                <Label title="¿Qué tema necesitas reforzar?">
                  <textarea
                    required
                    maxLength={240}
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    className={field}
                  />
                </Label>
              </>
            ) : (
              <div className="space-y-3 rounded-xl bg-blue-50 p-4 text-sm">
                <p>
                  <strong>Asesor:</strong> {selected.display_name}
                </p>
                <p>
                  <strong>Curso:</strong> {course}
                </p>
                <p>
                  {target
                    ? formatDate(target.starts_at)
                    : "El horario dejó de estar disponible. Vuelve y elige otro."}
                </p>
                <p>
                  {target?.modality} · {target?.location}
                </p>
                <p className="break-words">{topic}</p>
                <p className="font-bold">
                  Total S/{selected.price} · 45 minutos
                </p>
                <p className="text-xs">
                  El pago se coordina con el asesor. La reserva quedará
                  pendiente de su aceptación.
                </p>
              </div>
            )}
            {confirm && (
              <button
                type="button"
                disabled={busy}
                className={secondary}
                onClick={() => setConfirm(false)}
              >
                Volver
              </button>
            )}
            <button
              disabled={busy || !target || !topic.trim()}
              className={`${primary} w-full`}
            >
              {busy
                ? "Guardando…"
                : confirm
                  ? "Confirmar reserva"
                  : "Ver resumen"}
            </button>
          </form>
        </DemoModal>
      )}
    </>
  );
}

function BookingList({
  data,
  busy,
  mutate,
  calendar = false,
  advisor = false,
}: {
  data: Data;
  busy: boolean;
  mutate: Mutate;
  calendar?: boolean;
  advisor?: boolean;
}) {
  const [status, setStatus] = useState("");
  const [cancel, setCancel] = useState<Booking | null>(null);
  const [change, setChange] = useState<Booking | null>(null);
  const [newSlot, setNewSlot] = useState("");
  const [review, setReview] = useState<Booking | null>(null);
  const [rating, setRating] = useState("5");
  const [comment, setComment] = useState("");
  const viewBookings = data.bookings.filter((b) =>
    advisor
      ? b.advisor_id === data.profile.user_id
      : b.student_id === data.profile.user_id,
  );
  const list = viewBookings.filter((b) =>
    calendar
      ? ["Pendiente", "Confirmada"].includes(b.status) && !ended(b)
      : !status || b.status === status,
  );
  const choices = change ? freeSlots(data, change.advisor_id, change.id) : [];
  return (
    <>
      {calendar && <WeekCalendar bookings={viewBookings} />}
      {calendar && (
        <h2 className="text-lg font-bold text-[#003B71]">
          Próximas asesorías y horarios solicitados
        </h2>
      )}
      {!calendar && (
        <Label title="Estado de las asesorías"><select
          aria-label="Filtrar reservas por estado"
          className={`${field} sm:max-w-xs`}
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="">Todos los estados</option>
          {["Pendiente", "Confirmada", "Realizada", "Cancelada"].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select></Label>
      )}
      {!list.length ? (
        <p className={`${panel} py-10 text-center text-gray-600`}>
          No hay asesorías para mostrar.
        </p>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {list.map((b) => {
            const proposed = data.slots.find(
              (s) => s.id === b.proposed_slot_id,
            );
            const ownReview = data.reviews.find((r) => r.booking_id === b.id);
            return (
              <article key={b.id} className={panel}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="font-bold text-[#1E3A8A]">{b.course}</h2>
                    <p className="text-sm text-gray-600">
                      {advisor ? b.student_name : b.advisor_name}
                    </p>
                  </div>
                  <Status>
                    {b.course_request && b.status === "Pendiente"
                      ? "Pendiente de asignación"
                      : b.status}
                  </Status>
                </div>
                <div className="my-4 space-y-2 rounded-xl bg-slate-50 p-3 text-sm">
                  <p>{formatDate(b.starts_at)} · 45 min</p>
                  <p>
                    {b.modality} · {b.location}
                  </p>
                  <p className="font-bold">S/{b.price}</p>
                </div>
                <p className="break-words text-sm text-gray-600">
                  <strong>Consulta:</strong> {b.topic}
                </p>
                {b.notice && (
                  <p className="mt-3 rounded-xl bg-blue-50 p-3 text-xs text-blue-800">
                    {b.notice}
                  </p>
                )}
                {b.proposed_slot_id && (
                  <div className="mt-4 space-y-3 rounded-xl bg-purple-50 p-3">
                    <p className="text-xs font-bold text-purple-900">
                      Cambio solicitado:{" "}
                      {proposed
                        ? `${formatDate(proposed.starts_at)} · ${proposed.modality} · ${proposed.location}`
                        : "El horario ya no está publicado"}
                    </p>
                    <p className="text-xs text-purple-800">
                      La fecha original se mantiene hasta aceptar. La propuesta
                      no bloquea el nuevo horario.
                    </p>
                    {advisor ? (
                      <div className="flex flex-wrap gap-2">
                        <button
                          disabled={busy || !proposed}
                          onClick={() =>
                            void mutate("accept_change", { id: b.id })
                          }
                          className={primary}
                        >
                          Aceptar cambio
                        </button>
                        <button
                          disabled={busy}
                          onClick={() =>
                            void mutate("reject_change", { id: b.id })
                          }
                          className={secondary}
                        >
                          Rechazar cambio
                        </button>
                      </div>
                    ) : (
                      <button
                        disabled={busy}
                        onClick={() => void mutate("withdraw", { id: b.id })}
                        className={secondary}
                      >
                        Retirar propuesta
                      </button>
                    )}
                  </div>
                )}
                {!calendar && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {b.status === "Pendiente" && (
                      <>
                        {advisor && (
                          <button
                            disabled={busy}
                            className={primary}
                            onClick={() => void mutate("confirm", { id: b.id })}
                          >
                            Confirmar asesoría
                          </button>
                        )}
                        <button
                          disabled={busy}
                          className={secondary}
                          onClick={() => setCancel(b)}
                        >
                          {advisor ? "Rechazar" : "Cancelar"}
                        </button>
                      </>
                    )}
                    {b.status === "Confirmada" && advisor && (
                      <button
                        title={
                          !ended(b)
                            ? "Se habilita al finalizar la sesión"
                            : "Marcar realizada"
                        }
                        disabled={busy || !ended(b) || !!b.proposed_slot_id}
                        className={primary}
                        onClick={() => void mutate("complete", { id: b.id })}
                      >
                        Marcar realizada
                      </button>
                    )}
                    {b.status === "Confirmada" &&
                      !advisor &&
                      !b.proposed_slot_id && (
                        <button
                          disabled={busy}
                          className={secondary}
                          onClick={() => {
                            setChange(b);
                            setNewSlot("");
                          }}
                        >
                          Reprogramar
                        </button>
                      )}
                    {b.status === "Realizada" && !advisor && !ownReview && (
                      <button
                        disabled={busy}
                        className={primary}
                        onClick={() => {
                          setReview(b);
                          setRating("5");
                          setComment("");
                        }}
                      >
                        Dejar reseña
                      </button>
                    )}
                  </div>
                )}
                {ownReview && (
                  <div className="mt-4 rounded-xl bg-amber-50 p-3">
                    <p className="text-xs font-bold text-amber-800">
                      Reseña · {ownReview.rating}/5
                    </p>
                    <p className="mt-1 break-words text-sm text-gray-600">
                      {ownReview.comment}
                    </p>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
      {cancel && <Confirmation title={advisor ? "¿Rechazar esta reserva?" : "¿Cancelar esta solicitud?"}
        description={`${cancel.course} · ${formatDate(cancel.starts_at)}. Dejará de ocupar este horario en el calendario. Para reservar de nuevo tendrás que enviar otra solicitud.`}
        confirmLabel={advisor ? "Sí, rechazar reserva" : "Sí, cancelar solicitud"} busy={busy}
        onClose={() => !busy && setCancel(null)} onConfirm={async () => {
          if (await mutate(cancel.course_request ? "course_cancel" : "cancel", { id: cancel.id })) setCancel(null);
        }} />}
      {change && (
        <DemoModal
          busy={busy}
          title="Solicitar reprogramación"
          onClose={() => !busy && setChange(null)}
        >
          <form
            className="space-y-4 p-6 pt-10"
            onSubmit={async (e) => {
              e.preventDefault();
              if (await mutate("propose", { id: change.id, slot_id: newSlot }))
                setChange(null);
            }}
          >
            <h2 className="text-lg font-bold">Elige otro horario</h2>
            <p className="text-sm text-gray-600">
              Se mantendrá tu horario actual hasta que el asesor acepte.
            </p>
            {choices.length ? (
              <Label title="Nuevo horario">
                <select
                  required
                  value={newSlot}
                  onChange={(e) => setNewSlot(e.target.value)}
                  className={field}
                >
                  <option value="">Selecciona una opción</option>
                  {choices.map((s) => (
                    <option key={s.id} value={s.id}>
                      {formatDate(s.starts_at)} · {s.modality} · {s.location}
                    </option>
                  ))}
                </select>
              </Label>
            ) : (
              <p className="text-sm text-amber-800">
                No hay otros horarios publicados. Inténtalo cuando el asesor
                agregue más.
              </p>
            )}
            <button disabled={busy || !newSlot} className={`${primary} w-full`}>
              Enviar propuesta
            </button>
          </form>
        </DemoModal>
      )}
      {review && (
        <DemoModal
          busy={busy}
          title="Calificar asesoría"
          onClose={() => !busy && setReview(null)}
        >
          <form
            className="space-y-4 p-6 pt-10"
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                await mutate("review", {
                  id: review.id,
                  rating: Number(rating),
                  comment,
                })
              )
                setReview(null);
            }}
          >
            <h2 className="text-lg font-bold">¿Cómo fue tu asesoría?</h2>
            <Label title="Calificación">
              <select
                value={rating}
                onChange={(e) => setRating(e.target.value)}
                className={field}
              >
                {[5, 4, 3, 2, 1].map((v) => (
                  <option key={v} value={v}>
                    {v} estrellas
                  </option>
                ))}
              </select>
            </Label>
            <Label title="Comentario">
              <textarea
                required
                maxLength={300}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                className={field}
              />
            </Label>
            <button
              disabled={busy || !comment.trim()}
              className={`${primary} w-full`}
            >
              Publicar reseña
            </button>
          </form>
        </DemoModal>
      )}
    </>
  );
}

function Availability({
  data,
  busy,
  mutate,
}: {
  data: Data;
  busy: boolean;
  mutate: Mutate;
}) {
  const [date, setDate] = useState("");
  const [removing, setRemoving] = useState<Slot | null>(null);
  const [time, setTime] = useState("");
  const [modality, setModality] = useState("Virtual");
  const [location, setLocation] = useState("");
  const slots = data.slots.filter(
    (s) =>
      s.advisor_id === data.profile.user_id &&
      s.active &&
      new Date(s.starts_at).getTime() > Date.now(),
  );
  return (
    <div className="grid gap-5 xl:grid-cols-[340px_1fr]">
      <form
        className={`${panel} h-fit space-y-4`}
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            await mutate("slot_add", {
              starts_at: `${date}T${time}:00-05:00`,
              modality,
              location,
            })
          ) {
            setDate("");
            setTime("");
          }
        }}
      >
        <h2 className="font-bold">Publicar horario</h2>
        <p className="text-xs text-gray-600">
          Completa primero tus cursos en Mi perfil. Todas las sesiones duran 45
          minutos.
        </p>
        <Label title="Fecha">
          <input
            required
            type="date"
            min={todayLima()}
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={field}
          />
        </Label>
        <Label title="Hora de Lima">
          <input
            required
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className={field}
          />
        </Label>
        <Label title="Modalidad">
          <select
            value={modality}
            onChange={(e) => setModality(e.target.value)}
            className={field}
          >
            <option>Virtual</option>
            <option>Presencial</option>
          </select>
        </Label>
        <Label
          title={
            modality === "Virtual"
              ? "Cómo se coordinará la sesión"
              : "Lugar de encuentro"
          }
        >
          <input
            required
            minLength={2}
            maxLength={200}
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder={
              modality === "Virtual"
                ? "Enlace por coordinar"
                : "Indica un lugar acordado"
            }
            className={field}
          />
        </Label>
        <button disabled={busy} className={`${primary} w-full`}>
          Agregar horario
        </button>
      </form>
      {removing && <Confirmation title="¿Eliminar este horario?" description={`${formatDate(removing.starts_at)} · ${removing.modality}. Ya no se ofrecerá para nuevas reservas.`}
        confirmLabel="Sí, eliminar horario" busy={busy} onClose={() => !busy && setRemoving(null)} onConfirm={async () => {
          if (await mutate("slot_remove", { id: removing.id })) setRemoving(null);
        }} />}
      <section className="space-y-3">
        <h2 className="font-bold">Mis próximos horarios</h2>
        {slots.length ? (
          slots.map((s) => {
            const occupied = data.bookings.some(
              (b) =>
                b.slot_id === s.id &&
                ["Pendiente", "Confirmada"].includes(b.status),
            );
            return (
              <div
                key={s.id}
                className={`${panel} flex flex-wrap items-center justify-between gap-3`}
              >
                <div>
                  <p className="font-bold text-blue-900">
                    {formatDate(s.starts_at)}
                  </p>
                  <p className="mt-1 text-sm text-gray-600">
                    {s.modality} · {s.location}
                  </p>
                  {occupied && <Status>Reservado</Status>}
                </div>
                <button
                  disabled={busy || occupied}
                  className={secondary}
                  onClick={() => setRemoving(s)}
                >
                  Eliminar
                </button>
              </div>
            );
          })
        ) : (
          <p className={`${panel} text-sm text-gray-600`}>
            Todavía no tienes horarios futuros publicados.
          </p>
        )}
      </section>
    </div>
  );
}

function AdvisorProfile({
  advisor,
  busy,
  mutate,
  catalog,
  enroll = false,
}: {
  advisor?: Advisor;
  busy: boolean;
  mutate: Mutate;
  catalog: CourseOffering[];
  enroll?: boolean;
}) {
  const [specialty, setSpecialty] = useState(advisor?.specialty ?? "");
  const [courses, setCourses] = useState(advisor?.courses.join("\n") ?? "");
  const [price, setPrice] = useState(String(advisor?.price ?? 30));
  const [method, setMethod] = useState(advisor?.methodology ?? "");
  return (
    <form
      className={`${panel} max-w-2xl space-y-5`}
      onSubmit={async (e) => {
        e.preventDefault();
        await mutate(enroll ? "teaching_enable" : "profile", {
          specialty,
          courses: courses
            .split("\n")
            .map((c) => c.trim())
            .filter(Boolean),
          price: Number(price),
          methodology: method,
        });
      }}
    >
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <GraduationCap size={24} />
        {enroll ? "Activa tu modo docente" : "Tu perfil docente"}
      </h2>
      <p className="text-sm text-gray-600">
        {enroll
          ? "Usa tu misma cuenta para enseñar. Elige los cursos que dominas y completa tu perfil para recibir solicitudes y confirmar asesorías."
          : "Tus cursos determinan qué solicitudes puedes confirmar. Publica horarios virtuales o presenciales para que puedan reservarte."}
      </p>
      <Label title="Carrera o especialidad">
        <input
          required
          minLength={2}
          maxLength={100}
          value={specialty}
          onChange={(e) => setSpecialty(e.target.value)}
          className={field}
        />
      </Label>
      <fieldset className="space-y-3">
        <legend className="text-sm font-bold text-gray-700">
          Selecciona los cursos que enseñas
        </legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {catalog.map((c) => (
            <label
              key={c.name}
              className={`flex cursor-pointer items-center gap-2 rounded-xl border-2 p-3 text-xs transition-colors focus-within:ring-2 focus-within:ring-blue-500 ${courses.split("\n").map(v => v.trim()).includes(c.name) ? "border-blue-700 bg-blue-50 font-bold text-blue-900" : "border-gray-500 hover:bg-gray-50"}`}
            >
              <input
                type="checkbox"
                checked={courses
                  .split("\n")
                  .map((v) => v.trim())
                  .includes(c.name)}
                onChange={(e) => {
                  const current = courses
                    .split("\n")
                    .map((v) => v.trim())
                    .filter(Boolean);
                  setCourses(
                    (e.target.checked
                      ? [...current, c.name]
                      : current.filter((v) => v !== c.name)
                    ).join("\n"),
                  );
                }}
              />
              {c.name}
            </label>
          ))}
        </div>
      </fieldset>
      <Label title="Cursos que enseñas (uno por línea)">
        <textarea
          required
          rows={4}
          value={courses}
          onChange={(e) => setCourses(e.target.value)}
          className={field}
        />
      </Label>
      <Label title="Precio por sesión de 45 minutos (S/25–35)">
        <input
          required
          type="number"
          min={25}
          max={35}
          step="0.50"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          className={field}
        />
      </Label>
      <Label title="Describe cómo enseñas">
        <textarea
          required
          minLength={10}
          maxLength={1500}
          rows={4}
          value={method}
          onChange={(e) => setMethod(e.target.value)}
          className={field}
        />
      </Label>
      <button disabled={busy} className={primary}>
        {enroll ? "Activar perfil docente" : "Guardar perfil"}
      </button>
    </form>
  );
}

function CourseCatalog({
  data,
  search,
  maxPrice,
  modality,
  busy,
  mutate,
  onBooked,
}: {
  data: Data;
  search: string;
  maxPrice: number;
  modality: string;
  busy: boolean;
  mutate: Mutate;
  onBooked: () => void;
}) {
  const [selected, setSelected] = useState<CourseOffering | null>(null);
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [method, setMethod] = useState("");
  const [topic, setTopic] = useState("");
  const [place, setPlace] = useState("");
  const [summary, setSummary] = useState(false);
  const [error, setError] = useState("");
  const courses = data.courses.filter(
    (c) =>
      normalize(c.name).includes(normalize(search)) &&
      c.price <= maxPrice &&
      (!modality || c.modalities.includes(modality)),
  );
  const starts = date && time ? `${date}T${time}:00-05:00` : "";
  const conflict =
    starts &&
    data.bookings.some(
      (b) => b.status !== "Cancelada" && overlaps(b.starts_at, starts),
    );
  return (
    <section className="space-y-4" aria-label="Catálogo de cursos">
      <div>
        <h2 className="text-xl font-bold text-[#003B71]">Elige tu curso</h2>
        <p className="mt-1 text-sm text-gray-600">
          {data.courses.length} cursos · S/25–35 por sesión de 45 minutos.
        </p>
        <p className="mt-2 text-sm text-gray-600">
          Elige fecha y hora para solicitar una asesoría. Aparecerá en tu
          calendario como pendiente hasta que un profesor la acepte.
        </p>
      </div>
      {!data.catalogReady && (
        <p
          role="alert"
          className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900"
        >
          El catálogo está visible. Para activar las solicitudes guardadas,
          falta que el administrador active esta actualización.
        </p>
      )}
      {courses.length ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {courses.map((c) => (
            <article
              key={c.name}
              className={`${panel} flex flex-col border-t-4 border-t-[#28E87C]`}
            >
              <div className="mb-3 w-fit rounded-xl bg-blue-50 p-3 text-blue-800">
                <BookOpen size={22} />
              </div>
              <h3 className="flex-1 font-bold text-[#003B71]">{c.name}</h3>
              <p className="mt-3 text-xs text-gray-600">
                {c.modalities.join(" · ")}
              </p>
              <p className="my-3 text-xl font-black text-[#1E3A8A]">
                S/{c.price}{" "}
                <span className="text-xs font-normal text-gray-600">
                  / 45 min
                </span>
              </p>
              <p className="mb-4 text-xs text-amber-800">Asesor por asignar</p>
              <button
                className={primary}
                disabled={busy}
                onClick={() => {
                  setSelected(c);
                  setDate("");
                  setTime("");
                  setMethod(modality || c.modalities[0]);
                  setTopic("");
                  setPlace("");
                  setSummary(false);
                  setError("");
                }}
              >
                Seleccionar curso
              </button>
            </article>
          ))}
        </div>
      ) : (
        <p className={`${panel} text-sm text-gray-600`}>
          No hay cursos con esos filtros. Prueba otro nombre, precio o
          modalidad.
        </p>
      )}
      {selected && (
        <DemoModal
          busy={busy}
          title={`Solicitar ${selected.name}`}
          onBack={() => summary ? setSummary(false) : setSelected(null)}
          onClose={() => !busy && setSelected(null)}
        >
          <form
            className="space-y-4 p-6 pt-10"
            onSubmit={async (e) => {
              e.preventDefault();
              setError("");
              if (!data.catalogReady) {
                setError(
                  "Las solicitudes aún no están habilitadas. Contacta al administrador de CeroJale.",
                );
                return;
              }
              if (!starts || new Date(starts).getTime() <= Date.now()) {
                setError("Elige una fecha y hora futuras de Lima.");
                return;
              }
              if (conflict) {
                setError(
                  "Este horario se cruza con otra asesoría de tu calendario.",
                );
                return;
              }
              if (!topic.trim()) return;
              if (method === "Presencial" && place.trim().length < 2) {
                setError(
                  "Indica el lugar propuesto para la asesoría presencial.",
                );
                return;
              }
              if (!summary) {
                setSummary(true);
                return;
              }
              if (
                await mutate("course_create", {
                  course: selected.name,
                  starts_at: starts,
                  modality: method,
                  location:
                    method === "Presencial"
                      ? place.trim()
                      : "Enlace por coordinar",
                  topic,
                })
              ) {
                setSelected(null);
                onBooked();
              }
            }}
          >
            <h2 className="text-lg font-bold text-[#003B71]">
              {selected.name}
            </h2>
            {summary ? (
              <div className="space-y-3 rounded-xl bg-blue-50 p-4 text-sm">
                <p>{formatDate(starts)} · 45 minutos</p>
                <p>{method}</p>
                {method === "Presencial" && (
                  <p>
                    <strong>Lugar propuesto:</strong> {place}
                  </p>
                )}
                <p className="break-words">{topic}</p>
                <p className="font-bold">S/{selected.price} por sesión</p>
                <p>
                  Quedará pendiente de asignación. No se cobra al enviar la
                  solicitud ni se confirma disponibilidad de un profesor
                  todavía.
                </p>
                <p>Podrás verla en Mis asesorías y en Calendario.</p>
              </div>
            ) : (
              <>
                <p className="text-sm text-gray-600">
                  S/{selected.price} · 45 minutos · Asesor por asignar
                </p>
                <Label title="Fecha solicitada">
                  <input
                    required
                    type="date"
                    min={todayLima()}
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className={field}
                  />
                </Label>
                <Label title="Hora de Lima">
                  <input
                    required
                    type="time"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className={field}
                  />
                </Label>
                <fieldset>
                  <legend className="mb-2 text-xs font-bold text-gray-700">
                    Modalidad de la asesoría
                  </legend>
                  <div className="grid grid-cols-2 gap-3">
                    {selected.modalities.map((m) => (
                      <label
                        key={m}
                        className={`flex cursor-pointer items-center gap-2 rounded-xl border-2 p-3 text-sm transition-colors focus-within:ring-2 focus-within:ring-blue-500 ${method === m ? "border-blue-700 bg-blue-50 font-bold text-blue-900" : "border-gray-500"}`}
                      >
                        <input
                          type="radio"
                          name="request-modality"
                          value={m}
                          checked={method === m}
                          onChange={() => setMethod(m)}
                        />
                        {m === "Presencial" ? (
                          <MapPin size={18} />
                        ) : (
                          <Monitor size={18} />
                        )}
                        {m}
                      </label>
                    ))}
                  </div>
                </fieldset>
                {method === "Presencial" && (
                  <Label title="Lugar propuesto para la asesoría presencial">
                    <input
                      required
                      minLength={2}
                      maxLength={200}
                      value={place}
                      onChange={(e) => setPlace(e.target.value)}
                      placeholder="Ej.: biblioteca o campus, punto de encuentro"
                      className={field}
                    />
                    <span className="mt-2 block text-xs font-normal text-gray-600">
                      El docente revisará el lugar al confirmar la sesión.
                    </span>
                  </Label>
                )}
                <Label title="¿Qué tema quieres reforzar?">
                  <textarea
                    required
                    maxLength={240}
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    className={field}
                  />
                </Label>
                {!!conflict && (
                  <p className="text-sm text-rose-700">
                    Este horario se cruza con otra asesoría de tu calendario.
                  </p>
                )}
              </>
            )}
            {error && (
              <p
                role="alert"
                className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700"
              >
                {error}
              </p>
            )}
            {summary && (
              <button
                type="button"
                disabled={busy}
                className={secondary}
                onClick={() => setSummary(false)}
              >
                Editar horario
              </button>
            )}
            <button
              disabled={busy || !!conflict}
              className={`${primary} w-full`}
            >
              {summary ? "Guardar solicitud" : "Ver resumen de solicitud"}
            </button>
          </form>
        </DemoModal>
      )}
    </section>
  );
}

function CourseInbox({
  data,
  busy,
  mutate,
}: {
  data: Data;
  busy: boolean;
  mutate: Mutate;
}) {
  const [selected, setSelected] = useState<CourseRequest | null>(null);
  const [location, setLocation] = useState("");
  const requests = data.requests.filter(
    (r) =>
      r.student_id !== data.profile.user_id &&
      r.status === "Pendiente" &&
      new Date(r.starts_at).getTime() > Date.now(),
  );
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-bold text-[#003B71]">
        Solicitudes de tus cursos
      </h2>
      <p className="text-sm text-gray-600">
        Al aceptar confirmas la fecha, modalidad y tarifa indicada por sesión de
        45 minutos.
      </p>
      {!requests.length && (
        <p className={`${panel} text-sm text-gray-600`}>
          No hay solicitudes pendientes para los cursos de tu perfil.
        </p>
      )}
      {requests.map((r) => (
        <article key={r.id} className={`${panel} space-y-3`}>
          <h3 className="font-bold text-blue-900">
            {r.course} · {r.student_name}
          </h3>
          <p className="text-sm">
            {formatDate(r.starts_at)} · {r.modality} · S/{r.price}
          </p>
          {r.modality === "Presencial" && (
            <p className="flex items-center gap-2 break-words text-sm text-gray-600">
              <MapPin size={16} />
              Lugar propuesto: {r.location || "Por coordinar"}
            </p>
          )}
          <p className="break-words text-sm text-gray-600">{r.topic}</p>
          <button
            className={primary}
            disabled={busy}
            onClick={() => {
              setSelected(r);
              setLocation(
                r.location ||
                  (r.modality === "Virtual" ? "Enlace por coordinar" : ""),
              );
            }}
          >
            Confirmar asesoría
          </button>
        </article>
      ))}
      <h2 className="pt-4 text-lg font-bold text-[#003B71]">Mis sesiones</h2>
      {selected && (
        <DemoModal
          busy={busy}
          title="Aceptar solicitud de curso"
          onClose={() => !busy && setSelected(null)}
        >
          <form
            className="space-y-4 p-6 pt-10"
            onSubmit={async (e) => {
              e.preventDefault();
              if (await mutate("course_accept", { id: selected.id, location }))
                setSelected(null);
            }}
          >
            <h2 className="font-bold">{selected.course}</h2>
            <p className="text-sm">
              {formatDate(selected.starts_at)} · {selected.modality} · S/
              {selected.price}
            </p>
            <Label
              title={
                selected.modality === "Virtual"
                  ? "Cómo coordinar la sesión"
                  : "Lugar de la sesión"
              }
            >
              <input
                required
                minLength={2}
                maxLength={200}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className={field}
              />
            </Label>
            <p className="text-xs text-gray-600">
              Al confirmar, el estudiante verá tu nombre, el lugar o enlace y el
              estado Confirmada en Mis asesorías y Calendario.
            </p>
            <button disabled={busy} className={`${primary} w-full`}>
              Confirmar que daré la asesoría
            </button>
          </form>
        </DemoModal>
      )}
    </section>
  );
}

const limaDay = (value: string) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Lima",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(value));
function monday(value: string) {
  const date = new Date(`${value}T12:00:00-05:00`);
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  return date.toISOString().slice(0, 10);
}
function shiftDay(value: string, days: number) {
  const date = new Date(`${value}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
function WeekCalendar({ bookings }: { bookings: Booking[] }) {
  const active = bookings.filter((b) =>
    ["Pendiente", "Confirmada"].includes(b.status),
  );
  const next = active.find((b) => !ended(b));
  const [week, setWeek] = useState(() =>
    monday(next ? limaDay(next.starts_at) : todayLima()),
  );
  const days = Array.from({ length: 7 }, (_, i) => shiftDay(week, i));
  return (
    <section className={`${panel} space-y-4`} aria-label="Horario semanal">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#003B71]">
            Tu horario semanal
          </h2>
          <p role="status" aria-live="polite" aria-atomic="true" className="text-xs text-gray-600">
            {week} — {days[6]} · Lima
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            className={secondary}
            aria-label="Semana anterior"
            onClick={() => setWeek(shiftDay(week, -7))}
          >
            <ArrowLeft size={18} aria-hidden="true" />Semana anterior
          </button>
          <button
            className={secondary}
            onClick={() => setWeek(monday(todayLima()))}
          >
            Hoy
          </button>
          <button
            className={secondary}
            aria-label="Semana siguiente"
            onClick={() => setWeek(shiftDay(week, 7))}
          >
            Semana siguiente<ArrowRight size={18} aria-hidden="true" />
          </button>
          {next && (
            <button
              className={secondary}
              onClick={() => setWeek(monday(limaDay(next.starts_at)))}
            >
              Próxima asesoría
            </button>
          )}
        </div>
      </div>
      <p className="text-xs text-gray-600">
        Ámbar: pendiente · Verde: confirmada. Los horarios solicitados requieren
        aceptación del profesor.
      </p>
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-7">
        {days.map((day) => (
          <div
            key={day}
            className={`min-w-0 rounded-xl border p-2 ${day === todayLima() ? "border-blue-400 bg-blue-50/40" : "border-gray-200"}`}
          >
            <h3 className="mb-3 text-sm font-bold capitalize text-gray-700">
              {new Intl.DateTimeFormat("es-PE", {
                timeZone: "America/Lima",
                weekday: "short",
                day: "numeric",
              }).format(new Date(`${day}T12:00:00-05:00`))}
            </h3>
            <div className="space-y-2">
              {active
                .filter((b) => limaDay(b.starts_at) === day)
                .map((b) => (
                  <article
                    key={b.id}
                    className={`break-words rounded-lg p-2 text-xs ${b.status === "Confirmada" ? "bg-emerald-50 text-emerald-900" : "bg-amber-50 text-amber-900"}`}
                  >
                    <p className="font-bold">
                      {new Intl.DateTimeFormat("es-PE", {
                        timeZone: "America/Lima",
                        hour: "2-digit",
                        minute: "2-digit",
                      }).format(new Date(b.starts_at))}{" "}
                      · 45 min
                    </p>
                    <p className="mt-1 font-bold">{b.course}</p>
                    <p className="mt-1">
                      S/{b.price} · {b.modality}
                    </p>
                    <p className="mt-1">
                      {b.course_request ? "Por asignar" : b.status}
                    </p>
                  </article>
                ))}
              {!active.some((b) => limaDay(b.starts_at) === day) && (
                <p className="text-xs text-gray-600">Sin asesorías</p>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
