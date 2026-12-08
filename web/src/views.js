const os = require("node:os");

// Nama container yang sedang menjalankan kode ini (web1 / web2).
// Ditampilkan besar di setiap halaman supaya kerja load balancer terlihat saat demo.
const INSTANCE = os.hostname();

// Setiap container punya warna dinding sendiri. Saat halaman di-refresh dan
// load balancer memindahkan request, seluruh halaman ikut berganti warna.
const WALL_COLORS = {
  web1: "bg-container-blue text-white",
  web2: "bg-signal-yellow text-ink",
};
const WALL = WALL_COLORS[INSTANCE] ?? "bg-neutral-600 text-white";

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[ch]);
}

function layout(title, placard) {
  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)} | AFL-2</title>
  <link rel="stylesheet" href="/styles.css">
</head>
<body class="bg-ink font-sans text-ink antialiased">
  <main class="wall ${WALL} grid min-h-dvh content-center items-center gap-10 px-6 py-12 sm:px-10 lg:grid-cols-[1fr_minmax(0,26rem)] lg:gap-16 lg:px-16">
    <section>
      <p aria-hidden="true" class="font-stencil text-[clamp(5.5rem,22vw,19rem)] leading-[0.8] font-extrabold uppercase">${escapeHtml(INSTANCE)}</p>
      <p class="mt-6 max-w-sm text-lg leading-snug">
        Halaman ini dilayani oleh container <strong class="font-semibold">${escapeHtml(INSTANCE)}</strong>.
        Muat ulang halaman untuk melihat load balancer memindahkan permintaan ke container lain.
      </p>
    </section>
    <div class="rounded-md border-2 border-ink bg-white p-6 text-ink sm:p-8">
      ${placard}
    </div>
  </main>
</body>
</html>`;
}

function message(error, success) {
  if (error) {
    return `<p role="alert" class="mb-6 rounded border-l-4 border-alarm bg-alarm/10 px-3 py-2 text-sm text-alarm">${escapeHtml(error)}</p>`;
  }
  if (success) {
    return `<p role="status" class="mb-6 rounded border-l-4 border-go bg-go/10 px-3 py-2 text-sm text-go">${escapeHtml(success)}</p>`;
  }
  return "";
}

const INPUT = "mt-1.5 block w-full rounded border-2 border-ink/25 bg-white px-3 py-2.5 text-base text-ink outline-none focus:border-ink focus:ring-4 focus:ring-ink/15";
const LABEL = "text-sm font-semibold";
const HINT = "mt-1.5 text-sm text-ink/70";
const PRIMARY_BUTTON = "w-full cursor-pointer rounded bg-ink px-4 py-3 font-semibold text-white hover:bg-ink/85 focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-ink";
const SECONDARY_BUTTON = "w-full cursor-pointer rounded border-2 border-ink bg-white px-4 py-2.5 font-semibold text-ink hover:bg-ink/5 focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-ink";
const LINK = "font-semibold underline decoration-2 underline-offset-4 hover:decoration-ink/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";

function registerPage({ error, username = "" } = {}) {
  return layout("Register", `
      <h1 class="text-3xl font-semibold">Register</h1>
      <p class="mt-1 mb-6 text-ink/70">Buat akun baru untuk masuk ke dashboard.</p>
      ${message(error)}
      <form method="post" action="/register" class="space-y-5">
        <div>
          <label for="username" class="${LABEL}">Username</label>
          <input id="username" name="username" value="${escapeHtml(username)}" required
                 minlength="3" maxlength="30" pattern="[A-Za-z0-9_]+" autocomplete="username"
                 aria-describedby="username-hint" class="${INPUT}">
          <p id="username-hint" class="${HINT}">3–30 karakter: huruf, angka, atau garis bawah (_).</p>
        </div>
        <div>
          <label for="password" class="${LABEL}">Password</label>
          <input id="password" type="password" name="password" required minlength="8" maxlength="128"
                 autocomplete="new-password" aria-describedby="password-hint" class="${INPUT}">
          <p id="password-hint" class="${HINT}">Minimal 8 karakter.</p>
        </div>
        <div>
          <label for="confirmPassword" class="${LABEL}">Confirm password</label>
          <input id="confirmPassword" type="password" name="confirmPassword" required minlength="8" maxlength="128"
                 autocomplete="new-password" class="${INPUT}">
        </div>
        <button type="submit" class="${PRIMARY_BUTTON}">Register</button>
      </form>
      <p class="mt-6 text-sm">Sudah punya akun? <a href="/login" class="${LINK}">Login</a></p>`);
}

function loginPage({ error, success, username = "" } = {}) {
  return layout("Login", `
      <h1 class="text-3xl font-semibold">Login</h1>
      <p class="mt-1 mb-6 text-ink/70">Masuk dengan username dan password Anda.</p>
      ${message(error, success)}
      <form method="post" action="/login" class="space-y-5">
        <div>
          <label for="username" class="${LABEL}">Username</label>
          <input id="username" name="username" value="${escapeHtml(username)}" required
                 autocomplete="username" class="${INPUT}">
        </div>
        <div>
          <label for="password" class="${LABEL}">Password</label>
          <input id="password" type="password" name="password" required
                 autocomplete="current-password" class="${INPUT}">
        </div>
        <button type="submit" class="${PRIMARY_BUTTON}">Login</button>
      </form>
      <p class="mt-6 text-sm">Belum punya akun? <a href="/register" class="${LINK}">Register</a></p>`);
}

function dashboardPage({ username }) {
  return layout("Dashboard", `
      <h1 class="text-3xl font-semibold break-words">Halo, ${escapeHtml(username)}</h1>
      <p class="mt-2 text-ink/70">
        Anda sedang login sebagai <strong class="font-semibold text-ink">${escapeHtml(username)}</strong>.
        Sesi login disimpan di database, jadi tetap aktif di container mana pun.
      </p>
      <form method="post" action="/logout" class="mt-8">
        <button type="submit" class="${SECONDARY_BUTTON}">Logout</button>
      </form>`);
}

function errorPage() {
  return layout("Permintaan gagal", `
      <h1 class="text-3xl font-semibold">Permintaan gagal diproses</h1>
      <p class="mt-2 text-ink/70">Server tidak bisa memproses permintaan ini. Coba lagi beberapa saat lagi.</p>
      <p class="mt-6 text-sm"><a href="/" class="${LINK}">Kembali ke halaman awal</a></p>`);
}

module.exports = { INSTANCE, registerPage, loginPage, dashboardPage, errorPage };
