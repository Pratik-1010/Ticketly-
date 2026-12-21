import { Welcome, Theme, Loading, Notice } from "./Welcome";
import { Analytics, Sidebar, Profile, stamp, late, unread } from "./Workspace";
import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowLeft,
  Layers,
  CircleDot,
  Clock3,
  CircleCheck,
  Plus,
  Search,
  X,
  ChevronRight,
  Wifi,
  Monitor,
  KeyRound,
  Building2,
  Code2,
  MessageSquare,
  Star,
  CheckCheck,
  ArrowUpDown,
  LogOut,
  Sparkles,
} from "lucide-react";
import "./style.css";
import "./polish.css";

const statuses = ["All tickets", "Open", "In progress", "Resolved"];
const icons = [Layers, CircleDot, Clock3, CircleCheck];
const categoryIcons = {
  Network: Wifi,
  Equipment: Monitor,
  Account: KeyRound,
  Facilities: Building2,
  Software: Code2,
};
async function api(path, body, method = body ? "POST" : "GET") {
  const response = await fetch("/api/" + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + sessionStorage.token,
    },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) {
    if (response.status === 401 && sessionStorage.token) logout();
    throw Error(data.error);
  }
  return data;
}

function logout() {
  sessionStorage.removeItem("token");
  sessionStorage.removeItem("user");
  history.replaceState(null, "", location.pathname);
  window.location.reload();
}

