import React, { useState } from "react";
import {
  ArrowRight,
  CheckCheck,
  Moon,
  Sun,
  MessagesSquare,
  ClipboardPenLine,
  Route,
  GraduationCap,
  CircleCheck,
  X,
} from "lucide-react";

export function Theme() {
  const [dark, setDark] = useState(
    document.documentElement.dataset.theme === "dark",
  );
  const label = dark ? "Switch to light mode" : "Switch to dark mode";
  function toggle() {
    const theme = dark ? "light" : "dark";
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("ticketly-theme", theme);
    setDark(!dark);
  }
  return (
    <button
      type="button"
      className="theme"
      title={label}
      aria-label={label}
      onClick={toggle}
    >
      {dark ? <Sun size={19} /> : <Moon size={19} />}
    </button>
  );
}
export function Loading() {
  return (
    <main className="loading" role="status" aria-label="Loading workspace">
      <div />
      {[1, 2, 3, 4].map((i) => (
        <div key={i} />
      ))}
      <div />
    </main>
  );
}
export function Notice({ message, dismiss }) {
  return (
    message && (
      <div role="status" className="toast">
        <CircleCheck size={20} />
        {message}
        <button aria-label="Dismiss notification" onClick={dismiss}>
          <X size={16} />
        </button>
      </div>
    )
  );
}

function Campus() {
  return (
    <svg
      aria-hidden="true"
      className="campus"
      viewBox="0 0 1440 300"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <pattern
          id="panes"
          width="32"
          height="39"
          patternUnits="userSpaceOnUse"
        >
          <path fill="#6961ac" d="M4 3h16v24H4z" />
          <path stroke="#a3a0ea" strokeWidth="2" d="M12 3v24M4 12h16" />
        </pattern>
        <g id="tree">
          <path
            fill="#557f89"
            d="M-28 0Q-43-26-20-47Q-17-80 0-81Q21-80 21-48Q49-18 24 0Z"
          />
          <path
            d="M0 23V-52M0-18L-13-31M0-34L12-43"
            stroke="#294969"
            strokeWidth="4"
            strokeLinecap="round"
          />
        </g>
        <g id="hall">
          <path fill="#a8a1f2" d="M0 176h350v120H0z" />
          <path fill="#6252ad" d="M0 176l37-28h265l52 28z" />
          <path fill="url(#panes)" d="M0 191h342v80H0z" />
          <path fill="#ece6ff" d="M-3 173h360v9H-3zM-3 227h355v5H-3z" />
          <path d="M61 285V120h104v165" fill="#d4ceff" />
          <path d="M45 122l68-39 67 39z" fill="#544395" />
          <path d="M91 285v-30a22 22 0 0144 0v30" fill="#453e86" />
          <path fill="url(#panes)" d="M66 153h94v77H66z" />
          <path fill="#f8f4ff" d="M48 123h130v9H48zM57 187h112v6H57z" />
        </g>
      </defs>
      <circle cx="1125" cy="155" r="68" fill="#ffcc86" />
      <path
        d="M0 105Q150 55 347 167T695 200T1002 186T1440 112V300H0"
        fill="#c3bcfa"
      />
      <path d="M0 142Q180 87 458 219T939 225T1440 146V300H0" fill="#a59ce5" />
      <use href="#hall" x="0" />
      <use href="#hall" transform="translate(1440 20) scale(-1 1)" />
      <g transform="translate(256 -12)">
        <path fill="#efeaff" d="M0 295V112h70v183" />
        <path fill="#b6afea" d="M-5 115h80v12H-5zM-5 183h80v9H-5z" />
        <path fill="#473b8c" d="M-9 115L35 47l44 68z" />
        <path stroke="#453579" strokeWidth="3" d="M35 55V15" />
        <path fill="#ff976e" d="M36 16l43 10-43 11z" />
        <circle
          cx="35"
          cy="155"
          r="20"
          stroke="#6b5bb0"
          strokeWidth="5"
          fill="white"
        />
        <path d="M35 142v13l10 4" stroke="#413477" strokeWidth="3" />
        <path fill="url(#panes)" d="M4 201h62v72H4z" />
      </g>
      <path fill="#7469be" d="M0 284Q368 222 565 261T1010 245T1440 284V300H0" />
      {[20, 180, 358, 401, 487, 560, 890, 962, 1066, 1120, 1265, 1388].map(
        (x, i) => (
          <use
            key={x}
            href="#tree"
            transform={
              "translate(" +
              x +
              " " +
              (266 + (i % 3) * 7) +
              ") scale(" +
              (0.65 + (i % 4) * 0.19) +
              ")"
            }
          />
        ),
      )}
      <path
        d="M0 279Q165 251 403 284T825 277T1190 281T1440 269V300H0"
        fill="#473f87"
      />
    </svg>
  );
}

export function Welcome({ enter }) {
  return (
    <div className="welcome">
      <header>
        <nav>
          <strong>
            <i>
              <CheckCheck />
            </i>
            Ticket<span>ly</span>
          </strong>
          <Theme />
          <button onClick={() => enter("login")}>Sign in</button>
          <button className="primary" onClick={() => enter("register")}>
            Create account
          </button>
        </nav>
      </header>
      <section className="sky">
        <Campus />
        <div className="intro">
          <small>
            <GraduationCap size={19} /> Campus help desk
          </small>
          <h1>
            Campus issues,
            <br />
            <em>sorted together.</em>
          </h1>
          <p>
            Report a problem, talk to campus support and follow your ticket from
            the first message to the fix.
          </p>
          <div>
            <button className="primary" onClick={() => enter("register")}>
              Get started <ArrowRight size={18} />
            </button>
            <button onClick={() => enter("login")}>Sign in</button>
          </div>
        </div>
      </section>
      <div className="steps">
        {[
          [
            ClipboardPenLine,
            "Report an issue",
            "Describe what happened and add a screenshot.",
          ],
          [
            Route,
            "Track progress",
            "Use your ticket ID to check status and deadlines.",
          ],
          [
            MessagesSquare,
            "Talk to support",
            "Reply in the same thread and rate the fix.",
          ],
        ].map(([Icon, title, copy]) => (
          <section key={title}>
            <i>
              <Icon />
            </i>
            <div>
              <h2>{title}</h2>
              <p>{copy}</p>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
