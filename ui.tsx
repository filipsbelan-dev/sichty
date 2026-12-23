import React, { useState as state, useEffect as effect } from "react";
import { createRoot } from "react-dom/client";
import { DateTime } from "luxon";
import {
  LayoutDashboard,
  CalendarDays,
  CalendarRange,
  CalendarCheck,
  Users,
  Shuffle,
  CalendarClock,
  TreePalm,
  ArrowRightLeft,
  ChartNoAxesCombined,
  Car,
  Megaphone,
  History,
  Settings,
  ChevronLeft,
  ChevronRight,
  Menu,
  Moon,
  Sun,
  LogOut,
  Download,
  Plus,
  Lock,
  Phone,
  Columns3,
  Table2,
  Bell,
  X,
  Check,
  ArrowRight,
  Delete,
  Clock,
  RefreshCw,
  SlidersHorizontal,
  UserRound,
} from "lucide-react";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-ext-400.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/inter/latin-ext-600.css";
import "@fontsource/inter/latin-700.css";
import "@fontsource/inter/latin-ext-700.css";
import "./ui.css";
import {
  DriverProfile,
  regime,
  weekendOnly,
  SettingsView,
  HistoryDetails,
} from "./settings";
const names = [
  "Prehľad",
  "Mesačný rozpis",
  "Denný rozpis",
  "Moje smeny",
  "Vodiči",
  "Generátor rozpisu",
  "Dostupnosť",
  "Žiadosti o voľno",
  "Výmeny smien",
  "Štatistiky",
  "Vozidlá",
  "Oznamy",
  "História zmien",
  "Nastavenia",
  "Upozornenia",
];
const icons = [
  LayoutDashboard,
  CalendarDays,
  CalendarRange,
  CalendarCheck,
  Users,
  Shuffle,
  CalendarClock,
  TreePalm,
  ArrowRightLeft,
  ChartNoAxesCombined,
  Car,
  Megaphone,
  History,
  Settings,
  Bell,
];
const now = () => DateTime.now().setZone("Europe/Bratislava").setLocale("sk"),
  dt = (d) => DateTime.fromISO(d, { zone: "Europe/Bratislava", locale: "sk" }),
  add = (d, n) => dt(d).plus({ days: n }).toISODate(),
  range = (a, b) => {
    let l = [];
    for (let d = a; d <= b && l.length < 366; d = add(d, 1)) l.push(d);
    return l;
  },
  entries = (o: any): [string, any][] => Object.entries(o || {}),
  values = (o: any): any[] => Object.values(o || {}),
  fmt = (d) => dt(d).toFormat("ccc d. L."),
  round = (x) => Math.round(x * 100) / 100;
