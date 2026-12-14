import { createBrowserRouter, Link, Navigate, useLocation, useNavigate } from "react-router";
import {
  createContext,
  FormEvent,
  ReactNode,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import QRCode from "qrcode";
import { Html5Qrcode } from "html5-qrcode";
import {
  api,
  apiList,
  ApiError,
  errorMessage,
  type ApiGuru,
  type ApiKelas,
  type ApiSiswa,
  type ApiTahunAjaran,
  type ApiUser,
} from "./api";

type Role = "operator" | "guru" | null;
type AcademicState = {
  year: string;
  semester: "Ganjil" | "Genap";
  start: string;
  end: string;
  processedYear: string | null;
  processedAt: string | null;
  backupId: string | null;
};
type Student = {
  id: number;
  name: string;
  nis: string;
  nisn: string;
  className: string;
  kelasId: number;
  gender: "L" | "P";
  phone: string;
  namaWali: string;
  status: string;
};

const studentsSeed: Student[] = [
  ["Aditya Pratama", "0132456701", "VII A", "L", "0812 3456 7801"],
  ["Aisyah Putri Ramadhani", "0132456702", "VII A", "P", "0857 2345 8902"],
  ["Bagas Dwi Saputra", "0132456703", "VII A", "L", "0813 4567 8903"],
  ["Citra Ayu Lestari", "0132456704", "VII A", "P", "0821 5678 9004"],
  ["Dimas Rizky Maulana", "0122456705", "VIII A", "L", "0856 6789 0105"],
  ["Fajar Setiawan", "0122456706", "VIII B", "L", "0812 7890 1206"],
  ["Intan Permata Sari", "0122456707", "VIII C", "P", "0858 8901 2307"],
  ["Muhammad Farhan", "0112456708", "IX A", "L", "0813 9012 3408"],
  ["Nabila Zahra", "0112456709", "IX B", "P", "0822 0123 4509"],
  ["Raka Adi Nugroho", "0112456710", "IX C", "L", "0857 1234 5610"],
].map((s, i) => ({
  id: i + 1,
  name: s[0],
  nis: "",
  nisn: s[1],
  className: s[2],
  kelasId: 0,
  gender: s[3] as "L" | "P",
  phone: s[4],
  namaWali: "—",
  status: "Aktif",
}));

const classRows = [
  ["VII A", "Budi Santoso", 27, 1, 1, 1, 2, "84,4%"],
  ["VII B", "Sri Wahyuni", 30, 1, 1, 0, 0, "93,8%"],
  ["VII C", "Agus Setiawan", 29, 1, 1, 0, 1, "90,6%"],
  ["VIII A", "Dewi Lestari", 31, 0, 0, 1, 0, "96,9%"],
  ["VIII B", "Eko Prasetyo", 30, 1, 0, 0, 1, "93,8%"],
  ["VIII C", "Siti Aminah", 29, 2, 1, 0, 0, "90,6%"],
  ["IX A", "Rudi Hartono", 30, 1, 0, 1, 0, "93,8%"],
  ["IX B", "Nur Aisyah", 29, 1, 1, 0, 1, "90,6%"],
  ["IX C", "Wahyu Hidayat", 29, 0, 1, 1, 1, "90,6%"],
];

const teacherRows = [
  ["Budi Santoso", "197805122005011003", "0812 3456 7811", "VII A"],
  ["Sri Wahyuni", "198209182008012006", "0857 2345 8912", "VII B"],
  ["Agus Setiawan", "198103152006041005", "0813 4567 8913", "VII C"],
  ["Dewi Lestari", "198504212009032004", "0821 5678 9014", "VIII A"],
  ["Eko Prasetyo", "198007102005011007", "0856 6789 0115", "VIII B"],
  ["Siti Aminah", "198307262008012009", "0812 7890 1216", "VIII C"],
  ["Rudi Hartono", "197909122004011002", "0858 8901 2317", "IX A"],
  ["Nur Aisyah", "198601112010012003", "0813 9012 3418", "IX B"],
  ["Wahyu Hidayat", "198205142007011008", "0822 0123 4519", "IX C"],
  ["Ratna Puspita", "198709182011012005", "0857 1234 5620", "—"],
];

type AppContextType = {
  role: Role;
  setRole: (role: Role) => void;
  students: Student[];
  setStudents: React.Dispatch<React.SetStateAction<Student[]>>;
  reloadStudents: () => Promise<void>;
  toast: (title: string, body?: string) => void;
  academic: AcademicState;
  setAcademic: React.Dispatch<React.SetStateAction<AcademicState>>;
};

const AppContext = createContext<AppContextType | null>(null);
const useApp = () => useContext(AppContext)!;

function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const paths: Record<string, ReactNode> = {
    school: (
      <>
        <path d="m3 10 9-6 9 6" />
        <path d="M5 9v10h14V9M9 19v-6h6v6M3 19h18" />
      </>
    ),
    dashboard: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
      </>
    ),
    users: (
      <>
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
      </>
    ),
    calendar: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M16 3v4M8 3v4M3 10h18" />
      </>
    ),
    clipboard: (
      <>
        <rect x="5" y="4" width="14" height="17" rx="2" />
        <path d="M9 4a3 3 0 0 1 6 0v2H9ZM9 12h6M9 16h6" />
      </>
    ),
    qr: (
      <>
        <rect x="3" y="3" width="7" height="7" />
        <rect x="14" y="3" width="7" height="7" />
        <rect x="3" y="14" width="7" height="7" />
        <path d="M14 14h3v3h-3zM18 18h3v3h-3zM14 20h2" />
      </>
    ),
    upload: (
      <>
        <path d="M12 16V4M7 9l5-5 5 5" />
        <path d="M4 15v5h16v-5" />
      </>
    ),
    message: (
      <>
        <path d="M21 15a4 4 0 0 1-4 4H8l-5 3 1.7-5.1A8 8 0 1 1 21 15Z" />
      </>
    ),
    scan: (
      <>
        <path d="M3 7V3h4M17 3h4v4M21 17v4h-4M7 21H3v-4" />
        <path d="M7 12h10" />
      </>
    ),
    bell: (
      <>
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
      </>
    ),
    chevron: <path d="m9 18 6-6-6-6" />,
    down: <path d="m6 9 6 6 6-6" />,
    arrow: (
      <>
        <path d="m15 18-6-6 6-6" />
        <path d="M9 12h12" />
      </>
    ),
    eye: (
      <>
        <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
        <circle cx="12" cy="12" r="3" />
      </>
    ),
    user: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21a8 8 0 0 1 16 0" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
    x: <path d="m6 6 12 12M18 6 6 18" />,
    more: (
      <>
        <circle cx="5" cy="12" r="1" />
        <circle cx="12" cy="12" r="1" />
        <circle cx="19" cy="12" r="1" />
      </>
    ),
    edit: (
      <>
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" />
      </>
    ),
    trash: (
      <>
        <path d="M3 6h18M8 6V4h8v2M19 6l-1 15H6L5 6M10 11v6M14 11v6" />
      </>
    ),
    download: (
      <>
        <path d="M12 3v12M7 10l5 5 5-5" />
        <path d="M5 21h14" />
      </>
    ),
    filter: <path d="M4 5h16l-6 7v6l-4 2v-8Z" />,
    info: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 11v6M12 7h.01" />
      </>
    ),
    shield: (
      <>
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
        <path d="m9 12 2 2 4-4" />
      </>
    ),
    logout: (
      <>
        <path d="M10 17l5-5-5-5M15 12H3" />
        <path d="M14 3h7v18h-7" />
      </>
    ),
  };
  return (
    <svg
      className="icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name] || paths.more}
    </svg>
  );
}

function AppRoot() {
  const [role, setRoleState] = useState<Role>(() => sessionStorage.getItem("role") as Role);
  const [students, setStudents] = useState(studentsSeed);
  const [academic, setAcademic] = useState<AcademicState>({
    year: "2026 / 2027",
    semester: "Ganjil",
    start: "13 Juli 2026",
    end: "30 Juni 2027",
    processedYear: null,
    processedAt: null,
    backupId: null,
  });
  const [toastData, setToastData] = useState<{ title: string; body: string } | null>(null);
  const reloadStudents = async () => {
    const rows = await apiList<ApiSiswa>("/siswas");
    setStudents(rows.map(mapSiswa));
  };
  useEffect(() => {
    if (role && sessionStorage.getItem("token")) reloadStudents().catch(() => {});
  }, [role]);
  const setRole = (next: Role) => {
    setRoleState(next);
    if (next) {
      sessionStorage.setItem("role", next);
    } else {
      sessionStorage.removeItem("role");
      sessionStorage.removeItem("token");
      sessionStorage.removeItem("userName");
    }
  };
  const toast = (title: string, body = "Perubahan berhasil disimpan.") => {
    setToastData({ title, body });
    window.setTimeout(() => setToastData(null), 4000);
  };
  return (
    <AppContext.Provider
      value={{ role, setRole, students, setStudents, reloadStudents, toast, academic, setAcademic }}
    >
      <RouteView />
      {toastData && (
        <div className="toast">
          <span className="toast-icon">
            <Icon name="check" />
          </span>
          <div>
            <b>{toastData.title}</b>
            <p>{toastData.body}</p>
          </div>
        </div>
      )}
    </AppContext.Provider>
  );
}

function RouteView() {
  const { role } = useApp();
  const { pathname } = useLocation();
  if (pathname === "/") return <Navigate to="/login" replace />;
  if (
    pathname.startsWith("/login") ||
    pathname.startsWith("/lupa-password") ||
    pathname.startsWith("/ganti-password")
  )
    return <AuthPage />;
  if (pathname.startsWith("/operator") && role !== "operator")
    return <Navigate to="/login" replace />;
  if (pathname.startsWith("/guru") && role !== "guru") return <Navigate to="/login" replace />;
  if (pathname.startsWith("/operator"))
    return (
      <Shell role="operator">
        <OperatorPage />
      </Shell>
    );
  if (pathname.startsWith("/guru"))
    return (
      <Shell role="guru">
        <TeacherPage />
      </Shell>
    );
  return <Navigate to="/login" replace />;
}

function AuthArt() {
  return (
    <section className="auth-art">
      <div className="brand white">
        <span className="logo">
          <Icon name="school" size={24} />
        </span>
        <div>
          <b>SMP Negeri 2</b>
          <small>Kwadungan</small>
        </div>
      </div>
      <div className="auth-copy">
        <span className="eyebrow light">SETIAP KEHADIRAN BERARTI</span>
        <h1>Lebih dekat dengan setiap langkah belajar siswa.</h1>
        <p>
          Kelola kehadiran dengan tertib. Bangun komunikasi yang baik antara sekolah dan keluarga.
        </p>
      </div>
      <div className="school-art">
        <div className="sun" />
        <div className="cloud c1" />
        <div className="cloud c2" />
        <div className="building">
          <div className="roof" />
          <b>SMP NEGERI 2</b>
          <div className="windows">
            {Array.from({ length: 8 }).map((_, i) => (
              <i key={i} />
            ))}
          </div>
        </div>
        <div className="students-art">
          <i />
          <i />
          <i />
        </div>
      </div>
      <div className="secure">
        <Icon name="shield" size={16} /> Akses terbatas untuk warga sekolah yang berwenang.
      </div>
    </section>
  );
}

function AuthPage() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { setRole } = useApp();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [seconds, setSeconds] = useState(45);
  const [confirm, setConfirm] = useState("");

  useEffect(() => {
    if (pathname !== "/lupa-password/terkirim" || seconds <= 0) return;
    const id = window.setInterval(() => setSeconds((s) => s - 1), 1000);
    return () => clearInterval(id);
  }, [pathname, seconds]);

   const login = async (e: FormEvent) => {
    e.preventDefault();
    setError("");

    try {
      const res = await fetch("http://127.0.0.1:8000/api/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ login: username, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError("login");
        return;
      }

      sessionStorage.setItem("token", data.token);
      sessionStorage.setItem("userName", data.user.name || "");
      setRole(data.user.role);
      navigate(data.user.role === "operator" ? "/operator/dashboard" : "/guru/dashboard");
    } catch {
      setError("login");
    }
  };
  
  const isSent = pathname === "/lupa-password/terkirim";
  const isForgot = pathname === "/lupa-password";
  const isReset = pathname === "/ganti-password";
  const isSuccess = pathname === "/ganti-password/berhasil";
  const title = isSent
    ? "Periksa email Anda"
    : isForgot
      ? "Lupa password?"
      : isReset
        ? "Buat password baru"
        : isSuccess
          ? "Password berhasil diubah"
          : "Selamat datang kembali";
  const desc = isSent
    ? "Jika email terdaftar, tautan untuk membuat password baru telah dikirim ke w***@sekolah.sch.id. Tautan berlaku 30 menit."
    : isForgot
      ? "Masukkan email akun Anda. Kami akan mengirim tautan untuk membuat password baru."
      : isReset
        ? "Gunakan password yang belum pernah dipakai sebelumnya. Minimal 8 karakter, kombinasi huruf dan angka."
        : isSuccess
          ? "Anda sekarang dapat masuk menggunakan password baru."
          : "Masuk menggunakan akun guru atau operator SMP Negeri 2 Kwadungan.";

  const submitReset = (e: FormEvent) => {
    e.preventDefault();
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password))
      return setError("Password minimal 8 karakter dan harus memuat huruf serta angka.");
    if (password !== confirm)
      return setError("Konfirmasi password harus sama dengan password baru.");
    navigate("/ganti-password/berhasil");
  };

  return (
    <main className="auth-page">
      <AuthArt />
      <section className="auth-panel">
        <button
          className="back-link"
          onClick={() => navigate(pathname === "/login" ? "/profil-sekolah" : "/login")}
        >
          <Icon name="arrow" />{" "}
          {pathname === "/login" ? "Kembali ke profil sekolah" : "Kembali ke halaman masuk"}
        </button>
        <div className="auth-form">
          <div className="auth-heading">
            <span className="eyebrow green">
              <Icon name="shield" size={15} /> ABSENSI SEKOLAH
            </span>
            <h2>{title}</h2>
            <p>{desc}</p>
          </div>
          {error && (
            <Notice
              type="error"
              title={error === "login" ? "Login belum berhasil" : "Periksa kembali data"}
            >
              {error === "login"
                ? "Username/email atau password tidak sesuai. Periksa kembali kedua kolom, lalu coba lagi."
                : error}
            </Notice>
          )}
          {!isForgot && !isSent && !isReset && !isSuccess && (
            <form className="form-stack" onSubmit={login}>
              <Field label="Username atau email">
                <div className="input-wrap">
                  <input
                    className={error ? "error-input" : ""}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Masukkan username atau email"
                  />
                  <Icon name="user" />
                </div>
              </Field>
              <Field
                label="Password"
                hint={
                  error
                    ? "Periksa penulisan dan tombol Caps Lock."
                    : "Password bersifat rahasia. Jangan bagikan kepada siapa pun."
                }
                error={!!error}
              >
                <div className="input-wrap">
                  <input
                    className={error ? "error-input" : ""}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    type={show ? "text" : "password"}
                    placeholder="Masukkan password"
                  />
                  <button type="button" onClick={() => setShow(!show)}>
                    <Icon name="eye" />
                  </button>
                </div>
              </Field>
              <div className="between">
                <label className="check">
                  <input type="checkbox" /> Ingat saya
                </label>
                <Link to="/lupa-password">Lupa password?</Link>
              </div>
              <button className="btn primary wide">
                <Icon name="logout" />
                {error ? "Coba masuk lagi" : "Masuk"}
              </button>
            </form>
          )}
          {isForgot && (
            <form
              className="form-stack"
              onSubmit={(e) => {
                e.preventDefault();
                navigate("/lupa-password/terkirim");
              }}
            >
              <Field label="Email akun">
                <div className="input-wrap">
                  <input type="email" required placeholder="Masukkan email akun" />
                  <Icon name="user" />
                </div>
              </Field>
              <button className="btn primary wide">Kirim tautan reset</button>
            </form>
          )}
          {isSent && (
            <div className="form-stack">
              <button className="btn primary wide" onClick={() => navigate("/login")}>
                Kembali ke halaman masuk
              </button>
              <p className="center muted">
                Belum menerima email?{" "}
                {seconds ? (
                  `Kirim ulang tautan dalam 00:${String(seconds).padStart(2, "0")}`
                ) : (
                  <button className="link-button" onClick={() => setSeconds(45)}>
                    Kirim ulang tautan
                  </button>
                )}
              </p>
              <button className="demo-link" onClick={() => navigate("/ganti-password")}>
                Simulasi: buka tautan di email
              </button>
            </div>
          )}
          {isReset && (
            <form className="form-stack" onSubmit={submitReset}>
              <Field label="Password baru" hint="Minimal 8 karakter, kombinasi huruf dan angka.">
                <div className="input-wrap">
                  <input
                    type={show ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan password baru"
                  />
                  <button type="button" onClick={() => setShow(!show)}>
                    <Icon name="eye" />
                  </button>
                </div>
              </Field>
              <Field label="Konfirmasi password baru" hint="Harus sama dengan password baru.">
                <input
                  type="password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  placeholder="Ulangi password baru"
                />
              </Field>
              <button className="btn primary wide">Simpan password baru</button>
            </form>
          )}
          {isSuccess && (
            <button className="btn primary wide" onClick={() => navigate("/login")}>
              <Icon name="logout" />
              Masuk
            </button>
          )}
          {!isSuccess && (
            <>
              <div className="help-sep">
                <i />
                Perlu bantuan?
                <i />
              </div>
              <div className="auth-help">
                <span>
                  {isForgot || isSent
                    ? "Tidak bisa mengakses email Anda?"
                    : isReset
                      ? "Tautan reset tidak berfungsi?"
                      : "Belum punya akun atau lupa akses?"}
                </span>
                <b>Hubungi admin sekolah</b>
              </div>
            </>
          )}
          <Notice>
            {isForgot
              ? "Tautan reset dikirim ke email terdaftar dan berlaku selama 30 menit."
              : isSent
                ? "Periksa juga folder spam jika email belum terlihat di kotak masuk."
                : isReset
                  ? "Setelah disimpan, masuk kembali dengan password baru Anda."
                  : isSuccess
                    ? "Jika bukan Anda yang mengubah password, segera hubungi admin sekolah."
                    : "Gunakan perangkat pribadi. Keluar dari akun setelah selesai, terutama pada perangkat bersama."}
          </Notice>
        </div>
        <small className="copyright">© 2026 SMP Negeri 2 Kwadungan</small>
      </section>
    </main>
  );
}

const operatorMenu = [
  {
    group: "RUANG OPERATOR",
    items: [
      ["Dashboard", "/operator/dashboard", "dashboard"],
      ["Data siswa", "/operator/siswa", "users"],
      ["Data guru", "/operator/guru", "users"],
      ["Data kelas", "/operator/kelas", "school"],
      ["Tahun ajaran", "/operator/tahun-ajaran", "calendar"],
    ],
  },
  {
    group: "ABSENSI & KARTU",
    items: [
      ["Rekap absensi", "/operator/rekap/harian", "clipboard"],
      ["Generate QR", "/operator/qr", "qr"],
      ["Impor data", "/operator/impor", "upload"],
    ],
  },
  {
    group: "KOMUNIKASI",
    items: [["WhatsApp", "/operator/whatsapp/pengaturan", "message"]],
  },
];
const teacherMenu = [
  {
    group: "RUANG GURU",
    items: [
      ["Dashboard", "/guru/dashboard", "dashboard"],
      ["Scan QR absensi", "/guru/scan", "scan"],
      ["Input manual", "/guru/manual", "edit"],
      ["Absensi hari ini", "/guru/absensi", "clipboard"],
    ],
  },
];

