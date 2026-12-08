const path = require("node:path");
const express = require("express");
const session = require("express-session");
const PgSession = require("connect-pg-simple")(session);

const { pool } = require("./db");
const { hashPassword, verifyPassword } = require("./password");
const views = require("./views");

const PORT = Number(process.env.PORT) || 3000;
const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,30}$/;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;
const UNIQUE_VIOLATION = "23505"; // kode error PostgreSQL untuk data duplikat

if (!process.env.SESSION_SECRET) {
  console.error("SESSION_SECRET belum diisi. Isi di file .env lalu jalankan ulang.");
  process.exit(1);
}

const app = express();

// File statis hasil build Tailwind (public/styles.css & public/fonts).
// Dipasang paling awal: tidak perlu sesi, tidak menyentuh database, dan tidak dicatat di log.
app.use(express.static(path.join(__dirname, "..", "public")));

// Catat setiap request beserta nama container yang melayaninya.
// /health tidak dicatat: dipanggil healthcheck tiap 5 detik dan akan menenggelamkan log lain.
app.use((req, res, next) => {
  if (req.path === "/health") {
    return next();
  }
  const start = Date.now();
  res.on("finish", () => {
    console.log(`[${views.INSTANCE}] ${req.method} ${req.originalUrl} -> ${res.statusCode} (${Date.now() - start} ms)`);
  });
  next();
});

app.use(express.urlencoded({ extended: false }));

app.use(session({
  store: new PgSession({ pool }), // sesi disimpan di tabel "session" PostgreSQL
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: "lax",
    maxAge: 8 * 60 * 60 * 1000, // 8 jam
  },
}));

// express-session memakai callback; dibungkus Promise supaya bisa di-await.
function regenerateSession(req) {
  return new Promise((resolve, reject) => req.session.regenerate((err) => (err ? reject(err) : resolve())));
}
function saveSession(req) {
  return new Promise((resolve, reject) => req.session.save((err) => (err ? reject(err) : resolve())));
}
function destroySession(req) {
  return new Promise((resolve, reject) => req.session.destroy((err) => (err ? reject(err) : resolve())));
}

function requireLogin(req, res, next) {
  if (!req.session.userId) {
    return res.redirect("/login");
  }
  next();
}

function redirectIfLoggedIn(req, res, next) {
  if (req.session.userId) {
    return res.redirect("/dashboard");
  }
  next();
}

function validateRegistration(username, password, confirmPassword) {
  if (!USERNAME_PATTERN.test(username)) {
    return "Username harus 3–30 karakter dan hanya berisi huruf, angka, atau garis bawah (_).";
  }
  if (password.length < MIN_PASSWORD_LENGTH || password.length > MAX_PASSWORD_LENGTH) {
    return `Password harus ${MIN_PASSWORD_LENGTH}–${MAX_PASSWORD_LENGTH} karakter.`;
  }
  if (password !== confirmPassword) {
    return "Password dan confirm password tidak sama.";
  }
  return null;
}

app.get("/", (req, res) => {
  res.redirect(req.session.userId ? "/dashboard" : "/login");
});

app.get("/register", redirectIfLoggedIn, (req, res) => {
  res.send(views.registerPage());
});

app.post("/register", redirectIfLoggedIn, async (req, res) => {
  const username = String(req.body.username ?? "").trim();
  const password = String(req.body.password ?? "");
  const confirmPassword = String(req.body.confirmPassword ?? "");

  const error = validateRegistration(username, password, confirmPassword);
  if (error) {
    return res.status(400).send(views.registerPage({ error, username }));
  }

  const passwordHash = await hashPassword(password);
  try {
    await pool.query(
      "INSERT INTO users (username, password_hash) VALUES ($1, $2)",
      [username, passwordHash],
    );
  } catch (err) {
    if (err.code === UNIQUE_VIOLATION) {
      return res.status(409).send(views.registerPage({ error: "Username sudah dipakai, pilih yang lain.", username }));
    }
    throw err;
  }

  res.redirect(`/login?registered=${encodeURIComponent(username)}`);
});

app.get("/login", redirectIfLoggedIn, (req, res) => {
  const registered = typeof req.query.registered === "string" ? req.query.registered : "";
  res.send(views.loginPage({
    success: registered ? "Register berhasil. Silakan login." : undefined,
    username: registered,
  }));
});

app.post("/login", redirectIfLoggedIn, async (req, res) => {
  const username = String(req.body.username ?? "").trim();
  const password = String(req.body.password ?? "");

  const { rows } = await pool.query(
    "SELECT id, username, password_hash FROM users WHERE lower(username) = lower($1)",
    [username],
  );
  const user = rows[0];

  // Pesan sengaja dibuat sama, supaya orang lain tidak bisa menebak username mana yang terdaftar.
  if (!user || !(await verifyPassword(password, user.password_hash))) {
    return res.status(401).send(views.loginPage({ error: "Username atau password salah.", username }));
  }

  await regenerateSession(req); // ganti ID sesi setelah login (mencegah session fixation)
  req.session.userId = user.id;
  req.session.username = user.username;
  await saveSession(req); // pastikan sesi sudah tersimpan di database sebelum pindah halaman

  res.redirect("/dashboard");
});

app.get("/dashboard", requireLogin, (req, res) => {
  res.send(views.dashboardPage({ username: req.session.username }));
});

app.post("/logout", async (req, res) => {
  await destroySession(req);
  res.clearCookie("connect.sid");
  res.redirect("/login");
});

// Dipakai healthcheck docker-compose: sehat jika app jalan DAN database bisa dihubungi.
app.get("/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok", instance: views.INSTANCE });
  } catch (err) {
    console.error(`[${views.INSTANCE}] healthcheck gagal:`, err.message);
    res.status(503).json({ status: "database tidak bisa dihubungi", instance: views.INSTANCE });
  }
});

app.use((err, req, res, _next) => {
  console.error(`[${views.INSTANCE}] ${req.method} ${req.originalUrl} gagal:`, err);
  res.status(500).send(views.errorPage());
});

const server = app.listen(PORT, () => {
  console.log(`[${views.INSTANCE}] web berjalan di port ${PORT}`);
});

// `docker stop` mengirim SIGTERM: tutup server & koneksi database dengan rapi.
process.on("SIGTERM", () => {
  console.log(`[${views.INSTANCE}] menerima SIGTERM, berhenti...`);
  server.close(() => {
    pool.end().finally(() => process.exit(0));
  });
});