function App() {
  const [toast, notify] = useState("");
  const [restoring, setRestoring] = useState(!!sessionStorage.token);
  const [route, setRoute] = useState(location.hash);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    function navigate() {
      setRoute(location.hash);
      window.scrollTo(0, 0);
      setError("");
    }
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => notify(""), 3300);
    return () => clearTimeout(timer);
  }, [toast]);
  function enter(mode) {
    location.hash = mode;
  }
  function leaveTicket() {
    history.replaceState(null, "", location.pathname + location.search);
    setRoute("");
    setModal(null);
    setError("");
    window.scrollTo(0, 0);
  }
  const [page, setPage] = useState("Overview");
  const [image, setImage] = useState("");
  function go(next) {
    leaveTicket();
    setPage(next);
    setFilter(0);
    setQuery("");
    setError("");
  }
  function openTicket(ticket) {
    location.hash = "ticket/" + ticket.code;
  }
  function showTicket(ticket) {
    setModal(ticket);
    setImage("");
    setError("");
    run(async () => {
      const path = "tickets/" + ticket._id;
      if (unread(ticket, admin)) {
        await api(path + "/read", {});
        await refresh();
      }
      if (ticket.attached) {
        const data = await api(path + "/image");
        if (location.hash === "#ticket/" + ticket.code) setImage(data.image);
      }
    });
  }
  const [user, setUser] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [filter, setFilter] = useState(0);
  const [query, setQuery] = useState("");
  const [recent, setRecent] = useState(true);
  const [modal, setModal] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function run(fn) {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function refresh() {
    const list = await api("tickets");
    setTickets(list);
    setReady(true);
    setModal(
      (previous) => list.find((t) => t._id === previous?._id) || previous,
    );
  }
  async function login(mode, body) {
    const session = await api(mode, body);
    sessionStorage.token = session.token;

    if (!location.hash.startsWith("#ticket/")) leaveTicket();
    setUser(session.user);
    setModal(null);
    setFilter(0);
    setQuery("");
    setTickets([]);
    await refresh();
  }
  useEffect(() => {
    if (sessionStorage.token)
      run(async () => {
        try {
          setUser(await api("me"));
        } finally {
          setRestoring(false);
        }
        await refresh();
      });
    const update = () => {
      if (sessionStorage.token) refresh().catch(() => {});
    };
    window.addEventListener("focus", update);
    const timer = setInterval(update, 15000);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", update);
    };
  }, []);
  function close() {
    if (!busy) {
      setError("");
      setModal(null);
    }
  }
  const alerts = tickets.filter((t) => unread(t, user?.admin));
  const shown = tickets.filter(
    (t) =>
      (filter === 4 ? late(t) : !filter || t.status === statuses[filter]) &&
      [t.code, t.title, t.name, t.category, t.priority, t.description]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  if (!recent) shown.reverse();
  const register = route === "#register";
  const admin = user?.admin;
  const details = typeof modal === "object" && modal;
  const Surface = details ? "section" : "dialog";
  useEffect(() => {
    if (!user || !ready) return;
    if (route.startsWith("#ticket/")) {
      const ticket = tickets.find((t) => t.code === route.slice(8));
      if (!ticket) {
        leaveTicket();
        setError("Ticket unavailable for this account.");
      } else if (ticket._id !== modal?._id) showTicket(ticket);
    } else if (details) setModal(null);
  }, [route, ready, user?.id]);
  function submit(e) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.target));
    run(async () => {
      if (!user) return login(register ? "register" : "login", body);
      if (details) {
        await api("tickets/" + modal._id, body, "PATCH");
        leaveTicket();
        notify(modal.code + " updated");
      } else {
        const file = body.image;
        delete body.image;
        if (file?.size) {
          if (
            file.size > 1048576 ||
            !["image/png", "image/jpeg"].includes(file.type)
          )
            throw Error("Choose a PNG or JPEG up to 1 MB.");
          body.image = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => reject(Error("Unable to read image."));
            reader.readAsDataURL(file);
          });
        }
        const ticket = await api("tickets", body);
        setImage(body.image || "");
        setFilter(0);
        setRecent(true);
        setQuery("");
        setTickets((list) => [
          ticket,
          ...list.filter((t) => t._id !== ticket._id),
        ]);
        setModal(ticket);
        openTicket(ticket);
        notify(ticket.code + " submitted");
      }
      await refresh();
    });
  }
  if (restoring || (user && !ready && busy)) return <Loading />;
  if (!user && !register && route !== "#login" && !route.startsWith("#ticket/"))
    return <Welcome enter={enter} />;
  if (!user)
    return (
      <main className="auth">
        <div className="authTools">
          <button disabled={busy} onClick={() => enter("")}>
            <ArrowLeft size={17} /> Home
          </button>
          <Theme />
        </div>
        <article>
          <section className="hero">
            <strong>
              <CheckCheck /> Ticketly
            </strong>
            <h1>Campus support</h1>
            <p>Report an issue, follow updates and rate the resolution.</p>
          </section>
          <form key={register ? "register" : "login"} onSubmit={submit}>
            <h2>{register ? "Create your account" : "Welcome back"}</h2>
            {register && (
              <label>
                Full name
                <input
                  name="name"
                  autoComplete="name"
                  required
                  maxLength="60"
                  placeholder="Your full name"
                />
              </label>
            )}
            <label>
              Email address
              <input
                name="email"
                autoComplete="username"
                type="email"
                required
                maxLength="150"
                placeholder="you@example.com"
              />
            </label>
            <label>
              Password
              <input
                name="password"
                autoComplete={register ? "new-password" : "current-password"}
                type="password"
                minLength="8"
                required
                placeholder={
                  register ? "At least 8 characters" : "Enter your password"
                }
              />
            </label>
            {error && <div role="alert">{error}</div>}
            <button disabled={busy} className="primary">
              {busy
                ? "Please wait..."
                : register
                  ? "Create account"
                  : "Sign in"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setError("");
                enter(register ? "login" : "register");
              }}
            >
              {register
                ? "Already registered? Sign in"
                : "New here? Create an account"}
            </button>
          </form>
        </article>
      </main>
    );
  return (
    <>
      <header>
        <nav>
          <strong>
            <i>
              <CheckCheck />
            </i>
            Ticket<span>ly</span>
          </strong>
          <Theme />
          <span className="identity">
            {admin ? "Administrator" : user.name}
          </span>
          <button className="profile" onClick={logout}>
            <b>
              {user?.name
                .split(" ")
                .map((w) => w[0])
                .join("")
                .slice(0, 2)}
            </b>
            <LogOut size={17} aria-label="Sign out" /> <span>Sign out</span>
          </button>
        </nav>
      </header>
      <Notice message={toast} dismiss={() => notify("")} />
      <div className="workspace">
        <Sidebar page={page} go={go} admin={admin} count={alerts.length} />
        {!details && (
          <main key={page}>
            {!modal && error && <p role="alert">{error}</p>}
            {page === "Profile" ? (
              <Profile
                user={user}
                busy={busy}
                save={(data, done) =>
                  run(async () => {
                    const result = await api("me", data, "PATCH");
                    sessionStorage.token = result.token;
                    setUser(result.user);
                    done();
                    notify("Profile saved");
                  })
                }
              />
            ) : page === "Analytics" && admin ? (
              <Analytics
                tickets={tickets}
                showLate={() => {
                  go("Ticket queue");
                  setFilter(4);
                }}
              />
            ) : page === "Notifications" ? (
              <article className="panel">
                <h2>Notifications</h2>
                <p>Open a ticket to mark its updates as read.</p>
                {!alerts.length && (
                  <p className="empty">You are all caught up.</p>
                )}
                {alerts.map((t) => (
                  <button
                    className="alertRow"
                    key={t._id}
                    onClick={() => openTicket(t)}
                  >
                    <b>
                      {t.code} &middot; {t.title}
                    </b>
                    {t.events
                      .filter((e) => !e.read && e.admin !== admin)
                      .map((e) => (
                        <span key={e._id}>
                          {stamp(e.at)} &middot; {e.text}
                        </span>
                      ))}
                  </button>
                ))}
              </article>
            ) : (
              <>
                {page === "Overview" ? (
                  <section className="hero">
                    <small>
                      <Sparkles size={15} />{" "}
                      {admin ? "ADMIN CONSOLE" : "SUPPORT DESK"}
                    </small>
                    <h1>
                      {admin
                        ? "Support overview"
                        : "Welcome back, " +
                          (user?.name.split(" ")[0] || "there") +
                          "!"}
                    </h1>
                    <p>
                      {admin
                        ? "Review requests, set priorities and share updates."
                        : "Report an issue and track its progress in one place."}
                    </p>
                    {!admin && (
                      <button disabled={busy} onClick={() => setModal("new")}>
                        <Plus size={18} /> New ticket
                      </button>
                    )}
                  </section>
                ) : (
                  <div className="toolbar">
                    <h2>{page}</h2>
                    {!admin && (
                      <button
                        className="primary"
                        onClick={() => setModal("new")}
                      >
                        + New ticket
                      </button>
                    )}
                  </div>
                )}
                <div className="stats">
                  {statuses.map((s, i) => {
                    const Icon = icons[i];
                    return (
                      <button
                        key={s}
                        className={
                          "tone" + i + (filter === i ? " selected" : "")
                        }
                        onClick={() => setFilter(i)}
                        aria-pressed={filter === i}
                      >
                        <i>
                          <Icon />
                        </i>
                        <div>
                          {s}
                          <strong>
                            {i
                              ? tickets.filter((t) => t.status === s).length
                              : tickets.length}
                          </strong>
                        </div>
                      </button>
                    );
                  })}
                </div>
                {admin && (
                  <button
                    className="overdue"
                    aria-pressed={filter === 4}
                    onClick={() => setFilter(filter === 4 ? 0 : 4)}
                  >
                    {tickets.filter(late).length} overdue{" "}
                    {filter === 4 ? " / Clear filter" : ""}
                  </button>
                )}
                <article>
                  <div className="toolbar">
                    <h2>
                      {page === "Overview"
                        ? admin
                          ? "Ticket queue"
                          : "My tickets"
                        : "Results"}
                    </h2>
                    <label className="search">
                      <Search size={17} />
                      <input
                        type="search"
                        placeholder="Search ID or ticket..."
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                      />
                    </label>
                    <button onClick={() => setRecent(!recent)}>
                      <ArrowUpDown size={15} />
                      {recent ? "Newest" : "Oldest"}
                    </button>
                  </div>
                  <div className="row headings">
                    <span>Ticket</span>
                    <span>Priority</span>
                    <span>Status</span>
                    <span>Due / resolved</span>
                  </div>
                  {shown.map((t) => {
                    const Icon = categoryIcons[t.category] || MessageSquare;
                    return (
                      <button
                        className="row"
                        key={t._id}
                        onClick={() => openTicket(t)}
                      >
                        <div className="subject">
                          <i>
                            <Icon size={19} />
                          </i>
                          <div>
                            {t.title}
                            <small>
                              {unread(t, admin) && (
                                <b className="newMark">New </b>
                              )}
                              {t.code} &middot; {t.category}
                              {admin ? "  -  " + t.name : ""}
                            </small>
                          </div>
                        </div>
                        <span className={t.priority}>{t.priority}</span>
                        <span
                          className={"pill tone" + statuses.indexOf(t.status)}
                        >
                          {t.status}
                        </span>
                        <time className={late(t) ? "late" : ""}>
                          {t.status === "Resolved"
                            ? t.resolvedAt
                              ? stamp(t.resolvedAt)
                              : "Resolved"
                            : (late(t) ? "Overdue - " : "") + stamp(t.dueAt)}
                        </time>
                        <ChevronRight size={17} />
                      </button>
                    );
                  })}
                  {!shown.length && (
                    <p className="empty">
                      {busy
                        ? "Loading…"
                        : tickets.length
                          ? "No matching tickets. Try a different search or status."
                          : "Your tickets will appear here."}
                    </p>
                  )}
                </article>
              </>
            )}{" "}
          </main>
        )}
        {modal && (
          <Surface
            className={details ? "ticketPage" : "compose"}
            ref={(d) => {
              if (d && !details && !d.open) d.showModal();
            }}
            onCancel={(e) => {
              e.preventDefault();
              close();
            }}
          >
            {details ? (
              <button className="back" onClick={leaveTicket}>
                <ArrowLeft size={17} /> Back to {page.toLowerCase()}
              </button>
            ) : (
              <button className="close" aria-label="Close" onClick={close}>
                <X size={19} />
              </button>
            )}
            <form onSubmit={submit} key={modal._id || modal}>
              {details && (
                <b className="newMark">
                  {modal.code} &middot; {modal.name}
                </b>
              )}
              <h2>{details ? modal.title : "New ticket"}</h2>
              {details ? (
                <>
                  <div>
                    <span
                      className={"pill tone" + statuses.indexOf(modal.status)}
                    >
                      {modal.status}
                    </span>{" "}
                    &nbsp;{modal.category} &middot; {modal.priority} priority
                  </div>
                  <div className={late(modal) ? "late" : ""}>
                    {modal.status === "Resolved"
                      ? "Resolved" +
                        (modal.resolvedAt ? " " + stamp(modal.resolvedAt) : "")
                      : (late(modal) ? "Overdue since " : "Due ") +
                        stamp(modal.dueAt)}
                  </div>
                  <p>{modal.description}</p>
                  {modal.attached && image && (
                    <img
                      src={image}
                      alt="Ticket attachment"
                      style={{ maxWidth: "100%" }}
                    />
                  )}
                  {admin ? (
                    <>
                      <label>
                        Status
                        <select name="status" defaultValue={modal.status}>
                          {statuses.slice(1).map((s) => (
                            <option key={s}>{s}</option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Priority
                        <select name="priority" defaultValue={modal.priority}>
                          {["Low", "Medium", "High"].map((s) => (
                            <option key={s}>{s}</option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Reply to {modal.name}
                        <textarea
                          name="note"
                          placeholder="Optional update"
                          maxLength="500"
                        />
                      </label>
                      <button className="primary" disabled={busy}>
                        Save changes
                      </button>
                      {modal.rating && <div>Feedback - {modal.rating}/5</div>}
                    </>
                  ) : (
                    <>
                      {modal.status === "Resolved" && (
                        <div>
                          Rate your experience
                          <div className="stars">
                            {[1, 2, 3, 4, 5].map((r) => (
                              <button
                                key={r}
                                type="button"
                                aria-label={r + " stars"}
                                disabled={busy}
                                onClick={() =>
                                  run(async () => {
                                    await api(
                                      "tickets/" + modal._id + "/feedback",
                                      { rating: r },
                                    );
                                    notify("Rating saved");
                                    setModal({ ...modal, rating: r });
                                    await refresh();
                                  })
                                }
                              >
                                <Star
                                  fill={
                                    modal.rating >= r ? "currentColor" : "none"
                                  }
                                />
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </>
              ) : (
                <>
                  <label>
                    Title
                    <input
                      name="title"
                      placeholder="What went wrong?"
                      required
                      minLength="3"
                      maxLength="100"
                    />
                  </label>
                  <label>
                    Description
                    <textarea
                      name="description"
                      placeholder="Where did it happen? How is it affecting you?"
                      required
                      minLength="8"
                      maxLength="1500"
                      rows="5"
                    />
                  </label>
                  <label>
                    Screenshot (optional, PNG or JPEG up to 1 MB)
                    <input
                      type="file"
                      name="image"
                      accept="image/png,image/jpeg"
                    />
                  </label>
                  <aside>
                    Keyword rules suggest a category and priority. Avoid sharing personal details.
                  </aside>
                  <button className="primary" disabled={busy}>
                    {busy ? "Submitting…" : "Submit ticket"}
                  </button>
                </>
              )}
              {error && <div role="alert">{error}</div>}
            </form>
            {details && (
              <>
                <article className="thread">
                  <h3>Activity &amp; conversation</h3>
                  <div className="history">
                    {!modal.events.some(
                      (e) => e.text === "Ticket submitted",
                    ) && <p>Submitted &middot; {stamp(modal.createdAt)}</p>}
                    {modal.events.map((e) => (
                      <div key={e._id}>
                        <small>
                          {e.admin ? "Support" : modal.name} &middot;{" "}
                          {stamp(e.at)}
                        </small>
                        <p>{e.text}</p>
                      </div>
                    ))}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const form = e.currentTarget;
                      run(async () => {
                        await api("tickets/" + modal._id + "/messages", {
                          text: form.elements.message.value,
                        });
                        form.reset();
                        notify("Message sent");
                        await refresh();
                      });
                    }}
                  >
                    <label>
                      Message
                      <textarea
                        name="message"
                        required
                        maxLength="1000"
                        placeholder="Write a message..."
                      />
                    </label>
                    <button className="primary" disabled={busy}>
                      Send message
                    </button>
                  </form>
                </article>
              </>
            )}
          </Surface>
        )}
      </div>
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