function Shell({ role, children }: { role: "operator" | "guru"; children: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { setRole, academic } = useApp();
  const [open, setOpen] = useState(false);
  const menus = role === "guru" ? teacherMenu : operatorMenu;
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="logo">
            <Icon name="school" size={23} />
          </span>
          <div>
            <b>SMP Negeri 2</b>
            <small>Kwadungan</small>
          </div>
        </div>
        <nav>
          {menus.map((section) => (
            <div className="menu-group" key={section.group}>
              <label>{section.group}</label>
              {section.items.map(([text, to, icon]) => {
                const active =
                  location.pathname === to ||
                  (to.includes("rekap") && location.pathname.includes("/rekap")) ||
                  (to.includes("siswa") && location.pathname.startsWith("/operator/siswa")) ||
                  (to.includes("guru") && location.pathname.startsWith("/operator/guru")) ||
                  (to.includes("kelas") && location.pathname.startsWith("/operator/kelas")) ||
                  (to.includes("tahun-ajaran") &&
                    location.pathname.startsWith("/operator/tahun-ajaran")) ||
                  (to.includes("impor") && location.pathname.startsWith("/operator/impor")) ||
                  (to.includes("/whatsapp") && location.pathname.startsWith("/operator/whatsapp"));
                return (
                  <Link className={active ? "menu active" : "menu"} to={to} key={text}>
                    <Icon name={icon} />
                    <span>{text}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="year-card">
          <span>Tahun ajaran aktif</span>
          <b>{academic.year}</b>
          <small>Semester {academic.semester.toLowerCase()}</small>
        </div>
        {role === "guru" && <Notice>Akses terbatas pada kelas wali Anda.</Notice>}
        <div className="sidebar-help">
          Butuh bantuan?
          <br />
          <b>Hubungi admin sekolah ↗</b>
        </div>
      </aside>
      <section className="workspace">
        <header className="topbar">
          <div>
            <b>Absensi Sekolah</b>
            <span>/ {role === "operator" ? "Operator" : "Guru"}</span>
          </div>
          <div className="userbox">
            <Icon name="bell" />
            <button className="user-button" onClick={() => setOpen(!open)}>
              {(() => {
                const displayName =
                  sessionStorage.getItem("userName") ||
                  (role === "operator" ? "Operator" : "Guru");
                return (
                  <>
                    <span className="avatar">{initials(displayName)}</span>
                    <span>
                      <b>{displayName}</b>
                      <small>{role === "operator" ? "Operator sekolah" : "Guru"}</small>
                    </span>
                  </>
                );
              })()}
              <Icon name="down" size={15} />
            </button>
            {open && (
              <div className="user-menu">
                <button onClick={() => navigate("/ganti-password")}>Ganti password</button>
                <button
                  onClick={() => {
                    api("/logout", { method: "POST" }).catch(() => {});
                    setRole(null);
                    navigate("/login");
                  }}
                >
                  Keluar
                </button>
              </div>
            )}
          </div>
        </header>
        <main className="page-content">{children}</main>
        <footer>
          <span>SMP Negeri 2 Kwadungan · Tahun ajaran {academic.year}</span>
          <span>Waktu Indonesia Barat (WIB)</span>
        </footer>
      </section>
    </div>
  );
}

function PageIntro({
  title,
  subtitle,
  actions,
  kicker,
}: {
  title: string;
  subtitle: string;
  actions?: ReactNode;
  kicker?: string;
}) {
  return (
    <div className={"page-intro " + (kicker ? "tall" : "")}>
      <div>
        {kicker && <small className="kicker">{kicker}</small>}
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      {actions && <div className="actions">{actions}</div>}
    </div>
  );
}
function Button({
  children,
  to,
  primary = false,
  onClick,
  danger = false,
  disabled = false,
}: {
  children: ReactNode;
  to?: string;
  primary?: boolean;
  onClick?: () => void;
  danger?: boolean;
  disabled?: boolean;
}) {
  const cls = `btn ${primary ? "primary" : "secondary"} ${danger ? "danger" : ""}`;
  return to ? (
    <Link className={cls} to={to}>
      {children}
    </Link>
  ) : (
    <button className={cls} onClick={onClick} disabled={disabled}>
      {children}
    </button>
  );
}
function Notice({
  children,
  title,
  type = "info",
}: {
  children: ReactNode;
  title?: string;
  type?: string;
}) {
  return (
    <div className={`notice ${type}`}>
      <Icon name={type === "error" ? "info" : type === "success" ? "check" : "info"} />
      <div>
        {title && <b>{title}</b>}
        <p>{children}</p>
      </div>
    </div>
  );
}
function Field({
  label,
  hint,
  children,
  error = false,
  required = false,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  error?: boolean;
  required?: boolean;
}) {
  return (
    <label className="field">
      <span>
        {label}
        {required && <em> *</em>}
      </span>
      {children}
      {hint && <small className={error ? "red" : ""}>{hint}</small>}
    </label>
  );
}
function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`card ${className}`}>{children}</section>;
}
function KPI({
  label,
  value,
  sub,
  tone = "",
}: {
  label: string;
  value: string | number;
  sub: string;
  tone?: string;
}) {
  return (
    <Card className="kpi">
      <div className="kpi-label">
        {label}
        <i className={tone} />
      </div>
      <strong>{value}</strong>
      <small>{sub}</small>
    </Card>
  );
}
function Badge({ children, status = "active" }: { children: ReactNode; status?: string }) {
  return <span className={`badge ${status.toLowerCase()}`}>{children}</span>;
}

function OperatorPage() {
  const path = useLocation().pathname;
  if (path === "/operator/dashboard") return <OperatorDashboard />;
  if (path.startsWith("/operator/siswa")) return <StudentRoutes />;
  if (path.startsWith("/operator/guru")) return <TeacherRoutes />;
  if (path.startsWith("/operator/kelas")) return <ClassRoutes />;
  if (path.startsWith("/operator/tahun-ajaran")) return <YearRoutes />;
  if (path.startsWith("/operator/rekap")) return <RecapPage />;
  if (path === "/operator/qr") return <QRPage />;
  if (path === "/operator/kartu") return <CardsPage />;
  if (path.startsWith("/operator/impor")) return <ImportPage />;
  if (path.startsWith("/operator/whatsapp")) return <WhatsAppPage />;
  return <Navigate to="/operator/dashboard" replace />;
}

function OperatorDashboard() {
  const [rekap, setRekap] = useState<
    RekapResponse & {
      weekly?: { day: string; tanggal: string; persentase: number; is_today: boolean }[];
    }
  >();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api<
      RekapResponse & {
        weekly?: { day: string; tanggal: string; persentase: number; is_today: boolean }[];
      }
    >("/absensi/rekap")
      .then(setRekap)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const summary = rekap?.summary ?? {
    total_siswa: 0,
    total_kelas: 0,
    hadir: 0,
    sakit: 0,
    izin: 0,
    dispensasi: 0,
    alpa: 0,
  };
  const pct = (n: number) =>
    summary.total_siswa > 0
      ? `${((n / summary.total_siswa) * 100).toFixed(1).replace(".", ",")}%`
      : "0%";
  const totalPct = pct(summary.hadir);
  const todayLabel = new Date().toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const perKelas = rekap?.per_kelas ?? [];
  const weekly = rekap?.weekly ?? [];
  const recordedTotal =
    summary.hadir + summary.sakit + summary.izin + summary.dispensasi + summary.alpa;

  return (
    <div className="page-stack">
      <PageIntro
        title="Dashboard absensi"
        subtitle="Pantau kehadiran siswa secara real-time dari database."
        actions={
          <Button>
            <Icon name="calendar" />
            {todayLabel}
          </Button>
        }
      />
      <div className="kpi-grid six">
        <KPI label="Total siswa" value={summary.total_siswa} sub={`${summary.total_kelas} kelas aktif`} />
        <KPI
          label="Hadir"
          value={summary.hadir}
          sub={`${totalPct} dari total siswa`}
          tone="green"
        />
        <KPI label="Sakit" value={summary.sakit} sub={pct(summary.sakit)} />
        <KPI label="Izin" value={summary.izin} sub={pct(summary.izin)} tone="blue" />
        <KPI label="Dispensasi" value={summary.dispensasi} sub={pct(summary.dispensasi)} tone="purple" />
        <KPI label="Alpa" value={summary.alpa} sub={pct(summary.alpa)} tone="red" />
      </div>
      <div className="dashboard-panels">
        <Card>
          <SectionTitle
            title="Tren kehadiran 5 hari terakhir"
            subtitle={`Persentase siswa hadir · s.d. ${todayLabel}`}
          />
          <div className="chart">
            {weekly.map((w) => (
              <div className="bar-col" key={w.tanggal}>
                <div
                  className={`bar ${w.is_today ? "today" : ""}`}
                  style={{ height: `${Math.max(18, w.persentase * 1.6)}px` }}
                >
                  <b>{String(w.persentase).replace(".", ",")}%</b>
                </div>
                <span>{w.day}</span>
              </div>
            ))}
          </div>
        </Card>
        <Card className="attendance-card">
          <SectionTitle title="Kehadiran hari ini" subtitle={todayLabel} />
          <div className="donut">
            <div>
              <strong>{totalPct}</strong>
              <span>siswa hadir</span>
            </div>
          </div>
          <p>
            <b>{summary.hadir} hadir</b> dari {summary.total_siswa} siswa
          </p>
          <Badge>
            {recordedTotal === 0
              ? "Belum ada absensi masuk hari ini"
              : `${recordedTotal} dari ${summary.total_siswa} siswa sudah tercatat`}
          </Badge>
        </Card>
      </div>
      <Card className="table-card">
        <SectionTitle
          title="Kehadiran per kelas"
          subtitle={`${summary.total_kelas} kelas · ${summary.total_siswa} siswa aktif · ${todayLabel}`}
          action={
            <Button to="/operator/rekap/harian">
              <Icon name="clipboard" />
              Rekap lengkap
            </Button>
          }
        />
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Kelas</th>
                <th>Wali kelas</th>
                <th>Hadir</th>
                <th>Sakit</th>
                <th>Izin</th>
                <th>Dispensasi</th>
                <th>Alpa</th>
                <th>Kehadiran</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={8}>Memuat data kehadiran…</td>
                </tr>
              )}
              {!loading && perKelas.length === 0 && (
                <tr>
                  <td colSpan={8} className="empty-table">
                    Belum ada kelas aktif di database.
                  </td>
                </tr>
              )}
              {!loading &&
                perKelas.map((r) => (
                  <tr key={r.kelas_id}>
                    <td>
                      <b>{r.nama_kelas}</b>
                    </td>
                    <td>{r.wali_kelas}</td>
                    <td>{r.hadir}</td>
                    <td>{r.sakit}</td>
                    <td>{r.izin}</td>
                    <td>{r.dispensasi}</td>
                    <td>{r.alpa}</td>
                    <td>
                      <div className="progress-cell">
                        <i>
                          <span style={{ width: `${r.persentase}%` }} />
                        </i>
                        <b>{String(r.persentase).replace(".", ",")}%</b>
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        <div className="table-footer">
          <span>Data tersinkron langsung dari MySQL</span>
          <Link to="/operator/rekap/harian">Lihat rekap lengkap →</Link>
        </div>
      </Card>
    </div>
  );
}
function SectionTitle({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="section-title">
      <div>
        <h2>{title}</h2>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
function AttendanceTable({
  title,
  total = false,
  teacherLabel = "Wali kelas",
  searchable = false,
}: {
  title: string;
  total?: boolean;
  teacherLabel?: string;
  searchable?: boolean;
}) {
  const [query, setQuery] = useState("");
  const visibleRows = searchable
    ? classRows.filter((row) => !query || String(row[0]) === query)
    : classRows;

  return (
    <Card className="table-card">
      <SectionTitle
        title={title}
        subtitle="9 kelas · 32 siswa per kelas · Jumat, 6 November 2026"
        action={
          <Button>
            <Icon name="download" />
            Unduh rekap
          </Button>
        }
      />
      {searchable && (
        <div className="table-search">
          <select value={query} onChange={(event) => setQuery(event.target.value)}>
            <option value="">Semua kelas</option>
            {classRows.map((row) => (
              <option key={String(row[0])} value={String(row[0])}>
                {row[0]}
              </option>
            ))}
          </select>
          <span>
            {visibleRows.length} dari {classRows.length} kelas ditampilkan
          </span>
        </div>
      )}
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Kelas</th>
              <th>{teacherLabel}</th>
              <th>Hadir</th>
              <th>Sakit</th>
              <th>Izin</th>
              <th>Dispensasi</th>
              <th>Alpa</th>
              <th>Kehadiran</th>
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((r) => (
              <tr key={String(r[0])}>
                <td>
                  <b>{r[0]}</b>
                </td>
                <td>{r[1]}</td>
                {r.slice(2, 7).map((v, i) => (
                  <td key={i}>{v}</td>
                ))}
                <td>
                  <div className="progress-cell">
                    <i>
                      <span style={{ width: String(r[7]) }} />
                    </i>
                    <b>{r[7]}</b>
                  </div>
                </td>
              </tr>
            ))}
            {visibleRows.length === 0 && (
              <tr>
                <td colSpan={8} className="empty-table">
                  Tidak ada kelas atau guru pengampu yang sesuai.
                </td>
              </tr>
            )}
            {total && !query && (
              <tr className="total-row">
                <td colSpan={2}>
                  <b>Total · 288 siswa</b>
                </td>
                <td>264</td>
                <td>8</td>
                <td>6</td>
                <td>4</td>
                <td>6</td>
                <td>
                  <b>91,7%</b>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="table-footer">
        <span>Data tersinkron otomatis · Terakhir diperbarui 07.15 WIB</span>
        <Link to="/operator/rekap/harian">Lihat rekap lengkap →</Link>
      </div>
    </Card>
  );
}

function Breadcrumb({ items }: { items: string[] }) {
  return (
    <div className="breadcrumb">
      {items.map((x, i) => (
        <span key={x}>
          {i > 0 && "› "}
          {x}
        </span>
      ))}
    </div>
  );
}
function StudentsPage() {
  const { pathname } = useLocation();
  const { students, setStudents, toast, academic, role } = useApp();
  const canManage = role === "operator";
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("Aktif");
  const [periodFilter, setPeriodFilter] = useState(academic.year);
  const [deleteStudent, setDeleteStudent] = useState<Student | null>(null);
  if (pathname.endsWith("/baru") || pathname.endsWith("/ubah"))
    return canManage ? (
      <StudentForm edit={pathname.endsWith("/ubah")} />
    ) : (
      <Navigate to="/operator/siswa" replace />
    );
  const detail = pathname.match(/\/siswa\/(\d+)$/);
  if (detail) {
    const s = students.find((x) => x.id === Number(detail[1])) || students[0];
    return (
      <div className="page-stack">
        <Breadcrumb items={["Beranda", "Data siswa", "Detail siswa"]} />
        <PageIntro
          title="Detail siswa"
          subtitle="Informasi identitas, kelas, dan kontak wali siswa."
          actions={
            <>
              <Button to="/operator/siswa">Kembali</Button>
              {canManage && (
                <Button primary to={`/operator/siswa/${s.id}/ubah`}>
                  Ubah siswa
                </Button>
              )}
            </>
          }
        />
        <Card className="profile-card">
          <div className="profile-head">
            <span className="avatar large">{initials(s.name)}</span>
            <div>
              <h2>{s.name}</h2>
              <p>NIS 2607001 · NISN {s.nisn}</p>
              <Badge>Aktif</Badge> <Badge status="izin">{s.className}</Badge>
            </div>
          </div>
          <div className="detail-grid">
            <div>
              <h3>Identitas siswa</h3>
              <Description
                rows={[
                  ["NIS", "2607001"],
                  ["NISN", s.nisn],
                  ["Nama lengkap", s.name],
                  ["Jenis kelamin", s.gender === "L" ? "Laki-laki" : "Perempuan"],
                  ["Kelas", s.className],
                  ["Wali kelas", "Budi Santoso"],
                ]}
              />
            </div>
            <div>
              <h3>Kontak wali</h3>
              <Description
                rows={[
                  ["Nama wali", "Agus Pratama"],
                  ["WhatsApp wali", s.phone],
                ]}
              />
              <Notice type="success">Nomor WhatsApp wali sudah lengkap</Notice>
            </div>
          </div>
        </Card>
        <Notice>
          Periksa kembali data sebelum melakukan perubahan. Setiap perubahan dicatat oleh sistem.
        </Notice>
      </div>
    );
  }
  const statusFor = (student: Student) =>
    student.id === 8 ? "Lulus" : student.id === 10 ? "Pindah-Keluar" : "Aktif";
  const filtered = students.filter(
    (s) =>
      (s.name.toLowerCase().includes(query.toLowerCase()) || studentNis(s).includes(query)) &&
      (statusFilter === "Semua" || statusFor(s) === statusFilter),
  );
  const archiveMode = periodFilter !== academic.year;
  return (
    <div className="page-stack">
      <Breadcrumb items={["Beranda", "Data siswa"]} />
      <PageIntro
        title="Data siswa"
        subtitle="Kelola data siswa, kelas, dan kontak WhatsApp orang tua."
        actions={
          canManage ? (
            <>
              <Button to="/operator/impor">Impor Excel</Button>
              <Button primary to="/operator/siswa/baru">
                Tambah siswa
              </Button>
            </>
          ) : (
            <Badge status="archive">Hanya baca · Operator</Badge>
          )
        }
      />
      <Card className="summary-strip">
        <b>288 siswa aktif</b>
        <span>9 kelas · VII A–IX C</span>
        <span>Tahun ajaran {periodFilter}</span>
        <Badge status={archiveMode ? "archive" : "active"}>
          {archiveMode ? "Arsip · hanya baca" : "Periode aktif"}
        </Badge>
      </Card>
      <Card className="filterbar">
        <div className="input-wrap search">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama atau NIS siswa..."
          />
          <Icon name="users" />
        </div>
        <select>
          <option>Semua kelas</option>
        </select>
        <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
          <option>Semua</option>
          <option>Aktif</option>
          <option>Lulus</option>
          <option>Pindah-Keluar</option>
        </select>
        <select value={periodFilter} onChange={(event) => setPeriodFilter(event.target.value)}>
          <option>{academic.year}</option>
          <option>2026 / 2027</option>
          <option>2025 / 2026</option>
        </select>
        <Button to="/operator/kartu">Cetak QR</Button>
      </Card>
      <Card className="table-card">
        <table>
          <thead>
            <tr>
              <th>Nama siswa</th>
              <th>NIS</th>
              <th>Kelas</th>
              <th>Jenis kelamin</th>
              <th>WhatsApp orang tua</th>
              <th>Status</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((s) => (
              <tr key={s.id}>
                <td>
                  <Link className="person" to={`/operator/siswa/${s.id}`}>
                    <span className="avatar small">{initials(s.name)}</span>
                    <b>{s.name}</b>
                  </Link>
                </td>
                <td>{studentNis(s)}</td>
                <td>{s.className}</td>
                <td>{s.gender === "L" ? "Laki-laki" : "Perempuan"}</td>
                <td>{s.phone}</td>
                <td>
                  <Badge status={statusFor(s) === "Aktif" ? "active" : "archive"}>
                    {statusFor(s)}
                  </Badge>
                </td>
                <td>
                  <div className="row-actions">
                    <Link to={`/operator/siswa/${s.id}`}>
                      <Icon name="eye" />
                    </Link>
                    {!archiveMode && canManage && (
                      <>
                        <Link to={`/operator/siswa/${s.id}/ubah`}>
                          <Icon name="edit" />
                        </Link>
                        <button onClick={() => setDeleteStudent(s)}>
                          <Icon name="trash" />
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="table-footer">
          <span>Menampilkan 1–{filtered.length} dari 288 siswa</span>
          <span className="pagination">
            <button>‹</button>
            <b>1</b>
            <button>2</button>
            <button>3</button>
            <span>…</span>
            <button>29</button>
          </span>
        </div>
      </Card>
      <div className="privacy">
        <Icon name="shield" />
        Data sekolah hanya dapat diakses oleh petugas yang berwenang. Jaga kerahasiaan data pribadi.
      </div>
      {deleteStudent && (
        <Modal title="Hapus data siswa?" onClose={() => setDeleteStudent(null)}>
          <p>
            Anda akan menghapus <b>{deleteStudent.name}</b> dari daftar siswa aktif. Kartu dan QR
            siswa tidak dapat digunakan lagi. Riwayat absensi tetap tersimpan.
          </p>
          <Notice type="error">
            Tindakan ini tidak dapat dibatalkan. Pastikan siswa yang dipilih sudah benar.
          </Notice>
          <div className="modal-actions">
            <Button onClick={() => setDeleteStudent(null)}>Batal</Button>
            <Button
              danger
              onClick={() => {
                setStudents((x) => x.filter((s) => s.id !== deleteStudent.id));
                toast(
                  "Data siswa berhasil dihapus",
                  `${deleteStudent.name} dihapus dari daftar aktif.`,
                );
                setDeleteStudent(null);
                navigate("/operator/siswa");
              }}
            >
              Ya, hapus siswa
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function StudentForm({ edit }: { edit: boolean }) {
  const { students, setStudents, toast } = useApp();
  const navigate = useNavigate();
  const existing = students[0];
  const [name, setName] = useState(edit ? existing.name : "");
  const [nisn, setNisn] = useState(edit ? existing.nisn : "");
  const [phone, setPhone] = useState(edit ? existing.phone : "");
  const [error, setError] = useState(false);
  const save = () => {
    if (!/^\d{10}$/.test(nisn) || !/^\d[\d\s]{9,17}$/.test(phone)) {
      setError(true);
      return;
    }
    if (edit) setStudents((v) => v.map((s, i) => (i === 0 ? { ...s, name, nisn, phone } : s)));
    else
      setStudents((v) => [
        ...v,
        { id: Date.now(), name, nis: "", nisn, className: "VII A", kelasId: 0, gender: "L", phone, namaWali: "—", status: "Aktif" },
      ]);
    toast(edit ? "Data siswa berhasil diperbarui" : "Siswa baru berhasil ditambahkan");
    navigate("/operator/siswa");
  };
  return (
    <div className="page-stack">
      <Breadcrumb items={["Beranda", "Data siswa", edit ? "Ubah siswa" : "Tambah siswa"]} />
      <PageIntro
        title={edit ? "Ubah siswa" : "Tambah siswa"}
        subtitle={
          edit
            ? "Perbarui data Aditya Pratama. Perubahan berlaku setelah disimpan."
            : "Lengkapi identitas siswa dan kontak wali untuk mulai mencatat kehadiran."
        }
      />
      {error && (
        <Notice type="warning" title="Periksa kembali 2 kolom">
          NISN dan WhatsApp wali belum sesuai ketentuan.
        </Notice>
      )}
      <div className="form-layout">
        <Card>
          <SectionTitle
            title={edit ? "Data siswa" : "Data siswa baru"}
            subtitle="Kolom bertanda * wajib diisi."
          />
          <div className="form-grid">
            <Field label="NIS" required>
              <input defaultValue={edit ? "2607001" : ""} />
            </Field>
            <Field
              label="NISN"
              required
              hint="NISN harus terdiri dari 10 digit angka."
              error={error}
            >
              <input
                className={error ? "error-input" : ""}
                value={nisn}
                onChange={(e) => setNisn(e.target.value)}
              />
            </Field>
            <Field label="Nama lengkap" required>
              <input value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label="Kelas" required>
              <select>
                <option>VII A</option>
                <option>VII B</option>
              </select>
            </Field>
            <Field label="Jenis kelamin" required>
              <select>
                <option>Laki-laki</option>
                <option>Perempuan</option>
              </select>
            </Field>
            {edit && (
              <Field label="Status siswa" required>
                <select>
                  <option>Aktif</option>
                  <option>Nonaktif</option>
                </select>
              </Field>
            )}
          </div>
          <h3>Kontak wali</h3>
          <div className="form-grid">
            <Field label="Nama wali" required>
              <input defaultValue={edit ? "Agus Pratama" : ""} />
            </Field>
            <Field
              label="WhatsApp wali"
              required
              hint="Masukkan nomor aktif, 10–15 digit."
              error={error}
            >
              <input
                className={error ? "error-input" : ""}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </Field>
          </div>
          <div className="form-actions">
            <Button to="/operator/siswa">Batal</Button>
            <Button primary onClick={save}>
              {edit ? "Simpan perubahan" : "Simpan siswa"}
            </Button>
          </div>
        </Card>
        <aside className="side-stack">
          <Card>
            <h2>{edit ? "Siswa yang diubah" : "Penempatan siswa"}</h2>
            {edit ? (
              <div className="person">
                <span className="avatar">AP</span>
                <div>
                  <b>Aditya Pratama</b>
                  <p>NIS 2607001 · VII A</p>
                </div>
              </div>
            ) : (
              <Description
                rows={[
                  ["Tahun ajaran", "2026 / 2027"],
                  ["Status awal", "Aktif"],
                ]}
              />
            )}
            <Notice>Gunakan data yang benar dan sesuai dokumen sekolah.</Notice>
          </Card>
          <Notice title="Menambah banyak siswa?">
            Gunakan Impor Excel untuk menambahkan data sekaligus.
          </Notice>
        </aside>
      </div>
    </div>
  );
}

function TeachersPage() {
  const path = useLocation().pathname;
  const { role } = useApp();
  if (path.endsWith("/baru") || path.endsWith("/ubah"))
    return role === "operator" ? (
      <TeacherForm edit={path.endsWith("/ubah")} />
    ) : (
      <Navigate to="/operator/guru" replace />
    );
  return <DirectoryPage type="guru" />;
}
function ClassesPage() {
  const path = useLocation().pathname;
  const { role } = useApp();
  if (path.endsWith("/baru") || path.endsWith("/ubah"))
    return role === "operator" ? (
      <ClassForm edit={path.endsWith("/ubah")} />
    ) : (
      <Navigate to="/operator/kelas" replace />
    );
  return <DirectoryPage type="kelas" />;
}
function DirectoryPage({ type }: { type: "guru" | "kelas" }) {
  const isTeacher = type === "guru";
  const { toast, academic, role } = useApp();
  const canManage = role === "operator";
  const [deletedRows, setDeletedRows] = useState<string[]>([]);
  const [classPeriod, setClassPeriod] = useState(academic.year);
  const [deleteTarget, setDeleteTarget] = useState<{
    name: string;
    detail: string;
  } | null>(null);
  const visibleTeacherRows = teacherRows.filter((row) => !deletedRows.includes(row[0]));
  const visibleClassRows = classRows.filter((row) => !deletedRows.includes(String(row[0])));
  const visibleCount = isTeacher ? visibleTeacherRows.length : visibleClassRows.length;
  const classArchiveMode = !isTeacher && classPeriod !== academic.year;

  const confirmDelete = () => {
    if (!deleteTarget) return;
    setDeletedRows((rows) => [...rows, deleteTarget.name]);
    toast(
      isTeacher ? "Data guru berhasil dihapus" : "Data kelas berhasil dihapus",
      `${deleteTarget.name} dihapus dari daftar ${isTeacher ? "guru" : "kelas"}.`,
    );
    setDeleteTarget(null);
  };

  return (
    <div className="page-stack">
      <Breadcrumb items={["Beranda", isTeacher ? "Data guru" : "Data kelas"]} />
      <PageIntro
        title={isTeacher ? "Data guru" : "Data kelas"}
        subtitle={
          isTeacher
            ? "Kelola data guru, akun masuk, dan penugasan wali kelas."
            : "Kelola kelas dan wali kelas pada tahun ajaran aktif."
        }
        actions={
          <>
            <Button>Ekspor</Button>
            {canManage ? (
              <Button primary to={`/operator/${type}/baru`}>
                Tambah {type}
              </Button>
            ) : (
              <Badge status="archive">Hanya baca · Operator</Badge>
            )}
          </>
        }
      />
      <div className="kpi-grid three">
        <KPI
          label={isTeacher ? "Total guru" : "Kelas aktif"}
          value={isTeacher ? 18 - deletedRows.length : 9 - deletedRows.length}
          sub={isTeacher ? "Terdaftar di sekolah" : "3 kelas di setiap tingkat"}
        />
        <KPI
          label={isTeacher ? "Guru aktif" : "Siswa terdaftar"}
          value={isTeacher ? 18 - deletedRows.length : 288 - deletedRows.length * 32}
          sub={isTeacher ? "Tahun ajaran 2026 / 2027" : "32 siswa per kelas"}
        />
        <KPI
          label="Wali kelas"
          value={isTeacher ? 9 : "9 / 9"}
          sub={isTeacher ? "Mendampingi kelas VII A–IX C" : "Seluruh kelas memiliki wali kelas"}
        />
      </div>
      <Card className="table-card">
        <div className={`directory-tools ${!isTeacher ? "with-period" : ""}`}>
          <input
            placeholder={
              isTeacher ? "Cari nama, NIP, atau email guru..." : "Cari kelas atau wali kelas..."
            }
          />
          <select>
            <option>{isTeacher ? "Status: Semua" : "Semua tingkat"}</option>
          </select>
          {!isTeacher && (
            <select value={classPeriod} onChange={(event) => setClassPeriod(event.target.value)}>
              <option>{academic.year}</option>
              <option>2026 / 2027</option>
              <option>2025 / 2026</option>
            </select>
          )}
          <span>{visibleCount} data ditemukan</span>
        </div>
        <table>
          <thead>
            <tr>
              {(isTeacher
                ? ["Nama guru", "Email akun", "NIP", "WhatsApp", "Wali kelas", "Status", "Aksi"]
                : ["Nama kelas", "Tingkat", "Wali kelas", "Jumlah siswa", "Status", "Aksi"]
              ).map((x) => (
                <th key={x}>{x}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {isTeacher
              ? visibleTeacherRows.map((r, i) => (
                  <tr key={r[0]}>
                    <td>
                      <span className="person">
                        <span className="avatar small">{initials(r[0])}</span>
                        <b>{r[0]}</b>
                      </span>
                    </td>
                    <td>{r[0].toLowerCase().replace(/ /g, ".")}@sekolah.sch.id</td>
                    <td>{r[1]}</td>
                    <td>{r[2]}</td>
                    <td>{r[3]}</td>
                    <td>
                      <Badge>Aktif</Badge>
                    </td>
                    <td>
                      {canManage ? (
                        <RowActions
                          to={`/operator/guru/${i + 1}/ubah`}
                          onDelete={() =>
                            setDeleteTarget({
                              name: r[0],
                              detail: `${r[1]} · ${r[3] === "—" ? "Bukan wali kelas" : `Wali kelas ${r[3]}`}`,
                            })
                          }
                        />
                      ) : (
                        <Badge status="archive">Hanya baca</Badge>
                      )}
                    </td>
                  </tr>
                ))
              : visibleClassRows.map((r, i) => (
                  <tr key={r[0]}>
                    <td>
                      <b>{r[0]}</b>
                    </td>
                    <td>{String(r[0]).split(" ")[0]}</td>
                    <td>{r[1]}</td>
                    <td>32 siswa</td>
                    <td>
                      <Badge>Aktif</Badge>
                    </td>
                    <td>
                      {classArchiveMode || !canManage ? (
                        <Badge status="archive">Hanya baca</Badge>
                      ) : (
                        <RowActions
                          to={`/operator/kelas/${i + 1}/ubah`}
                          onDelete={() =>
                            setDeleteTarget({
                              name: String(r[0]),
                              detail: `32 siswa · Wali kelas ${r[1]}`,
                            })
                          }
                        />
                      )}
                    </td>
                  </tr>
                ))}
          </tbody>
        </table>
        <div className="table-footer">
          Menampilkan {visibleCount} dari {isTeacher ? 18 - deletedRows.length : visibleCount} data
        </div>
      </Card>
      {!isTeacher && (
        <Notice
          title={`${classPeriod} · ${classArchiveMode ? "Arsip hanya baca" : `Semester ${academic.semester}`}`}
        >
          Wali kelas dan keanggotaan siswa mengikuti catatan tahun ajaran yang dipilih. Riwayat lama
          tidak ditimpa.
        </Notice>
      )}
      {deleteTarget && (
        <Modal
          title={isTeacher ? "Hapus data guru?" : "Hapus data kelas?"}
          onClose={() => setDeleteTarget(null)}
        >
          <p>
            {isTeacher
              ? `Anda akan menghapus ${deleteTarget.name} dari daftar guru aktif. Akun masuk guru tidak dapat digunakan lagi.`
              : `Anda akan menghapus kelas ${deleteTarget.name} dari tahun ajaran aktif.`}
          </p>
          <Card className="delete-summary">
            <span className="avatar">{initials(deleteTarget.name)}</span>
            <div>
              <b>{deleteTarget.name}</b>
              <p>{deleteTarget.detail}</p>
            </div>
          </Card>
          <Notice type="error" title="Tindakan ini tidak dapat dibatalkan">
            {isTeacher
              ? "Riwayat absensi tetap tersimpan, tetapi penugasan dan akses guru akan dilepas."
              : "Pastikan seluruh siswa sudah dipindahkan sebelum kelas dihapus."}
          </Notice>
          <div className="modal-actions">
            <Button onClick={() => setDeleteTarget(null)}>Batal</Button>
            <Button danger onClick={confirmDelete}>
              {isTeacher ? "Ya, hapus guru" : "Ya, hapus kelas"}
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
function RowActions({ to, onDelete }: { to: string; onDelete?: () => void }) {
  return (
    <div className="row-actions">
      <Link to={to}>
        <Icon name="edit" />
      </Link>
      <button onClick={onDelete}>
        <Icon name="trash" />
      </button>
      <button>
        <Icon name="more" />
      </button>
    </div>
  );
}

function TeacherForm({ edit }: { edit: boolean }) {
  const { toast } = useApp();
  const nav = useNavigate();
  return (
    <div className="page-stack">
      <Breadcrumb items={["Beranda", "Data guru", edit ? "Ubah guru" : "Tambah guru"]} />
      <PageIntro
        title={edit ? "Ubah guru" : "Tambah guru"}
        subtitle="Daftarkan guru beserta akun masuknya untuk absensi dan penugasan wali kelas."
        actions={<Button to="/operator/guru">Kembali</Button>}
      />
      <div className="form-layout">
        <Card>
          <SectionTitle title="Identitas dan akun guru" subtitle="Kolom bertanda * wajib diisi." />
          <div className="form-grid">
            <Field label="Nama lengkap" required>
              <input defaultValue={edit ? "Budi Santoso" : ""} />
            </Field>
            <Field label="NIP" hint="18 digit angka. Kosongkan jika belum memiliki NIP.">
              <input defaultValue={edit ? teacherRows[0][1] : ""} />
            </Field>
            <Field label="Jenis kelamin" required>
              <select>
                <option>Laki-laki</option>
                <option>Perempuan</option>
              </select>
            </Field>
            <Field label="WhatsApp" required hint="Nomor aktif, diawali 08 atau 628.">
              <input defaultValue={edit ? teacherRows[0][2] : ""} />
            </Field>
            <Field label="Email (untuk masuk)" required>
              <input type="email" defaultValue={edit ? "budi.santoso@sekolah.sch.id" : ""} />
            </Field>
            <Field
              label="Kata sandi awal"
              required
              hint="Minimal 8 karakter, kombinasi huruf dan angka."
            >
              <input type="password" />
            </Field>
            <Field label="Konfirmasi kata sandi" required hint="Harus sama dengan kata sandi awal.">
              <input type="password" />
            </Field>
            <Field label="Status guru" required>
              <select>
                <option>Aktif</option>
                <option>Nonaktif</option>
              </select>
            </Field>
            <Field label="Kelas diampu" hint="Guru dapat mencatat absensi di kelas ini.">
              <div className="multi-input">
                <span className="chip">VIII B ×</span>
                <span className="chip">IX A ×</span>
              </div>
            </Field>
          </div>
          <Notice title="Wali kelas dan kelas diampu">
            Wali kelas otomatis dapat mengakses kelasnya. Atur lewat menu Data kelas setelah data
            guru disimpan.
          </Notice>
          <div className="form-actions">
            <Button to="/operator/guru">Batal</Button>
            <Button
              primary
              onClick={() => {
                toast("Data guru berhasil disimpan");
                nav("/operator/guru");
              }}
            >
              Simpan guru
            </Button>
          </div>
        </Card>
        <aside className="side-stack">
          <Card>
            <h2>Panduan data guru</h2>
            <Description rows={[["Tahun ajaran", "2026 / 2027"]]} />
            <p>
              Gunakan nama sesuai dokumen kepegawaian. NIP harus unik dan tidak digunakan oleh guru
              lain.
            </p>
          </Card>
          <Notice title="Akun masuk guru">
            Guru masuk memakai email dan kata sandi ini. Sampaikan kata sandi awal secara pribadi.
          </Notice>
        </aside>
      </div>
    </div>
  );
}
function ClassForm({ edit }: { edit: boolean }) {
  const { toast } = useApp();
  const nav = useNavigate();
  return (
    <div className="page-stack">
      <Breadcrumb items={["Beranda", "Data kelas", edit ? "Ubah kelas" : "Tambah kelas"]} />
      <PageIntro
        title={edit ? "Ubah kelas" : "Tambah kelas"}
        subtitle="Perbarui identitas kelas VII A dan guru yang bertugas sebagai wali kelas."
      />
      <div className="form-layout">
        <Card>
          <SectionTitle title="Informasi kelas" />
          <div className="form-grid">
            <Field label="Nama kelas" required hint="Gunakan pola nama kelas, misalnya VII A.">
              <input defaultValue={edit ? "VII A" : ""} />
            </Field>
            <Field label="Tingkat" required>
              <select>
                <option>VII</option>
                <option>VIII</option>
                <option>IX</option>
              </select>
            </Field>
            <Field label="Tahun ajaran" required>
              <select>
                <option>2026 / 2027</option>
              </select>
            </Field>
            <Field
              label="Wali kelas"
              required
              hint="Hanya guru aktif yang dapat ditetapkan sebagai wali kelas."
            >
              <select>
                <option>Budi Santoso</option>
              </select>
            </Field>
            <Field label="Status kelas" required>
              <select>
                <option>Aktif</option>
                <option>Nonaktif</option>
              </select>
            </Field>
          </div>
          <Notice title="Wali kelas bertanggung jawab atas absensi kelas">
            Pastikan guru yang dipilih berstatus aktif agar dapat mencatat absensi kelas VII A.
          </Notice>
          <div className="form-actions">
            <Button to="/operator/kelas">Batal</Button>
            <Button
              primary
              onClick={() => {
                toast("Data kelas berhasil disimpan");
                nav("/operator/kelas");
              }}
            >
              Simpan perubahan
            </Button>
          </div>
        </Card>
        <aside className="side-stack">
          <Card>
            <h2>Kelas VII A</h2>
            <Description
              rows={[
                ["Siswa terdaftar", "32 siswa aktif"],
                ["Tahun ajaran", "2026 / 2027"],
              ]}
            />
            <h3>Wali kelas</h3>
            <span className="person">
              <span className="avatar small">BS</span>
              <span>
                <b>Budi Santoso</b>
                <small>Guru aktif · Wali kelas VII A</small>
              </span>
            </span>
            <hr />
            <h3>
              Guru pengampu <Badge status="archive">Hanya baca</Badge>
            </h3>
            {[
              ["DL", "Dewi Lestari"],
              ["EP", "Eko Prasetyo"],
            ].map((x) => (
              <span className="person" key={x[0]}>
                <span className="avatar small">{x[0]}</span>
                <span>
                  <b>{x[1]}</b>
                  <small>Guru aktif · Pengampu kelas VII A</small>
                </span>
              </span>
            ))}
            <p>Diatur lewat Data guru, pada field Kelas diampu.</p>
            <Link to="/operator/guru">Buka Data guru →</Link>
          </Card>
          <Notice type="warning" title="Satu guru, satu wali kelas">
            Lepaskan penugasan sebelumnya terlebih dahulu.
          </Notice>
        </aside>
      </div>
    </div>
  );
}

function YearsPage() {
  const path = useLocation().pathname;
  const { toast } = useApp();
  const nav = useNavigate();
  const [deletedYears, setDeletedYears] = useState<string[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<string[] | null>(null);
  if (path.endsWith("/baru") || path.endsWith("/ubah"))
    return (
      <div className="page-stack">
        <Breadcrumb items={["Beranda", "Tahun ajaran", "Ubah tahun ajaran"]} />
        <PageIntro
          title="Ubah tahun ajaran"
          subtitle="Kelola periode 2026 / 2027 dan status tahun ajaran aktif."
        />
        <Card className="single-form">
          <div className="form-grid">
            <Field
              label="Tahun ajaran"
              required
              hint="Format YYYY / YYYY, dengan tahun akhir satu tahun setelah tahun awal."
            >
              <input defaultValue="2026 / 2027" />
            </Field>
            <Field label="Tanggal mulai" required hint="Awal periode belajar di sekolah.">
              <input defaultValue="13 Juli 2026" />
            </Field>
            <Field label="Tanggal selesai" required hint="Harus setelah tanggal mulai.">
              <input defaultValue="30 Juni 2027" />
            </Field>
            <Field label="Semester berjalan" required>
              <select>
                <option>Ganjil</option>
                <option>Genap</option>
              </select>
            </Field>
          </div>
          <label className="toggle-row">
            <input type="checkbox" defaultChecked />
            <i />{" "}
            <span>
              <b>Jadikan tahun ajaran aktif</b>
              <small>Aktif untuk pencatatan absensi, data siswa, dan kelas.</small>
            </span>
          </label>
          <Notice title="Hanya satu tahun ajaran yang dapat aktif">
            Mengaktifkan periode lain akan mengarsipkan periode aktif sebelumnya.
          </Notice>
          <div className="form-actions">
            <Button to="/operator/tahun-ajaran">Batal</Button>
            <Button
              primary
              onClick={() => {
                toast("Tahun ajaran berhasil disimpan");
                nav("/operator/tahun-ajaran");
              }}
            >
              Simpan perubahan
            </Button>
          </div>
        </Card>
      </div>
    );
  const years = [
    ["2026 / 2027", "13 Jul 2026", "30 Jun 2027", "Ganjil", "Aktif"],
    ["2025 / 2026", "14 Jul 2025", "30 Jun 2026", "Genap", "Arsip"],
    ["2024 / 2025", "15 Jul 2024", "30 Jun 2025", "Genap", "Arsip"],
    ["2023 / 2024", "17 Jul 2023", "28 Jun 2024", "Genap", "Arsip"],
    ["2022 / 2023", "18 Jul 2022", "30 Jun 2023", "Genap", "Arsip"],
  ];
  const visibleYears = years.filter((year) => !deletedYears.includes(year[0]));
  return (
    <div className="page-stack">
      <PageIntro
        title="Tahun ajaran"
        subtitle="Atur periode belajar dan tentukan tahun ajaran yang digunakan untuk absensi."
        actions={
          <Button primary to="/operator/tahun-ajaran/baru">
            Tambah tahun ajaran
          </Button>
        }
      />
      <Notice type="success" title="Tahun ajaran aktif: 2026 / 2027">
        Semester ganjil · 13 Juli 2026–30 Juni 2027. Seluruh pencatatan absensi baru menggunakan
        periode ini.
      </Notice>
      <div className="kpi-grid three">
        <KPI
          label="Tahun ajaran tersimpan"
          value={visibleYears.length}
          sub="Termasuk periode aktif dan arsip"
        />
        <KPI label="Kelas pada periode aktif" value="9" sub="VII A–IX C" />
        <KPI label="Siswa pada periode aktif" value="288" sub="Siswa aktif" />
      </div>
      <Card className="table-card">
        <table>
          <thead>
            <tr>
              <th>Tahun ajaran</th>
              <th>Tanggal mulai</th>
              <th>Tanggal selesai</th>
              <th>Semester</th>
              <th>Status</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {visibleYears.map((r, i) => (
              <tr key={r[0]}>
                {r.slice(0, 4).map((x) => (
                  <td key={x}>{x}</td>
                ))}
                <td>
                  <Badge status={i ? "archive" : "active"}>{r[4]}</Badge>
                </td>
                <td>
                  <RowActions
                    to={`/operator/tahun-ajaran/${i + 1}/ubah`}
                    onDelete={() => setDeleteTarget(r)}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      {deleteTarget && (
        <Modal title="Hapus tahun ajaran?" onClose={() => setDeleteTarget(null)}>
          <p>
            Anda akan menghapus periode <b>{deleteTarget[0]}</b> dari daftar tahun ajaran.
          </p>
          <Card className="delete-summary">
            <span className="avatar">
              <Icon name="calendar" />
            </span>
            <div>
              <b>{deleteTarget[0]}</b>
              <p>
                {deleteTarget[1]}–{deleteTarget[2]} · Semester {deleteTarget[3]}
              </p>
            </div>
          </Card>
          {deleteTarget[4] === "Aktif" ? (
            <Notice type="warning" title="Tahun ajaran aktif tidak dapat dihapus">
              Aktifkan periode lain terlebih dahulu sebelum menghapus tahun ajaran ini.
            </Notice>
          ) : (
            <Notice type="error" title="Tindakan ini tidak dapat dibatalkan">
              Data arsip periode ini akan dihapus dari daftar. Pastikan periode yang dipilih sudah
              benar.
            </Notice>
          )}
          <div className="modal-actions">
            <Button onClick={() => setDeleteTarget(null)}>
              {deleteTarget[4] === "Aktif" ? "Tutup" : "Batal"}
            </Button>
            {deleteTarget[4] !== "Aktif" && (
              <Button
                danger
                onClick={() => {
                  setDeletedYears((items) => [...items, deleteTarget[0]]);
                  toast(
                    "Tahun ajaran berhasil dihapus",
                    `${deleteTarget[0]} dihapus dari daftar arsip.`,
                  );
                  setDeleteTarget(null);
                }}
              >
                Ya, hapus tahun ajaran
              </Button>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}

function AcademicYearsPage() {
  const { role, academic, setAcademic, toast } = useApp();
  const location = useLocation();
  const nav = useNavigate();
  const canManage = role === "operator";
  const params = new URLSearchParams(location.search);
  const wizardStep = Math.min(3, Number(params.get("wizard") || 0));
  const [newYear, setNewYear] = useState("2027 / 2028");
  const [newStart, setNewStart] = useState("2027-07-12");
  const [newEnd, setNewEnd] = useState("2028-06-30");
  const [approval, setApproval] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [waliSuggestions, setWaliSuggestions] = useState<Record<string, string>>(() =>
    Object.fromEntries(classRows.map((row) => [String(row[0]), String(row[1])])),
  );
  const [promotionChecks, setPromotionChecks] = useState<Record<string, boolean>>({
    "VII A": true,
    "VII B": true,
    "VII C": true,
    "VIII A": true,
    "VIII B": true,
    "VIII C": true,
    "IX A": true,
    "IX B": true,
    "IX C": true,
  });
  const [exceptionClass, setExceptionClass] = useState<string | null>(null);
  const [studentExceptions, setStudentExceptions] = useState<
    Record<string, { status: "Tinggal kelas" | "Pindah/Keluar"; target: string }>
  >({});
  const mappings = classRows.map((row) => {
    const source = String(row[0]);
    const [grade, room] = source.split(" ");
    const target = grade === "VII" ? `VIII ${room}` : grade === "VIII" ? `IX ${room}` : "Lulus";
    return { source, count: grade === "IX" && room === "C" ? 30 : 32, target };
  });

  const openWizard = (step = 1) => {
    const next = new URLSearchParams(location.search);
    next.set("wizard", String(step));
    nav(`/operator/tahun-ajaran?${next.toString()}`);
  };
  const closeWizard = () => nav("/operator/tahun-ajaran");
  const beginEvenSemester = () => {
    if (!canManage) return;
    setAcademic((current) => ({ ...current, semester: "Genap" }));
    toast(
      "Semester Genap dimulai",
      "Kelas siswa tidak berubah. Semester Ganjil dikunci dalam mode hanya baca.",
    );
  };
  const processNewYear = () => {
    if (!canManage || !approval || confirmation !== "NAIK KELAS") return;
    const now = new Date().toISOString();
    setAcademic({
      year: newYear,
      semester: "Ganjil",
      start: new Date(`${newStart}T00:00:00`).toLocaleDateString("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
      }),
      end: new Date(`${newEnd}T00:00:00`).toLocaleDateString("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
      }),
      processedYear: newYear,
      processedAt: now,
      backupId: `BACKUP-${Date.now()}`,
    });
    toast(
      "Tahun ajaran baru berhasil diproses",
      "Urutan IX → Lulus, VIII → IX, VII → VIII selesai. Kelas VII baru masih kosong.",
    );
    closeWizard();
  };
  const cancelProcess = () => {
    setAcademic((current) => ({
      ...current,
      year: "2026 / 2027",
      semester: "Genap",
      start: "13 Juli 2026",
      end: "30 Juni 2027",
      processedYear: null,
      processedAt: null,
      backupId: null,
    }));
    toast("Proses kenaikan dibatalkan", "Data dikembalikan dari backup otomatis.");
  };

  const archivedPeriods =
    academic.year === "2026 / 2027"
      ? academic.semester === "Genap"
        ? [["2026 / 2027", "Ganjil", "Arsip"]]
        : []
      : [
          ["2026 / 2027", "Genap", "Arsip"],
          ["2026 / 2027", "Ganjil", "Arsip"],
        ];
  const periodHistory = [
    [academic.year, academic.semester, "Aktif"],
    ...archivedPeriods,
    ["2025 / 2026", "Genap", "Arsip"],
    ["2025 / 2026", "Ganjil", "Arsip"],
    ["2024 / 2025", "Genap", "Arsip"],
  ];
  const canCancel =
    academic.processedAt &&
    Date.now() - new Date(academic.processedAt).getTime() <= 7 * 24 * 60 * 60 * 1000;

  return (
    <div className="page-stack">
      <PageIntro
        title="Tahun ajaran"
        subtitle="Pusat kontrol periode akademik, semester, dan proses kenaikan kelas."
      />
      <Card className="active-period-card">
        <div>
          <span className="eyebrow green">PERIODE AKTIF</span>
          <h2>
            {academic.year} · Semester {academic.semester}
          </h2>
          <p>
            {academic.start}–{academic.end} · Pencatatan absensi aktif
          </p>
        </div>
        <Badge>Aktif</Badge>
        <div className="actions">
          {academic.semester === "Ganjil" ? (
            <button className="btn primary" disabled={!canManage} onClick={beginEvenSemester}>
              Mulai semester Genap
            </button>
          ) : (
            <button
              className="btn primary"
              disabled={!canManage || academic.processedYear === "2027 / 2028"}
              onClick={() => openWizard(1)}
            >
              Proses tahun ajaran baru
            </button>
          )}
        </div>
      </Card>
      {academic.processedAt && (
        <Notice type="success" title={`${academic.year} sudah diproses`}>
          Backup {academic.backupId} tersedia.{" "}
          {canManage && canCancel && (
            <button className="link-button" onClick={cancelProcess}>
              Batalkan proses (tersedia 7 hari)
            </button>
          )}
        </Notice>
      )}
      <div className="kpi-grid three">
        <KPI label="Kelas periode aktif" value="9" sub="VII A–IX C" />
        <KPI
          label="Siswa aktif"
          value={academic.year === "2027 / 2028" ? "192" : "288"}
          sub="Keanggotaan periode aktif"
        />
        <KPI label="Periode terkunci" value="8" sub="Tersedia sebagai arsip hanya baca" />
      </div>
      <Card className="table-card">
        <SectionTitle
          title="Riwayat periode"
          subtitle="Data lama tidak berubah dan selalu tersedia sebagai arsip."
        />
        <table>
          <thead>
            <tr>
              <th>Tahun ajaran</th>
              <th>Semester</th>
              <th>Status</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {periodHistory.map((period, index) => (
              <tr key={`${period[0]}-${period[1]}-${index}`}>
                <td>
                  <b>{period[0]}</b>
                </td>
                <td>{period[1]}</td>
                <td>
                  <Badge status={period[2] === "Aktif" ? "active" : "archive"}>{period[2]}</Badge>
                </td>
                <td>
                  <Link
                    to={`/operator/rekap/harian?year=${encodeURIComponent(period[0])}&semester=${period[1]}`}
                  >
                    Lihat data
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      {wizardStep > 0 && (
        <Modal title="Proses tahun ajaran baru" onClose={closeWizard} wide>
          <Stepper
            step={wizardStep}
            labels={["Buat periode", "Pratinjau kenaikan", "Konfirmasi"]}
            onStepClick={openWizard}
          />
          {wizardStep === 1 && (
            <div className="wizard-content">
              <Notice title="Tahun ajaran lama akan dikunci">
                Data 2026 / 2027 menjadi arsip hanya baca. Keanggotaan kelas lama tidak ditimpa.
              </Notice>
              <Field label="Tahun ajaran baru" required>
                <input value={newYear} onChange={(event) => setNewYear(event.target.value)} />
              </Field>
              <div className="compact-grid academic-dates">
                <Field label="Tanggal mulai" required>
                  <input
                    type="date"
                    value={newStart}
                    onChange={(event) => setNewStart(event.target.value)}
                  />
                </Field>
                <Field label="Tanggal selesai" required>
                  <input
                    type="date"
                    min={newStart}
                    value={newEnd}
                    onChange={(event) => setNewEnd(event.target.value)}
                  />
                </Field>
              </div>
              {newEnd <= newStart && (
                <Notice type="error">Tanggal selesai harus setelah tanggal mulai.</Notice>
              )}
              <Notice>Semester awal untuk tahun ajaran baru adalah Ganjil.</Notice>
            </div>
          )}
          {wizardStep === 2 && (
            <div className="wizard-content">
              <Notice title="Urutan eksekusi aman">
                Sistem menjalankan IX → Lulus, VIII → IX, lalu VII → VIII agar data tidak tertimpa.
              </Notice>
              <div className="promotion-map">
                {mappings.map((mapping) => (
                  <label key={mapping.source}>
                    <input
                      type="checkbox"
                      checked={promotionChecks[mapping.source]}
                      onChange={(event) =>
                        setPromotionChecks((current) => ({
                          ...current,
                          [mapping.source]: event.target.checked,
                        }))
                      }
                    />
                    <b>
                      {mapping.source} ({mapping.count} siswa)
                    </b>
                    <button
                      type="button"
                      className="class-detail-button"
                      title={`Lihat siswa ${mapping.source}`}
                      onClick={(event) => {
                        event.preventDefault();
                        setExceptionClass(mapping.source);
                      }}
                    >
                      <Icon name="chevron" />
                    </button>
                    <span>{mapping.target}</span>
                    <Badge>{mapping.target === "Lulus" ? "Lulus" : "Rombel tersedia"}</Badge>
                  </label>
                ))}
              </div>
              <Notice title={`${Object.keys(studentExceptions).length} siswa dikecualikan`}>
                Klik tombol panah pada setiap rombel untuk memilih siswa tinggal kelas atau
                Pindah/Keluar.
              </Notice>
              {Object.keys(studentExceptions).length > 0 && (
                <div className="exception-preview">
                  <h3>Preview siswa yang dikecualikan</h3>
                  {Object.entries(studentExceptions).map(([code, exception]) => {
                    const student = allQrStudents.find((item) => item.code === code);
                    if (!student) return null;
                    return (
                      <div className="exception-preview-row" key={code}>
                        <span>
                          <b>{student.name}</b>
                          <small>
                            NIS {student.nis} · {student.className}
                          </small>
                        </span>
                        <select
                          value={exception.status}
                          onChange={(event) => {
                            const status = event.target.value as "Tinggal kelas" | "Pindah/Keluar";
                            setStudentExceptions((current) => ({
                              ...current,
                              [code]: {
                                status,
                                target: status === "Pindah/Keluar" ? "—" : student.className,
                              },
                            }));
                          }}
                        >
                          <option>Tinggal kelas</option>
                          <option>Pindah/Keluar</option>
                        </select>
                        <select
                          disabled={exception.status === "Pindah/Keluar"}
                          value={exception.target}
                          onChange={(event) =>
                            setStudentExceptions((current) => ({
                              ...current,
                              [code]: { ...current[code], target: event.target.value },
                            }))
                          }
                        >
                          {exception.status === "Pindah/Keluar" ? (
                            <option>—</option>
                          ) : (
                            classRows.map((row) => <option key={String(row[0])}>{row[0]}</option>)
                          )}
                        </select>
                        <button
                          className="remove-selection"
                          title="Hapus pengecualian"
                          onClick={() =>
                            setStudentExceptions((current) => {
                              const next = { ...current };
                              delete next[code];
                              return next;
                            })
                          }
                        >
                          ×
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
          {wizardStep === 3 && (
            <div className="wizard-content">
              <div className="kpi-grid four">
                <KPI
                  label="Naik kelas"
                  value={Math.max(0, 192 - Object.keys(studentExceptions).length)}
                  sub="VII → VIII · VIII → IX"
                />
                <KPI label="Lulus" value="96" sub="Siswa kelas IX" />
                <KPI
                  label="Pengecualian"
                  value={Object.keys(studentExceptions).length}
                  sub="Tinggal kelas / Pindah"
                />
                <KPI label="Siswa kelas VII baru" value="0" sub="Diisi lewat menu Impor data" />
              </div>
              <Notice type="warning" title="Kelas VII baru masih kosong">
                Siswa baru kelas VII ditambahkan setelah proses melalui menu Impor data yang sudah
                tersedia.
              </Notice>
              <Notice title="Usulan wali kelas dibawa dari periode lama">
                Penugasan dapat diubah kembali melalui menu Data kelas setelah proses selesai.
              </Notice>
              <div className="wali-suggestion-grid">
                {classRows.map((row) => {
                  const className = String(row[0]);
                  return (
                    <Field label={className} key={className}>
                      <select
                        value={waliSuggestions[className]}
                        onChange={(event) =>
                          setWaliSuggestions((current) => ({
                            ...current,
                            [className]: event.target.value,
                          }))
                        }
                      >
                        {teacherRows.map((teacher) => (
                          <option key={teacher[0]}>{teacher[0]}</option>
                        ))}
                      </select>
                    </Field>
                  );
                })}
              </div>
              <label className="check">
                <input
                  type="checkbox"
                  checked={approval}
                  onChange={(event) => setApproval(event.target.checked)}
                />{" "}
                Saya sudah meninjau pemetaan, pengecualian, kelas VII kosong, dan wali kelas.
              </label>
              <Field label='Ketik "NAIK KELAS" untuk konfirmasi' required>
                <input
                  value={confirmation}
                  onChange={(event) => setConfirmation(event.target.value)}
                />
              </Field>
              <Notice type="warning" title="Backup otomatis dibuat sebelum proses">
                Proses hanya dapat dijalankan sekali dan dapat dibatalkan oleh operator selama tujuh
                hari.
              </Notice>
            </div>
          )}
          <div className="modal-actions wizard-actions">
            <Button onClick={closeWizard}>Tutup</Button>
            {wizardStep > 1 && (
              <Button onClick={() => openWizard(wizardStep - 1)}>Sebelumnya</Button>
            )}
            {wizardStep < 3 ? (
              <Button
                primary
                disabled={wizardStep === 1 && (!newStart || !newEnd || newEnd <= newStart)}
                onClick={() => openWizard(wizardStep + 1)}
              >
                Lanjut
              </Button>
            ) : (
              <Button
                primary
                disabled={!approval || confirmation !== "NAIK KELAS"}
                onClick={processNewYear}
              >
                Proses sekarang
              </Button>
            )}
          </div>
        </Modal>
      )}
      {exceptionClass && (
        <Modal
          title={`Pilih pengecualian · ${exceptionClass}`}
          onClose={() => setExceptionClass(null)}
          wide
        >
          <p>
            Centang hanya siswa yang tidak mengikuti pemetaan otomatis. Siswa tanpa centang tetap
            naik atau lulus sesuai rombel.
          </p>
          <div className="exception-student-list">
            {buildClassQrStudents(exceptionClass).map((student) => {
              const exception = studentExceptions[student.code];
              return (
                <div className="exception-student-row" key={student.code}>
                  <input
                    type="checkbox"
                    checked={Boolean(exception)}
                    onChange={(event) =>
                      setStudentExceptions((current) => {
                        const next = { ...current };
                        if (event.target.checked) {
                          next[student.code] = {
                            status: "Tinggal kelas",
                            target: exceptionClass,
                          };
                        } else {
                          delete next[student.code];
                        }
                        return next;
                      })
                    }
                  />
                  <span className="avatar small">{initials(student.name)}</span>
                  <span>
                    <b>{student.name}</b>
                    <small>
                      NIS {student.nis} · {exceptionClass}
                    </small>
                  </span>
                  <select
                    value={exception?.status || "Tinggal kelas"}
                    onChange={(event) => {
                      const status = event.target.value as "Tinggal kelas" | "Pindah/Keluar";
                      setStudentExceptions((current) => ({
                        ...current,
                        [student.code]: {
                          status,
                          target: status === "Pindah/Keluar" ? "—" : exceptionClass,
                        },
                      }));
                    }}
                  >
                    <option>Tinggal kelas</option>
                    <option>Pindah/Keluar</option>
                  </select>
                  <select
                    disabled={!exception || exception.status === "Pindah/Keluar"}
                    value={exception?.target || exceptionClass}
                    onChange={(event) =>
                      setStudentExceptions((current) => ({
                        ...current,
                        [student.code]: {
                          status: current[student.code]?.status || "Tinggal kelas",
                          target: event.target.value,
                        },
                      }))
                    }
                  >
                    {classRows.map((row) => (
                      <option key={String(row[0])}>{row[0]}</option>
                    ))}
                  </select>
                </div>
              );
            })}
          </div>
          <div className="modal-actions">
            <span className="selection-count">
              {
                buildClassQrStudents(exceptionClass).filter((student) =>
                  Boolean(studentExceptions[student.code]),
                ).length
              }{" "}
              pengecualian dipilih
            </span>
            <Button primary onClick={() => setExceptionClass(null)}>
              Simpan pilihan
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function RecapPage() {
  const path = useLocation().pathname;
  const location = useLocation();
  const nav = useNavigate();
  const { academic } = useApp();
  const [exportOpen, setExportOpen] = useState(false);
  if (path.endsWith("pratinjau-cetak")) return <PrintPreview />;
  const tab = path.endsWith("bulanan")
    ? "bulanan"
    : path.endsWith("per-kelas")
      ? "per-kelas"
      : "harian";
  const titles = {
    harian: ["Rekap absensi harian", "Ringkasan kehadiran seluruh kelas dalam satu hari."],
    bulanan: ["Rekap absensi bulanan", "Lihat pola kehadiran setiap siswa melalui matriks harian."],
    "per-kelas": [
      "Rekap absensi per kelas",
      "Bandingkan persentase dan ringkasan kehadiran antar kelas.",
    ],
  };
  const periodParams = new URLSearchParams(location.search);
  const selectedYear = periodParams.get("year") || academic.year;
  const selectedSemester = periodParams.get("semester") || academic.semester;
  const isArchive = selectedYear !== academic.year || selectedSemester !== academic.semester;
  const setPeriod = (year: string, semester: string) => {
    const next = new URLSearchParams(location.search);
    next.set("year", year);
    next.set("semester", semester);
    nav(`${path}?${next.toString()}`);
  };
  return (
    <div className="page-stack">
      <PageIntro
        title={titles[tab][0]}
        subtitle={titles[tab][1]}
        actions={
          <>
            <Button>
              <Icon name="download" />
              Cetak
            </Button>
            <Button onClick={() => setExportOpen(true)}>Ekspor PDF</Button>
            <Button primary onClick={() => setExportOpen(true)}>
              Excel
            </Button>
          </>
        }
      />
      <div className="tabs">
        <Link className={tab === "harian" ? "active" : ""} to="/operator/rekap/harian">
          Harian
        </Link>
        <Link className={tab === "bulanan" ? "active" : ""} to="/operator/rekap/bulanan">
          Bulanan
        </Link>
        <Link className={tab === "per-kelas" ? "active" : ""} to="/operator/rekap/per-kelas">
          Per kelas
        </Link>
      </div>
      {tab === "harian" ? <DailyRecap /> : tab === "bulanan" ? <MonthlyRecap /> : <ClassRecap />}
      {exportOpen && (
        <ExportModal
          year={selectedYear}
          semester={selectedSemester}
          onClose={() => setExportOpen(false)}
        />
      )}
    </div>
  );
}
function FilterPanel({ type = "daily" }: { type?: string }) {
  return (
    <Card className={`filter-panel ${type}`}>
      <Field
        label={type === "monthly" ? "Periode" : type === "class" ? "Rentang tanggal" : "Tanggal"}
      >
        <input
          defaultValue={
            type === "monthly"
              ? "November 2026"
              : type === "class"
                ? "2–6 November 2026"
                : "6 November 2026"
          }
        />
      </Field>
      <Field label="Kelas">
        <select>
          <option>{type === "monthly" ? "VII A" : "Semua kelas · VII A–IX C"}</option>
        </select>
      </Field>
      {type !== "monthly" && (
        <Field label={type === "class" ? "Tahun ajaran" : "Status"}>
          <select>
            <option>{type === "class" ? "2026/2027 · Ganjil" : "Semua status"}</option>
          </select>
        </Field>
      )}
      <Button primary>
        <Icon name="filter" />
        Terapkan
      </Button>
    </Card>
  );
}
type RekapRow = {
  kelas_id: number;
  nama_kelas: string;
  wali_kelas: string;
  total_siswa: number;
  hadir: number;
  sakit: number;
  izin: number;
  dispensasi: number;
  alpa: number;
  persentase: number;
};

type RekapResponse = {
  tanggal: string;
  summary: {
    total_siswa: number;
    total_kelas: number;
    hadir: number;
    sakit: number;
    izin: number;
    dispensasi: number;
    alpa: number;
  };
  per_kelas: RekapRow[];
};

function DailyRecap() {
  const [tanggal, setTanggal] = useState(() => new Date().toISOString().slice(0, 10));
  const [kelasFilter, setKelasFilter] = useState("Semua");
  const [search, setSearch] = useState("");
  const [rekap, setRekap] = useState<RekapResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadRekap = async (tgl = tanggal) => {
    setLoading(true);
    setError("");
    try {
      const res = await api<RekapResponse>(`/absensi/rekap?tanggal=${encodeURIComponent(tgl)}`);
      setRekap(res);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadRekap(tanggal);
  }, [tanggal]);

  const summary = rekap?.summary ?? {
    total_siswa: 0,
    total_kelas: 0,
    hadir: 0,
    sakit: 0,
    izin: 0,
    dispensasi: 0,
    alpa: 0,
  };
  const pct = (n: number) =>
    summary.total_siswa > 0
      ? `${((n / summary.total_siswa) * 100).toFixed(1).replace(".", ",")}% dari siswa`
      : "0% dari siswa";

  const rows = (rekap?.per_kelas ?? []).filter((r) => {
    const matchKelas = kelasFilter === "Semua" || r.nama_kelas === kelasFilter;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q || r.nama_kelas.toLowerCase().includes(q) || r.wali_kelas.toLowerCase().includes(q);
    return matchKelas && matchSearch;
  });

  const totalPct =
    summary.total_siswa > 0
      ? `${((summary.hadir / summary.total_siswa) * 100).toFixed(1).replace(".", ",")}%`
      : "0%";

  return (
    <>
      <Card className="filter-panel daily">
        <Field label="Tanggal">
          <input
            type="date"
            value={tanggal}
            onChange={(e) => setTanggal(e.target.value)}
          />
        </Field>
        <Field label="Kelas">
          <select value={kelasFilter} onChange={(e) => setKelasFilter(e.target.value)}>
            <option value="Semua">Semua kelas</option>
            {(rekap?.per_kelas ?? []).map((r) => (
              <option key={r.kelas_id} value={r.nama_kelas}>
                {r.nama_kelas}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Cari kelas / wali">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kelas atau wali..."
          />
        </Field>
        <Button primary onClick={() => void loadRekap(tanggal)}>
          <Icon name="filter" />
          Muat ulang
        </Button>
      </Card>
      {error && (
        <Notice type="error" title="Gagal memuat rekap">
          {error}
        </Notice>
      )}
      <div className="kpi-grid six">
        <KPI label="Total siswa" value={summary.total_siswa} sub={`${summary.total_kelas} kelas aktif`} />
        <KPI label="Hadir" value={summary.hadir} sub={pct(summary.hadir)} />
        <KPI label="Sakit" value={summary.sakit} sub={pct(summary.sakit)} />
        <KPI label="Izin" value={summary.izin} sub={pct(summary.izin)} />
        <KPI label="Dispensasi" value={summary.dispensasi} sub={pct(summary.dispensasi)} />
        <KPI label="Alpa" value={summary.alpa} sub={pct(summary.alpa)} />
      </div>
      <Card className="table-card">
        <SectionTitle
          title="Rekap kehadiran harian"
          subtitle={`${summary.total_kelas} kelas · ${summary.total_siswa} siswa aktif · ${formatTanggal(tanggal)}`}
        />
        <table>
          <thead>
            <tr>
              <th>Kelas</th>
              <th>Wali kelas</th>
              <th>Hadir</th>
              <th>Sakit</th>
              <th>Izin</th>
              <th>Dispensasi</th>
              <th>Alpa</th>
              <th>Kehadiran</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={8}>Memuat rekap absensi…</td>
              </tr>
            )}
            {!loading && rows.length === 0 && (
              <tr>
                <td colSpan={8}>Belum ada data kelas.</td>
              </tr>
            )}
            {!loading &&
              rows.map((r) => (
                <tr key={r.kelas_id}>
                  <td>
                    <b>{r.nama_kelas}</b>
                  </td>
                  <td>{r.wali_kelas}</td>
                  <td>{r.hadir}</td>
                  <td>{r.sakit}</td>
                  <td>{r.izin}</td>
                  <td>{r.dispensasi}</td>
                  <td>{r.alpa}</td>
                  <td>
                    <div className="progress-cell">
                      <i>
                        <span style={{ width: `${r.persentase}%` }} />
                      </i>
                      <b>{String(r.persentase).replace(".", ",")}%</b>
                    </div>
                  </td>
                </tr>
              ))}
            {!loading && rows.length > 0 && (
              <tr className="total-row">
                <td colSpan={2}>
                  <b>Total · {summary.total_siswa} siswa</b>
                </td>
                <td>
                  <b>{summary.hadir}</b>
                </td>
                <td>{summary.sakit}</td>
                <td>{summary.izin}</td>
                <td>{summary.dispensasi}</td>
                <td>{summary.alpa}</td>
                <td>
                  <b>{totalPct}</b>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>
      <Notice>
        Rekap dihitung langsung dari data absensi yang dicatat guru (Scan QR &amp; Input Manual)
        pada tanggal yang dipilih.
      </Notice>
    </>
  );
}
function MonthlyRecap() {
  const rows = [
    "Aditya Pratama",
    "Aisyah Putri Ramadhani",
    "Bagas Dwi Saputra",
    "Citra Ayu Lestari",
    "Dimas Febriansyah",
    "Farhan Maulana",
    "Nabila Zahra",
    "Rizky Ramadhan",
    "Salsabila Nur Aini",
  ];
  return (
    <>
      <FilterPanel type="monthly" />
      <div className="kpi-grid four">
        <KPI label="Hari efektif berjalan" value="5" sub="2–6 November 2026" />
        <KPI label="Presensi siswa" value="160" sub="32 siswa × 5 hari" />
        <KPI label="Hadir" value="151" sub="94,4% dari presensi" />
        <KPI label="Tidak hadir" value="9" sub="S 3 · I 2 · D 1 · A 3" />
      </div>
      <Card className="table-card matrix">
        <SectionTitle
          title="Kelas VII A · November 2026"
          subtitle="32 siswa · Tahun ajaran 2026/2027 · Semester ganjil"
        />
        <table>
          <thead>
            <tr>
              <th>Nama siswa / NISN</th>
              {Array.from({ length: 10 }, (_, i) => (
                <th key={i}>{String(i + 1).padStart(2, "0")}</th>
              ))}
              <th>Hadir</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((n, i) => (
              <tr key={n}>
                <td>
                  <b>{n}</b>
                  <small>01324567{String(i + 1).padStart(2, "0")}</small>
                </td>
                <td className="off">·</td>
                {[
                  "H",
                  "H",
                  "H",
                  "H",
                  i === 3 ? "I" : i === 4 ? "D" : i === 5 ? "A" : i === 8 ? "S" : "H",
                ].map((x, j) => (
                  <td key={j}>
                    <Badge
                      status={
                        x === "H"
                          ? "hadir"
                          : x === "I"
                            ? "izin"
                            : x === "D"
                              ? "dispensasi"
                              : x === "A"
                                ? "alpa"
                                : "sakit"
                      }
                    >
                      {x}
                    </Badge>
                  </td>
                ))}
                <td className="off">·</td>
                <td className="off">·</td>
                <td>
                  <b>{(i > 2 && i < 6) || i === 8 ? "4/5" : "5/5"}</b>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <Notice>
        Kolom abu-abu (·) adalah hari libur. Tanda — berarti tanggal belum berlangsung.
      </Notice>
    </>
  );
}
function SemesterStudentAttendanceTable() {
  const students = buildClassQrStudents("VII A");
  const start = new Date("2026-07-13T00:00:00");
  const end = new Date("2026-11-06T00:00:00");
  const holidays = new Set(["2026-08-17"]);
  let effectiveDays = 0;
  for (const cursor = new Date(start); cursor <= end; cursor.setDate(cursor.getDate() + 1)) {
    const day = cursor.getDay();
    const key = cursor.toISOString().slice(0, 10);
    if (day !== 0 && day !== 6 && !holidays.has(key)) effectiveDays += 1;
  }
  const rows = students.map((student, index) => {
    const seed = Number(student.nis.slice(-5));
    let sakit = seed % 6;
    let izin = Math.floor(seed / 7) % 5;
    let dispensasi = Math.floor(seed / 11) % 3;
    let alpa = Math.floor(seed / 13) % 4;
    if ([5, 17, 28].includes(index)) {
      sakit += 3;
      izin += 2;
      alpa += 2;
    }
    const absent = Math.min(effectiveDays, sakit + izin + dispensasi + alpa);
    const hadir = effectiveDays - absent;
    const percentage = effectiveDays ? (hadir / effectiveDays) * 100 : 0;
    return { student, hadir, sakit, izin, dispensasi, alpa, percentage };
  });
  const totals = rows.reduce(
    (sum, row) => ({
      hadir: sum.hadir + row.hadir,
      sakit: sum.sakit + row.sakit,
      izin: sum.izin + row.izin,
      dispensasi: sum.dispensasi + row.dispensasi,
      alpa: sum.alpa + row.alpa,
    }),
    { hadir: 0, sakit: 0, izin: 0, dispensasi: 0, alpa: 0 },
  );
  const totalPercentage = (totals.hadir / (rows.length * effectiveDays)) * 100;
  const formatPercent = (value: number) => `${value.toFixed(1).replace(".", ",")}%`;
  const tone = (value: number) => (value >= 95 ? "high" : value >= 90 ? "medium" : "low");

  return (
    <Card className="table-card semester-student-table">
      <SectionTitle
        title="Kehadiran siswa · VII A"
        subtitle={`32 siswa · Semester Ganjil 2026/2027 · 13 Juli–6 November 2026 · ${effectiveDays} hari efektif`}
      />
      <div className="semester-table-scroll">
        <table>
          <thead>
            <tr>
              <th>No</th>
              <th>Nama siswa</th>
              <th>Hadir</th>
              <th>Sakit</th>
              <th>Izin</th>
              <th>Dispensasi</th>
              <th>Alpa</th>
              <th>Kehadiran</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={row.student.code}>
                <td>{index + 1}</td>
                <td>
                  <span className="person">
                    <span className="avatar small">{initials(row.student.name)}</span>
                    <span>
                      <b>{row.student.name}</b>
                      <small>NIS {row.student.nis}</small>
                    </span>
                  </span>
                </td>
                <td>{row.hadir}</td>
                <td>{row.sakit}</td>
                <td>{row.izin}</td>
                <td>{row.dispensasi}</td>
                <td>{row.alpa}</td>
                <td>
                  <div className={`progress-cell semester-percent ${tone(row.percentage)}`}>
                    <i>
                      <span style={{ width: `${row.percentage}%` }} />
                    </i>
                    <b>{formatPercent(row.percentage)}</b>
                  </div>
                </td>
              </tr>
            ))}
            <tr className="total-row">
              <td colSpan={2}>
                <b>Total · 32 siswa</b>
              </td>
              <td>
                <b>{totals.hadir}</b>
              </td>
              <td>{totals.sakit}</td>
              <td>{totals.izin}</td>
              <td>{totals.dispensasi}</td>
              <td>{totals.alpa}</td>
              <td>
                <b className={`percent-text ${tone(totalPercentage)}`}>
                  {formatPercent(totalPercentage)}
                </b>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div className="table-footer">
        <span>Menampilkan 32 dari 32 siswa</span>
        <span>Semester Ganjil · Tahun ajaran 2026/2027</span>
      </div>
    </Card>
  );
}

function ClassRecap() {
  return (
    <>
      <FilterPanel type="class" />
      <div className="kpi-grid four">
        <KPI label="Kehadiran keseluruhan" value="94,0%" sub="1.354 dari 1.440 presensi" />
        <KPI label="Siswa terdaftar" value="288" sub="9 kelas · 32 siswa per kelas" />
        <KPI label="Hari efektif" value="5" sub="2–6 November 2026" />
        <KPI label="Tidak hadir" value="86" sub="S 34 · I 22 · D 12 · A 18" />
      </div>
      <div className="analysis-grid">
        <Card>
          <span>Kehadiran tertinggi</span>
          <strong>95,6%</strong>
          <h2>VIII A</h2>
          <p>153 dari 160 presensi · Wali kelas Dewi Lestari</p>
        </Card>
        <Card>
          <span>Perlu perhatian</span>
          <strong>92,5%</strong>
          <h2>VIII C</h2>
          <p>148 dari 160 presensi · 6 sakit, 4 izin, 2 alpa</p>
        </Card>
      </div>
      <SemesterStudentAttendanceTable />
      <Notice title="Dasar perhitungan">
        Persentase kehadiran = jumlah Hadir ÷ (jumlah siswa × hari efektif) × 100%.
      </Notice>
    </>
  );
}
function ExportModal({
  onClose,
  year,
  semester,
}: {
  onClose: () => void;
  year: string;
  semester: string;
}) {
  const { toast } = useApp();
  const [format, setFormat] = useState("PDF");
  return (
    <Modal title="Ekspor rekap absensi" onClose={onClose}>
      <p>Atur format dan rentang rekap yang akan diunduh.</p>
      <div className="radio-cards">
        <button className={format === "PDF" ? "active" : ""} onClick={() => setFormat("PDF")}>
          <b>PDF</b>
          <small>Siap dibagikan dan dicetak</small>
        </button>
        <button className={format === "Excel" ? "active" : ""} onClick={() => setFormat("Excel")}>
          <b>Excel</b>
          <small>Data untuk diolah kembali</small>
        </button>
      </div>
      <Field label="Jenis rekap">
        <select>
          <option>Ringkasan kehadiran per kelas</option>
        </select>
      </Field>
      <div className="form-grid">
        <Field label="Tanggal mulai" required>
          <input defaultValue="2 November 2026" />
        </Field>
        <Field label="Tanggal akhir" required>
          <input defaultValue="6 November 2026" />
        </Field>
      </div>
      <Notice title="Data yang disertakan">
        9 kelas · 288 siswa · 5 hari efektif · Tahun ajaran {year} · Semester {semester}.
      </Notice>
      <Button
        to={`/operator/rekap/pratinjau-cetak?year=${encodeURIComponent(year)}&semester=${semester}`}
      >
        Pratinjau cetak
      </Button>
      <div className="modal-actions">
        <Button onClick={onClose}>Batalkan</Button>
        <Button
          primary
          onClick={() => {
            toast(`${format} siap diunduh`);
            onClose();
          }}
        >
          Unduh {format}
        </Button>
      </div>
    </Modal>
  );
}
function PrintPreview() {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const { academic } = useApp();
  const year = params.get("year") || academic.year;
  const semester = params.get("semester") || academic.semester;
  return (
    <div className="page-stack">
      <PageIntro
        title="Pratinjau cetak"
        subtitle="Pastikan isi rekap benar sebelum mencetak atau mengunduh."
        actions={
          <>
            <Button>Cetak</Button>
            <Button primary>Ekspor PDF</Button>
          </>
        }
      />
      <Card className="print-toolbar">
        <Button
          to={`/operator/rekap/per-kelas?year=${encodeURIComponent(year)}&semester=${semester}`}
        >
          Kembali ke rekap
        </Button>
        <span>A4 · Lanskap · Margin normal</span>
        <span>100%</span>
        <span>Halaman 1 dari 1</span>
      </Card>
      <div className="print-area">
        <div className="paper">
          <p>PEMERINTAH KABUPATEN NGAWI · DINAS PENDIDIKAN</p>
          <h2>SMP NEGERI 2 KWADUNGAN</h2>
          <p>Kecamatan Kwadungan, Kabupaten Ngawi, Jawa Timur</p>
          <hr />
          <h1>LAPORAN KEHADIRAN SISWA PER KELAS</h1>
          <p>
            Periode 2–6 November 2026 · Tahun ajaran {year} · Semester {semester.toLowerCase()}
          </p>
          <AttendanceTable title="Kehadiran keseluruhan: 94,0%" />
          <div className="signature">
            Kwadungan, 6 November 2026
            <br />
            Kepala Sekolah
            <br />
            <br />
            <br />
            <b>Drs. Bambang Supriyadi</b>
          </div>
        </div>
      </div>
    </div>
  );
}

type PrintQrStudent = {
  id: number;
  name: string;
  nis: string;
  code: string;
  className: string;
};

const qrStudentNames = [
  "Aditya Pratama",
  "Aisyah Putri Ramadhani",
  "Bagas Dwi Saputra",
  "Citra Ayu Lestari",
  "Daffa Alfarizi",
  "Farhan Maulana",
  "Gilang Ramadhan",
  "Hana Safitri",
  "Intan Nur Aulia",
  "Jovan Mahendra",
  "Kezia Putri Lestari",
  "Lukman Hakim",
  "M. Arif Setiawan",
  "Nabila Zahra",
  "Naufal Rizky Pratama",
  "Olivia Maharani",
  "Putra Dwi Kurniawan",
  "Qonita Azzahra",
  "Rafi Akbar Maulana",
  "Rania Putri Utami",
  "Reza Aditya",
  "Rizky Ramadhan",
  "Salsabila Nur Aini",
  "Satria Bima Prakoso",
  "Shafa Nur Fadila",
  "Tegar Firmansyah",
  "Tiara Anindita",
  "Vania Rahmawati",
  "Wahyu Dwi Saputra",
  "Yasmin Aulia Putri",
  "Zidan Al Ghifari",
  "Zahra Nabila Putri",
];

function buildClassQrStudents(className: string): PrintQrStudent[] {
  const grade = className.startsWith("VII ") ? "07" : className.startsWith("VIII") ? "08" : "09";
  const entryYear = grade === "07" ? "26" : grade === "08" ? "25" : "24";
  const classIndex = classRows.findIndex((row) => row[0] === className);
  return qrStudentNames.map((name, index) => ({
    id: index + 1,
    name,
    nis: `${entryYear}${grade}${String(classIndex * 32 + index + 1).padStart(3, "0")}`,
    code: `SMPN2-${entryYear}${grade}${String(classIndex * 32 + index + 1).padStart(3, "0")}`,
    className,
  }));
}

const allQrStudents = classRows.flatMap((row) => buildClassQrStudents(String(row[0])));
type GenerateTab = "siswa" | "kelas" | "semua";

function queryList(params: URLSearchParams, key: string, fallback: string[] = []) {
  if (!params.has(key)) return fallback;
  return (params.get(key) || "").split(",").filter(Boolean);
}

function Stepper({
  step,
  labels,
  onStepClick,
}: {
  step: number;
  labels: string[];
  onStepClick?: (step: number) => void;
}) {
  return (
    <Card className="stepper">
      {labels.map((label, index) => {
        const number = index + 1;
        return (
          <div
            className={`${step >= number ? "active" : ""} ${onStepClick && number <= step ? "clickable" : ""}`}
            key={label}
            onClick={() => number <= step && onStepClick?.(number)}
          >
            <i>{step > number ? <Icon name="check" size={14} /> : number}</i>
            <span>{label}</span>
            {index < labels.length - 1 && <b />}
          </div>
        );
      })}
    </Card>
  );
}

function QRPage() {
  const { toast } = useApp();
  const nav = useNavigate();
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const tab = (params.get("tab") as GenerateTab) || "kelas";
  const urlQuery = params.get("q") || "";
  const [search, setSearch] = useState(urlQuery);
  const [debouncedSearch, setDebouncedSearch] = useState(urlQuery);
  const [step, setStep] = useState(1);
  const [dbStudents, setDbStudents] = useState<PrintQrStudent[]>([]);
  const [dbClasses, setDbClasses] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    Promise.all([apiList<ApiSiswa>("/qr"), apiList<ApiKelas>("/kelas")])
      .then(([siswaRows, kelasRows]) => {
        setDbStudents(
          siswaRows.map((s) => ({
            id: s.id,
            name: s.nama,
            nis: s.nis,
            code: s.kartu_qr?.qr_token || s.kartu_qr?.kode_qr || `SMPN2-${s.nis}`,
            className: s.kelas?.nama_kelas || "-",
          })),
        );
        setDbClasses(kelasRows.map((k) => k.nama_kelas));
      })
      .catch((err) => toast("Gagal memuat data QR", errorMessage(err)));
  }, []);

  const defaultClasses = dbClasses;
  const selectedClass = params.get("kelas") || defaultClasses[0] || "VII A";
  const selectedIndividual = queryList(params, "selected");
  const classStudents = useMemo(
    () => dbStudents.filter((student) => student.className === selectedClass),
    [dbStudents, selectedClass],
  );
  const checkedClassStudents = queryList(
    params,
    "checked",
    classStudents.map((student) => student.code),
  );
  const selectedClasses = queryList(params, "classes", defaultClasses);
  const limit = Number(params.get("limit") || 8);
  const allPage = Math.max(1, Number(params.get("listPage") || 1));

  const updateQuery = (updates: Record<string, string | null>, replace = false) => {
    const next = new URLSearchParams(location.search);
    Object.entries(updates).forEach(([key, value]) => {
      if (value === null) next.delete(key);
      else next.set(key, value);
    });
    nav(`/operator/qr?${next.toString()}`, { replace });
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
      const next = new URLSearchParams(location.search);
      if (search) next.set("q", search);
      else next.delete("q");
      next.set("limit", "8");
      nav(`/operator/qr?${next.toString()}`, { replace: true });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => setSearch(urlQuery), [urlQuery]);

  const individualResults = dbStudents
    .filter(
      (student) =>
        debouncedSearch.length >= 2 &&
        (student.name.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
          student.nis.includes(debouncedSearch)),
    )
    .slice(0, 8);
  const selectedIndividualStudents = dbStudents.filter((student) =>
    selectedIndividual.includes(student.code),
  );
  const filteredClassStudents = classStudents.filter(
    (student) =>
      !debouncedSearch ||
      student.name.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
      student.nis.includes(debouncedSearch),
  );
  const selectedAllStudents = dbStudents.filter((student) =>
    selectedClasses.includes(student.className),
  );
  const allList = selectedAllStudents.filter(
    (student) =>
      !debouncedSearch ||
      student.name.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
      student.nis.includes(debouncedSearch),
  );
  const allListPage = allList.slice((allPage - 1) * 10, allPage * 10);
  const activeStudents =
    tab === "siswa"
      ? selectedIndividualStudents
      : tab === "kelas"
        ? classStudents.filter((student) => checkedClassStudents.includes(student.code))
        : selectedAllStudents;
  const savedCapacity = getGrid(readPrintSettings().grid).capacity;

  const toggleCode = (codes: string[], code: string) =>
    codes.includes(code) ? codes.filter((item) => item !== code) : [...codes, code];
  const generate = async () => {
    if (!activeStudents.length || loading) return;
    setLoading(true);
    setStep(2);
    try {
      await api("/qr/generate", {
        method: "POST",
        body: JSON.stringify({ siswa_ids: activeStudents.map((s) => s.id) }),
      });
      const next = new URLSearchParams(location.search);
      next.set("tab", tab);
      next.set("page", "1");
      if (tab === "siswa") next.set("selected", selectedIndividual.join(","));
      if (tab === "kelas") next.set("checked", checkedClassStudents.join(","));
      if (tab === "semua") next.set("classes", selectedClasses.join(","));
      nav(`/operator/kartu?${next.toString()}`);
    } catch (err) {
      toast("Gagal membuat QR", errorMessage(err));
      setStep(1);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page-stack">
      <PageIntro
        kicker="Ruang operator / Generate QR siswa"
        title="Generate QR siswa"
        subtitle="Pilih siswa, buat QR, lalu lanjutkan ke pratinjau cetak."
      />
      <Stepper
        step={step}
        labels={["Pilih siswa", "Generate QR", "Cetak QR"]}
        onStepClick={(target) => target === 1 && setStep(1)}
      />
      <div className="two-col qr-generate-layout">
        <Card>
          <SectionTitle
            title="Pilih cakupan generasi"
            subtitle="Pilihan pada setiap tab tetap tersimpan."
          />
          <div className="tabs compact">
            {(["siswa", "kelas", "semua"] as GenerateTab[]).map((item) => (
              <button
                className={tab === item ? "active" : ""}
                key={item}
                onClick={() => updateQuery({ tab: item, q: null, limit: "8", listPage: "1" })}
              >
                {item === "siswa" ? "Per siswa" : item === "kelas" ? "Per kelas" : "Semua"}
              </button>
            ))}
          </div>
          {tab === "siswa" && (
            <>
              <Field label="Cari siswa">
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Masukkan nama / NISN"
                />
              </Field>
              <div className="search-results">
                {debouncedSearch.length < 2 ? (
                  <p>Ketik minimal 2 karakter untuk mencari siswa.</p>
                ) : individualResults.length ? (
                  individualResults.map((student) => {
                    const selected = selectedIndividual.includes(student.code);
                    return (
                      <button
                        key={student.code}
                        disabled={selected}
                        onClick={() =>
                          updateQuery({
                            selected: [...selectedIndividual, student.code].join(","),
                          })
                        }
                      >
                        <span className="avatar small">{initials(student.name)}</span>
                        <span>
                          <b>{student.name}</b>
                          <small>
                            NIS {student.nis} · {student.className}
                          </small>
                        </span>
                        {selected && <Icon name="check" />}
                      </button>
                    );
                  })
                ) : (
                  <p>Siswa tidak ditemukan.</p>
                )}
              </div>
            </>
          )}
          {tab === "kelas" && (
            <>
              <Field label="Kelas">
                <select
                  value={selectedClass}
                  onChange={(event) =>
                    updateQuery({
                      kelas: event.target.value,
                      checked: null,
                      q: null,
                      limit: "8",
                    })
                  }
                >
                  {dbClasses.map((className) => (
                    <option key={className}>{className}</option>
                  ))}
                </select>
              </Field>
              <Field label="Cari siswa">
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Masukkan nama / NISN"
                />
              </Field>
              <p className="selection-hint">
                {checkedClassStudents.length} dari {classStudents.length} siswa akan diproses.
              </p>
            </>
          )}
          {tab === "semua" && (
            <>
              <Notice title="Siswa aktif tahun ajaran 2026/2027">
                Total {selectedAllStudents.length} siswa dari {selectedClasses.length} kelas
                dipilih.
              </Notice>
              <div className="class-check-grid">
                {dbClasses.map((className) => {
                  const count = dbStudents.filter((s) => s.className === className).length;
                  return (
                    <label className="check" key={className}>
                      <input
                        type="checkbox"
                        checked={selectedClasses.includes(className)}
                        onChange={() =>
                          updateQuery({
                            classes: toggleCode(selectedClasses, className).join(","),
                            listPage: "1",
                          })
                        }
                      />
                      <span>
                        <b>{className}</b>
                        <small>{count} siswa</small>
                      </span>
                    </label>
                  );
                })}
              </div>
              <div className="inline-actions">
                <button onClick={() => updateQuery({ classes: defaultClasses.join(",") })}>
                  Pilih semua kelas
                </button>
                <button onClick={() => updateQuery({ classes: "" })}>Kosongkan</button>
              </div>
              <p className="selection-hint">
                Total {selectedAllStudents.length} siswa akan menjadi{" "}
                {Math.ceil(selectedAllStudents.length / savedCapacity)} halaman cetak (
                {savedCapacity} QR per lembar).
              </p>
            </>
          )}
          <Button primary disabled={!activeStudents.length || loading} onClick={generate}>
            {loading ? "Membuat QR..." : `Generate QR (${activeStudents.length} siswa)`}
          </Button>
        </Card>

        <Card>
          {tab === "siswa" && (
            <>
              <SectionTitle
                title="Siswa terpilih"
                subtitle={`${selectedIndividualStudents.length} siswa dipilih`}
                action={
                  selectedIndividualStudents.length ? (
                    <button className="link-button" onClick={() => updateQuery({ selected: "" })}>
                      Hapus semua
                    </button>
                  ) : undefined
                }
              />
              {!selectedIndividualStudents.length ? (
                <div className="empty-selection">
                  <Icon name="users" size={24} />
                  <p>Belum ada siswa dipilih. Cari nama atau NISN di sebelah kiri.</p>
                </div>
              ) : (
                selectedIndividualStudents.map((student) => (
                  <StudentSelectRow
                    key={student.code}
                    student={student}
                    trailing={
                      <button
                        className="remove-selection"
                        onClick={() =>
                          updateQuery({
                            selected: selectedIndividual
                              .filter((code) => code !== student.code)
                              .join(","),
                          })
                        }
                      >
                        ×
                      </button>
                    }
                  />
                ))
              )}
            </>
          )}
          {tab === "kelas" && (
            <>
              <SectionTitle
                title={`Siswa ${selectedClass}`}
                subtitle={`${checkedClassStudents.length} siswa dipilih`}
              />
              <label className="check select-all-row">
                <input
                  type="checkbox"
                  checked={checkedClassStudents.length === classStudents.length}
                  onChange={(event) =>
                    updateQuery({
                      checked: event.target.checked
                        ? classStudents.map((student) => student.code).join(",")
                        : "",
                    })
                  }
                />
                Pilih semua siswa
              </label>
              {filteredClassStudents.slice(0, limit).map((student) => (
                <StudentSelectRow
                  key={student.code}
                  student={student}
                  checked={checkedClassStudents.includes(student.code)}
                  onCheck={() =>
                    updateQuery({
                      checked: toggleCode(checkedClassStudents, student.code).join(","),
                    })
                  }
                />
              ))}
              {limit < filteredClassStudents.length && (
                <Button onClick={() => updateQuery({ limit: String(limit + 8) })}>
                  Muat lebih banyak
                </Button>
              )}
              <p className="generated-student-note">
                Menampilkan {Math.min(limit, filteredClassStudents.length)} dari{" "}
                {filteredClassStudents.length} siswa.
              </p>
            </>
          )}
          {tab === "semua" && (
            <>
              <SectionTitle
                title="Semua siswa terpilih"
                subtitle={`${selectedAllStudents.length} siswa · ${selectedClasses.length} kelas`}
              />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Cari nama atau NISN untuk mengecek..."
              />
              <div className="all-student-list">
                {allListPage.map((student) => (
                  <StudentSelectRow key={student.code} student={student} />
                ))}
              </div>
              <div className="simple-pagination">
                <Button
                  disabled={allPage === 1}
                  onClick={() => updateQuery({ listPage: String(allPage - 1) })}
                >
                  Sebelumnya
                </Button>
                <span>
                  Halaman {allPage} dari {Math.max(1, Math.ceil(allList.length / 10))}
                </span>
                <Button
                  disabled={allPage >= Math.ceil(allList.length / 10)}
                  onClick={() => updateQuery({ listPage: String(allPage + 1) })}
                >
                  Berikutnya
                </Button>
              </div>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}

function StudentSelectRow({
  student,
  checked,
  onCheck,
  trailing,
}: {
  student: PrintQrStudent;
  checked?: boolean;
  onCheck?: () => void;
  trailing?: ReactNode;
}) {
  return (
    <div className="select-person">
      {onCheck && <input type="checkbox" checked={checked} onChange={onCheck} />}
      <span className="avatar small">{initials(student.name)}</span>
      <span>
        <b>{student.name}</b>
        <small>
          NIS {student.nis} · {student.className}
        </small>
      </span>
      {trailing}
    </div>
  );
}

function QrCodeImage({ value }: { value: string }) {
  const [source, setSource] = useState("");

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, {
      width: 360,
      margin: 1,
      errorCorrectionLevel: "M",
      color: { dark: "#000000", light: "#ffffff" },
    }).then((result) => {
      if (active) setSource(result);
    });
    return () => {
      active = false;
    };
  }, [value]);

  return source ? <img className="qr-code-image" src={source} alt={`QR ${value}`} /> : <div />;
}

type PrintSettings = {
  paper: "A4" | "F4" | "Letter" | "A5" | "Kustom";
  customWidth: number;
  customHeight: number;
  orientation: "portrait" | "landscape";
  grid: "3x4" | "2x3" | "4x5" | "2x2";
  margin: number;
  gap: number;
  qrSize: number;
  showName: boolean;
  showNis: boolean;
  showClass: boolean;
  showCut: boolean;
  scale: "100" | "90" | "80" | "fit";
  format: "PDF" | "PNG";
  dpi: 150 | 300;
};

const defaultPrintSettings: PrintSettings = {
  paper: "A4",
  customWidth: 210,
  customHeight: 297,
  orientation: "portrait",
  grid: "3x4",
  margin: 10,
  gap: 4,
  qrSize: 35,
  showName: true,
  showNis: true,
  showClass: false,
  showCut: true,
  scale: "100",
  format: "PDF",
  dpi: 150,
};
const paperSizes = {
  A4: [210, 297],
  F4: [215, 330],
  Letter: [216, 279],
  A5: [148, 210],
} as const;
const gridSizes = {
  "3x4": [3, 4],
  "2x3": [2, 3],
  "4x5": [4, 5],
  "2x2": [2, 2],
} as const;

function readPrintSettings(): PrintSettings {
  try {
    return {
      ...defaultPrintSettings,
      ...JSON.parse(localStorage.getItem("absenqr-print-settings") || "{}"),
    };
  } catch {
    return defaultPrintSettings;
  }
}
function getGrid(grid: PrintSettings["grid"]) {
  const [columns, rows] = gridSizes[grid];
  return { columns, rows, capacity: columns * rows };
}
function getPaper(settings: PrintSettings) {
  const base =
    settings.paper === "Kustom"
      ? [settings.customWidth, settings.customHeight]
      : [...paperSizes[settings.paper]];
  return settings.orientation === "landscape"
    ? { width: base[1], height: base[0] }
    : { width: base[0], height: base[1] };
}

function CardsPage() {
  const { toast } = useApp();
  const location = useLocation();
  const nav = useNavigate();
  const params = new URLSearchParams(location.search);
  const tab = (params.get("tab") as GenerateTab) || "kelas";
  const selectedClass = params.get("kelas") || "VII A";
  const [settings, setSettings] = useState<PrintSettings>(readPrintSettings);
  const [dirty, setDirty] = useState(false);
  const [confirmBack, setConfirmBack] = useState(false);
  const [qrWarning, setQrWarning] = useState(false);
  const [dbStudents, setDbStudents] = useState<PrintQrStudent[]>([]);
  const [dbClasses, setDbClasses] = useState<string[]>([]);

  useEffect(() => {
    Promise.all([apiList<ApiSiswa>("/qr"), apiList<ApiKelas>("/kelas")])
      .then(([siswaRows, kelasRows]) => {
        setDbStudents(
          siswaRows.map((s) => ({
            id: s.id,
            name: s.nama,
            nis: s.nis,
            code: s.kartu_qr?.qr_token || s.kartu_qr?.kode_qr || `SMPN2-${s.nis}`,
            className: s.kelas?.nama_kelas || "-",
          })),
        );
        setDbClasses(kelasRows.map((k) => k.nama_kelas));
      })
      .catch(() => {});
  }, []);

  const selectedStudents = useMemo(() => {
    if (tab === "siswa") {
      const codes = queryList(params, "selected");
      return dbStudents.filter((student) => codes.includes(student.code));
    }
    if (tab === "semua") {
      const classes = queryList(params, "classes", dbClasses);
      return dbStudents.filter((student) => classes.includes(student.className));
    }
    const classStudents = dbStudents.filter((student) => student.className === selectedClass);
    const checked = queryList(
      params,
      "checked",
      classStudents.map((student) => student.code),
    );
    return classStudents.filter((student) => checked.includes(student.code));
  }, [location.search, dbStudents, dbClasses, selectedClass, tab]);
  const { columns, rows, capacity } = getGrid(settings.grid);
  const totalPages = Math.max(1, Math.ceil(selectedStudents.length / capacity));
  const page = Math.min(Math.max(Number(params.get("page") || 1), 1), totalPages);
  const activeStudents = selectedStudents.slice((page - 1) * capacity, page * capacity);
  const paper = getPaper(settings);
  const labelSpace =
    (settings.showName ? 13 : 0) + (settings.showNis ? 6 : 0) + (settings.showClass ? 6 : 0);
  const cellWidth = (paper.width - settings.margin * 2 - settings.gap * (columns - 1)) / columns;
  const cellHeight = (paper.height - settings.margin * 2 - settings.gap * (rows - 1)) / rows;
  const maxQr = Math.max(12, Math.min(cellWidth - 6, cellHeight - labelSpace - 6));
  const effectiveQrSize = Math.min(settings.qrSize, maxQr);
  const scaleValue = settings.scale === "fit" ? 1 : Number(settings.scale) / 100;

  useEffect(() => {
    localStorage.setItem("absenqr-print-settings", JSON.stringify(settings));
  }, [settings]);
  useEffect(() => {
    if (Number(params.get("page") || 1) > totalPages) setPage(totalPages, true);
  }, [totalPages]);

  const setPage = (nextPage: number, replace = false) => {
    const next = new URLSearchParams(location.search);
    next.set("page", String(Math.min(Math.max(nextPage, 1), totalPages)));
    nav(`/operator/kartu?${next.toString()}`, { replace });
  };
  const updateSetting = <K extends keyof PrintSettings>(key: K, value: PrintSettings[K]) => {
    setDirty(true);
    setSettings((current) => ({ ...current, [key]: value }));
  };
  const requestQrSize = (value: number) => {
    const limited = Math.max(25, Math.min(value, maxQr));
    setQrWarning(value > maxQr || maxQr < 25);
    updateSetting("qrSize", limited);
  };
  const backUrl = `/operator/qr?${location.search.replace(/^\?/, "")}`;
  const goBack = () => (dirty ? setConfirmBack(true) : nav(backUrl));
  const preparePrint = () => {
    let style = document.getElementById("dynamic-print-page") as HTMLStyleElement | null;
    if (!style) {
      style = document.createElement("style");
      style.id = "dynamic-print-page";
      document.head.appendChild(style);
    }
    style.textContent = `@page { size: ${paper.width}mm ${paper.height}mm; margin: 0; }`;
    window.setTimeout(() => window.print(), 80);
  };

  const printActivePage = () => {
    toast("Pratinjau cetak siap", `Mencetak halaman ${page} dengan ${activeStudents.length} QR.`);
    preparePrint();
  };

  const downloadActivePng = async () => {
    const canvas = document.createElement("canvas");
    const pixelsPerMm = settings.dpi / 25.4;
    canvas.width = Math.round(paper.width * pixelsPerMm);
    canvas.height = Math.round(paper.height * pixelsPerMm);
    const context = canvas.getContext("2d");
    if (!context) return;
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    const margin = settings.margin * pixelsPerMm;
    const gap = settings.gap * pixelsPerMm;
    const exportCellWidth = (canvas.width - margin * 2 - gap * (columns - 1)) / columns;
    const exportCellHeight = (canvas.height - margin * 2 - gap * (rows - 1)) / rows;

    await Promise.all(
      activeStudents.map(async (student, index) => {
        const dataUrl = await QRCode.toDataURL(student.code, {
          width: 300,
          margin: 1,
          errorCorrectionLevel: "M",
        });
        const image = new Image();
        await new Promise<void>((resolve) => {
          image.onload = () => resolve();
          image.src = dataUrl;
        });
        const column = index % columns;
        const row = Math.floor(index / columns);
        const x = margin + column * (exportCellWidth + gap);
        const y = margin + row * (exportCellHeight + gap);
        if (settings.showCut) {
          context.setLineDash([7, 6]);
          context.strokeStyle = "#94a3b8";
          context.strokeRect(x, y, exportCellWidth, exportCellHeight);
        }
        const qrPixels = effectiveQrSize * pixelsPerMm;
        context.drawImage(
          image,
          x + (exportCellWidth - qrPixels) / 2,
          y + 3 * pixelsPerMm,
          qrPixels,
          qrPixels,
        );
        context.setLineDash([]);
        context.fillStyle = "#17243b";
        context.textAlign = "center";
        let textY = y + 4 * pixelsPerMm + qrPixels;
        context.font = `600 ${Math.max(12, 3.2 * pixelsPerMm)}px Inter, sans-serif`;
        const displayName =
          student.name.length > 28 ? `${student.name.slice(0, 27)}…` : student.name;
        if (settings.showName) {
          textY += 4 * pixelsPerMm;
          context.fillText(displayName, x + exportCellWidth / 2, textY, exportCellWidth - 16);
        }
        context.fillStyle = "#64748b";
        context.font = `${Math.max(10, 2.5 * pixelsPerMm)}px Inter, sans-serif`;
        if (settings.showNis) {
          textY += 4 * pixelsPerMm;
          context.fillText(`NIS ${student.nis}`, x + exportCellWidth / 2, textY);
        }
        if (settings.showClass) {
          textY += 3.5 * pixelsPerMm;
          context.fillText(`Kelas ${student.className}`, x + exportCellWidth / 2, textY);
        }
      }),
    );

    const link = document.createElement("a");
    link.download = `qr-${selectedClass.toLowerCase().replace(" ", "-")}-halaman-${page}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
    toast("PNG berhasil diunduh", `Halaman ${page} berisi ${activeStudents.length} QR.`);
  };

  const paperOptions = [
    ["A4", "A4 · 210 × 297 mm"],
    ["F4", "F4/Folio · 215 × 330 mm"],
    ["Letter", "Letter · 216 × 279 mm"],
    ["A5", "A5 · 148 × 210 mm"],
    ["Kustom", "Kustom"],
  ];
  const previewStyle = {
    "--paper-ratio": `${paper.width} / ${paper.height}`,
    "--preview-cols": columns,
    "--preview-rows": rows,
    "--preview-gap": `${Math.max(4, settings.gap * 2)}px`,
    "--preview-margin": `${Math.max(5, settings.margin * 1.8)}px`,
    "--qr-preview-size": `${Math.max(55, effectiveQrSize * 2.6)}px`,
    "--paper-width": `${paper.width}mm`,
    "--paper-height": `${paper.height}mm`,
    "--print-margin": `${settings.margin}mm`,
    "--print-gap": `${settings.gap}mm`,
    "--qr-print-size": `${effectiveQrSize}mm`,
    "--print-scale": scaleValue,
  } as React.CSSProperties;

  return (
    <div className="page-stack qr-print-page-wrapper">
      <div className="qr-back-row">
        <button onClick={goBack}>← Kembali ke pilih siswa</button>
        <span>Ruang operator / Pratinjau cetak QR</span>
      </div>
      <PageIntro
        title="Pratinjau cetak QR code"
        subtitle="Periksa QR code siswa sebelum diunduh atau dicetak."
      />
      <Stepper
        step={3}
        labels={["Pilih siswa", "Generate QR", "Cetak QR"]}
        onStepClick={(target) => target < 3 && goBack()}
      />
      <div className="qr-page-layout">
        <Card className="qr-preview-card">
          <SectionTitle
            title="QR code siswa"
            subtitle={`${selectedStudents.length} siswa · Tahun ajaran 2026/2027`}
          />
          <div className="qr-page-navigation">
            <Button disabled={page === 1} onClick={() => setPage(page - 1)}>
              Sebelumnya
            </Button>
            <strong>
              Halaman {page} dari {totalPages}
            </strong>
            <label>
              <span>Loncat ke halaman</span>
              <select value={page} onChange={(event) => setPage(Number(event.target.value))}>
                {Array.from({ length: totalPages }, (_, index) => (
                  <option key={index} value={index + 1}>
                    Halaman {index + 1}
                  </option>
                ))}
              </select>
            </label>
            <Button disabled={page === totalPages} onClick={() => setPage(page + 1)}>
              Berikutnya
            </Button>
          </div>
          <div className="qr-preview-stage">
            <div
              className={`qr-print-page ${settings.showCut ? "" : "hide-cut"}`}
              style={previewStyle}
            >
              {Array.from({ length: capacity }, (_, index) => {
                const student = activeStudents[index];
                return student ? (
                  <div className="qr-print-item" key={student.code}>
                    <div className="qr-content">
                      <QrCodeImage value={student.code} />
                      {settings.showName && <b title={student.name}>{student.name}</b>}
                      {settings.showNis && <small>NIS {student.nis}</small>}
                      {settings.showClass && <small>Kelas {student.className}</small>}
                    </div>
                  </div>
                ) : (
                  <div className="qr-print-item empty" key={`empty-${index}`} />
                );
              })}
            </div>
          </div>
          <p className="qr-sheet-note">
            {settings.paper} {settings.orientation} · {columns} × {rows} · QR{" "}
            {effectiveQrSize.toFixed(0)} mm
          </p>
          <h3>Daftar QR siap cetak (halaman ini)</h3>
          <div className="qr-active-list">
            {activeStudents.map((student) => (
              <div className="list-row" key={student.code}>
                <span>
                  <b>{student.name}</b>
                  <small>
                    {student.className} · {student.code}
                  </small>
                </span>
                <Badge>Siap</Badge>
              </div>
            ))}
          </div>
        </Card>
        <aside className="qr-actions-panel">
          <Card className="print-settings">
            <div className="settings-heading">
              <h2>Unduh & cetak</h2>
              <button
                onClick={() => {
                  setSettings(defaultPrintSettings);
                  setDirty(true);
                }}
              >
                Atur ulang ke bawaan
              </button>
            </div>
            <Field label="Ukuran kertas">
              <select
                value={settings.paper}
                onChange={(event) =>
                  updateSetting("paper", event.target.value as PrintSettings["paper"])
                }
              >
                {paperOptions.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
            {settings.paper === "Kustom" && (
              <div className="compact-grid">
                <Field label="Lebar (mm)">
                  <input
                    type="number"
                    value={settings.customWidth}
                    onChange={(event) => updateSetting("customWidth", Number(event.target.value))}
                  />
                </Field>
                <Field label="Tinggi (mm)">
                  <input
                    type="number"
                    value={settings.customHeight}
                    onChange={(event) => updateSetting("customHeight", Number(event.target.value))}
                  />
                </Field>
              </div>
            )}
            <Field label="Orientasi">
              <Segmented
                value={settings.orientation}
                options={[
                  ["portrait", "Portrait"],
                  ["landscape", "Landscape"],
                ]}
                onChange={(value) =>
                  updateSetting("orientation", value as PrintSettings["orientation"])
                }
              />
            </Field>
            <Field label="Tata letak grid">
              <select
                value={settings.grid}
                onChange={(event) =>
                  updateSetting("grid", event.target.value as PrintSettings["grid"])
                }
              >
                <option value="3x4">3 × 4 · 12 QR</option>
                <option value="2x3">2 × 3 · 6 QR</option>
                <option value="4x5">4 × 5 · 20 QR</option>
                <option value="2x2">2 × 2 · 4 QR</option>
              </select>
            </Field>
            <NumberControl
              label="Margin halaman"
              value={settings.margin}
              min={0}
              max={30}
              onChange={(value) => updateSetting("margin", value)}
            />
            <NumberControl
              label="Jarak antar QR"
              value={settings.gap}
              min={0}
              max={30}
              onChange={(value) => updateSetting("gap", value)}
            />
            <Field label={`Ukuran QR · ${effectiveQrSize.toFixed(0)} mm`}>
              <input
                type="range"
                min={25}
                max={Math.max(25, Math.floor(maxQr))}
                value={Math.min(settings.qrSize, Math.max(25, maxQr))}
                onChange={(event) => requestQrSize(Number(event.target.value))}
              />
            </Field>
            {(qrWarning || maxQr < 25) && (
              <Notice type="warning">Ukuran QR dibatasi agar tetap muat di dalam sel.</Notice>
            )}
            <div className="option-list">
              <ToggleOption
                label="Tampilkan nama siswa"
                checked={settings.showName}
                onChange={(value) => updateSetting("showName", value)}
              />
              <ToggleOption
                label="Tampilkan NIS/NISN"
                checked={settings.showNis}
                onChange={(value) => updateSetting("showNis", value)}
              />
              <ToggleOption
                label="Tampilkan kelas di bawah nama"
                checked={settings.showClass}
                onChange={(value) => updateSetting("showClass", value)}
              />
              <ToggleOption
                label="Garis panduan potong"
                checked={settings.showCut}
                onChange={(value) => updateSetting("showCut", value)}
              />
            </div>
            <Field label="Skala cetak">
              <select
                value={settings.scale}
                onChange={(event) =>
                  updateSetting("scale", event.target.value as PrintSettings["scale"])
                }
              >
                <option value="100">100% · ukuran asli</option>
                <option value="90">90%</option>
                <option value="80">80%</option>
                <option value="fit">Sesuaikan halaman</option>
              </select>
            </Field>
            <Field label="Format file unduhan">
              <Segmented
                value={settings.format}
                options={[
                  ["PDF", "PDF"],
                  ["PNG", "PNG"],
                ]}
                onChange={(value) => updateSetting("format", value as PrintSettings["format"])}
              />
            </Field>
            {settings.format === "PNG" && (
              <Field label="Resolusi PNG">
                <select
                  value={settings.dpi}
                  onChange={(event) =>
                    updateSetting("dpi", Number(event.target.value) as 150 | 300)
                  }
                >
                  <option value={150}>150 DPI</option>
                  <option value={300}>300 DPI</option>
                </select>
              </Field>
            )}
            <dl className="settings-summary">
              <div>
                <dt>Total siswa</dt>
                <dd>{selectedStudents.length}</dd>
              </div>
              <div>
                <dt>Total halaman</dt>
                <dd>{totalPages}</dd>
              </div>
              <div>
                <dt>Halaman aktif</dt>
                <dd>
                  {page} dari {totalPages} · {activeStudents.length} QR
                </dd>
              </div>
            </dl>
            <div className="button-stack">
              <Button onClick={printActivePage}>Unduh PDF</Button>
              <Button onClick={downloadActivePng}>Unduh PNG</Button>
              <Button primary onClick={printActivePage}>
                Cetak {activeStudents.length} QR
                {" (halaman ini)"}
              </Button>
              <Button onClick={goBack}>Kembali</Button>
            </div>
            <p className="qr-next-hint">
              Lanjut ke halaman berikutnya untuk mencetak siswa lainnya.
            </p>
          </Card>
          <Notice>
            Unduh dan cetak hanya memproses halaman aktif, maksimal {capacity} QR dalam satu lembar.
          </Notice>
        </aside>
      </div>
      {confirmBack && (
        <Modal title="Kembali ke pilih siswa?" onClose={() => setConfirmBack(false)}>
          <p>Pengaturan cetak tetap disimpan. Lanjut kembali?</p>
          <div className="modal-actions">
            <Button onClick={() => setConfirmBack(false)}>Batal</Button>
            <Button primary onClick={() => nav(backUrl)}>
              Lanjut
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function Segmented({
  value,
  options,
  onChange,
}: {
  value: string;
  options: string[][];
  onChange: (value: string) => void;
}) {
  return (
    <div className="segmented">
      {options.map(([option, label]) => (
        <button
          type="button"
          className={value === option ? "active" : ""}
          key={option}
          onClick={() => onChange(option)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function NumberControl({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  const set = (next: number) => onChange(Math.min(max, Math.max(min, next)));
  return (
    <Field label={`${label} (mm)`}>
      <div className="number-control">
        <button onClick={() => set(value - 1)}>−</button>
        <input
          type="number"
          value={value}
          min={min}
          max={max}
          onChange={(event) => set(Number(event.target.value))}
        />
        <button onClick={() => set(value + 1)}>+</button>
      </div>
    </Field>
  );
}

function ToggleOption({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="check">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      {label}
    </label>
  );
}
function ImportPage() {
  const location = useLocation();
  const path = location.pathname;
  const nav = useNavigate();
  const { toast, role, academic } = useApp();
  const importParams = new URLSearchParams(location.search);
  const wizardImport = importParams.get("destination") === "kelas-vii";
  const [destination, setDestination] = useState(
    wizardImport ? "Siswa baru kelas VII" : "Data siswa periode aktif",
  );
  const [file, setFile] = useState(false);
  const [checked, setChecked] = useState(false);
  if (path.endsWith("/selesai"))
    return (
      <div className="page-stack">
        <PageIntro
          title="Impor selesai"
          subtitle={`Hasil penambahan data siswa pada tahun ajaran ${wizardImport ? "2027 / 2028" : academic.year}.`}
        />
        <Stepper step={3} labels={["Unggah berkas", "Pratinjau data", "Selesai"]} />
        <Card className="success-result">
          <span className="success-circle">
            <Icon name="check" size={28} />
          </span>
          <h2>30 data siswa berhasil diimpor</h2>
          <p>Data siswa sudah ditambahkan dan siap digunakan untuk pencatatan absensi.</p>
          <div className="kpi-grid three">
            <KPI label="Baris diperiksa" value="32" sub="Total data" />
            <KPI label="Berhasil ditambahkan" value="30" sub="Data valid" />
            <KPI label="Dilewati karena error" value="2" sub="Perlu diperbaiki" />
          </div>
          <Button to="/operator/impor">Impor lagi</Button>{" "}
          <Button primary to="/operator/siswa">
            Data Siswa
          </Button>
        </Card>
      </div>
    );
  if (path.endsWith("/pratinjau"))
    return (
      <div className="page-stack">
        <PageIntro
          title="Pratinjau impor siswa"
          subtitle={`siswa_vii_b_2027.xlsx · 24 KB · Tahun ajaran ${wizardImport ? "2027 / 2028" : academic.year}`}
        />
        <Stepper step={2} labels={["Unggah berkas", "Pratinjau data", "Selesai"]} />
        <div className="kpi-grid three">
          <KPI label="Total baris data" value="32" sub="Dalam berkas" />
          <KPI label="Data valid" value="30" sub="Siap diimpor" />
          <KPI label="Data bermasalah" value="2" sub="Akan dilewati saat impor" />
        </div>
        <Notice type="warning" title="2 baris perlu diperbaiki">
          Baris 7: NISN tidak lengkap. Baris 8: rombel harus A, B, atau C.
        </Notice>
        <Card className="table-card">
          <SectionTitle title="Hasil pemeriksaan data" />
          <table>
            <thead>
              <tr>
                <th>Baris</th>
                <th>Nama siswa</th>
                <th>NIS</th>
                <th>NISN</th>
                <th>{wizardImport ? "Rombel" : "Kelas"}</th>
                <th>Validasi</th>
              </tr>
            </thead>
            <tbody>
              {studentsSeed.slice(0, 5).map((s, i) => (
                <tr key={s.id}>
                  <td>{i + 2}</td>
                  <td>{s.name}</td>
                  <td>26070{i + 1}</td>
                  <td>{s.nisn}</td>
                  <td>{wizardImport ? (i === 4 ? "Z" : "B") : i === 4 ? "VII Z" : "VII B"}</td>
                  <td>
                    <Badge status={i === 4 ? "alpa" : "active"}>
                      {i === 4
                        ? wizardImport
                          ? "Rombel tidak valid"
                          : "Kelas tidak terdaftar"
                        : "Valid"}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <Card>
          <label className="check">
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
            />{" "}
            Saya sudah memeriksa data dan setuju mengimpor 30 data valid.
          </label>
          <div className="form-actions">
            <Button to={`/operator/impor${location.search}`}>Kembali</Button>
            <button
              disabled={!checked || role !== "operator"}
              className="btn primary"
              onClick={() => {
                toast("30 data siswa berhasil diimpor");
                nav(`/operator/impor/selesai${location.search}`);
              }}
            >
              Impor 30 siswa
            </button>
          </div>
        </Card>
      </div>
    );
  return (
    <div className="page-stack">
      <PageIntro
        title={wizardImport ? "Impor siswa baru kelas VII" : "Impor data siswa"}
        subtitle={
          wizardImport
            ? "Tambahkan siswa baru ke kelas VII berdasarkan kolom rombel A, B, atau C."
            : "Tambahkan data siswa sekaligus menggunakan berkas Excel atau CSV."
        }
        actions={<Button>Ekspor data siswa</Button>}
      />
      <Stepper step={1} labels={["Unggah berkas", "Pratinjau data", "Selesai"]} />
      <div className="form-layout">
        <Card>
          <SectionTitle
            title="Unggah berkas siswa"
            subtitle="Gunakan template agar susunan kolom sesuai dengan sistem."
          />
          <Field label="Tujuan impor">
            <select
              value={destination}
              onChange={(event) => {
                const value = event.target.value;
                setDestination(value);
                nav(
                  value === "Siswa baru kelas VII"
                    ? "/operator/impor?destination=kelas-vii"
                    : "/operator/impor",
                  { replace: true },
                );
              }}
            >
              <option>Data siswa periode aktif</option>
              <option>Siswa baru kelas VII</option>
            </select>
          </Field>
          <Notice title="Mulai dari template yang tersedia">
            Unduh template agar susunan kolom selalu benar.
          </Notice>
          <label className="dropzone">
            <Icon name="upload" size={28} />
            <b>{file ? "siswa_vii_b_2026.xlsx" : "Seret dan lepas berkas di sini"}</b>
            <span>{file ? "24 KB · Berkas siap diperiksa" : "atau pilih dari perangkat Anda"}</span>
            <input type="file" accept=".xlsx,.xls,.csv" onChange={() => setFile(true)} />
            <span className="btn secondary">{file ? "Ganti berkas" : "Pilih berkas"}</span>
            <small>.xlsx, .xls, atau .csv · Maksimal 5 MB</small>
          </label>
          <div className="form-actions">
            <Button>Batal</Button>
            <button
              disabled={!file || role !== "operator"}
              className="btn primary"
              onClick={() => nav(`/operator/impor/pratinjau${location.search}`)}
            >
              Pratinjau data
            </button>
          </div>
        </Card>
        <aside>
          <Card>
            <h2>Ketentuan berkas</h2>
            <p>
              Tujuan impor: {destination} · {wizardImport ? "2027 / 2028" : academic.year}
            </p>
            <ul>
              <li>
                Wajib: NIS, NISN, nama, {wizardImport ? "rombel A/B/C" : "kelas"}, jenis kelamin,
                nama wali, dan WA wali.
              </li>
              <li>NISN 10 digit; simpan sebagai teks.</li>
              <li>
                {wizardImport
                  ? "NISN duplikat ditolak. Siswa valid ditempatkan otomatis ke VII A/B/C."
                  : "Kelas tersedia: VII A–IX C."}
              </li>
              <li>WhatsApp 10–15 digit.</li>
            </ul>
          </Card>
          <Notice title="Hindari data ganda">
            Periksa NIS dan NISN sebelum mengunggah.
            {role !== "operator" ? " Hanya operator dapat menjalankan impor." : ""}
          </Notice>
        </aside>
      </div>
    </div>
  );
}

function WhatsAppTabs() {
  const path = useLocation().pathname;
  return (
    <div className="tabs">
      <Link className={path.endsWith("/log") ? "" : "active"} to="/operator/whatsapp/pengaturan">
        Pengaturan
      </Link>
      <Link className={path.endsWith("/log") ? "active" : ""} to="/operator/whatsapp/log">
        Log pengiriman
      </Link>
    </div>
  );
}

function WhatsAppPage() {
  const path = useLocation().pathname;
  const { toast } = useApp();
  const [template, setTemplate] = useState(
    "Yth. Bapak/Ibu orang tua {nama_siswa}, Absensi {nama_siswa} kelas {kelas} pada {tanggal} tercatat {status}. Jam masuk: {jam_masuk}. Terima kasih. SMP Negeri 2 Kwadungan",
  );
  if (path.endsWith("/log"))
    return (
      <div className="page-stack">
        <PageIntro
          title="Log WhatsApp"
          subtitle="Pantau status pengiriman dan tindak lanjuti pesan yang gagal."
          actions={<Button>Muat ulang</Button>}
        />
        <WhatsAppTabs />
        <div className="kpi-grid four">
          <KPI label="Total notifikasi" value="288" sub="Jumat, 6 November 2026" />
          <KPI label="Terkirim" value="254" sub="88,2% berhasil dikirim" />
          <KPI label="Gagal" value="8" sub="Perlu diperiksa" />
          <KPI label="Menunggu" value="26" sub="Dalam antrean" />
        </div>
        <FilterPanel />
        <Card className="table-card">
          <SectionTitle
            title="Riwayat pengiriman hari ini"
            subtitle="Notifikasi ke orang tua · Diperbarui 07.25 WIB"
          />
          <table>
            <thead>
              <tr>
                <th>Siswa / penerima</th>
                <th>Absensi</th>
                <th>Waktu</th>
                <th>Status kirim</th>
                <th>Keterangan</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {studentsSeed.slice(0, 6).map((s, i) => (
                <tr key={s.id}>
                  <td>
                    <b>{s.name}</b>
                    <small> · {s.className}</small>
                  </td>
                  <td>
                    <Badge status="hadir">Hadir</Badge>
                  </td>
                  <td>06.{52 + i} WIB</td>
                  <td>
                    <Badge status={i === 2 ? "alpa" : i === 4 ? "sakit" : "active"}>
                      {i === 2 ? "Gagal" : i === 4 ? "Menunggu" : "Terkirim"}
                    </Badge>
                  </td>
                  <td>{i === 2 ? "Nomor tidak aktif" : "Pesan diproses"}</td>
                  <td>
                    {i === 2 && (
                      <button
                        className="link-button"
                        onClick={() =>
                          toast("Pesan masuk antrean", "Status diubah menjadi Menunggu.")
                        }
                      >
                        Kirim ulang
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <Notice title="Pengiriman ulang aman">
          Kirim ulang hanya tersedia untuk pesan Gagal. Pesan Menunggu diproses otomatis.
        </Notice>
      </div>
    );
  if (path.endsWith("pratinjau-pesan"))
    return (
      <div className="page-stack">
        <PageIntro
          kicker="Ruang operator / Pratinjau pesan WhatsApp"
          title="Pratinjau pesan WhatsApp"
          subtitle="Pastikan informasi kehadiran dan penerima sudah sesuai sebelum notifikasi digunakan."
        />
        <WhatsAppTabs />
        <Notice title="Mode pratinjau">
          Seluruh identitas dan nomor pada layar ini adalah data contoh. Pratinjau tidak mengirim
          pesan ke wali.
        </Notice>
        <div className="two-col">
          <Card>
            <SectionTitle title="Penerima & kehadiran" />
            <Description
              rows={[
                ["Siswa", "Aditya Pratama · VII A"],
                ["NISN", "0132456701"],
                ["Wali siswa", "Bapak Budi Pratama"],
                ["Nomor WhatsApp", "+62 812-••••-4821"],
                ["Tanggal absensi", "6 November 2026"],
                ["Waktu masuk", "06.52 WIB"],
                ["Status absensi", "Hadir"],
              ]}
            />
            <h3>Template notifikasi hadir</h3>
            <textarea defaultValue="Yth. Bapak/Ibu, ananda {nama_siswa} telah hadir di SMP Negeri 2 Kwadungan pukul {waktu_masuk} WIB." />
          </Card>
          <PhonePreview text="Yth. Bapak/Ibu, ananda Aditya Pratama telah hadir di SMP Negeri 2 Kwadungan pukul 06.52 WIB." />
        </div>
      </div>
    );
  return (
    <div className="page-stack">
      <PageIntro
        title="Pengaturan WhatsApp"
        subtitle="Kelola notifikasi kehadiran untuk orang tua dan wali kelas."
        actions={
          <Button primary onClick={() => toast("Pengaturan WhatsApp disimpan")}>
            Simpan pengaturan
          </Button>
        }
      />
      <WhatsAppTabs />
      <Card>
        <SectionTitle
          title="Notifikasi absensi otomatis"
          subtitle="Dikirim setelah absensi tersimpan. Pesan masuk antrean secara otomatis."
          action={
            <label className="toggle-row compact">
              <input type="checkbox" defaultChecked />
              <i />
              <b>Aktif</b>
            </label>
          }
        />
        <div className="settings-grid">
          <div>
            <h3>Penerima notifikasi</h3>
            <label className="check block">
              <input type="checkbox" defaultChecked /> Orang tua / wali siswa
              <small>Gunakan nomor WhatsApp utama pada data siswa.</small>
            </label>
            <label className="check block">
              <input type="checkbox" defaultChecked /> Wali kelas
              <small>Kirim salinan pemberitahuan ke wali kelas siswa.</small>
            </label>
            <h3>Kirim untuk status</h3>
            <div className="status-chips">
              {["Hadir", "Sakit", "Izin", "Dispensasi", "Alpa"].map((x) => (
                <Badge status={x}>{x}</Badge>
              ))}
            </div>
            <Field label="Nama pengirim">
              <input defaultValue="SMP Negeri 2 Kwadungan" />
            </Field>
            <Field label="Isi pesan" required>
              <textarea value={template} onChange={(e) => setTemplate(e.target.value)} />
              <small>{template.length}/500 karakter</small>
            </Field>
            <Link to="/operator/whatsapp/pratinjau-pesan">Pratinjau pesan →</Link>
          </div>
          <PhonePreview
            text={template
              .replace(/\{nama_siswa\}/g, "Aditya Pratama")
              .replace("{kelas}", "VII A")
              .replace("{tanggal}", "6 November 2026")
              .replace("{status}", "Hadir")
              .replace("{jam_masuk}", "06.52 WIB")}
          />
        </div>
      </Card>
    </div>
  );
}
function PhonePreview({ text }: { text: string }) {
  return (
    <Card className="phone">
      <div className="phone-head">SMP Negeri 2 Kwadungan</div>
      <div className="chat">
        <div className="bubble">
          {text}
          <small>06.53 ✓✓</small>
        </div>
      </div>
    </Card>
  );
}

function TeacherPage() {
  const path = useLocation().pathname;
  if (path === "/guru/dashboard") return <TeacherDashboard />;
  if (path === "/guru/scan") return <ScanPage />;
  if (path === "/guru/manual") return <ManualPage />;
  if (path === "/guru/absensi") return <TodayPage />;
  return <Navigate to="/guru/dashboard" replace />;
}
function TeacherDashboard() {
  const [teacherName, setTeacherName] = useState("Guru");
  const [waliIds, setWaliIds] = useState<number[]>([]);
  const [rekap, setRekap] = useState<RekapResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api<{
        user?: {
          name?: string;
          guru?: {
            kelas_wali?: { id: number }[];
          };
        };
      }>("/me"),
      api<RekapResponse>("/absensi/rekap"),
    ])
      .then(([meRes, rekapRes]) => {
        if (meRes.user?.name) setTeacherName(meRes.user.name);
        setWaliIds((meRes.user?.guru?.kelas_wali ?? []).map((k) => k.id));
        setRekap(rekapRes);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const allKelas = rekap?.per_kelas ?? [];
  const myKelas = allKelas.filter((k) => waliIds.includes(k.kelas_id));

  const totalSiswa = myKelas.reduce((sum, k) => sum + k.total_siswa, 0);
  const totalHadir = myKelas.reduce((sum, k) => sum + k.hadir, 0);
  const totalTercatat = myKelas.reduce(
    (sum, k) => sum + k.hadir + k.sakit + k.izin + k.dispensasi + k.alpa,
    0,
  );
  const belumTercatat = Math.max(0, totalSiswa - totalTercatat);
  const hadirPct =
    totalSiswa > 0 ? `${((totalHadir / totalSiswa) * 100).toFixed(1).replace(".", ",")}%` : "0%";

  const now = new Date();
  const todayLabel = now.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const timeLabel = now.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });

  return (
    <div className="page-stack">
      <PageIntro
        title={`Selamat datang, ${teacherName}`}
        subtitle="Mari pastikan setiap siswa tercatat hadir hari ini."
        actions={
          <Button>
            <Icon name="calendar" />
            {todayLabel}
          </Button>
        }
      />
      <div className="hero-banner">
        <div>
          <h2>Siap menyambut siswa hari ini?</h2>
          <p>Scan kartu QR untuk mencatat kehadiran dengan cepat dan aman.</p>
          <small>
            {todayLabel} · {timeLabel} WIB
          </small>
        </div>
        <Button to="/guru/scan">Mulai Scan</Button>
      </div>
      <div className="kpi-grid four">
        <KPI
          label="Kelas wali"
          value={myKelas.length}
          sub={myKelas.map((k) => k.nama_kelas).join(", ") || "—"}
        />
        <KPI label="Total siswa" value={totalSiswa} sub="Siswa aktif di kelas wali" />
        <KPI label="Hadir" value={totalHadir} sub={`${hadirPct} dari siswa kelas wali`} />
        <KPI
          label="Belum tercatat"
          value={belumTercatat}
          sub={belumTercatat === 0 ? "Semua siswa sudah tercatat" : "Belum scan / input manual"}
        />
      </div>
      <div className="dashboard-panels">
        <Card>
          <SectionTitle
            title="Kelas wali Anda"
            subtitle={`Ringkasan absensi hari ini · Diperbarui ${timeLabel} WIB`}
          />
          {loading && <p>Memuat data kelas…</p>}
          {!loading && myKelas.length === 0 && <p>Belum ada kelas wali.</p>}
          {!loading &&
            myKelas.map((k) => (
              <div className="class-progress" key={k.kelas_id}>
                <div>
                  <b>{k.nama_kelas}</b>
                  <small>
                    Wali kelas · {k.total_siswa} siswa
                  </small>
                </div>
                <div>
                  <span>
                    {k.hadir} dari {k.total_siswa} siswa hadir
                  </span>
                  <div className="progress-cell">
                    <i>
                      <span style={{ width: `${k.persentase}%` }} />
                    </i>
                    <b>{String(k.persentase).replace(".", ",")}%</b>
                  </div>
                </div>
                <Button to="/guru/scan">Mulai Scan</Button>
                <Button to="/guru/absensi">Lihat absensi</Button>
              </div>
            ))}
        </Card>
        <Card>
          <SectionTitle title="Akses cepat" />
          <div className="button-stack">
            <Button to="/guru/manual">Input absensi manual</Button>
            <Button to="/guru/absensi">Absensi hari ini</Button>
          </div>
          <Notice title="Sebelum mulai scan…">
            Pastikan kelas aktif sudah sesuai dan kamera perangkat siap digunakan.
          </Notice>
        </Card>
      </div>
    </div>
  );
}
/**
 * Daftar kelas yang boleh dipakai untuk mencatat absensi.
 * Operator melihat semua kelas; guru hanya kelas yang ia ampu sebagai wali kelas.
 */
async function loadAllowedClasses(): Promise<ApiKelas[]> {
  const [rows, me] = await Promise.all([
    apiList<ApiKelas>("/kelas"),
    api<{ user?: ApiUser }>("/me"),
  ]);

  if (me.user?.role !== "guru") return rows;

  const waliIds = (me.user.guru?.kelas_wali ?? []).map((k) => k.id);
  return rows.filter((k) => waliIds.includes(k.id));
}

type ScanOutcome = {
  type: "success" | "duplicate" | "invalid" | "denied" | "forbidden";
  studentName?: string;
  nisn?: string;
  className?: string;
  jamMasuk?: string;
  message?: string;
};

function ScanPage() {
  const { toast } = useApp();
  const [outcome, setOutcome] = useState<ScanOutcome | null>(null);
  const [count, setCount] = useState(0);
  const [manualToken, setManualToken] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [classes, setClasses] = useState<ApiKelas[]>([]);
  const [selectedClass, setSelectedClass] = useState("");
  const nav = useNavigate();

  useEffect(() => {
    loadAllowedClasses()
      .then((rows) => {
        setClasses(rows);
        if (rows.length && !selectedClass) setSelectedClass(rows[0].nama_kelas);
      })
      .catch(() => {});
  }, []);

  const submitScan = async (qrToken: string) => {
    const token = qrToken.trim();
    if (!token || submitting) return;
    setSubmitting(true);
    try {
      const res = await api<{
        message: string;
        data?: { jam_masuk?: string; siswa?: ApiSiswa };
      }>("/absensi/scan", {
        method: "POST",
        body: JSON.stringify({ qr_token: token }),
      });
      setCount((c) => c + 1);
      setOutcome({
        type: "success",
        studentName: res.data?.siswa?.nama,
        nisn: res.data?.siswa?.nisn,
        className: res.data?.siswa?.kelas?.nama_kelas,
        jamMasuk: res.data?.jam_masuk,
        message: res.message,
      });
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setOutcome({
          type: "forbidden",
          message: err.message,
        });
      } else if (err instanceof ApiError && err.status === 409) {
        setOutcome({
          type: "duplicate",
          message: err.message,
        });
      } else {
        setOutcome({
          type: "invalid",
          message: errorMessage(err),
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    if (outcome) return;
    let active = true;
    const scanner = new Html5Qrcode("qr-reader");

    const stopHardwareTracks = () => {
      const videos = document.querySelectorAll("#qr-reader video");
      videos.forEach((el) => {
        const video = el as HTMLVideoElement;
        const stream = video.srcObject as MediaStream | null;
        stream?.getTracks().forEach((track) => track.stop());
        video.srcObject = null;
      });
    };

    const stopScanner = async () => {
      try {
        if (scanner.isScanning) {
          await scanner.stop();
        }
        scanner.clear();
      } catch {
        // abaikan jika sudah berhenti
      } finally {
        stopHardwareTracks();
      }
    };

    scanner
      .start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText) => {
          if (!active) return;
          active = false;
          void stopScanner().finally(() => {
            void submitScan(decodedText);
          });
        },
        () => {},
      )
      .then(() => {
        if (!active) {
          void stopScanner();
          return;
        }
        setCameraReady(true);
      })
      .catch(() => {
        if (active) setCameraReady(false);
      });

    return () => {
      active = false;
      setCameraReady(false);
      void stopScanner();
    };
  }, [outcome]);

  if (outcome) {
    return (
      <ScanResult
        outcome={outcome}
        onAgain={() => {
          setManualToken("");
          setOutcome(null);
        }}
        count={count}
      />
    );
  }

  return (
    <div className="page-stack">
      <PageIntro
        title="Scan QR absensi"
        subtitle="Catat kehadiran siswa menggunakan webcam perangkat Anda."
        actions={
          <Button>
            <Icon name="calendar" />
            {new Date().toLocaleDateString("id-ID", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </Button>
        }
      />
      <div className="scan-layout">
        <Card>
          <div className="camera">
            <div id="qr-reader" style={{ width: "100%", maxWidth: 340, margin: "0 auto" }} />
            <div>
              <h2>Arahkan kamera ke kartu QR</h2>
              <p>Absensi tercatat otomatis setelah QR terbaca.</p>
            </div>
            <span>
              {cameraReady ? "Kamera aktif · Siap memindai" : "Menunggu izin / kamera perangkat"}
            </span>
          </div>
          <Notice>Tahan kartu tetap stabil dan hindari pantulan cahaya pada QR.</Notice>
          <form
            className="demo-controls"
            onSubmit={(e) => {
              e.preventDefault();
              if (!manualToken.trim()) {
                toast("Token kosong", "Tempel qr_token siswa terlebih dahulu.");
                return;
              }
              void submitScan(manualToken);
            }}
          >
            <span>Tes cepat token QR:</span>
            <input
              value={manualToken}
              onChange={(e) => setManualToken(e.target.value)}
              placeholder="Tempel qr_token (UUID)..."
              style={{ flex: 1, minWidth: 200 }}
            />
            <button type="submit" disabled={submitting}>
              {submitting ? "Memproses..." : "Kirim Scan"}
            </button>
            <button type="button" onClick={() => setOutcome({ type: "denied" })}>
              Kamera ditolak
            </button>
          </form>
        </Card>
        <aside>
          <Card>
            <SectionTitle title="Sesi absensi" />
            {classes.length > 0 ? (
              <Field label="Kelas wali" hint="Hanya kelas ini yang dapat diisi absensinya.">
                <select
                  value={selectedClass}
                  onChange={(e) => setSelectedClass(e.target.value)}
                >
                  {classes.map((k) => (
                    <option key={k.id} value={k.nama_kelas}>
                      {k.nama_kelas} · {k.siswas_count ?? 0} siswa
                    </option>
                  ))}
                </select>
              </Field>
            ) : (
              <Notice type="warning" title="Belum ada kelas wali">
                Akun Anda belum ditetapkan sebagai wali kelas. Hubungi operator sekolah.
              </Notice>
            )}
            <Description
              rows={[
                ["Scan berhasil sesi ini", `${count} siswa`],
                [
                  "Tanggal",
                  new Date().toLocaleDateString("id-ID", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  }),
                ],
              ]}
            />
          </Card>
          <Notice title="QR rusak atau sulit terbaca?">
            Verifikasi identitas siswa lalu gunakan pencatatan manual.
          </Notice>
          <Button primary onClick={() => nav("/guru/manual")}>
            Input manual
          </Button>
        </aside>
      </div>
    </div>
  );
}
function ScanResult({
  outcome,
  onAgain,
  count,
}: {
  outcome: ScanOutcome;
  onAgain: () => void;
  count: number;
}) {
  const { type } = outcome;
  const nav = useNavigate();
  const data =
    type === "success"
      ? ["Absensi berhasil dicatat!", outcome.message || "Data kehadiran siswa telah tersimpan."]
      : type === "duplicate"
        ? [
            "Siswa sudah absen hari ini",
            outcome.message || "Data kehadiran awal tetap digunakan. Tidak ada pencatatan ulang.",
          ]
        : type === "forbidden"
          ? [
              "Kelas tidak sesuai",
              outcome.message || "Anda hanya dapat mencatat absensi untuk kelas wali Anda.",
            ]
          : type === "invalid"
            ? [
                "QR tidak valid",
                outcome.message || "Kode yang dipindai bukan kartu QR siswa yang aktif.",
              ]
            : ["Izin kamera ditolak", "Aktifkan akses kamera untuk melanjutkan scan QR absensi."];
  return (
    <div className="page-stack">
      <PageIntro
        title={
          type === "duplicate"
            ? "Pencatatan ganda dicegah"
            : type === "forbidden"
              ? "Kelas tidak sesuai"
              : type === "invalid"
                ? "QR tidak dikenali"
                : type === "denied"
                  ? "Izin kamera ditolak"
                  : "Hasil scan"
        }
        subtitle={
          type === "success"
            ? `Absensi kelas ${outcome.className || "-"} · Kehadiran tersimpan`
            : "Scan QR absensi"
        }
      />
      <div className="result-layout">
        <Card className={`scan-result ${type}`}>
          <span className="result-icon">
            <Icon
              name={type === "success" ? "check" : type === "duplicate" ? "info" : "x"}
              size={28}
            />
          </span>
          <h2>{data[0]}</h2>
          <p>{data[1]}</p>
          {type === "denied" ? (
            <Notice type="error" title="Kamera tidak dapat diakses">
              Izin kamera diblokir oleh browser.
            </Notice>
          ) : type === "forbidden" ? (
            <Notice type="error" title="Absensi tidak diizinkan">
              Kartu QR ini milik siswa dari kelas lain. Guru hanya dapat mencatat absensi untuk
              kelas yang ia ampu sebagai wali kelas.
            </Notice>
          ) : type === "invalid" ? (
            <>
              <Notice type="error" title="Absensi belum dicatat">
                Tidak ada data siswa atau notifikasi WhatsApp yang dibuat dari QR ini.
              </Notice>
              <ol>
                <li>Gunakan kartu QR resmi sekolah</li>
                <li>Coba scan kembali</li>
                <li>Gunakan pencatatan manual</li>
              </ol>
            </>
          ) : type === "duplicate" ? (
            <Notice title="Tidak ada data ganda">
              Siswa sudah tercatat hadir hari ini. Scan ulang diabaikan.
            </Notice>
          ) : (
            <>
              <div className="student-result">
                <span className="avatar large">{initials(outcome.studentName || "Siswa")}</span>
                <span>
                  <h3>{outcome.studentName || "Siswa"}</h3>
                  <p>
                    NISN {outcome.nisn || "-"} · {outcome.className || "-"}
                  </p>
                </span>
                <Badge status="hadir">Hadir</Badge>
              </div>
              <Description
                rows={[
                  ["Kelas", outcome.className || "-"],
                  ["Waktu masuk", outcome.jamMasuk ? `${outcome.jamMasuk} WIB` : "-"],
                  ["Metode", "Scan QR"],
                ]}
              />
            </>
          )}
          <div className="form-actions">
            <Button primary onClick={onAgain}>
              {type === "denied"
                ? "Coba lagi"
                : type === "invalid"
                  ? "Coba scan lagi"
                  : "Scan siswa berikutnya"}
            </Button>
            <Button
              onClick={() =>
                nav(type === "invalid" || type === "denied" ? "/guru/manual" : "/guru/absensi")
              }
            >
              {type === "invalid" || type === "denied" ? "Input manual" : "Lihat absensi hari ini"}
            </Button>
          </div>
        </Card>
        <Card>
          <h2>Ringkasan sesi ini</h2>
          <strong className="large-number">{count}</strong>
          <p>siswa berhasil scan hari ini</p>
        </Card>
      </div>
    </div>
  );
}
function ManualPage() {
  const { toast } = useApp();
  const nav = useNavigate();
  const [classes, setClasses] = useState<ApiKelas[]>([]);
  const [students, setStudents] = useState<ApiSiswa[]>([]);
  const [recordedIds, setRecordedIds] = useState<number[]>([]);
  const [selectedKelasId, setSelectedKelasId] = useState<string>("");
  const [selectedSiswaId, setSelectedSiswaId] = useState<string>("");
  const [status, setStatus] = useState<"Sakit" | "Izin" | "Dispensasi" | "Alpa">("Sakit");
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      loadAllowedClasses(),
      apiList<ApiSiswa>("/siswas"),
      api<{ data: { siswa_id: number }[] }>("/absensi/today"),
    ])
      .then(([kelasRows, siswaRows, todayRes]) => {
        const allowed = new Set(kelasRows.map((k) => k.id));
        setClasses(kelasRows);
        setStudents(
          siswaRows.filter((s) => s.status === "Aktif" && allowed.has(s.kelas_id)),
        );
        setRecordedIds((todayRes.data || []).map((a) => a.siswa_id));
        if (kelasRows.length) {
          setSelectedKelasId(String(kelasRows[0].id));
        }
      })
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  const classStudents = useMemo(
    () =>
      students.filter(
        (s) =>
          String(s.kelas_id) === selectedKelasId && !recordedIds.includes(s.id),
      ),
    [students, selectedKelasId, recordedIds],
  );

  useEffect(() => {
    if (classStudents.length > 0) {
      if (!classStudents.some((s) => String(s.id) === selectedSiswaId)) {
        setSelectedSiswaId(String(classStudents[0].id));
      }
    } else {
      setSelectedSiswaId("");
    }
  }, [classStudents, selectedSiswaId]);

  const handleSubmit = async () => {
    if (!selectedSiswaId || saving) {
      setError("Pilih siswa yang belum tercatat absensinya.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await api("/absensi/manual", {
        method: "POST",
        body: JSON.stringify({
          siswa_id: Number(selectedSiswaId),
          status,
          keterangan: text.trim() || null,
        }),
      });
      toast("Absensi manual berhasil disimpan", "Status siswa telah tersimpan di database.");
      nav("/guru/absensi");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const todayLabel = new Date().toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <div className="page-stack">
      <PageIntro
        title="Input absensi manual"
        subtitle="Catat ketidakhadiran siswa berdasarkan informasi yang Anda terima."
        actions={
          <Button>
            <Icon name="calendar" />
            {todayLabel}
          </Button>
        }
      />
      <Card className="single-form">
        <SectionTitle title="Catat ketidakhadiran siswa" />
        {error && (
          <Notice type="error" title="Gagal menyimpan absensi">
            {error}
          </Notice>
        )}
        {!loading && classes.length === 0 && (
          <Notice type="warning" title="Belum ada kelas wali">
            Akun Anda belum ditetapkan sebagai wali kelas, sehingga belum dapat mencatat absensi.
            Hubungi operator sekolah.
          </Notice>
        )}
        <div className="form-grid">
          <Field
            label="Kelas wali"
            required
            hint="Hanya siswa dari kelas wali Anda."
          >
            <select
              value={selectedKelasId}
              onChange={(e) => setSelectedKelasId(e.target.value)}
              disabled={classes.length === 0}
            >
              {classes.length === 0 ? (
                <option value="">Belum ada kelas wali</option>
              ) : (
                classes.map((k) => (
                  <option key={k.id} value={String(k.id)}>
                    {k.nama_kelas} · {k.siswas_count ?? 0} siswa
                  </option>
                ))
              )}
            </select>
          </Field>
          <Field label="Tanggal">
            <input value={todayLabel} readOnly />
          </Field>
          <Field label="Pilih siswa" required>
            <select
              value={selectedSiswaId}
              onChange={(e) => setSelectedSiswaId(e.target.value)}
              disabled={classes.length === 0 || classStudents.length === 0}
            >
              {classes.length === 0 ? (
                <option value="">Belum ada kelas wali</option>
              ) : classStudents.length === 0 ? (
                <option value="">Semua siswa di kelas ini sudah tercatat</option>
              ) : (
                classStudents.map((s) => (
                  <option key={s.id} value={String(s.id)}>
                    {s.nama} · Belum tercatat
                  </option>
                ))
              )}
            </select>
          </Field>
        </div>
        <Field label="Status kehadiran" required>
          <div className="radio-line">
            {(["Sakit", "Izin", "Dispensasi", "Alpa"] as const).map((x) => (
              <label key={x}>
                <input
                  type="radio"
                  name="status"
                  checked={status === x}
                  onChange={() => setStatus(x)}
                />
                {x}
              </label>
            ))}
          </div>
        </Field>
        <Field
          label="Keterangan (opsional)"
          hint={`Maksimal 250 karakter. Hindari data medis sensitif. · ${text.length}/250`}
        >
          <textarea maxLength={250} value={text} onChange={(e) => setText(e.target.value)} />
        </Field>
        <Notice>
          Data dicatat untuk hari ini dan langsung tersimpan ke database.
        </Notice>
        <div className="form-actions">
          <Button to="/guru/dashboard">Batal</Button>
          <Button primary disabled={!selectedSiswaId || saving} onClick={handleSubmit}>
            {saving ? "Menyimpan..." : "Simpan absensi"}
          </Button>
        </div>
      </Card>
    </div>
  );
}
type ApiAbsensiRow = {
  id: number;
  siswa_id: number;
  tanggal: string;
  status: "Hadir" | "Sakit" | "Izin" | "Dispensasi" | "Alpa";
  jam_masuk: string | null;
  metode: "Scan QR" | "Manual";
  keterangan: string | null;
  siswa?: ApiSiswa;
};

function TodayPage() {
  const { toast } = useApp();
  const [rows, setRows] = useState<ApiAbsensiRow[]>([]);
  const [classes, setClasses] = useState<ApiKelas[]>([]);
  const [tanggal, setTanggal] = useState(() => new Date().toISOString().slice(0, 10));
  const [kelasId, setKelasId] = useState("");
  const [statusFilter, setStatusFilter] = useState("Semua");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [target, setTarget] = useState<ApiAbsensiRow | null>(null);
  const [newStatus, setNewStatus] = useState<"Hadir" | "Sakit" | "Izin" | "Dispensasi" | "Alpa">("Izin");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  const loadData = async (tgl = tanggal, kId = kelasId) => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ tanggal: tgl });
      if (kId) params.set("kelas_id", kId);
      const [todayRes, kelasRows] = await Promise.all([
        api<{ data: ApiAbsensiRow[] }>(`/absensi/today?${params.toString()}`),
        loadAllowedClasses(),
      ]);
      setRows(todayRes.data || []);
      setClasses(kelasRows);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData(tanggal, kelasId);
  }, [tanggal, kelasId]);

  const filtered = rows.filter((r) => {
    const matchStatus = statusFilter === "Semua" || r.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      (r.siswa?.nama || "").toLowerCase().includes(q) ||
      (r.siswa?.nisn || "").includes(q);
    return matchStatus && matchSearch;
  });

  const countStatus = (st: ApiAbsensiRow["status"]) =>
    rows.filter((r) => r.status === st).length;

  const submitKoreksi = async () => {
    if (!target || !reason.trim() || saving) return;
    setSaving(true);
    try {
      await api(`/absensi/${target.id}/koreksi`, {
        method: "PATCH",
        body: JSON.stringify({ status: newStatus, alasan: reason.trim() }),
      });
      toast(
        "Koreksi absensi disimpan",
        `Status ${target.siswa?.nama || "siswa"} diubah menjadi ${newStatus}.`,
      );
      setTarget(null);
      setReason("");
      await loadData(tanggal, kelasId);
    } catch (err) {
      toast("Gagal menyimpan koreksi", errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page-stack">
      <PageIntro
        title="Absensi hari ini"
        subtitle="Pantau dan koreksi kehadiran siswa dari data nyata di database."
        actions={
          <>
            <Button to="/guru/manual">Input manual</Button>
            <Button primary to="/guru/scan">
              Mulai Scan
            </Button>
          </>
        }
      />
      <Card className="filter-panel daily">
        <Field label="Tanggal">
          <input
            type="date"
            value={tanggal}
            onChange={(e) => setTanggal(e.target.value)}
          />
        </Field>
        <Field label="Kelas">
          <select value={kelasId} onChange={(e) => setKelasId(e.target.value)}>
            <option value="">Semua kelas</option>
            {classes.map((k) => (
              <option key={k.id} value={String(k.id)}>
                {k.nama_kelas}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Status">
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="Semua">Semua status</option>
            <option value="Hadir">Hadir</option>
            <option value="Sakit">Sakit</option>
            <option value="Izin">Izin</option>
            <option value="Dispensasi">Dispensasi</option>
            <option value="Alpa">Alpa</option>
          </select>
        </Field>
        <Button primary onClick={() => void loadData(tanggal, kelasId)}>
          <Icon name="filter" />
          Muat ulang
        </Button>
      </Card>
      {error && (
        <Notice type="error" title="Gagal memuat absensi">
          {error}
        </Notice>
      )}
      <div className="kpi-grid six">
        <KPI label="Total tercatat" value={rows.length} sub={formatTanggal(tanggal)} />
        <KPI label="Hadir" value={countStatus("Hadir")} sub="Scan QR / koreksi" />
        <KPI label="Sakit" value={countStatus("Sakit")} sub="Input guru" />
        <KPI label="Izin" value={countStatus("Izin")} sub="Input guru" />
        <KPI label="Dispensasi" value={countStatus("Dispensasi")} sub="Kegiatan sekolah" />
        <KPI label="Alpa" value={countStatus("Alpa")} sub="Tanpa keterangan" />
      </div>
      <Notice>
        Jam masuk untuk status Sakit, Izin, Dispensasi, dan Alpa ditampilkan —. Gunakan Koreksi
        untuk mengubah data; alasan wajib dicatat ke riwayat.
      </Notice>
      <Card className="table-card">
        <SectionTitle
          title="Daftar kehadiran siswa"
          subtitle={`${filtered.length} catatan · ${formatTanggal(tanggal)}`}
          action={
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama atau NISN"
            />
          }
        />
        <table>
          <thead>
            <tr>
              <th>Siswa</th>
              <th>Kelas</th>
              <th>Status</th>
              <th>Jam masuk</th>
              <th>Keterangan</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={6}>Memuat data absensi…</td>
              </tr>
            )}
            {!loading && filtered.length === 0 && (
              <tr>
                <td colSpan={6}>Belum ada catatan absensi pada tanggal ini.</td>
              </tr>
            )}
            {!loading &&
              filtered.map((r) => (
                <tr key={r.id}>
                  <td>
                    <b>{r.siswa?.nama ?? "—"}</b>
                    <small>{r.siswa?.nisn ?? "—"}</small>
                  </td>
                  <td>{r.siswa?.kelas?.nama_kelas ?? "—"}</td>
                  <td>
                    <Badge status={r.status}>{r.status}</Badge>
                  </td>
                  <td>{r.jam_masuk ? `${r.jam_masuk.slice(0, 5)} WIB` : "—"}</td>
                  <td>{r.keterangan || r.metode}</td>
                  <td>
                    <button
                      className="link-button"
                      onClick={() => {
                        setTarget(r);
                        setNewStatus(r.status);
                        setReason("");
                      }}
                    >
                      Koreksi
                    </button>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </Card>
      {target && (
        <Modal title="Koreksi absensi" onClose={() => setTarget(null)}>
          <p>
            <b>{target.siswa?.nama}</b> · NISN {target.siswa?.nisn} ·{" "}
            {target.siswa?.kelas?.nama_kelas ?? "—"}
            <br />
            {formatTanggal(target.tanggal)} · Jam masuk{" "}
            {target.jam_masuk ? `${target.jam_masuk.slice(0, 5)} WIB` : "—"}
          </p>
          <Description rows={[["Status saat ini", target.status]]} />
          <Field label="Status baru" required>
            <select
              value={newStatus}
              onChange={(e) => setNewStatus(e.target.value as ApiAbsensiRow["status"])}
            >
              <option value="Hadir">Hadir</option>
              <option value="Izin">Izin</option>
              <option value="Sakit">Sakit</option>
              <option value="Dispensasi">Dispensasi</option>
              <option value="Alpa">Alpa</option>
            </select>
          </Field>
          <Field
            label="Alasan koreksi"
            required
            hint="Alasan wajib diisi dan akan tersimpan dalam riwayat."
          >
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Tuliskan alasan koreksi..."
            />
          </Field>
          <div className="modal-actions">
            <Button onClick={() => setTarget(null)}>Batal</Button>
            <button
              disabled={!reason.trim() || saving}
              className="btn primary"
              onClick={submitKoreksi}
            >
              {saving ? "Menyimpan..." : "Simpan koreksi"}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function Modal({
  title,
  children,
  onClose,
  wide = false,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
}) {
  return (
    <div
      className="scrim"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={`modal ${wide ? "wide" : ""}`}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button onClick={onClose}>
            <Icon name="x" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
function Description({ rows }: { rows: (string | number)[][] }) {
  return (
    <dl>
      {rows.map((r) => (
        <div key={String(r[0])}>
          <dt>{r[0]}</dt>
          <dd>{r[1]}</dd>
        </div>
      ))}
    </dl>
  );
}
// ============================================================
// MASTER DATA TERHUBUNG API LARAVEL
// ============================================================

function formatTanggal(value: string) {
  if (!value) return "—";
  const [y, m, d] = value.slice(0, 10).split("-");
  const bulan = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "Mei",
    "Jun",
    "Jul",
    "Agu",
    "Sep",
    "Okt",
    "Nov",
    "Des",
  ];
  if (!y || !m || !d) return value;
  return `${Number(d)} ${bulan[Number(m) - 1]} ${y}`;
}

function StudentRoutes() {
  const { pathname } = useLocation();
  if (pathname.endsWith("/baru")) return <MasterStudentForm edit={false} />;
  const edit = pathname.match(/\/siswa\/(\d+)\/ubah/);
  if (edit) return <MasterStudentForm edit studentId={Number(edit[1])} />;
  const detail = pathname.match(/\/siswa\/(\d+)$/);
  if (detail) return <MasterStudentDetail id={Number(detail[1])} />;
  return <MasterStudentsPage />;
}

function TeacherRoutes() {
  const { pathname } = useLocation();
  if (pathname.endsWith("/baru")) return <MasterTeacherForm edit={false} />;
  const edit = pathname.match(/\/guru\/(\d+)\/ubah/);
  if (edit) return <MasterTeacherForm edit teacherId={Number(edit[1])} />;
  return <MasterTeachersPage />;
}

function ClassRoutes() {
  const { pathname } = useLocation();
  if (pathname.endsWith("/baru")) return <MasterClassForm edit={false} />;
  const edit = pathname.match(/\/kelas\/(\d+)\/ubah/);
  if (edit) return <MasterClassForm edit classId={Number(edit[1])} />;
  return <MasterClassesPage />;
}

function YearRoutes() {
  const { pathname } = useLocation();
  if (pathname.endsWith("/baru")) return <MasterYearForm edit={false} />;
  const edit = pathname.match(/\/tahun-ajaran\/(\d+)\/ubah/);
  if (edit) return <MasterYearForm edit yearId={Number(edit[1])} />;
  return <MasterYearsPage />;
}

function MasterStudentsPage() {
  const { toast, role, academic, reloadStudents } = useApp();
  const canManage = role === "operator";
  const [rows, setRows] = useState<ApiSiswa[]>([]);
  const [classes, setClasses] = useState<ApiKelas[]>([]);
  const [query, setQuery] = useState("");
  const [classFilter, setClassFilter] = useState("Semua");
  const [statusFilter, setStatusFilter] = useState("Semua");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<ApiSiswa | null>(null);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [siswa, kelas] = await Promise.all([
        apiList<ApiSiswa>("/siswas"),
        apiList<ApiKelas>("/kelas"),
      ]);
      setRows(siswa);
      setClasses(kelas);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const filtered = rows.filter((s) => {
    const q = query.trim().toLowerCase();
    const matchQuery = q === "" || `${s.nama} ${s.nis} ${s.nisn}`.toLowerCase().includes(q);
    const matchClass = classFilter === "Semua" || s.kelas?.nama_kelas === classFilter;
    const matchStatus = statusFilter === "Semua" || s.status === statusFilter;
    return matchQuery && matchClass && matchStatus;
  });

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api(`/siswas/${deleteTarget.id}`, { method: "DELETE" });
      toast("Data siswa berhasil dihapus", `${deleteTarget.nama} dihapus dari daftar aktif.`);
      setDeleteTarget(null);
      await load();
      await reloadStudents();
    } catch (e) {
      setDeleteTarget(null);
      setError(errorMessage(e));
    }
  };

  return (
    <div className="page-stack">
      <Breadcrumb items={["Beranda", "Data siswa"]} />
      <PageIntro
        title="Data siswa"
        subtitle="Kelola data siswa, kelas, dan kontak WhatsApp orang tua."
        actions={
          canManage ? (
            <>
              <Button to="/operator/impor">Impor Excel</Button>
              <Button primary to="/operator/siswa/baru">
                Tambah siswa
              </Button>
            </>
          ) : (
            <Badge status="archive">Hanya baca · Operator</Badge>
          )
        }
      />
      <Card className="summary-strip">
        <b>{rows.length} siswa terdaftar</b>
        <span>{classes.length} kelas</span>
        <span>Tahun ajaran {academic.year}</span>
        <Badge status="active">Terhubung API</Badge>
      </Card>
      <Card className="filterbar">
        <div className="input-wrap search">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama, NIS, atau NISN..."
          />
          <Icon name="users" />
        </div>
        <select value={classFilter} onChange={(e) => setClassFilter(e.target.value)}>
          <option value="Semua">Semua kelas</option>
          {classes.map((k) => (
            <option key={k.id} value={k.nama_kelas}>
              {k.nama_kelas}
            </option>
          ))}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="Semua">Semua status</option>
          <option>Aktif</option>
          <option>Lulus</option>
          <option>Pindah</option>
          <option>Tinggal Kelas</option>
        </select>
        <Button to="/operator/kartu">Cetak QR</Button>
      </Card>
      {error && (
        <Notice type="error" title="Gagal memuat data">
          {error}
        </Notice>
      )}
      <Card className="table-card">
        <table>
          <thead>
            <tr>
              <th>Nama siswa</th>
              <th>NIS</th>
              <th>Kelas</th>
              <th>Jenis kelamin</th>
              <th>WhatsApp orang tua</th>
              <th>Status</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={7}>Memuat data siswa…</td>
              </tr>
            )}
            {!loading && filtered.length === 0 && (
              <tr>
                <td colSpan={7}>Belum ada data siswa yang cocok.</td>
              </tr>
            )}
            {filtered.map((s) => (
              <tr key={s.id}>
                <td>
                  <Link className="person" to={`/operator/siswa/${s.id}`}>
                    <span className="avatar small">{initials(s.nama)}</span>
                    <b>{s.nama}</b>
                  </Link>
                </td>
                <td>{s.nis}</td>
                <td>{s.kelas?.nama_kelas ?? "—"}</td>
                <td>{s.jenis_kelamin === "L" ? "Laki-laki" : "Perempuan"}</td>
                <td>{s.whatsapp_wali}</td>
                <td>
                  <Badge status={s.status === "Aktif" ? "active" : "archive"}>{s.status}</Badge>
                </td>
                <td>
                  <div className="row-actions">
                    <Link to={`/operator/siswa/${s.id}`}>
                      <Icon name="eye" />
                    </Link>
                    {canManage && (
                      <>
                        <Link to={`/operator/siswa/${s.id}/ubah`}>
                          <Icon name="edit" />
                        </Link>
                        <button onClick={() => setDeleteTarget(s)}>
                          <Icon name="trash" />
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="table-footer">
          <span>
            Menampilkan {filtered.length} dari {rows.length} siswa
          </span>
        </div>
      </Card>
      <div className="privacy">
        <Icon name="shield" />
        Data sekolah hanya dapat diakses oleh petugas yang berwenang. Jaga kerahasiaan data pribadi.
      </div>
      {deleteTarget && (
        <Modal title="Hapus data siswa?" onClose={() => setDeleteTarget(null)}>
          <p>
            Anda akan menghapus <b>{deleteTarget.nama}</b> dari daftar siswa aktif. Kartu dan QR
            siswa tidak dapat digunakan lagi. Riwayat absensi tetap tersimpan.
          </p>
          <Notice type="error">
            Tindakan ini tidak dapat dibatalkan. Pastikan siswa yang dipilih sudah benar.
          </Notice>
          <div className="modal-actions">
            <Button onClick={() => setDeleteTarget(null)}>Batal</Button>
            <Button danger onClick={confirmDelete}>
              Ya, hapus siswa
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function MasterStudentDetail({ id }: { id: number }) {
  const { role } = useApp();
  const canManage = role === "operator";
  const [s, setS] = useState<ApiSiswa | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ data: ApiSiswa }>(`/siswas/${id}`)
      .then((res) => setS(res.data))
      .catch((e) => setError(errorMessage(e)));
  }, [id]);

  return (
    <div className="page-stack">
      <Breadcrumb items={["Beranda", "Data siswa", "Detail siswa"]} />
      <PageIntro
        title="Detail siswa"
        subtitle="Informasi identitas, kelas, dan kontak wali siswa."
        actions={
          <>
            <Button to="/operator/siswa">Kembali</Button>
            {canManage && s && (
              <Button primary to={`/operator/siswa/${s.id}/ubah`}>
                Ubah siswa
              </Button>
            )}
          </>
        }
      />
      {error && (
        <Notice type="error" title="Gagal memuat data">
          {error}
        </Notice>
      )}
      {!s && !error && <Notice>Memuat data siswa…</Notice>}
      {s && (
        <Card className="profile-card">
          <div className="profile-head">
            <span className="avatar large">{initials(s.nama)}</span>
            <div>
              <h2>{s.nama}</h2>
              <p>
                NIS {s.nis} · NISN {s.nisn}
              </p>
              <Badge status={s.status === "Aktif" ? "active" : "archive"}>{s.status}</Badge>{" "}
              <Badge status="izin">{s.kelas?.nama_kelas ?? "—"}</Badge>
            </div>
          </div>
          <div className="detail-grid">
            <div>
              <h3>Identitas siswa</h3>
              <Description
                rows={[
                  ["NIS", s.nis],
                  ["NISN", s.nisn],
                  ["Nama lengkap", s.nama],
                  ["Jenis kelamin", s.jenis_kelamin === "L" ? "Laki-laki" : "Perempuan"],
                  ["Kelas", s.kelas?.nama_kelas ?? "—"],
                  ["Status", s.status],
                ]}
              />
            </div>
            <div>
              <h3>Kontak wali</h3>
              <Description
                rows={[
                  ["Nama wali", s.nama_wali],
                  ["WhatsApp wali", s.whatsapp_wali],
                ]}
              />
              <Notice type="success">Nomor WhatsApp wali sudah lengkap</Notice>
            </div>
          </div>
        </Card>
      )}
      <Notice>
        Periksa kembali data sebelum melakukan perubahan. Setiap perubahan dicatat oleh sistem.
      </Notice>
    </div>
  );
}

function MasterStudentForm({ edit, studentId }: { edit: boolean; studentId?: number }) {
  const { reloadStudents, toast } = useApp();
  const navigate = useNavigate();
  const [classes, setClasses] = useState<ApiKelas[]>([]);
  const [name, setName] = useState("");
  const [nis, setNis] = useState("");
  const [nisn, setNisn] = useState("");
  const [kelasId, setKelasId] = useState("");
  const [gender, setGender] = useState<"L" | "P">("L");
  const [namaWali, setNamaWali] = useState("");
  const [phone, setPhone] = useState("");
  const [status, setStatus] = useState("Aktif");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiList<ApiKelas>("/kelas")
      .then(setClasses)
      .catch((e) => setError(errorMessage(e)));
  }, []);

  useEffect(() => {
    if (!edit || !studentId) return;
    api<{ data: ApiSiswa }>(`/siswas/${studentId}`)
      .then(({ data }) => {
        setName(data.nama);
        setNis(data.nis);
        setNisn(data.nisn);
        setKelasId(String(data.kelas_id));
        setGender(data.jenis_kelamin);
        setNamaWali(data.nama_wali);
        setPhone(data.whatsapp_wali);
        setStatus(data.status);
      })
      .catch((e) => setError(errorMessage(e)));
  }, [edit, studentId]);

  const save = async () => {
    if (!nis.trim() || !/^\d{10}$/.test(nisn) || !name.trim() || !kelasId) {
      setError("NIS, NISN (10 digit), nama, dan kelas wajib diisi dengan benar.");
      return;
    }
    if (!namaWali.trim() || !/^\d[\d\s]{9,17}$/.test(phone)) {
      setError("Nama wali wajib diisi dan WhatsApp wali harus 10–18 digit.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const res = await api<{ message: string }>(
        edit ? `/siswas/${studentId}` : "/siswas",
        {
          method: edit ? "PUT" : "POST",
          body: JSON.stringify({
            kelas_id: Number(kelasId),
            nis: nis.trim(),
            nisn: nisn.trim(),
            nama: name.trim(),
            jenis_kelamin: gender,
            nama_wali: namaWali.trim(),
            whatsapp_wali: phone.trim(),
            status,
          }),
        },
      );
      await reloadStudents();
      toast(edit ? "Data siswa berhasil diperbarui" : "Siswa baru berhasil ditambahkan", res.message);
      navigate("/operator/siswa");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page-stack">
      <Breadcrumb items={["Beranda", "Data siswa", edit ? "Ubah siswa" : "Tambah siswa"]} />
      <PageIntro
        title={edit ? "Ubah siswa" : "Tambah siswa"}
        subtitle={
          edit
            ? "Perbarui data siswa. Perubahan berlaku setelah disimpan."
            : "Lengkapi identitas siswa dan kontak wali untuk mulai mencatat kehadiran."
        }
      />
      {error && (
        <Notice type="warning" title="Periksa kembali data">
          {error}
        </Notice>
      )}
      <div className="form-layout">
        <Card>
          <SectionTitle
            title={edit ? "Data siswa" : "Data siswa baru"}
            subtitle="Kolom bertanda * wajib diisi."
          />
          <div className="form-grid">
            <Field label="NIS" required hint="Nomor induk siswa, harus unik.">
              <input value={nis} onChange={(e) => setNis(e.target.value)} />
            </Field>
            <Field
              label="NISN"
              required
              hint="NISN harus terdiri dari 10 digit angka."
            >
              <input value={nisn} onChange={(e) => setNisn(e.target.value)} />
            </Field>
            <Field label="Nama lengkap" required>
              <input value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label="Kelas" required>
              <select value={kelasId} onChange={(e) => setKelasId(e.target.value)}>
                <option value="">Pilih kelas</option>
                {classes.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.nama_kelas}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Jenis kelamin" required>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as "L" | "P")}
              >
                <option value="L">Laki-laki</option>
                <option value="P">Perempuan</option>
              </select>
            </Field>
            <Field label="Status siswa" required>
              <select value={status} onChange={(e) => setStatus(e.target.value)}>
                <option>Aktif</option>
                <option>Lulus</option>
                <option>Pindah</option>
                <option>Tinggal Kelas</option>
              </select>
            </Field>
          </div>
          <h3>Kontak wali</h3>
          <div className="form-grid">
            <Field label="Nama wali" required>
              <input value={namaWali} onChange={(e) => setNamaWali(e.target.value)} />
            </Field>
            <Field label="WhatsApp wali" required hint="Masukkan nomor aktif, 10–18 digit.">
              <input value={phone} onChange={(e) => setPhone(e.target.value)} />
            </Field>
          </div>
          <div className="form-actions">
            <Button to="/operator/siswa">Batal</Button>
            <Button primary onClick={save} disabled={saving}>
              {saving ? "Menyimpan…" : edit ? "Simpan perubahan" : "Simpan siswa"}
            </Button>
          </div>
        </Card>
        <aside className="side-stack">
          <Card>
            <h2>{edit ? "Siswa yang diubah" : "Penempatan siswa"}</h2>
            {edit ? (
              <div className="person">
                <span className="avatar">{initials(name || "Siswa")}</span>
                <div>
                  <b>{name || "—"}</b>
                  <p>
                    NIS {nis || "—"} ·{" "}
                    {classes.find((k) => String(k.id) === kelasId)?.nama_kelas ?? "—"}
                  </p>
                </div>
              </div>
            ) : (
              <Description
                rows={[
                  ["Tahun ajaran", "2026 / 2027"],
                  ["Status awal", status],
                ]}
              />
            )}
            <Notice>Gunakan data yang benar dan sesuai dokumen sekolah.</Notice>
          </Card>
          <Notice title="Menambah banyak siswa?">
            Gunakan Impor Excel untuk menambahkan data sekaligus.
          </Notice>
        </aside>
      </div>
    </div>
  );
}

function MasterTeachersPage() {
  const { toast, role } = useApp();
  const canManage = role === "operator";
  const [rows, setRows] = useState<ApiGuru[]>([]);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("Semua");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<ApiGuru | null>(null);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      setRows(await apiList<ApiGuru>("/gurus"));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const filtered = rows.filter((g) => {
    const q = query.trim().toLowerCase();
    const haystack = `${g.user?.name ?? ""} ${g.user?.email ?? ""} ${g.nip ?? ""} ${
      g.user?.no_whatsapp ?? ""
    }`.toLowerCase();
    const matchQuery = q === "" || haystack.includes(q);
    const matchStatus = statusFilter === "Semua" || (g.user?.status ?? "") === statusFilter;
    return matchQuery && matchStatus;
  });

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const name = deleteTarget.user?.name ?? "Guru";
    try {
      await api(`/gurus/${deleteTarget.id}`, { method: "DELETE" });
      toast("Data guru berhasil dihapus", `${name} dihapus dari daftar guru.`);
      setDeleteTarget(null);
      await load();
    } catch (e) {
      setDeleteTarget(null);
      setError(errorMessage(e));
    }
  };

  const activeCount = rows.filter((g) => g.user?.status === "Aktif").length;
  const waliCount = rows.filter((g) => (g.kelas_wali?.length ?? 0) > 0).length;

  return (
    <div className="page-stack">
      <Breadcrumb items={["Beranda", "Data guru"]} />
      <PageIntro
        title="Data guru"
        subtitle="Kelola data guru, akun masuk, dan penugasan wali kelas."
        actions={
          <>
            <Button>Ekspor</Button>
            {canManage ? (
              <Button primary to="/operator/guru/baru">
                Tambah guru
              </Button>
            ) : (
              <Badge status="archive">Hanya baca · Operator</Badge>
            )}
          </>
        }
      />
      <div className="kpi-grid three">
        <KPI label="Total guru" value={rows.length} sub="Terdaftar di sekolah" />
        <KPI label="Guru aktif" value={activeCount} sub="Akun berstatus aktif" />
        <KPI label="Wali kelas" value={waliCount} sub="Memiliki kelas binaan" />
      </div>
      <Card className="table-card">
        <div className="directory-tools">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama, NIP, atau email guru..."
          />
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="Semua">Status: Semua</option>
            <option>Aktif</option>
            <option>Nonaktif</option>
          </select>
          <span>{filtered.length} data ditemukan</span>
        </div>
        {error && (
          <Notice type="error" title="Gagal memuat data">
            {error}
          </Notice>
        )}
        <table>
          <thead>
            <tr>
              {["Nama guru", "Email akun", "NIP", "WhatsApp", "Wali kelas", "Status", "Aksi"].map(
                (x) => (
                  <th key={x}>{x}</th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={7}>Memuat data guru…</td>
              </tr>
            )}
            {!loading && filtered.length === 0 && (
              <tr>
                <td colSpan={7}>Belum ada data guru yang cocok.</td>
              </tr>
            )}
            {filtered.map((g) => (
              <tr key={g.id}>
                <td>
                  <span className="person">
                    <span className="avatar small">{initials(g.user?.name ?? "Guru")}</span>
                    <b>{g.user?.name ?? "—"}</b>
                  </span>
                </td>
                <td>{g.user?.email ?? "—"}</td>
                <td>{g.nip ?? "—"}</td>
                <td>{g.user?.no_whatsapp ?? "—"}</td>
                <td>
                  {g.kelas_wali && g.kelas_wali.length > 0
                    ? g.kelas_wali.map((k) => k.nama_kelas).join(", ")
                    : "—"}
                </td>
                <td>
                  <Badge status={g.user?.status === "Aktif" ? "active" : "archive"}>
                    {g.user?.status ?? "—"}
                  </Badge>
                </td>
                <td>
                  {canManage ? (
                    <RowActions
                      to={`/operator/guru/${g.id}/ubah`}
                      onDelete={() => setDeleteTarget(g)}
                    />
                  ) : (
                    <Badge status="archive">Hanya baca</Badge>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="table-footer">
          Menampilkan {filtered.length} dari {rows.length} data
        </div>
      </Card>
      {deleteTarget && (
        <Modal title="Hapus data guru?" onClose={() => setDeleteTarget(null)}>
          <p>
            Anda akan menghapus <b>{deleteTarget.user?.name ?? "guru ini"}</b> dari daftar guru
            aktif. Akun masuk guru tidak dapat digunakan lagi.
          </p>
          <Card className="delete-summary">
            <span className="avatar">{initials(deleteTarget.user?.name ?? "Guru")}</span>
            <div>
              <b>{deleteTarget.user?.name ?? "—"}</b>
              <p>
                {deleteTarget.nip ?? "Tanpa NIP"} ·{" "}
                {deleteTarget.kelas_wali?.map((k) => k.nama_kelas).join(", ") || "Bukan wali kelas"}
              </p>
            </div>
          </Card>
          <Notice type="error" title="Tindakan ini tidak dapat dibatalkan">
            Riwayat absensi tetap tersimpan, tetapi penugasan dan akses guru akan dilepas.
          </Notice>
          <div className="modal-actions">
            <Button onClick={() => setDeleteTarget(null)}>Batal</Button>
            <Button danger onClick={confirmDelete}>
              Ya, hapus guru
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function MasterTeacherForm({ edit, teacherId }: { edit: boolean; teacherId?: number }) {
  const { toast } = useApp();
  const navigate = useNavigate();
  const [classes, setClasses] = useState<ApiKelas[]>([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [nip, setNip] = useState("");
  const [gender, setGender] = useState<"L" | "P">("L");
  const [phone, setPhone] = useState("");
  const [status, setStatus] = useState("Aktif");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [waliKelasId, setWaliKelasId] = useState("");
  const [error, setError] = useState("");
  const [emailError, setEmailError] = useState("");
  const [saving, setSaving] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const nipRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    apiList<ApiKelas>("/kelas")
      .then(setClasses)
      .catch((e) => setError(errorMessage(e)));
  }, []);

  useEffect(() => {
    if (!edit || !teacherId) return;
    api<{ data: ApiGuru }>(`/gurus/${teacherId}`)
      .then(({ data }) => {
        setName(data.user?.name ?? "");
        setEmail(data.user?.email ?? "");
        setNip(data.nip ?? "");
        setGender(data.user?.jenis_kelamin ?? "L");
        setPhone(data.user?.no_whatsapp ?? "");
        setStatus(data.user?.status ?? "Aktif");
        setWaliKelasId(data.kelas_wali?.[0] ? String(data.kelas_wali[0].id) : "");
      })
      .catch((e) => setError(errorMessage(e)));
  }, [edit, teacherId]);

  const save = async () => {
    // Ambil nilai langsung dari input. Ini menangkap isian autofill browser yang
    // tidak memicu onChange React, sehingga re-render saat error tidak mengosongkan form.
    const domName = nameRef.current?.value ?? name;
    const domEmail = emailRef.current?.value ?? email;
    const domNip = nipRef.current?.value ?? nip;
    const domPhone = phoneRef.current?.value ?? phone;
    const domPassword = passwordRef.current?.value ?? password;
    const domConfirm = confirmRef.current?.value ?? confirm;

    setName(domName);
    setEmail(domEmail);
    setNip(domNip);
    setPhone(domPhone);
    setPassword(domPassword);
    setConfirm(domConfirm);

    if (!domName.trim() || !domEmail.trim() || !domPhone.trim()) {
      setError("Nama, email, dan WhatsApp wajib diisi.");
      return;
    }
    if (!edit) {
      if (domPassword.length < 8) {
        setError("Kata sandi awal minimal 8 karakter.");
        return;
      }
      if (domPassword !== domConfirm) {
        setError("Konfirmasi kata sandi harus sama dengan kata sandi awal.");
        return;
      }
    }

    setSaving(true);
    setError("");
    setEmailError("");
    try {
      const payload: Record<string, unknown> = {
        name: domName.trim(),
        email: domEmail.trim(),
        no_whatsapp: domPhone.trim(),
        jenis_kelamin: gender,
        nip: domNip.trim() || null,
        wali_kelas_id: waliKelasId ? Number(waliKelasId) : null,
      };
      if (edit) payload.status = status;
      else payload.password = domPassword;

      const res = await api<{ message: string }>(edit ? `/gurus/${teacherId}` : "/gurus", {
        method: edit ? "PUT" : "POST",
        body: JSON.stringify(payload),
      });
      toast(edit ? "Data guru berhasil diperbarui" : "Data guru berhasil disimpan", res.message);
      navigate("/operator/guru");
    } catch (e) {
      const emailMessage = e instanceof ApiError ? e.errors?.email?.[0] : undefined;
      const emailTaken = !!emailMessage && /taken|digunakan|unique/i.test(emailMessage);

      if (emailTaken) {
        // Hanya kosongkan kolom email; isian lain tetap dipertahankan.
        setEmailError("Email sudah digunakan. Silakan gunakan email lain.");
        setEmail("");
        emailRef.current?.focus();
      } else if (emailMessage) {
        setEmailError(emailMessage);
      } else {
        setError(errorMessage(e));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page-stack">
      <Breadcrumb items={["Beranda", "Data guru", edit ? "Ubah guru" : "Tambah guru"]} />
      <PageIntro
        title={edit ? "Ubah guru" : "Tambah guru"}
        subtitle="Daftarkan guru beserta akun masuknya untuk absensi dan penugasan wali kelas."
        actions={<Button to="/operator/guru">Kembali</Button>}
      />
      {error && (
        <Notice type="warning" title="Periksa kembali data">
          {error}
        </Notice>
      )}
      <div className="form-layout">
        <Card>
          <SectionTitle title="Identitas dan akun guru" subtitle="Kolom bertanda * wajib diisi." />
          <div className="form-grid">
            <Field label="Nama lengkap" required>
              <input ref={nameRef} value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label="NIP" hint="18 digit angka. Kosongkan jika belum memiliki NIP.">
              <input ref={nipRef} value={nip} onChange={(e) => setNip(e.target.value)} />
            </Field>
            <Field label="Jenis kelamin" required>
              <select value={gender} onChange={(e) => setGender(e.target.value as "L" | "P")}>
                <option value="L">Laki-laki</option>
                <option value="P">Perempuan</option>
              </select>
            </Field>
            <Field label="WhatsApp" required hint="Nomor aktif, diawali 08 atau 628.">
              <input ref={phoneRef} value={phone} onChange={(e) => setPhone(e.target.value)} />
            </Field>
            <Field
              label="Email (untuk masuk)"
              required
              error={!!emailError}
              hint={emailError || undefined}
            >
              <input
                ref={emailRef}
                type="email"
                value={email}
                className={emailError ? "error-input" : ""}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (emailError) setEmailError("");
                }}
              />
            </Field>
            {!edit && (
              <>
                <Field
                  label="Kata sandi awal"
                  required
                  hint="Minimal 8 karakter, kombinasi huruf dan angka."
                >
                  <input
                    ref={passwordRef}
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </Field>
                <Field label="Konfirmasi kata sandi" required hint="Harus sama dengan kata sandi awal.">
                  <input
                    ref={confirmRef}
                    type="password"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                  />
                </Field>
              </>
            )}
            {edit && (
              <Field label="Status guru" required>
                <select value={status} onChange={(e) => setStatus(e.target.value)}>
                  <option>Aktif</option>
                  <option>Nonaktif</option>
                </select>
              </Field>
            )}
            <Field
              label="Wali kelas"
              hint="Hanya kelas wali yang dapat diisi absensinya. Satu guru satu kelas."
            >
              <select value={waliKelasId} onChange={(e) => setWaliKelasId(e.target.value)}>
                <option value="">Belum ditetapkan</option>
                {classes.map((k) => {
                  const occupiedByOther =
                    k.wali_kelas_id &&
                    String(k.wali_kelas_id) !== String(teacherId ?? "");
                  return (
                    <option key={k.id} value={k.id}>
                      {k.nama_kelas}
                      {occupiedByOther
                        ? ` · wali saat ini: ${k.wali_kelas?.user?.name ?? "guru lain"}`
                        : ""}
                    </option>
                  );
                })}
              </select>
            </Field>
          </div>
          <Notice title="Wali kelas dan akses absensi">
            Wali kelas bertanggung jawab atas absensi kelasnya. Guru hanya dapat mencatat absensi
            untuk kelas yang ditetapkan di kolom <b>Wali kelas</b>.
          </Notice>
          <div className="form-actions">
            <Button to="/operator/guru">Batal</Button>
            <Button primary onClick={save} disabled={saving}>
              {saving ? "Menyimpan…" : edit ? "Simpan perubahan" : "Simpan guru"}
            </Button>
          </div>
        </Card>
        <aside className="side-stack">
          <Card>
            <h2>Panduan data guru</h2>
            <Description rows={[["Tahun ajaran", "2026 / 2027"]]} />
            <p>
              Gunakan nama sesuai dokumen kepegawaian. NIP harus unik dan tidak digunakan oleh guru
              lain.
            </p>
          </Card>
          <Notice title="Akun masuk guru">
            Guru masuk memakai email dan kata sandi ini. Sampaikan kata sandi awal secara pribadi.
          </Notice>
        </aside>
      </div>
    </div>
  );
}

function MasterClassesPage() {
  const { toast, role } = useApp();
  const canManage = role === "operator";
  const [rows, setRows] = useState<ApiKelas[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<ApiKelas | null>(null);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      setRows(await apiList<ApiKelas>("/kelas"));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const filtered = rows.filter((k) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return `${k.nama_kelas} ${k.wali_kelas?.user?.name ?? ""}`.toLowerCase().includes(q);
  });

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api(`/kelas/${deleteTarget.id}`, { method: "DELETE" });
      toast("Data kelas berhasil dihapus", `${deleteTarget.nama_kelas} dihapus dari daftar kelas.`);
      setDeleteTarget(null);
      await load();
    } catch (e) {
      setDeleteTarget(null);
      setError(errorMessage(e));
    }
  };

  const totalSiswa = rows.reduce((sum, k) => sum + (k.siswas_count ?? 0), 0);
  const waliCount = rows.filter((k) => k.wali_kelas_id).length;

  return (
    <div className="page-stack">
      <Breadcrumb items={["Beranda", "Data kelas"]} />
      <PageIntro
        title="Data kelas"
        subtitle="Kelola kelas dan wali kelas pada tahun ajaran aktif."
        actions={
          <>
            <Button>Ekspor</Button>
            {canManage ? (
              <Button primary to="/operator/kelas/baru">
                Tambah kelas
              </Button>
            ) : (
              <Badge status="archive">Hanya baca · Operator</Badge>
            )}
          </>
        }
      />
      <div className="kpi-grid three">
        <KPI label="Kelas aktif" value={rows.length} sub="Terdaftar pada sistem" />
        <KPI label="Siswa terdaftar" value={totalSiswa} sub="Total seluruh kelas" />
        <KPI label="Wali kelas" value={`${waliCount} / ${rows.length}`} sub="Kelas memiliki wali" />
      </div>
      <Card className="table-card">
        <div className="directory-tools">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari kelas atau wali kelas..."
          />
          <span>{filtered.length} data ditemukan</span>
        </div>
        {error && (
          <Notice type="error" title="Gagal memuat data">
            {error}
          </Notice>
        )}
        <table>
          <thead>
            <tr>
              {["Nama kelas", "Tingkat", "Wali kelas", "Jumlah siswa", "Tahun ajaran", "Status", "Aksi"].map(
                (x) => (
                  <th key={x}>{x}</th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={7}>Memuat data kelas…</td>
              </tr>
            )}
            {!loading && filtered.length === 0 && (
              <tr>
                <td colSpan={7}>Belum ada data kelas yang cocok.</td>
              </tr>
            )}
            {filtered.map((k) => (
              <tr key={k.id}>
                <td>
                  <b>{k.nama_kelas}</b>
                </td>
                <td>{k.tingkat}</td>
                <td>{k.wali_kelas?.user?.name ?? "Belum ditetapkan"}</td>
                <td>{k.siswas_count ?? 0} siswa</td>
                <td>{k.tahun_ajaran?.tahun ?? "—"}</td>
                <td>
                  <Badge status={k.status === "Aktif" ? "active" : "archive"}>{k.status}</Badge>
                </td>
                <td>
                  {canManage ? (
                    <RowActions
                      to={`/operator/kelas/${k.id}/ubah`}
                      onDelete={() => setDeleteTarget(k)}
                    />
                  ) : (
                    <Badge status="archive">Hanya baca</Badge>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="table-footer">
          Menampilkan {filtered.length} dari {rows.length} data
        </div>
      </Card>
      {deleteTarget && (
        <Modal title="Hapus data kelas?" onClose={() => setDeleteTarget(null)}>
          <p>
            Anda akan menghapus kelas <b>{deleteTarget.nama_kelas}</b> dari tahun ajaran aktif.
          </p>
          <Card className="delete-summary">
            <span className="avatar">{initials(deleteTarget.nama_kelas)}</span>
            <div>
              <b>{deleteTarget.nama_kelas}</b>
              <p>
                {deleteTarget.siswas_count ?? 0} siswa · Wali kelas{" "}
                {deleteTarget.wali_kelas?.user?.name ?? "belum ditetapkan"}
              </p>
            </div>
          </Card>
          <Notice type="error" title="Tindakan ini tidak dapat dibatalkan">
            Pastikan seluruh siswa sudah dipindahkan sebelum kelas dihapus.
          </Notice>
          <div className="modal-actions">
            <Button onClick={() => setDeleteTarget(null)}>Batal</Button>
            <Button danger onClick={confirmDelete}>
              Ya, hapus kelas
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function MasterClassForm({ edit, classId }: { edit: boolean; classId?: number }) {
  const { toast } = useApp();
  const navigate = useNavigate();
  const [years, setYears] = useState<ApiTahunAjaran[]>([]);
  const [teachers, setTeachers] = useState<ApiGuru[]>([]);
  const [name, setName] = useState("");
  const [tingkat, setTingkat] = useState("VII");
  const [yearId, setYearId] = useState("");
  const [waliId, setWaliId] = useState("");
  const [status, setStatus] = useState("Aktif");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([apiList<ApiTahunAjaran>("/tahun-ajarans"), apiList<ApiGuru>("/gurus")])
      .then(([tahun, guru]) => {
        setYears(tahun);
        setTeachers(guru);
        const active = tahun.find((t) => t.status === "Aktif");
        if (active) setYearId(String(active.id));
      })
      .catch((e) => setError(errorMessage(e)));
  }, []);

  useEffect(() => {
    if (!edit || !classId) return;
    api<{ data: ApiKelas }>(`/kelas/${classId}`)
      .then(({ data }) => {
        setName(data.nama_kelas);
        setTingkat(data.tingkat);
        setYearId(String(data.tahun_ajaran_id));
        setWaliId(data.wali_kelas_id ? String(data.wali_kelas_id) : "");
        setStatus(data.status);
      })
      .catch((e) => setError(errorMessage(e)));
  }, [edit, classId]);

  const save = async () => {
    if (!name.trim() || !yearId) {
      setError("Nama kelas dan tahun ajaran wajib diisi.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const res = await api<{ message: string }>(edit ? `/kelas/${classId}` : "/kelas", {
        method: edit ? "PUT" : "POST",
        body: JSON.stringify({
          tahun_ajaran_id: Number(yearId),
          wali_kelas_id: waliId ? Number(waliId) : null,
          nama_kelas: name.trim(),
          tingkat,
          status,
        }),
      });
      toast(edit ? "Data kelas berhasil diperbarui" : "Data kelas berhasil disimpan", res.message);
      navigate("/operator/kelas");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const selectedYear = years.find((y) => String(y.id) === yearId);
  const selectedWali = teachers.find((g) => String(g.id) === waliId);

  return (
    <div className="page-stack">
      <Breadcrumb items={["Beranda", "Data kelas", edit ? "Ubah kelas" : "Tambah kelas"]} />
      <PageIntro
        title={edit ? "Ubah kelas" : "Tambah kelas"}
        subtitle="Perbarui identitas kelas dan guru yang bertugas sebagai wali kelas."
      />
      {error && (
        <Notice type="warning" title="Periksa kembali data">
          {error}
        </Notice>
      )}
      <div className="form-layout">
        <Card>
          <SectionTitle title="Informasi kelas" />
          <div className="form-grid">
            <Field label="Nama kelas" required hint="Gunakan pola nama kelas, misalnya VII A.">
              <input value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label="Tingkat" required>
              <select value={tingkat} onChange={(e) => setTingkat(e.target.value)}>
                <option>VII</option>
                <option>VIII</option>
                <option>IX</option>
              </select>
            </Field>
            <Field label="Tahun ajaran" required>
              <select value={yearId} onChange={(e) => setYearId(e.target.value)}>
                <option value="">Pilih tahun ajaran</option>
                {years.map((y) => (
                  <option key={y.id} value={y.id}>
                    {y.tahun} · {y.semester}
                  </option>
                ))}
              </select>
            </Field>
            <Field
              label="Wali kelas"
              hint="Hanya guru aktif yang dapat ditetapkan sebagai wali kelas."
            >
              <select value={waliId} onChange={(e) => setWaliId(e.target.value)}>
                <option value="">Belum ditetapkan</option>
                {teachers.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.user?.name ?? "Guru"}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Status kelas" required>
              <select value={status} onChange={(e) => setStatus(e.target.value)}>
                <option>Aktif</option>
                <option>Arsip</option>
              </select>
            </Field>
          </div>
          <Notice title="Wali kelas bertanggung jawab atas absensi kelas">
            Pastikan guru yang dipilih berstatus aktif agar dapat mencatat absensi kelas.
          </Notice>
          <div className="form-actions">
            <Button to="/operator/kelas">Batal</Button>
            <Button primary onClick={save} disabled={saving}>
              {saving ? "Menyimpan…" : edit ? "Simpan perubahan" : "Simpan kelas"}
            </Button>
          </div>
        </Card>
        <aside className="side-stack">
          <Card>
            <h2>{name || "Kelas"}</h2>
            <Description
              rows={[
                ["Tingkat", tingkat],
                ["Tahun ajaran", selectedYear?.tahun ?? "—"],
                ["Semester", selectedYear?.semester ?? "—"],
              ]}
            />
            <h3>Wali kelas</h3>
            <span className="person">
              <span className="avatar small">{initials(selectedWali?.user?.name ?? "—")}</span>
              <span>
                <b>{selectedWali?.user?.name ?? "Belum ditetapkan"}</b>
                <small>Guru aktif · Wali kelas {name || "—"}</small>
              </span>
            </span>
            <p>Wali kelas diatur lewat Data guru, pada kolom Wali kelas.</p>
            <Link to="/operator/guru">Buka Data guru →</Link>
          </Card>
          <Notice type="warning" title="Satu guru, satu wali kelas">
            Lepaskan penugasan sebelumnya terlebih dahulu.
          </Notice>
        </aside>
      </div>
    </div>
  );
}

function MasterYearsPage() {
  const { toast, role } = useApp();
  const canManage = role === "operator";
  const [rows, setRows] = useState<ApiTahunAjaran[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<ApiTahunAjaran | null>(null);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      setRows(await apiList<ApiTahunAjaran>("/tahun-ajarans"));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api(`/tahun-ajarans/${deleteTarget.id}`, { method: "DELETE" });
      toast("Tahun ajaran berhasil dihapus", `${deleteTarget.tahun} dihapus dari daftar.`);
      setDeleteTarget(null);
      await load();
    } catch (e) {
      setDeleteTarget(null);
      setError(errorMessage(e));
    }
  };

  const active = rows.find((r) => r.status === "Aktif");
  const totalKelas = rows.reduce((sum, r) => sum + (r.kelas_count ?? 0), 0);

  return (
    <div className="page-stack">
      <PageIntro
        title="Tahun ajaran"
        subtitle="Atur periode belajar dan tentukan tahun ajaran yang digunakan untuk absensi."
        actions={
          canManage ? (
            <Button primary to="/operator/tahun-ajaran/baru">
              Tambah tahun ajaran
            </Button>
          ) : (
            <Badge status="archive">Hanya baca · Operator</Badge>
          )
        }
      />
      {error && (
        <Notice type="error" title="Gagal memuat data">
          {error}
        </Notice>
      )}
      {active && (
        <Notice type="success" title={`Tahun ajaran aktif: ${active.tahun}`}>
          Semester {active.semester.toLowerCase()} · {formatTanggal(active.tanggal_mulai)}–
          {formatTanggal(active.tanggal_selesai)}. Seluruh pencatatan absensi baru menggunakan
          periode ini.
        </Notice>
      )}
      <div className="kpi-grid three">
        <KPI label="Tahun ajaran tersimpan" value={rows.length} sub="Termasuk periode aktif dan arsip" />
        <KPI label="Kelas terdaftar" value={totalKelas} sub="Seluruh periode" />
        <KPI label="Periode aktif" value={active?.tahun ?? "—"} sub={active ? `Semester ${active.semester}` : "Belum ditentukan"} />
      </div>
      <Card className="table-card">
        <table>
          <thead>
            <tr>
              {["Tahun ajaran", "Tanggal mulai", "Tanggal selesai", "Semester", "Status", "Aksi"].map(
                (x) => (
                  <th key={x}>{x}</th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={6}>Memuat tahun ajaran…</td>
              </tr>
            )}
            {!loading && rows.length === 0 && (
              <tr>
                <td colSpan={6}>Belum ada tahun ajaran.</td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{r.tahun}</td>
                <td>{formatTanggal(r.tanggal_mulai)}</td>
                <td>{formatTanggal(r.tanggal_selesai)}</td>
                <td>{r.semester}</td>
                <td>
                  <Badge status={r.status === "Aktif" ? "active" : "archive"}>{r.status}</Badge>
                </td>
                <td>
                  {canManage ? (
                    <RowActions
                      to={`/operator/tahun-ajaran/${r.id}/ubah`}
                      onDelete={() => setDeleteTarget(r)}
                    />
                  ) : (
                    <Badge status="archive">Hanya baca</Badge>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      {deleteTarget && (
        <Modal title="Hapus tahun ajaran?" onClose={() => setDeleteTarget(null)}>
          <p>
            Anda akan menghapus periode <b>{deleteTarget.tahun}</b> dari daftar tahun ajaran.
          </p>
          <Card className="delete-summary">
            <span className="avatar">
              <Icon name="calendar" />
            </span>
            <div>
              <b>{deleteTarget.tahun}</b>
              <p>
                {formatTanggal(deleteTarget.tanggal_mulai)}–{formatTanggal(deleteTarget.tanggal_selesai)}{" "}
                · Semester {deleteTarget.semester}
              </p>
            </div>
          </Card>
          {deleteTarget.status === "Aktif" ? (
            <Notice type="warning" title="Tahun ajaran aktif tidak dapat dihapus">
              Aktifkan periode lain terlebih dahulu sebelum menghapus tahun ajaran ini.
            </Notice>
          ) : (
            <Notice type="error" title="Tindakan ini tidak dapat dibatalkan">
              Data arsip periode ini akan dihapus dari daftar. Pastikan periode yang dipilih sudah
              benar.
            </Notice>
          )}
          <div className="modal-actions">
            <Button onClick={() => setDeleteTarget(null)}>
              {deleteTarget.status === "Aktif" ? "Tutup" : "Batal"}
            </Button>
            {deleteTarget.status !== "Aktif" && (
              <Button danger onClick={confirmDelete}>
                Ya, hapus tahun ajaran
              </Button>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}

function MasterYearForm({ edit, yearId }: { edit: boolean; yearId?: number }) {
  const { toast } = useApp();
  const navigate = useNavigate();
  const [tahun, setTahun] = useState("");
  const [semester, setSemester] = useState("Ganjil");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [status, setStatus] = useState("Aktif");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!edit || !yearId) return;
    api<{ data: ApiTahunAjaran }>(`/tahun-ajarans/${yearId}`)
      .then(({ data }) => {
        setTahun(data.tahun);
        setSemester(data.semester);
        setStart(data.tanggal_mulai.slice(0, 10));
        setEnd(data.tanggal_selesai.slice(0, 10));
        setStatus(data.status);
      })
      .catch((e) => setError(errorMessage(e)));
  }, [edit, yearId]);

  const save = async () => {
    if (!tahun.trim() || !start || !end) {
      setError("Tahun ajaran, tanggal mulai, dan tanggal selesai wajib diisi.");
      return;
    }
    if (end <= start) {
      setError("Tanggal selesai harus setelah tanggal mulai.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const res = await api<{ message: string }>(
        edit ? `/tahun-ajarans/${yearId}` : "/tahun-ajarans",
        {
          method: edit ? "PUT" : "POST",
          body: JSON.stringify({
            tahun: tahun.trim(),
            semester,
            tanggal_mulai: start,
            tanggal_selesai: end,
            status,
          }),
        },
      );
      toast(
        edit ? "Tahun ajaran berhasil diperbarui" : "Tahun ajaran berhasil disimpan",
        res.message,
      );
      navigate("/operator/tahun-ajaran");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page-stack">
      <Breadcrumb items={["Beranda", "Tahun ajaran", edit ? "Ubah tahun ajaran" : "Tambah tahun ajaran"]} />
      <PageIntro
        title={edit ? "Ubah tahun ajaran" : "Tambah tahun ajaran"}
        subtitle="Kelola periode belajar dan status tahun ajaran aktif."
      />
      {error && (
        <Notice type="warning" title="Periksa kembali data">
          {error}
        </Notice>
      )}
      <Card className="single-form">
        <div className="form-grid">
          <Field
            label="Tahun ajaran"
            required
            hint="Format YYYY / YYYY, dengan tahun akhir satu tahun setelah tahun awal."
          >
            <input
              value={tahun}
              onChange={(e) => setTahun(e.target.value)}
              placeholder="2026 / 2027"
            />
          </Field>
          <Field label="Tanggal mulai" required hint="Awal periode belajar di sekolah.">
            <input type="date" value={start} onChange={(e) => setStart(e.target.value)} />
          </Field>
          <Field label="Tanggal selesai" required hint="Harus setelah tanggal mulai.">
            <input type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
          </Field>
          <Field label="Semester berjalan" required>
            <select value={semester} onChange={(e) => setSemester(e.target.value)}>
              <option>Ganjil</option>
              <option>Genap</option>
            </select>
          </Field>
          <Field label="Status" required>
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option>Aktif</option>
              <option>Arsip</option>
            </select>
          </Field>
        </div>
        {status === "Aktif" && (
          <Notice title="Hanya satu tahun ajaran yang dapat aktif">
            Mengaktifkan periode lain akan mengarsipkan periode aktif sebelumnya.
          </Notice>
        )}
        <div className="form-actions">
          <Button to="/operator/tahun-ajaran">Batal</Button>
          <Button primary onClick={save} disabled={saving}>
            {saving ? "Menyimpan…" : edit ? "Simpan perubahan" : "Simpan tahun ajaran"}
          </Button>
        </div>
      </Card>
    </div>
  );
}

function initials(name: string) {
  return name
    .split(" ")
    .slice(0, 2)
    .map((x) => x[0])
    .join("")
    .toUpperCase();
}

function studentNis(student: Student) {
  if (student.nis) return student.nis;
  const entryYear = student.className.startsWith("VII ")
    ? "26"
    : student.className.startsWith("VIII")
      ? "25"
      : "24";
  const grade = student.className.startsWith("VII ")
    ? "07"
    : student.className.startsWith("VIII")
      ? "08"
      : "09";
  return `${entryYear}${grade}${String(student.id).padStart(3, "0")}`;
}

function mapSiswa(s: ApiSiswa): Student {
  return {
    id: s.id,
    name: s.nama,
    nis: s.nis,
    nisn: s.nisn,
    className: s.kelas?.nama_kelas ?? "—",
    kelasId: s.kelas_id,
    gender: s.jenis_kelamin,
    phone: s.whatsapp_wali,
    namaWali: s.nama_wali,
    status: s.status,
  };
}

export const router = createBrowserRouter([{ path: "*", Component: AppRoot }]);
