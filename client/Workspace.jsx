import React, { useState } from "react";
import {
  LayoutDashboard,
  Ticket,
  Bell,
  ChartColumn,
  UserRound,
  Clock3,
  Star,
} from "lucide-react";

export const stamp = (date) =>
  new Date(date).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
export const late = (t) =>
  t.status !== "Resolved" && Date.parse(t.dueAt) < Date.now();
export const unread = (t, admin) =>
  t.events?.some((e) => !e.read && e.admin !== admin);

export function Sidebar({ page, go, admin, count }) {
  const links = [
    ["Overview", LayoutDashboard],
    [admin ? "Ticket queue" : "My tickets", Ticket],
    ["Notifications", Bell],
    ...(admin ? [["Analytics", ChartColumn]] : []),
    ["Profile", UserRound],
  ];
  return (
    <div className="rail">
      {links.map(([label, Icon]) => (
        <button
          key={label}
          aria-current={page === label ? "page" : undefined}
          onClick={() => go(label)}
        >
          <Icon size={18} />
          {label}
          {label === "Notifications" && count > 0 && <b>{count}</b>}
        </button>
      ))}
    </div>
  );
}

export function Profile({ user, save, busy }) {
  const [saved, setSaved] = useState(false);
  return (
    <article className="panel">
      <h2>My profile</h2>
      <p>
        {user.admin ? "Administrator" : "Student"} &middot; {user.email}
      </p>
      <form
        onChange={() => setSaved(false)}
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          setSaved(false);
          save(Object.fromEntries(new FormData(form)), () => {
            form.current.value = "";
            form.password.value = "";
            setSaved(true);
          });
        }}
      >
        <label>
          Display name
          <input name="name" required defaultValue={user.name} maxLength="60" />
        </label>
        <h3>Change password (optional)</h3>
        <label>
          Current password
          <input
            name="current"
            type="password"
            autoComplete="current-password"
          />
        </label>
        <label>
          New password
          <input
            name="password"
            type="password"
            minLength="8"
            autoComplete="new-password"
            placeholder="At least 8 characters"
          />
        </label>
        <button className="primary" disabled={busy}>
          Save profile
        </button>
        {saved && <aside role="status">Profile saved</aside>}
      </form>
    </article>
  );
}

export function Analytics({ tickets, showLate }) {
  const rated = tickets.filter((t) => t.rating);
  const resolved = tickets.filter(
    (t) => t.status === "Resolved" && t.resolvedAt,
  );
  const overdue = tickets.filter(late);
  const average = (list, fn) =>
    list.length
      ? (list.reduce((n, t) => n + fn(t), 0) / list.length).toFixed(1)
      : "-";
  const counts = {};
  tickets.forEach((t) => (counts[t.category] = (counts[t.category] || 0) + 1));
  const colors = [
    "#6946e8",
    "#39b8af",
    "#ffb251",
    "#568bf8",
    "#ed759b",
    "#91a0b8",
  ];
  let angle = 0;
  const slices = Object.values(counts).map((n, i) => {
    const start = angle;
    angle += (n * 360) / tickets.length;
    return colors[i] + " " + start + "deg " + angle + "deg";
  });
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() + i - 6);
    return {
      label: date.toLocaleDateString("en", { weekday: "short" }),
      n: tickets.filter(
        (t) => new Date(t.createdAt).toDateString() === date.toDateString(),
      ).length,
    };
  });
  const max = Math.max(1, ...days.map((d) => d.n));
  return (
    <>
      <h1>Support analytics</h1>
      <div className="metrics">
        <button className="panel" onClick={showLate}>
          <Clock3 size={18} />
          Overdue<strong>{overdue.length}</strong>
        </button>
        <article className="panel">
          Mean resolution time
          <strong>
            {average(
              resolved,
              (t) => (new Date(t.resolvedAt) - new Date(t.createdAt)) / 3600000,
            )}{" "}
            h
          </strong>
          {resolved.length} timed resolutions
        </article>
        <article className="panel">
          Satisfaction
          <strong>
            <Star size={18} />
            &nbsp;{average(rated, (t) => t.rating)} / 5
          </strong>
          {rated.length} ratings
        </article>
      </div>
      <div className="charts">
        <article className="panel">
          <h2>Tickets by category</h2>
          <div className="breakdown">
            <div
              className="ring"
              style={{
                background: slices.length
                  ? "conic-gradient(" + slices.join(",") + ")"
                  : "#edeef6",
              }}
            >
              <strong>{tickets.length}</strong>
            </div>
            <div>
              {Object.entries(counts).map(([key, n], i) => (
                <p key={key}>
                  <span style={{ color: colors[i] }}>&#9679;</span> {key}{" "}
                  <b>{n}</b>
                </p>
              ))}
              {!tickets.length && "No tickets yet"}
            </div>
          </div>
        </article>
        <article className="panel">
          <h2>New tickets &middot; last 7 days</h2>
          <div className="bars">
            {days.map((d) => (
              <div key={d.label}>
                {d.n}
                <div style={{ height: Math.max(2, (d.n / max) * 130) }} />
                {d.label}
              </div>
            ))}
          </div>
        </article>
      </div>
      <p>
        Deadlines from submission &middot; High 24h, Medium 48h, Low 72h.
        Earlier resolutions without a timestamp are excluded from the mean.
      </p>
    </>
  );
}