const logo = (
  <div className="logo">
    <img width="40" src="/static/icon.svg" />
    <div>
      PAPUČKA <strong>TAXI</strong>
      <small>SPRÁVA SMIEN</small>
    </div>
  </div>
);
let call = async (action: string, x: any = {}) => {
  let r = await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, ...x }),
  });
  let b = await r.json();
  if (!r.ok) throw Object.assign(Error(b.error), { target: b.target });
  return b;
};
function Login({ reload }) {
  let [pin, P] = state(""),
    [extra, E] = state(""),
    [remember, R] = state(false),
    [error, B] = state(""),
    [busy, L] = state(false);
  async function submit(e) {
    e.preventDefault();
    if (busy || pin.length !== 4) return;
    L(true);
    try {
      await call("Login", { pin, extra, remember });
      await reload();
    } catch (e) {
      P("");
      B(e.message);
    } finally {
      L(false);
    }
  }
  return (
    <div className="login">
      <div className="poster">
        {logo}
        <div className="welcome">
          <div className="checks" />
          Dispečing
          <br />
          smien<span>.</span>
          <p>Papučka Taxi &nbsp; / &nbsp; Interný systém</p>
        </div>
        <svg viewBox="0 0 700 340" aria-hidden="true">
          <path
            fill="#edb812"
            d="M0 148L170 49l73 45L404 0l140 88 90-53 66 40v245H0Z"
          />
          <path
            fill="#dba813"
            d="M0 181h67V89h52v94h19v-54h81v66h59v-97h51V60h13V38h5v22h11v38h17v95h47v-82h63v75h85V80h65v111h65v140H0Z"
          />
          <path
            fill="#191a1d"
            d="M0 276h700v64H0zM64 258l6-55 111-22 75-66 181-3 100 66 94 18 14 51-9 13z"
          />
          <path
            fill="#ffcb22"
            d="M201 181l63-54h62v54zm145-54h86l80 54H346zM66 220h575v18H66zM303 109l6-21h62l6 21z"
          />
          <path
            stroke="#18191a"
            strokeWidth="9"
            strokeDasharray="9"
            d="M227 224h240M236 233h240"
          />
          {[166, 540].map((x) => (
            <g key={x}>
              <circle
                cx={x}
                cy="247"
                r="44"
                stroke="#ffcb22"
                strokeWidth="4"
                fill="#191a1d"
              />
              <circle cx={x} cy="247" r="20" fill="#f3f3ef" />
              <circle cx={x} cy="247" r="12" fill="#191a1d" />
            </g>
          ))}
          <path
            stroke="#ffcb22"
            strokeWidth="5"
            strokeDasharray="70 46"
            d="M0 316h700"
          />
        </svg>
      </div>
      <form onSubmit={submit}>
        {logo}
        <div className="badge">
          <Lock />
        </div>
        <h1>Prihlásenie</h1>
        <p>Zadajte svoj 4-ciferný PIN.</p>
        <input
          aria-label="PIN"
          className="pin"
          autoFocus
          autoComplete="off"
          type="password"
          inputMode="numeric"
          placeholder="····"
          value={pin}
          onChange={(e) => P(e.target.value.replace(/\D/g, "").slice(0, 4))}
        />
        <div className="keys">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, "", 0, "×"].map((n) => (
            <button
              type="button"
              disabled={n === ""}
              key={n}
              onClick={() =>
                P(n === "×" ? pin.slice(0, -1) : (pin + n).slice(0, 4))
              }
            >
              {n === "×" ? <Delete /> : n}
            </button>
          ))}
        </div>
        <label className="row">
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => R(e.target.checked)}
          />
          Zapamätať na tomto zariadení
        </label>
        <details>
          <summary>Dodatočné heslo správcu</summary>
          <input
            type="password"
            value={extra}
            onChange={(e) => E(e.target.value)}
          />
        </details>
        {error && <p className="warn">{error}</p>}
        <button disabled={busy || pin.length !== 4} className="gold">
          Prihlásiť sa <ArrowRight />
        </button>
      </form>
    </div>
  );
}
function Form({ initial, fields, save, label = "Uložiť" }) {
  const [v, V] = state(initial);
  return (
    <form
      className="fields"
      onSubmit={(e) => {
        e.preventDefault();
        save(v);
      }}
    >
      {fields
        .filter(Boolean)
        .map(([k, title, type = "text", required = false]) => (
          <label key={k}>
            {title}
            {type === "interval" ? (
              v.state === "Interval" ? (
                <span className="row">
                  {["Od", "Do"].map((l, i) => (
                    <input
                      key={l}
                      required
                      type="time"
                      aria-label={l}
                      value={(v[k] || "06:00-18:00").split("-")[i]}
                      onChange={(e) =>
                        V({
                          ...v,
                          [k]: (v[k] || "06:00-18:00")
                            .split("-")
                            .map((a, j) => (j === i ? e.target.value : a))
                            .join("-"),
                        })
                      }
                    />
                  ))}
                </span>
              ) : (
                <small>Čas vyberiete pri možnosti Interval.</small>
              )
            ) : type === "check" ? (
              <input
                type="checkbox"
                checked={!!v[k]}
                onChange={(e) => V({ ...v, [k]: e.target.checked })}
              />
            ) : Array.isArray(type) ? (
              <select
                value={v[k] ?? ""}
                required={required}
                onChange={(e) => V({ ...v, [k]: e.target.value })}
              >
                {type.map((o) =>
                  Array.isArray(o) ? (
                    <option key={o[0]} value={o[0]}>
                      {o[1]}
                    </option>
                  ) : (
                    <option key={o}>{o}</option>
                  ),
                )}
              </select>
            ) : (
              <input
                required={required}
                type={type}
                min={type === "number" ? 0 : undefined}
                step="any"
                value={v[k] ?? ""}
                onChange={(e) => V({ ...v, [k]: e.target.value })}
              />
            )}
          </label>
        ))}
      <button className="gold">
        <Check />
        {label}
      </button>
    </form>
  );
}
function App() {
  const [s, S] = state<any>(),
    [page, G] = state(1),
    [date, D] = state(now().toISODate()),
    [dark, T] = state(localStorage.theme === "dark"),
    [menu, M] = state(false),
    [table, H] = state(false),
    [filter, F] = state<any>({}),
    [modal, A] = state<any>(),
    [err, E] = state(""),
    [busy, B] = state(""),
    [clock, C] = state(now()),
    [plans, P] = state<any[]>([]),
    [live, L] = state(false),
    [filters, Q] = state(false),
    [tab, setTab] = state(0),
    [focus, focusOn] = state<any>(null),
    [problem, report] = state<any>(null),
    [saved, savedMsg] = state(""),
    [choice, choose] = state<any>(null);
  effect(() => {
    if (saved) {
      const t = setTimeout(() => savedMsg(""), 2500);
      return () => clearTimeout(t);
    }
  }, [saved]);
  async function reload() {
    try {
      S(await call("State"));
    } catch (e) {
      if (e.message === "Prihláste sa") S(null);
      else E(e.message);
    }
  }
  effect(() => {
    reload();
    let i = setInterval(() => C(now()), 10000);
    return () => clearInterval(i);
  }, []);
  effect(() => {
    if (page === 1) {
      const el = document.getElementById("d" + date),
        box = el?.closest(".board,.scroll");
      if (box && el)
        box.scrollLeft +=
          el.getBoundingClientRect().left -
          box.getBoundingClientRect().left -
          (table ? box.querySelector("th")!.clientWidth : 0);
    }
  }, [s, date, page, table]);
  if (s === undefined) return <p>{err || "Načítavam…"}</p>;
  if (!s) return <Login reload={reload} />;
  const { user, drivers, types } = s,
    admin = user === "admin",
    personal = !["reader", "admin"].includes(user),
    me = drivers[user] || {},
    name = (u) => drivers[u]?.name || "Neobsadené",
    cfg = s.settings.main,
    today = clock.toISODate(),
    month = date.slice(0, 7),
    first = month + "-01",
    last = dt(date).endOf("month").toISODate(),
    days = range(first, last),
    week = dt(date).startOf("week").toISODate(),
    src = admin && !live ? s.draft : s.live,
    rows = values(src).sort((a, b) => a.start - b.start),
    monthly = rows.filter((r) => r.d.startsWith(month)),
    opts = entries(drivers).map(([i, v]) => [i, v.name]),
    pending = values(s.requests).filter((x) => x.status === "Čaká");
  function go(p) {
    if (p === 5 && (page === 1 || page === 2)) choose(null);
    if (
      p === 5 &&
      page === 13 &&
      choice?.mode &&
      !["Auto", "Doplniť"].includes(choice.mode) &&
      !values(s.templates).some((t) => t.name === choice.mode)
    )
      choose({ ...choice, mode: "Auto" });
    G(p);
    report(null);
    savedMsg("");
    window.scrollTo(0, 0);
    if (p === 13) setTab(0);
    M(false);
    A(null);
    F({});
    E("");
    L(false);
  }
  function show(title, body) {
    E("");
    A({ title, body });
  }
  async function run(action, x: any = {}, cb?: any, after?: number) {
    report(null);
    savedMsg("");
    E("");
    B(action);
    try {
      const b = await call(action, { ...x, rev: s.rev });
      if (cb) cb(b);
      else {
        A(null);
        P([]);
        await reload();
        if (after !== undefined) go(after);
        if (page === 4 && x.table === "drivers")
          savedMsg("Profil je uložený. Zmeny sa použijú pri plánovaní.");
        if (page === 13)
          savedMsg(
            action === "Potvrdiť časy"
              ? "Víkendové časy sú potvrdené."
              : "Zmeny sú uložené.",
          );
      }
    } catch (e) {
      if (action === "Generovať")
        report({ message: e.message, ...(e.target || { kind: "refresh" }) });
      else E(e.message);
    } finally {
      B("");
    }
  }
  const btn = (label, fn, gold = false) => (
    <button className={gold ? "gold" : ""} onClick={fn}>
      {label}
    </button>
  );
  const form = (title, initial, fields, save, label = "Uložiť") =>
    show(title, <Form {...{ initial, fields, save, label }} />);
  const edit = (title, table, id, v, fields) =>
    form(title, v, fields, (value) => run("Uložiť", { table, id, value }));
  function profile(id = "") {
    show(
      id ? "Profil · " + name(id) : "Nový vodič",
      <DriverProfile
        key={id}
        initial={drivers[id]}
        cars={s.cars}
        types={types}
        today={today}
        save={(value) => run("Uložiť", { table: "drivers", id, value })}
      />,
    );
  }
  const pin = (id) =>
    form(
      "Zmeniť PIN",
      {},
      [
        [
          "pin",
          "Nový PIN" + (drivers[id] ? " (prázdny zruší prístup)" : ""),
          "password",
        ],
      ],
      (v) => run("PIN", { id, ...v }),
    );
  const num = (rs, f) => rs.filter(f).length;
  const stats = entries(drivers)
    .map(([u, v]) => {
      let list = monthly.filter((r) => r.u === u),
        h = round(
          (cfg.split ? rows : list)
            .filter((r) => r.u === u)
            .reduce(
              (a, r) =>
                a +
                Math.max(
                  0,
                  Math.min(r.end, dt(add(last, 1)).toSeconds() / 60) -
                    Math.max(r.start, dt(first).toSeconds() / 60),
                ),
              0,
            ) / 60,
        );
      if (!cfg.split)
        h = round(list.reduce((a, r) => a + r.end - r.start, 0) / 60);
      return {
        u,
        v,
        h,
        fair: !weekendOnly(v) && v.fair && v.status === "Aktívny",
        data: [
          v.name,
          h,
          list.some((r) => r.actual)
            ? round(list.reduce((a, r) => a + Number(r.actual || 0), 0))
            : "—",
          list.length,
          num(list, (r) => ["2", "3+"].includes(r.c)),
          num(list, (r) => r.c === "2"),
          num(list, (r) => r.c === "3+"),
          num(list, (r) => r.c === "4"),
          num(list, (r) => dt(r.d).weekday > 5),
          days.length - list.length,
          num(list, (r) => r.p === "h"),
          num(list, (r) => r.p === "v"),
          v.target ? round(h - v.target) : "—",
        ],
      };
    })
    .sort(
      (a, b) =>
        Number(weekendOnly(a.v)) - Number(weekendOnly(b.v)) ||
        a.v.name.localeCompare(b.v.name, "sk"),
    );
  const fair = stats.filter((t) => t.fair),
    hs = fair.map((t) => t.h),
    gap = hs.length ? round(Math.max(...hs) - Math.min(...hs)) : 0,
    empty = monthly.filter((r) => !r.u);
  const statData = [
    [
      "Vodič",
      "Plán h",
      "Skutočné h",
      "Smeny",
      "Nočné spolu",
      "Smena 2",
      "Smena 3+",
      "24 h",
      "Víkend",
      "Voľno",
      "H",
      "V",
      "Od cieľa",
    ],
    ...stats.map((t) => t.data),
  ];
  function line(r) {
    return [
      fmt(r.d),
      name(r.u),
      ...(s.cars?.[r.car] ? [s.cars[r.car].plate] : []),
      r.c + r.p,
      r.a + " – " + r.b + (r.b <= r.a ? " +1" : ""),
    ].join(" · ");
  }
  function chain(r) {
    run("Reťaz", { id: r.id }, (rows) =>
      show(
        "Reťazová výmena",
        <>
          {rows.map((t) => (
            <p key={t.id}>
              {line(s.draft[t.id])} → {name(t.u)}
            </p>
          ))}
          {btn(
            "Schváliť obe zmeny v návrhu",
            () => run("Potvrdiť reťaz", { id: r.id, rows }),
            true,
          )}
        </>,
      ),
    );
  }
  function subs(r) {
    run("Náhrada", { id: r.id }, (list) =>
      show(
        "Náhradníci · " + fmt(r.d),
        <>
          <p>{line(r)}</p>
          {btn("Skúsiť reťazovú výmenu", () => chain(r))}
          {!list.some((t) => !t.reason) && (
            <p className="warn">
              Bez priamej náhrady. V generátore porovnajte inú šablónu pre {r.d}
              .
            </p>
          )}
          {list.map((t) => (
            <div key={t.u} className="item">
              <b>
                {name(t.u)} · {t.h} → {t.after} h
              </b>
              <p>
                {t.before} → {t.next}
              </p>
              {t.reason || (
                <>
                  <p>
                    Dostupný · odpočinok splnený{" "}
                    {t.fair ? "· poradie podľa hodín" : ""}
                  </p>
                  {btn("Prideliť smenu", () =>
                    run("Smena", { id: r.id, value: { u: t.u, actual: "" } }),
                  )}
                </>
              )}
            </div>
          ))}
        </>,
      ),
    );
  }
  function slot(r) {
    const id = r.id;
    show(
      line(r),
      <>
        {r.lock && <p>Uzamknutá smena</p>}
        <p>
          {drivers[r.u]?.tel}{" "}
          {r.c === "2" && cfg.handover
            ? " · Preberá hlavný telefón po dennej smene"
            : ""}
        </p>
        {admin && !live ? (
          r.lock ? (
            btn("Odomknúť", () => run("Smena", { id, value: { lock: false } }))
          ) : (
            <>
              <div className="row">
                {btn("Nájsť náhradníka", () => subs(r))}
                {r.u &&
                  btn("Presunúť na voľnú pozíciu", () =>
                    form(
                      "Presunúť na voľnú pozíciu",
                      {},
                      [
                        [
                          "to",
                          "Pozícia",
                          [
                            ["", "Vyberte"],
                            ...rows
                              .filter((t) => !t.u && !t.lock)
                              .map((t) => [t.id, line(t)]),
                          ],
                          true,
                        ],
                      ],
                      (value) => run("Presun", { id, value }),
                    ),
                  )}
              </div>
              {r.u && (
                <p>
                  {r.replacedDriver && (
                    <>Pôvodný vodič · {name(r.replacedDriver)}. </>
                  )}
                  Vyber iného vodiča a ulož zmenu. Voľno nemusíš schvaľovať.
                  Ručne zvolené auto zostane pri smene.
                </p>
              )}
              <Form
                initial={{
                  u: r.u,
                  p: r.p,
                  car: r.car || "",
                  actual: r.actual || "",
                  lock: false,
                }}
                fields={[
                  ["u", "Vodič", [["", "Neobsadené"], ...opts]],
                  [
                    "p",
                    "Telefón",
                    [
                      ["", "Bez telefónu"],
                      ["h", "Hlavný"],
                      ["v", "Vedľajší"],
                    ],
                  ],
                  [
                    "car",
                    "Vozidlo",
                    [
                      ["", "Bez vozidla"],
                      ...entries(s.cars)
                        .filter(
                          ([j, v]) => v.status === "Aktívne" || r.car === j,
                        )
                        .map(([j, v]) => [j, v.name + " · " + v.plate]),
                    ],
                  ],
                  ["actual", "Skutočné hodiny", "number"],
                  ["lock", "Uzamknúť", "check"],
                ]}
                save={(value) => run("Smena", { id, value })}
              />
            </>
          )
        ) : (
          personal &&
          !r.lock &&
          (!r.u && me.pick ? (
            btn(
              me.pick === "Priamo" ? "Zapísať sa" : "Požiadať o smenu",
              () => run("Výber", { id }),
              true,
            )
          ) : r.u === user && me.swap ? (
            <Form
              initial={{}}
              fields={[
                [
                  "target",
                  "Navrhovaný náhradník",
                  [["", "Vyberte"], ...opts.filter(([u]) => u !== user)],
                  true,
                ],
              ]}
              save={(value) => run("Výmena", { id, value })}
              label="Požiadať o výmenu"
            />
          ) : null)
        )}
      </>,
    );
  }
  function shift(r, compact = false) {
    return (
      <button
        key={r.id}
        onClick={() => slot(r)}
        className={"shift " + (!r.u ? "vacant" : "")}
        style={{ "--col": types[r.c]?.color } as any}
      >
        <div className="row">
          <b className="code">
            {r.c}
            {r.p}
          </b>
          {!compact && <b>{name(r.u)}</b>}
          {r.lock && <Lock size={12} />}
        </div>
        <small>
          {r.a}–{r.b}
          {r.b <= r.a ? " ⁺¹" : ""}
        </small>
        {r.u && (
          <small>
            {s.cars?.[r.car]?.plate ||
              (admin && entries(s.cars).length ? "Bez auta" : "")}
          </small>
        )}
      </button>
    );
  }
  const matches = (r) =>
    (!filter.u || r.u === filter.u) &&
    (!filter.c || r.c === filter.c) &&
    (!filter.p || r.p === filter.p) &&
    (!filter.status ||
      (filter.status === "Voľné"
        ? !r.u
        : filter.status === "Zamknuté"
          ? r.lock
          : r.u));
  const cars = (rs) => new Set(rs.map((r) => r.car).filter(Boolean)).size;
  const header = (d) => (
    <div className={"date " + (d === today ? "today" : "")}>
      <b>{fmt(d)}</b>
      <small>
        <Users size={13} />
        {num(rows, (r) => r.d === d && r.u)} <Car size={14} />
        {cars(rows.filter((r) => r.d === d))}
      </small>
    </div>
  );
  function schedule(ds) {
    return table && page === 1 ? (
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>Vodič</th>
              {ds.map((d) => (
                <th key={d} id={"d" + d}>
                  {header(d)}
                </th>
              ))}
              <th>Hodiny</th>
              <th>Smeny</th>
            </tr>
          </thead>
          <tbody>
            {[...stats, { u: "", h: "", data: [] }]
              .filter((t) => !filter.u || t.u === filter.u)
              .map((t) => (
                <tr key={t.u}>
                  <th>{name(t.u)}</th>
                  {ds.map((d) => (
                    <td key={d} className={dt(d).weekday >= 6 ? "weekend" : ""}>
                      {rows
                        .filter((r) => r.d === d && r.u === t.u && matches(r))
                        .map((r) => shift(r, true))
                        .reduce(
                          (a, b) => (
                            <>
                              {a}
                              {b}
                            </>
                          ),
                          null,
                        ) || "·"}
                    </td>
                  ))}
                  <td>{t.h}</td>
                  <td>{t.data[3]}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    ) : (
      <div className={"board " + (ds.length === 1 ? "single" : "")}>
        {ds.map((d) => (
          <section
            id={"d" + d}
            key={d}
            className={dt(d).weekday > 5 ? "weekend" : ""}
          >
            {header(d)}
            {rows.filter((r) => r.d === d && matches(r)).map((r) => shift(r))}
            {!rows.some((r) => r.d === d && matches(r)) && <p>Bez smien</p>}
          </section>
        ))}
      </div>
    );
  }
  const metrics = (o) => (
    <div className="metrics">
      {entries(o).map(([k, v]) => (
        <div key={k}>
          <small>{k}</small>
          <b>{v}</b>
        </div>
      ))}
    </div>
  );
  const todayRows = rows.filter(
      (r) =>
        r.d === today ||
        (r.start <= clock.toSeconds() / 60 && r.end > clock.toSeconds() / 60),
    ),
    active = todayRows.filter(
      (r) =>
        r.u &&
        r.start <= clock.toSeconds() / 60 &&
        r.end > clock.toSeconds() / 60,
    );
  const list = (rs) => (
    <div className="panel">
      {rs.length ? (
        rs.map((r) => (
          <div key={r.id} className="item row">
            {shift(r)}
            <span>
              {fmt(r.d)}
              <small>
                {drivers[r.u]?.tel}{" "}
                {r.c === "2" && cfg.handover
                  ? "Hlavný telefón · " +
                    (rows.find((t) => t.d === r.d && t.p === "h")?.b ||
                      "čas neurčený")
                  : ""}
              </small>
            </span>
            {page === 0 && (
              <b>
                {!r.u
                  ? "Voľné"
                  : active.includes(r)
                    ? "V práci"
                    : r.start > clock.toSeconds() / 60
                      ? "Nastúpi"
                      : "Ukončená"}
              </b>
            )}
          </div>
        ))
      ) : (
        <p>Žiadne smeny</p>
      )}
    </div>
  );
  const problems = days.flatMap((d) => {
    let rs = monthly.filter((r) => r.d === d);
    if (!rs.length) return [fmt(d) + " · bez rozpisu"];
    let issues = rs
      .filter((r) => !r.u)
      .map(
        (r) =>
          line(r) + " · chýba vhodný voľný vodič alebo treba doplniť pozíciu",
      );
    for (let p of ["h", "v"])
      if (cfg[p] && !rs.some((r) => r.p === p))
        issues.push(
          fmt(d) +
            (p === "h"
              ? " · chýba hlavný telefón"
              : " · chýba vedľajší telefón"),
        );
    if (rs.some((r) => r.c === "4"))
      issues.push(
        fmt(d) +
          " · 24 h od " +
          rs.find((r) => r.c === "4").a +
          " · skontrolujte pokrytie pri odovzdaní",
      );
    let h = rs.find((r) => r.p === "h"),
      n = rs.find((r) => r.c === "2");
    if (cfg.handover && h && n && (n.start > h.end || n.end <= h.end || !n.u))
      issues.push(fmt(d) + " · chýba nadväzujúce odovzdanie " + h.b);
    for (let r of rs.filter((r) => r.p && cfg[r.p])) {
      let [a, b] = cfg[r.p].split("-");
      if (
        r.a > a ||
        r.end < dt((b <= a ? add(d, 1) : d) + "T" + b).toSeconds() / 60
      )
        issues.push(
          fmt(d) +
            (r.p === "h"
              ? " · hlavný telefón nie je pridelený na celý potrebný čas"
              : " · vedľajší telefón nie je pridelený na celý potrebný čas"),
        );
    }
    return issues;
  });
  const diff = [
    ...new Set([...Object.keys(s.draft || {}), ...Object.keys(s.live)]),
  ].filter(
    (k) =>
      k.startsWith(month) &&
      JSON.stringify(s.draft?.[k]) !== JSON.stringify(s.live[k]),
  );
  const review = () =>
    show(
      "Kontrola pred publikovaním",
      <>
        <p>
          {month} · rozdiel {gap} h ·{" "}
          {values(s.avail).filter((v) => v.d.startsWith(month) && !v.ok).length}{" "}
          nepotvrdených dostupností
        </p>
        <p>Server pred zápisom ešte overí povinné pravidlá.</p>
        {btn(
          "Schváliť a publikovať",
          () => run("Publikovať", { id: month }),
          true,
        )}
        {problems.map((t, i) => (
          <p key={i} className="warn">
            {t}
          </p>
        ))}
        <h3>Zmeny ({diff.length})</h3>
        {diff.map((k) => (
          <p key={k}>
            {s.live[k] ? line(s.live[k]) : "—"} →{" "}
            {s.draft[k] ? line(s.draft[k]) : "—"}
          </p>
        ))}
      </>,
    );
  const exportRows = monthly.filter(
    (r) => matches(r) && (page !== 3 || r.u === user),
  );
  const monthLabel = dt(first).toFormat("LLLL yyyy");
  const matrixTitle =
    "PAPUČKA TAXI   /   " +
    monthLabel.toUpperCase() +
    "   ·   " +
    (admin && !live ? "NÁVRH" : "PUBLIKOVANÝ ROZPIS");
  const matrix = [
    [
      "Vodič",
      ...days.map((d) => dt(d).toFormat("ccc") + "\n" + Number(d.slice(-2))),
      "Hodiny",
      "Smeny",
    ],
  ];
  const selectedDriver = page === 3 ? user : filter.u;
  const restricted = filter.p || filter.c || filter.status;
  const roster = stats.filter(
    ({ u, v }) =>
      (!selectedDriver || selectedDriver === u) &&
      (v.status !== "Archivovaný" || exportRows.some((r) => r.u === u)) &&
      (!restricted || exportRows.some((r) => r.u === u)),
  );
  for (const t of [
    ...roster,
    ...(exportRows.some((r) => !r.u)
      ? [{ u: "", v: { name: "Neobsadené" }, h: "" }]
      : []),
  ]) {
    let list = exportRows.filter((r) => r.u === t.u);
    const total = !t.u
      ? ""
      : restricted
        ? round(
            list.reduce(
              (n, r) =>
                n +
                (cfg.split
                  ? Math.min(r.end, dt(add(last, 1)).toSeconds() / 60)
                  : r.end) -
                r.start,
              0,
            ) / 60,
          )
        : t.h;
    matrix.push([
      t.v.name,
      ...days.map(
        (d) =>
          list
            .filter((r) => r.d === d)
            .map((r) => r.c + r.p)
            .join(" / ") || "·",
      ),
      total,
      list.length,
    ] as any);
  }
  const shiftLegend = [
    ...new Set(
      exportRows.map(
        (r) => r.c + "  " + r.a + "–" + r.b + (r.b <= r.a ? " +1" : ""),
      ),
    ),
  ];
  const footer =
    "h = hlavný telefón     ·     v = vedľajší telefón     ·     +1 = nasledujúci deň     ·     bodka = bez smeny vo výbere";
  async function excel() {
    const { Workbook } = await import("exceljs");
    let wb = new Workbook();
    const sheet = wb.addWorksheet("Mesačný rozpis", {
      pageSetup: {
        orientation: "landscape",
        paperSize: 9,
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 1,
        horizontalCentered: true,
      },
    });
    const lastColumn = matrix[0].length;
    const fill = (argb) => ({
      type: "pattern" as const,
      pattern: "solid" as const,
      fgColor: { argb: "FF" + argb },
    });
    sheet.mergeCells(1, 1, 1, lastColumn);
    sheet.getCell("A1").value = matrixTitle;
    sheet.getCell("A1").fill = fill("20242C");
    sheet.getCell("A1").font = {
      size: 16,
      bold: true,
      color: { argb: "FFFFCD26" },
    };
    sheet.getCell("A1").alignment = { vertical: "middle", indent: 1 };
    sheet.getRow(1).height = 36;
    sheet.addRows(matrix);
    sheet.views = [
      { state: "frozen", xSplit: 1, ySplit: 2, showGridLines: false },
    ];
    for (let i = 1; i <= lastColumn; i++)
      sheet.getColumn(i).width = i === 1 ? 22 : i > days.length + 1 ? 11 : 6.5;
    matrix.forEach((row, i) => {
      const r = sheet.getRow(i + 2);
      r.height = i === 0 ? 36 : 28;
      r.eachCell((cell, j) => {
        const weekend =
          j > 1 && j <= days.length + 1 && dt(days[j - 2]).weekday >= 6;
        const total = j > days.length + 1;
        const shift = exportRows.find((t) => t.c + t.p === cell.value);
        const color = shift ? types[shift.c]?.color?.slice(1) : null;
        cell.fill = fill(
          !i
            ? weekend
              ? "E5AA00"
              : "FFCF36"
            : total
              ? "FFF3C7"
              : weekend
                ? "FFF7DF"
                : i % 2
                  ? "F1F4F7"
                  : "FFFFFF",
        );
        cell.font = {
          name: "Calibri",
          size: 11,
          bold: !i || j === 1 || total || !!shift,
          color: {
            argb: "FF" + (cell.value === "·" ? "ABB2BE" : color || "20242C"),
          },
        };
        cell.alignment = {
          horizontal: j === 1 ? "left" : "center",
          vertical: "middle",
          wrapText: true,
          indent: j === 1 ? 1 : 0,
        };
        cell.border = {
          bottom: { style: "thin", color: { argb: "FFDFE4E9" } },
        };
      });
    });
    for (const text of [footer, ...shiftLegend]) {
      let r = sheet.addRow([text]);
      sheet.mergeCells(r.number, 1, r.number, lastColumn);
      r.height = 17;
      r.getCell(1).font = { size: 10, bold: text === footer };
    }
    for (let [title, data] of [
      [
        "Rozpis",
        [
          [
            "Dátum",
            "Vodič",
            "Smena",
            "Začiatok",
            "Koniec",
            "Telefón",
            "Auto",
            "EČV",
          ],
          ...exportRows.map((r) => [
            r.d,
            name(r.u),
            r.c,
            r.a,
            r.b + (r.b <= r.a ? " +1" : ""),
            r.p,
            s.cars?.[r.car]?.name || "",
            s.cars?.[r.car]?.plate || "",
          ]),
        ],
      ],
      ...(admin ? [["Štatistiky", statData]] : []),
    ] as any) {
      let sheet = wb.addWorksheet(title);
      sheet.addRows(data);
      sheet.views = [{ state: "frozen", ySplit: 1 }];
      sheet.columns.forEach((c, i) => (c.width = i === 6 ? 28 : 19));
      sheet.getRow(1).eachCell((c) => {
        c.font = { bold: true };
        c.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFFFCD26" },
        };
      });
    }
    download(
      URL.createObjectURL(new Blob([await wb.xlsx.writeBuffer()])),
      "xlsx",
    );
  }
  function download(url, ext) {
    let a = document.createElement("a");
    a.href = url;
    a.download = "Papucka-" + date + "." + ext;
    a.click();
    URL.revokeObjectURL(url);
  }
  function png() {
    let canvas = document.createElement("canvas"),
      ctx = canvas.getContext("2d")!,
      ds = range(week, add(week, 6));
    canvas.width = 1960;
    canvas.height =
      170 +
      Math.max(2, ...ds.map((d) => rows.filter((r) => r.d === d).length)) * 98;
    ctx.fillStyle = "#f6f7fa";
    ctx.fillRect(0, 0, 1960, canvas.height);
    ctx.fillStyle = "#202025";
    ctx.font = "bold 34px Inter";
    ctx.fillText("PAPUČKA TAXI   /   " + week + " – " + ds[6], 24, 55);
    ds.forEach((d, i) => {
      let x = i * 280 + 10;
      ctx.fillStyle = "#ffcb22";
      ctx.fillRect(x, 80, 265, 50);
      ctx.fillStyle = "#191919";
      ctx.font = "bold 23px Inter";
      ctx.fillText(fmt(d), x + 14, 113);
      rows
        .filter((r) => r.d === d && matches(r) && (page !== 3 || r.u === user))
        .forEach((r, j) => {
          let y = 140 + j * 98;
          ctx.fillStyle = "white";
          ctx.fillRect(x, y, 265, 90);
          ctx.fillStyle = "#111";
          ctx.font = "bold 22px Inter";
          ctx.fillText(r.c + r.p + "   " + name(r.u), x + 14, y + 35, 240);
          ctx.font = "20px Inter";
          ctx.fillText(r.a + " – " + r.b, x + 14, y + 68);
        });
    });
    download(canvas.toDataURL(), "png");
  }
  const exports = () =>
    show(
      "Exportovať rozpis",
      <div className="stack">
        <p>
          {month} · {selectedDriver ? name(selectedDriver) : "Všetci vodiči"} ·
          použijú sa filtre rozpisu
        </p>
        {btn("Excel · mesačná tabuľka", excel)}
        {btn("PNG · týždeň od " + week, png)}
        {btn("Tlačiť / uložiť PDF", () => {
          A(null);
          setTimeout(() => window.print(), 100);
        })}
      </div>,
    );
  const controls = (
    <div className="toolbar">
      <div className="row">
        {btn(<ChevronLeft />, () =>
          D(
            page === 1 || page === 9
              ? dt(date).minus({ months: 1 }).startOf("month").toISODate()
              : add(date, page === 6 ? -7 : -1),
          ),
        )}
        <b className="month">{dt(date).toFormat("LLLL yyyy")}</b>
        {btn(<ChevronRight />, () =>
          D(
            page === 1 || page === 9
              ? dt(date).plus({ months: 1 }).startOf("month").toISODate()
              : add(date, page === 6 ? 7 : 1),
          ),
        )}
        {btn("Dnes", () => D(today))}
      </div>
      <input
        aria-label="Dátum"
        type="date"
        value={date}
        onChange={(e) => e.target.value && D(e.target.value)}
      />
      {page === 1 && (
        <>
          <div className="switch">
            <button className={!table ? "on" : ""} onClick={() => H(false)}>
              <Columns3 />
              Dni
            </button>
            <button className={table ? "on" : ""} onClick={() => H(true)}>
              <Table2 />
              Tabuľka
            </button>
          </div>
          {btn(
            <>
              <SlidersHorizontal />
              Filtre
            </>,
            () => Q(!filters),
          )}
        </>
      )}
    </div>
  );
  function requests(kinds) {
    return entries(s.requests)
      .filter(([i, r]) => kinds.includes(r.kind))
      .map(([i, r]) => (
        <div key={i} className="item">
          <b>
            {name(r.u)} · {r.kind} · {r.status}
          </b>
          <p>
            {r.row
              ? line(r.row) + " → " + name(r.target)
              : r.d + " – " + r.to + " · " + r.reason}
          </p>
          {admin && r.status === "Čaká" && (
            <div className="row">
              {["Schváliť", "Zamietnuť"].map((a) => (
                <button key={a} onClick={() => run(a, { id: i })}>
                  {a}
                </button>
              ))}
            </div>
          )}
        </div>
      ));
  }
  function remove(table, id) {
    return btn(
      "Odstrániť",
      () => confirm("Odstrániť záznam?") && run("Odstrániť", { table, id }),
    );
  }
  function available(u, d) {
    const v = s.avail[u + d] || { state: "Neznáma", d, time: "06:00-18:00" };
    form(
      name(u) + " · " + fmt(d),
      { ...v, time: v.time || "06:00-18:00" },
      [
        ["state", "Dostupnosť", ["Áno", "Nie", "Neznáma", "Smeny", "Interval"]],
        ["codes", "Kódy pre možnosť Smeny (medzera)"],
        ["time", "Dostupnosť", "interval"],
      ],
      (value) => run("Dostupnosť", { u, value }),
      admin ? "Uložiť a potvrdiť" : "Odoslať",
    );
  }
  function fix(t) {
    if (t.d) D(t.d);
    if (t.kind === "retry") {
      document.getElementById("generatePlan")?.click();
      return;
    }
    if (t.kind === "range") {
      report(null);
      document.getElementById("genFrom")?.focus();
      return;
    }
    if (t.kind === "refresh") {
      report(null);
      reload();
      return;
    }
    if (t.kind === "cars") return go(10);
    if (t.kind === "drivers") {
      go(4);
      return;
    }
    if (t.kind === "driver") {
      go(4);
      profile(t.id);
      return;
    }
    if (t.kind === "slot") {
      go(2);
      slot(s.draft[t.id]);
      return;
    }
    if (t.kind === "day") {
      go(2);
      return;
    }
    if (t.kind === "month" || t.kind === "period") {
      go(1);
      if (t.kind === "period")
        form(
          "Otvoriť mesiac " + t.d.slice(0, 7),
          { status: "Rozpracovaný" },
          [["status", "Zmeniť stav", ["Rozpracovaný"]]],
          (value) => run("Stav", { id: t.d.slice(0, 7), value }),
        );
      return;
    }
    go(13);
    setTab(
      t.kind === "template" || t.kind === "operation"
        ? 1
        : t.kind === "phone"
          ? 2
          : 0,
    );
    focusOn(t);
  }
  function issue(t, heading = "Čo bráni vytvoreniu rozpisu?") {
    return (
      <div className="guide" role="alert">
        <CalendarClock />
        <div>
          <b>{heading}</b>
          <small>{t.message}</small>
        </div>
        <button onClick={() => fix(t)}>
          {
            {
              cars: "Otvoriť vozidlá",
              drivers: "Skontrolovať oprávnenia vodičov",
              wizard: "Potvrdiť víkendové časy",
              type: "Upraviť smenu " + t.id,
              template: t.id ? "Upraviť šablónu" : "Pridať šablónu",
              phone: "Nastaviť telefóny",
              operation: "Skontrolovať pravidlá prevádzky",
              period: "Upraviť stav mesiaca",
              slot: "Otvoriť smenu",
              day: "Otvoriť denný rozpis",
              retry: "Skúsiť znova",
              range: "Upraviť obdobie",
              driver: "Upraviť profil · " + name(t.id),
              month: "Otvoriť mesačný rozpis",
              refresh: "Obnoviť údaje",
            }[t.kind]
          }
          <ArrowRight />
        </button>
      </div>
    );
  }
  const car = (i = "", v = { status: "Aktívne" }) =>
    edit("Vozidlo", "cars", i, v, [
      ["name", "Názov", "text", true],
      ["plate", "EČV", "text", true],
      ["shortest", "Len najkratšia smena dňa", "check"],
      ["skipSunday", "V nedeľu neprideľovať automaticky", "check"],
      ["status", "Stav", ["Aktívne", "Odstavené", "Servis"]],
    ]);
  function render() {
    switch (page) {
      case 0:
        return (
          <>
            {admin && pending.length > 0 && (
              <div className="panel">
                <h3>Čakajúce požiadavky</h3>
                {pending.map((r, j) => (
                  <button
                    key={j}
                    onClick={() => go(r.kind === "Voľno" ? 7 : 8)}
                  >
                    {r.kind} · {name(r.u)} · {fmt(r.d)}
                  </button>
                ))}
              </div>
            )}
            {metrics({
              "V práci podľa plánu": active.length,
              "Vozidlá teraz / dnes": cars(active) + " / " + cars(todayRows),
              "Neobsadené dnes": num(todayRows, (r) => !r.u),
              ...(admin ? { "Čaká na schválenie": pending.length } : {}),
            })}
            <h3>
              {fmt(today)} · {clock.toFormat("HH:mm")}
            </h3>
            {list(todayRows)}
            <h3>Najbližšie nástupy</h3>
            {list(
              rows.filter((r) => r.start > clock.toSeconds() / 60).slice(0, 8),
            )}
          </>
        );
      case 1:
      case 2:
        return (
          <>
            {controls}
            {admin &&
              !live &&
              page === 1 &&
              monthly.length > 0 &&
              entries(s.cars).length > 0 && (
                <div className="toolbar">
                  {btn("Prideliť autá", () =>
                    run("Prideliť autá", { id: month }),
                  )}
                  <small>
                    Platí pre celý mesiac. Ručne zvolené autá zostanú. Bez auta
                    · {monthly.filter((r) => r.u && !r.car).length}
                  </small>
                </div>
              )}
            {admin && !live && s.draftWarnings?.[month] && (
              <div className="guide">
                <CalendarClock />
                <div>
                  <b>Návrh nezodpovedá aktuálnym pravidlám</b>
                  <small>{s.draftWarnings[month]}</small>
                </div>
                <button onClick={() => go(5)}>
                  Prepočítať mesiac
                  <ArrowRight />
                </button>
              </div>
            )}
            {page === 2 &&
              admin &&
              !rows.some((r) => r.d === date) &&
              btn(
                "Pripraviť voľné pozície",
                () =>
                  form(
                    "Šablóna pre " + fmt(date),
                    {},
                    [
                      [
                        "id",
                        "Denná kombinácia",
                        [
                          ["", "Vyberte"],
                          ...entries(s.templates)
                            .filter(([i, t]) =>
                              t.date
                                ? t.date === date
                                : t.days.includes(String(dt(date).weekday)),
                            )
                            .map(([i, t]) => [
                              i,
                              t.name +
                                " · počet vodičov " +
                                t.codes.split(" ").length,
                            ]),
                        ],
                        true,
                      ],
                    ],
                    (v) => run("Šablóna", { id: v.id, d: date }),
                  ),
                true,
              )}
            {page === 1 && filters && (
              <div className="row panel">
                {[
                  ["u", "Všetci vodiči", opts],
                  ["c", "Všetky smeny", Object.keys(types).map((c) => [c, c])],
                  [
                    "p",
                    "Telefóny",
                    [
                      ["h", "Hlavný"],
                      ["v", "Vedľajší"],
                    ],
                  ],
                  [
                    "status",
                    "Stav",
                    ["Voľné", "Obsadené", "Zamknuté"].map((x) => [x, x]),
                  ],
                ].map(([k, t, l]: any) => (
                  <select
                    key={k}
                    value={filter[k] || ""}
                    onChange={(e) => F({ ...filter, [k]: e.target.value })}
                  >
                    <option value="">{t}</option>
                    {l.map(([i, v]) => (
                      <option key={i} value={i}>
                        {v}
                      </option>
                    ))}
                  </select>
                ))}
                {btn("Zrušiť filtre", () => F({}))}
              </div>
            )}
            <div className="legend row">
              {admin && (
                <button onClick={() => L(!live)}>
                  {live ? "Publikovaný" : "Návrh"} <ArrowRightLeft />
                </button>
              )}
              {admin &&
                !live &&
                btn(s.periods[month]?.status || "Rozpracovaný", () =>
                  form(
                    "Stav návrhu " + month,
                    { status: "Rozpracovaný" },
                    [
                      [
                        "status",
                        "Zmeniť stav (Rozpracovaný odomkne mesiac)",
                        [
                          "Rozpracovaný",
                          "Čakajúci na kontrolu",
                          "Uzamknutý",
                          "Archivovaný",
                        ],
                      ],
                    ],
                    (value) => run("Stav", { id: month, value }),
                  ),
                )}
              <span>
                <b>h</b> Hlavný telefón
              </span>
              <span>
                <b>v</b> Vedľajší telefón
              </span>
              <span>⁺¹ Nasledujúci deň</span>
              {admin && !live && (
                <span>
                  {empty.length} neobsadených · {diff.length} zmien
                </span>
              )}
            </div>
            {!monthly.length && page === 1 ? (
              <div className="blank">
                <CalendarRange size={38} />
                <h3>
                  {admin && !live
                    ? "Mesiac zatiaľ nemá rozpis"
                    : "Rozpis ešte nebol publikovaný"}
                </h3>
                {admin && !live && btn("Otvoriť generátor", () => go(5), true)}
              </div>
            ) : (
              schedule(page === 1 ? days : [date])
            )}
          </>
        );
      case 3:
        return (
          <>
            {controls}
            <h3>{stats.find((t) => t.u === user)?.h} plánovaných hodín</h3>
            {list(monthly.filter((r) => r.u === user))}
            {me.pick && (
              <>
                <h3>Voľné pozície</h3>
                {list(empty.filter((r) => !r.lock))}
              </>
            )}
            {requests(["Výber"])}
          </>
        );
      case 4:
        return (
          <>
            {admin &&
              btn(
                <>
                  <Plus />
                  Pridať vodiča
                </>,
                () => profile(),
                true,
              )}
            <div className="sheet driverList">
              {stats.map(({ u, v }) => (
                <div className="driverRow" key={u}>
                  <b className="avatar" style={{ background: v.color }}>
                    {v.name.slice(0, 1)}
                  </b>
                  <div className="identity">
                    <b>{v.name}</b>
                    <small>
                      {v.tel} {admin && v.status !== "Aktívny" ? v.status : ""}
                    </small>
                  </div>
                  {admin && (
                    <>
                      <div className="regime">
                        {regime(v)}
                        <small>
                          {[
                            v.h && "Hlavný telefón",
                            v.v && "Vedľajší telefón",
                            v.long && "24 h",
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </small>
                      </div>
                      <div className="row">
                        {btn("Upraviť profil", () => profile(u))}
                        {btn("PIN", () => pin(u))}
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          </>
        );
      case 5: {
        const v = choice || {
          from: first,
          to: last,
          mode: "Auto",
          only: "",
          selected: [],
        };
        const change = (patch) => {
          choose({ ...v, ...patch });
          report(null);
        };
        const dates = v.from && v.to ? range(v.from, v.to) : [];
        return (
          <>
            {!cfg.confirmed
              ? issue({
                  kind: "wizard",
                  message:
                    "Pred výpočtom potvrďte, kedy sa smena 3 v piatok a sobotu začína a končí.",
                })
              : problem && issue(problem)}
            <form
              className="prefs sheet"
              onSubmit={(e) => {
                e.preventDefault();
                if (!dates.length || v.from.slice(0, 7) !== v.to.slice(0, 7)) {
                  report({
                    kind: "range",
                    message: !dates.length
                      ? "Koniec obdobia musí byť v deň začiatku alebo neskôr."
                      : "Vyberte obdobie v jednom mesiaci.",
                  });
                  return;
                }
                if (!cfg.confirmed) {
                  fix({ kind: "wizard" });
                  return;
                }
                run(
                  "Generovať",
                  {
                    mode: v.mode,
                    only: v.only,
                    dates: v.selected.length
                      ? dates.filter((d) => v.selected.includes(d))
                      : dates,
                  },
                  (b) => P([...plans, b]),
                );
              }}
            >
              <h3>Obdobie rozpisu</h3>
              <div className="inputPair">
                <label>
                  Od
                  <input
                    id="genFrom"
                    type="date"
                    required
                    value={v.from}
                    onChange={(e) =>
                      change({ from: e.target.value, selected: [] })
                    }
                  />
                </label>
                <label>
                  Do
                  <input
                    type="date"
                    required
                    value={v.to}
                    onChange={(e) =>
                      change({ to: e.target.value, selected: [] })
                    }
                  />
                </label>
              </div>
              {dates.length > 1 && dates.length <= 31 && (
                <details>
                  <summary>
                    {v.selected.length
                      ? "Počet vybraných dní · " + v.selected.length
                      : "Vybrať iba niektoré dni"}
                  </summary>
                  <div className="dayPick">
                    {dates.map((d) => (
                      <button
                        type="button"
                        aria-pressed={v.selected.includes(d)}
                        key={d}
                        onClick={() =>
                          change({
                            selected: v.selected.includes(d)
                              ? v.selected.filter((k) => k !== d)
                              : [...v.selected, d],
                          })
                        }
                      >
                        {fmt(d)}
                      </button>
                    ))}
                  </div>
                </details>
              )}
              <div className="inputPair">
                <label>
                  Spôsob plánovania
                  <select
                    value={v.mode}
                    onChange={(e) => change({ mode: e.target.value })}
                  >
                    <option value="Auto">
                      Vybrať vhodnú šablónu automaticky
                    </option>
                    <option value="Doplniť">Doplniť iba voľné pozície</option>
                    {[...new Set(values(s.templates).map((t) => t.name))].map(
                      (n) => (
                        <option key={n} value={n}>
                          {n === "24 h" ? "S 24-hodinovou smenou" : n}
                        </option>
                      ),
                    )}
                  </select>
                </label>
                <label>
                  Vodiči
                  <select
                    value={v.only}
                    onChange={(e) => change({ only: e.target.value })}
                  >
                    <option value="">Všetci vodiči</option>
                    {opts.map(([u, n]) => (
                      <option key={u} value={u}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <p>
                {v.only
                  ? "Vybraného vodiča doplníme do voľných pozícií existujúceho rozpisu."
                  : "Vytvorí sa návrh na kontrolu. Publikované smeny sa nezmenia."}
              </p>
              <button
                id="generatePlan"
                className="gold"
                disabled={!cfg.confirmed}
              >
                <Shuffle />
                {plans.length ? "Vytvoriť ďalší návrh" : "Vytvoriť návrh"}
              </button>
            </form>
            {plans.map((p, j) => (
              <div className="panel" key={p.id}>
                <h3>
                  Alternatíva {j + 1} · {p.seconds} s
                </h3>
                <p>
                  {p.rows.length} pozícií · {p.empty} voľných · rozdiel {p.gap}{" "}
                  h
                </p>
                {p.suggestions?.map((t, i) => (
                  <React.Fragment key={i}>
                    {issue(
                      t,
                      t.kind === "cars"
                        ? "Chýba vozidlo"
                        : t.kind === "driver"
                          ? "Vodič bez smeny"
                          : "Nepridelený telefón",
                    )}
                  </React.Fragment>
                ))}
                {p.empty > 0 && (
                  <div className="guide">
                    <Users />
                    <div>
                      <b>Niektoré pozície ostali voľné</b>
                      <small>
                        {line(p.rows.find((r) => !r.u))} ·{" "}
                        {p.issues[p.rows.find((r) => !r.u).id]}
                      </small>
                    </div>
                    <button onClick={() => go(4)}>Skontrolovať vodičov</button>
                  </div>
                )}
                <details open>
                  <summary>Smeny podľa vodičov</summary>
                  <p>
                    Za vybrané obdobie. Nočné spolu zahŕňajú smeny 2 a 3+.
                    Dvadsaťštvorky sú osobitne.
                  </p>
                  <div className="scroll">
                    <table>
                      <thead>
                        <tr>
                          {[
                            "Vodič",
                            "Smeny",
                            "2",
                            "3+",
                            "Nočné spolu",
                            "24 h",
                            "Hodiny",
                          ].map((header) => (
                            <th key={header}>{header}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {stats
                          .filter((t) => t.v.status === "Aktívny")
                          .map(({ u, v }) => {
                            const list = p.rows.filter((r) => r.u === u);
                            const count = (c) =>
                              list.filter((r) => r.c === c).length;
                            return (
                              <tr key={u}>
                                <th>{v.name}</th>
                                <td>
                                  {list.length || (
                                    <strong className="warn">Bez smeny</strong>
                                  )}
                                </td>
                                <td>{count("2")}</td>
                                <td>{count("3+")}</td>
                                <td>{count("2") + count("3+")}</td>
                                <td>{count("4")}</td>
                                <td>
                                  {round(
                                    list.reduce(
                                      (sum, r) => sum + r.end - r.start,
                                      0,
                                    ) / 60,
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                      </tbody>
                    </table>
                  </div>
                </details>
                <details>
                  <summary>Skontrolovať smeny</summary>
                  {p.rows.map((r) => (
                    <p key={r.id}>
                      {line(r)} {!r.u && p.issues[r.id]}
                    </p>
                  ))}
                </details>
                {btn(
                  "Použiť v návrhu",
                  async () => {
                    D(p.rows[0].d);
                    await run("Použiť", { id: p.id }, undefined, 1);
                    choose(null);
                  },
                  true,
                )}
              </div>
            ))}
          </>
        );
      }
      case 6:
        return (
          <>
            {controls}
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    <th>Vodič</th>
                    {range(week, add(week, 6)).map((d) => (
                      <th key={d}>{fmt(d)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {opts
                    .filter(([u]) => admin || u === user)
                    .map(([u, n]) => (
                      <tr key={u}>
                        <th>{n}</th>
                        {range(week, add(week, 6)).map((d) => {
                          let v = s.avail[u + d];
                          return (
                            <td key={d}>
                              {btn(
                                (v?.state || "—") +
                                  (v && !v.ok ? " · čaká" : ""),
                                () => available(u, d),
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </>
        );
      case 7:
        return (
          <div className="panel">
            {admin && (
              <p>
                Schválené voľno uvoľní dotknuté pozície v návrhu. Po náhrade
                znova publikujte rozpis.
              </p>
            )}
            {btn(
              "Pridať voľno",
              () =>
                form(
                  "Voľno",
                  {
                    u: admin ? opts[0][0] : user,
                    d: date,
                    to: date,
                    reason: "Dovolenka",
                  },
                  [
                    admin && ["u", "Vodič", opts],
                    ["d", "Od", "date", true],
                    ["to", "Do", "date", true],
                    [
                      "reason",
                      "Dôvod",
                      [
                        "Dovolenka",
                        "PN",
                        "Osobné voľno",
                        "Náhly výpadok",
                        "Iný dôvod",
                      ],
                    ],
                  ],
                  (value) => run("Voľno", { value, u: value.u }),
                ),
              true,
            )}
            {requests(["Voľno"])}
            {entries(s.leave).map(([i, v]) => (
              <div key={i} className="item">
                <b>
                  {name(v.u)} · {v.d} – {v.to} · {v.reason}
                </b>
                {admin && (
                  <>
                    {remove("leave", i)}
                    {rows
                      .filter(
                        (r) =>
                          (r.u === v.u && r.d >= v.d && r.d <= v.to) ||
                          (v.affected?.includes(r.id) && !r.u),
                      )
                      .map((r) => (
                        <div key={r.id}>
                          {btn(line(r) + " · Nájsť náhradu", () => subs(r))}
                        </div>
                      ))}
                  </>
                )}
              </div>
            ))}
          </div>
        );
      case 8:
        return (
          <div className="panel">
            <p>
              {admin
                ? "Žiadosti o výmenu a výber smeny. Schválenie ihneď upraví aj publikovaný rozpis."
                : "Žiadosť vytvoríte kliknutím na svoju smenu."}
            </p>
            {requests(["Výmena", "Výber"])}
          </div>
        );
      case 9:
        return (
          <>
            {controls}
            {metrics({
              "Spolu hodín": round(stats.reduce((a, t) => a + t.h, 0)),
              "Priemer skupiny": round(
                hs.reduce((a, h) => a + h, 0) / (hs.length || 1),
              ),
              "Rozdiel hodín": gap,
              Obsadenosť:
                monthly.length - empty.length + " / " + monthly.length,
            })}
            <div className="scroll">
              <table>
                <tbody>
                  {statData.map((r, j) => (
                    <tr key={j}>
                      <th>
                        {r[0]}{" "}
                        {j > 0 && weekendOnly(stats[j - 1].v) ? "· víkend" : ""}
                      </th>
                      {r.slice(1).map((v, i) => (
                        <td key={i}>
                          {v}
                          {!i && j > 0 && (
                            <meter
                              min={0}
                              max={Math.max(1, ...stats.map((t) => t.h))}
                              value={Number(v)}
                            />
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        );
      case 10:
        return (
          <>
            {btn("Pridať vozidlo", () => car(), true)}
            {entries(s.cars).map(([i, v]) => (
              <div key={i} className="panel">
                {btn(v.name + " · " + v.plate + " · " + v.status, () =>
                  car(i, v),
                )}
                {rows
                  .filter((r) => r.car === i)
                  .map((r) => (
                    <p key={r.id}>{line(r)}</p>
                  ))}
              </div>
            ))}
          </>
        );
      case 11:
        return (
          <>
            {admin &&
              btn(
                "Pridať oznam",
                () =>
                  edit("Oznam", "news", "", { d: today }, [
                    ["text", "Text oznamu", "text", true],
                  ]),
                true,
              )}
            {values(s.news).length === 0 && <p>Žiadne oznamy</p>}
            {entries(s.news).map(([i, v]) => (
              <div className="panel" key={i}>
                <small>{v.d}</small>
                <h3>{v.text}</h3>
                {admin && remove("news", i)}
              </div>
            ))}
          </>
        );
      case 12:
        return btn("Zobraziť posledných 100 zmien", () =>
          run("História", {}, (items) =>
            show(
              "História zmien",
              items.map(([n, u, d, a, reason, delta]) => (
                <div key={n} className="item">
                  <b>
                    #{n} · {a} ·{" "}
                    {drivers[u]?.name ||
                      (u === "admin" ? "Administrátor" : "Systém")}
                  </b>
                  <p>
                    {dt(d).toFormat("d. L. yyyy · HH:mm")}{" "}
                    {reason &&
                    !/^[a-f0-9]{32}$/.test(reason) &&
                    reason !== "main"
                      ? reason
                      : ""}
                  </p>
                  <details>
                    <summary>Pôvodný a nový stav</summary>
                    <HistoryDetails delta={delta} s={s} />
                  </details>
                  {btn(
                    "Obnoviť návrh po tejto zmene",
                    () =>
                      confirm("Obnoviť celý návrh?") &&
                      run("Obnoviť", { id: n }),
                  )}
                </div>
              )),
            ),
          ),
        );
      case 13:
        return (
          <SettingsView
            {...{ s, tab, setTab, show, run, pin, remove, focus, go }}
            clear={() => focusOn(null)}
          />
        );
      case 14:
        return (
          <div className="panel">
            {s.vapid &&
              "PushManager" in window &&
              btn("Povoliť upozornenia", async () => {
                try {
                  let sw = await navigator.serviceWorker.ready;
                  let sub = await sw.pushManager.subscribe({
                    userVisibleOnly: true,
                    applicationServerKey: s.vapid,
                  });
                  run("Push", { sub });
                } catch {
                  E("Upozornenia nie sú povolené");
                }
              })}
            {[
              ...values(s.alerts).map((a) => a.d + " · " + a.text),
              ...rows
                .filter((r) => r.u === user && r.d === add(today, 1))
                .map(line),
              ...(admin ? problems : []),
            ]
              .sort()
              .reverse()
              .map((t, j) => (
                <p key={j}>{t}</p>
              ))}
          </div>
        );
    }
  }
  const allowed = admin
    ? names.map((_, i) => i).filter((i) => i !== 3)
    : [
        0,
        1,
        2,
        4,
        11,
        ...(personal
          ? [3, 14, me.availability && 6, me.off && 7, me.swap && 8]
          : []),
      ];
  const print = page === 9 ? statData : matrix;
  return (
    <div className={"app " + (dark ? "dark" : "")}>
      <div className="print">
        <h2>
          {page === 9 ? "PAPUČKA TAXI · Štatistiky · " + month : matrixTitle}
        </h2>
        <table>
          <tbody>
            {print.map((r, i) => (
              <tr key={i}>
                {r.map((v, j) => (
                  <td
                    key={j}
                    className={
                      page !== 9 &&
                      j > 0 &&
                      j <= days.length &&
                      dt(days[j - 1]).weekday >= 6
                        ? "satSun"
                        : ""
                    }
                  >
                    {v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {page !== 9 && (
          <>
            <p>{footer}</p>
            <div className="printLegend">
              {shiftLegend.map((text) => (
                <span key={text}>{text}</span>
              ))}
            </div>
          </>
        )}
      </div>
      {menu && <div className="shade" onClick={() => M(false)} />}
      <aside className={menu ? "open" : ""}>
        {logo}
        <nav>
          {(admin
            ? [0, 1, 2, 5, 4, 6, 7, 8, 9, 10, 11, 12, 13]
            : icons.slice(0, 14).map((_, i) => i)
          ).map((j) => {
            const Icon = icons[j];
            return (
              allowed.includes(j) && (
                <React.Fragment key={j}>
                  {(admin ? [0, 4, 9] : [0]).includes(j) && (
                    <small>
                      {
                        {
                          0: "Plánovanie",
                          4: "Vodiči a dostupnosť",
                          9: "Prevádzka",
                          12: "Systém",
                        }[j]
                      }
                    </small>
                  )}
                  <button
                    className={page === j ? "selected" : ""}
                    onClick={() => go(j)}
                  >
                    <Icon />
                    {names[j]}
                  </button>
                </React.Fragment>
              )
            );
          })}
        </nav>
        <div className="profile row">
          <UserRound />
          <b>{admin ? "Administrátor" : me.name || "Vodič"}</b>
          <button
            title="Odhlásiť"
            onClick={async () => {
              await call("Logout");
              if ("serviceWorker" in navigator && "PushManager" in window) {
                try {
                  let sw = await navigator.serviceWorker.getRegistration();
                  await (
                    await sw?.pushManager.getSubscription()
                  )?.unsubscribe();
                } catch {}
              }
              S(null);
              go(1);
              P([]);
            }}
          >
            <LogOut />
          </button>
        </div>
      </aside>
      <main>
        <header>
          <button className="hamb" onClick={() => M(true)}>
            <Menu />
          </button>
          <b>Papučka Taxi</b>
          <span>/</span>
          {names[page]}
          <div className="spacer" />
          <span>
            {fmt(today)} · {clock.toFormat("HH:mm")}
          </span>
          {btn(<RefreshCw />, reload)}
          {btn(dark ? <Sun /> : <Moon />, () => {
            T(!dark);
            localStorage.theme = dark ? "light" : "dark";
          })}
          {user !== "reader" && btn(<Bell />, () => go(14))}
        </header>
        <article>
          <div className="toolbar">
            <h1>{names[page]}</h1>
            <div className="spacer" />
            {[1, 3, 9].includes(page) &&
              btn(
                <>
                  <Download />
                  Export
                </>,
                exports,
              )}
            {page === 1 &&
              admin &&
              !live &&
              monthly.length > 0 &&
              btn(
                "Publikovať",
                () => run("Kontrola", { id: month }, review),
                true,
              )}
          </div>
          {render()}
        </article>
      </main>
      {modal && (
        <div
          className="overlay"
          onMouseDown={(e) => e.target === e.currentTarget && A(null)}
        >
          <div className="modal">
            <div className="toolbar">
              <h3>{modal.title}</h3>
              {btn(<X />, () => A(null))}
            </div>
            {modal.body}
          </div>
        </div>
      )}
      {saved && (
        <div role="status" className="saved">
          <Check size={18} />
          {saved}
        </div>
      )}
      {err && (
        <button className="error" onClick={() => E("")}>
          {err} <X />
        </button>
      )}
      {busy && (
        <div className="overlay">
          <div className="panel row">
            <RefreshCw className="spin" />
            {busy === "Generovať"
              ? "Pripravujem návrh rozpisu. Výpočet celého mesiaca môže trvať približne minútu…"
              : "Spracúvam…"}
          </div>
        </div>
      )}
    </div>
  );
}
createRoot(document.querySelector("#root")!).render(<App />);
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js");
