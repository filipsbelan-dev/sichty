import React, { useState } from "react";
import {
  Clock,
  CalendarDays,
  Phone,
  Moon,
  KeyRound,
  Plus,
  Pencil,
  Check,
  ArrowRight,
  ChevronRight,
  Users,
  Minus,
  CalendarCheck,
} from "lucide-react";
import "./settings.css";
const weekdays = [
    "Pondelok",
    "Utorok",
    "Streda",
    "Štvrtok",
    "Piatok",
    "Sobota",
    "Nedeľa",
  ],
  short = ["Po", "Ut", "St", "Št", "Pi", "So", "Ne"];
const order = ["0", "-1", "1", "1+", "2", "3", "-3", "3+", "4"];
const baseRest = (c) => (["2", "3+", "4"].includes(c) ? 2 : 0);
const keys = (types) => [
  ...order.filter((c) => types[c]),
  ...Object.keys(types).filter((c) => !order.includes(c)),
];
const names = {
  0: "Ranná",
  "-1": "Skorá denná",
  1: "Denná",
  "1+": "Predĺžená denná",
  2: "Nočná",
  3: "Dlhá denná",
  "-3": "Skorá víkendová",
  "3+": "Víkendová do noci",
  4: "Celodenná",
};
const title = (c, t) =>
  t.name && t.name !== c ? t.name : names[c] || "Smena " + c;
const dayName = (days) =>
  ({
    "1234567": "Každý deň",
    "1234": "Pondelok – štvrtok",
    "56": "Piatok a sobota",
    "7": "Nedeľa",
    "12345": "Pondelok – piatok",
  })[days] || [...days].map((n) => short[+n - 1]).join(", ");
const lengthLabel = (time) => {
  const [a, b] = time.split("-").map((v) => {
    let [h, m] = v.split(":").map(Number);
    return h * 60 + m;
  });
  const l = (b - a + 1440) % 1440 || 1440;
  return Math.floor(l / 60) + " h" + (l % 60 ? " " + (l % 60) + " min" : "");
};
const people = (n) =>
  n === 1 ? "1 vodič" : n + " " + (n < 5 ? "vodiči" : "vodičov");
function Code({ c, types }) {
  return (
    <b className="sc" style={{ "--t": types[c]?.color } as React.CSSProperties}>
      {c}
    </b>
  );
}
function Days({ value, onChange, restricted = false, weekend = false }) {
  return (
    <div className="dayPick">
      {short.map((d, i) => {
        const n = String(i + 1);
        return (
          <button
            key={d}
            type="button"
            aria-label={weekdays[i]}
            disabled={(weekend && i < 5) || (restricted && ![4, 5].includes(i))}
            aria-pressed={value.includes(n)}
            onClick={() =>
              onChange(
                value.includes(n)
                  ? value.replace(n, "")
                  : [...value, n].sort().join(""),
              )
            }
          >
            {d}
          </button>
        );
      })}
    </div>
  );
}
function Switch({ label, checked, change, help = "" }) {
  return (
    <label className="settingLine">
      <span>
        <b>{label}</b>
        {help && <small>{help}</small>}
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={!!checked}
        onChange={(e) => change(e.target.checked)}
      />
    </label>
  );
}
function Times({ label, time, change, full = false }) {
  let [a, b] = time.split("-");
  return (
    <div className="timeLine">
      <b>{label}</b>
      <label>
        Začiatok
        <input
          type="time"
          required
          aria-label={label + " začiatok"}
          value={a}
          onChange={(e) =>
            change(e.target.value + "-" + (full ? e.target.value : b))
          }
        />
      </label>
      <label>
        Koniec
        <input
          type="time"
          required
          disabled={full}
          aria-label={label + " koniec"}
          value={b}
          onChange={(e) => change(a + "-" + e.target.value)}
        />
      </label>
      <small>
        {a && b && (
          <>
            {lengthLabel(time)}
            {b <= a && " · do ďalšieho dňa"}
          </>
        )}
      </small>
    </div>
  );
}
function ShiftEditor({ types, id, save, restOnly = false }) {
  const original = types[id] || {
    days: "1234567",
    times: Array(7).fill("06:00-18:00"),
    phone: true,
    rest: 0,
    color: "#2875db",
    name: "",
  };
  const [v, set] = useState({
      ...original,
      name: id ? title(id, original) : "",
      code: id,
    }),
    [one, separate] = useState(new Set(original.times.slice(0, 4)).size > 1);
  const field = (k, val) => set({ ...v, [k]: val });
  const patch = (indices, t) =>
    field(
      "times",
      v.times.map((a, i) => (indices.includes(i) ? t : a)),
    );
  const restricted = ["-3", "3+"].includes(v.code);
  const groups = one
    ? weekdays.map((label, j) => ({ label, idx: [j] }))
    : [
        { label: "Po – Št", idx: [0, 1, 2, 3] },
        ...weekdays.slice(4).map((label, j) => ({ label, idx: [j + 4] })),
      ];
  const invalid = !v.days
    ? "Vyberte aspoň jeden povolený deň."
    : !id && types[v.code]
      ? "Tento kód už používa iná smena."
      : "";
  return (
    <form
      className="prefs"
      onSubmit={(e) => {
        e.preventDefault();
        if (!invalid)
          save(v.code, {
            ...(restOnly ? original : v),
            rest: Math.max(baseRest(v.code), Number(v.rest || 0)),
          });
      }}
    >
      {!restOnly && (
        <>
          <div className="inputPair">
            {!id && (
              <label>
                Kód smeny
                <input
                  required
                  maxLength={14}
                  pattern="\S+"
                  value={v.code}
                  onChange={(e) => field("code", e.target.value)}
                />
              </label>
            )}
            <label>
              Názov smeny
              <input
                required
                value={v.name}
                onChange={(e) => field("name", e.target.value)}
              />
            </label>
            <label>
              Farba
              <input
                type="color"
                value={v.color}
                onChange={(e) => field("color", e.target.value)}
              />
            </label>
          </div>
          <h4>Povolené dni</h4>
          <Days
            value={v.days}
            restricted={restricted}
            onChange={(t) => field("days", t)}
          />
          {restricted && (
            <small>Táto smena je povolená iba v piatok a sobotu.</small>
          )}
          <Switch
            label="Nastaviť pondelok až štvrtok jednotlivo"
            checked={one}
            change={(on) => {
              if (!on && new Set(v.times.slice(0, 4)).size > 1) {
                if (!confirm("Použiť pondelkový čas aj na utorok až štvrtok?"))
                  return;
                patch([0, 1, 2, 3], v.times[0]);
              }
              separate(on);
            }}
          />
          {groups
            .filter((g) => g.idx.some((i) => v.days.includes(String(i + 1))))
            .map((g) => (
              <Times
                key={g.label}
                label={g.label}
                full={v.code === "4"}
                time={v.times[g.idx[0]]}
                change={(t) => patch(g.idx, t)}
              />
            ))}
          {v.code === "4" && <p>Smena končí na druhý deň v rovnakom čase.</p>}
          <Switch
            label="Povoliť pridelenie telefónu"
            checked={v.phone}
            change={(t) => field("phone", t)}
          />
          <label>
            Kategória smeny
            <input
              value={v.category || ""}
              onChange={(e) => field("category", e.target.value)}
            />
          </label>
        </>
      )}
      <label>
        Voľné dni po smene
        <input
          type="number"
          required
          min={baseRest(v.code)}
          max="365"
          value={v.rest === "" ? "" : Math.max(baseRest(v.code), v.rest || 0)}
          onChange={(e) => field("rest", e.target.value)}
        />
      </label>
      {baseRest(v.code) > 0 && (
        <p>Nasledujúce dva kalendárne dni od začiatku smeny sú vždy voľné.</p>
      )}
      {invalid && <p className="warn">{invalid}</p>}
      <button disabled={!!invalid} className="gold">
        Uložiť zmeny
      </button>
    </form>
  );
}
function Wizard({ v, save, back }) {
  const [times, set] = useState([...v.times]),
    [step, review] = useState(false);
  return (
    <form
      className="prefs"
      onSubmit={(e) => {
        e.preventDefault();
        if (!step) review(true);
        else save(times);
      }}
    >
      <small>Krok {step ? 2 : 1} z 2 · Smena 3</small>
      <h3>
        {step ? "Potvrďte vybrané časy" : "Kedy vodiči nastupujú a končia?"}
      </h3>
      <p>
        {step
          ? "Potvrdenie platí pre ďalšie výpočty. Existujúce rozpisy zostanú zachované."
          : "Piatok a sobota môžu mať odlišné časy. Skontrolujte oba dni aj vtedy, keď sú časy rovnaké."}
      </p>
      {[4, 5].map((i) =>
        step ? (
          <div key={i} className="settingLine">
            <b>{weekdays[i]}</b>
            <span>
              {times[i].replace("-", " – ")} · {lengthLabel(times[i])}
              {times[i].split("-")[1] <= times[i].split("-")[0]
                ? " · do ďalšieho dňa"
                : ""}
            </span>
          </div>
        ) : (
          <Times
            key={i}
            label={weekdays[i]}
            time={times[i]}
            change={(t) => set(times.map((a, j) => (j === i ? t : a)))}
          />
        ),
      )}
      <div className="row">
        {step && (
          <button type="button" onClick={() => review(false)}>
            Späť
          </button>
        )}
        <button key={String(step)} className="gold">
          {step
            ? back
              ? "Potvrdiť a vrátiť sa do generátora"
              : "Potvrdiť časy"
            : "Skontrolovať časy"}
          <ArrowRight />
        </button>
      </div>
    </form>
  );
}
function TemplateEditor({ types, initial, save }) {
  const [v, set] = useState(
      initial || { name: "", days: "1234", codes: "", date: "" },
    ),
    [dated, dateMode] = useState(!!v.date);
  const codes = v.codes.split(/\s+/).filter(Boolean);
  const change = (c, inc) => {
    const l = codes.slice();
    if (inc) l.push(c);
    else l.splice(l.lastIndexOf(c), 1);
    set({ ...v, codes: l.join(" ") });
  };
  const days = dated
    ? v.date
      ? String(new Date(v.date + "T12:00").getDay() || 7)
      : ""
    : v.days;
  const wrong = codes.find((c) =>
    [...days].some((n) => !types[c]?.days.includes(n)),
  );
  const invalid = !days
    ? "Vyberte deň."
    : !codes.length
      ? "Pridajte aspoň jednu smenu."
      : wrong
        ? "Smena " + wrong + " nie je povolená vo všetkých vybraných dňoch."
        : codes.includes("4") &&
            (codes.filter((c) => c === "4").length > 1 ||
              codes.includes("2") ||
              [...days].some((n) => codes.includes(+n < 5 ? "1" : "-1")))
          ? "Smena 4 nahrádza nočnú smenu 2 a podľa dňa aj smenu 1 alebo −1. Odoberte nahradené smeny."
          : "";
  return (
    <form
      className="prefs"
      onSubmit={(e) => {
        e.preventDefault();
        if (!invalid) save({ ...v, days, date: dated ? v.date : "" });
      }}
    >
      <label>
        Názov šablóny
        <input
          required
          value={v.name}
          onChange={(e) => set({ ...v, name: e.target.value })}
        />
      </label>
      <Switch
        label="Výnimka pre jeden dátum"
        checked={dated}
        change={dateMode}
      />
      {dated ? (
        <input
          type="date"
          required
          value={v.date || ""}
          onChange={(e) => set({ ...v, date: e.target.value })}
        />
      ) : (
        <Days value={v.days} onChange={(days) => set({ ...v, days })} />
      )}
      <h4>Počet vodičov na jednotlivých smenách</h4>
      {keys(types).map((c) => {
        let n = codes.filter((k) => k === c).length;
        return (
          <div key={c} className="quantity">
            <Code c={c} types={types} />
            <span>{title(c, types[c])}</span>
            <button
              type="button"
              aria-label={"Odobrať smenu " + c}
              disabled={!n}
              onClick={() => change(c, false)}
            >
              <Minus />
            </button>
            <b>{n}</b>
            <button
              type="button"
              aria-label={"Pridať smenu " + c}
              onClick={() => change(c, true)}
            >
              <Plus />
            </button>
          </div>
        );
      })}
      {invalid && <p className="warn">{invalid}</p>}
      <button className="gold" disabled={!!invalid}>
        Uložiť šablónu · {people(codes.length)}
      </button>
    </form>
  );
}
function Phones({ cfg, save }) {
  const [v, set] = useState({ handover: true, ...cfg });
  return (
    <form
      className="prefs sheet"
      onSubmit={(e) => {
        e.preventDefault();
        save(v);
      }}
    >
      <h3>Telefóny počas smeny</h3>
      <p>
        Vyberte čas, počas ktorého má mať telefón pridelený jeden vodič. Telefón
        mu zostane počas celej smeny.
      </p>
      {["h", "v"].map((k) => {
        const label = k === "h" ? "Hlavný telefón" : "Vedľajší telefón";
        return (
          <div key={k}>
            <Switch
              label={label}
              help={
                v[k]
                  ? "Pridelenie je potrebné každý deň."
                  : "Pridelenie je voliteľné."
              }
              checked={v[k]}
              change={(on) =>
                set({ ...v, [k]: on ? cfg[k] || cfg.h || "06:00-17:30" : "" })
              }
            />
            {v[k] && (
              <Times
                label={label}
                time={v[k]}
                change={(t) => set({ ...v, [k]: t })}
              />
            )}
            {k === "h" && (
              <Switch
                label="Automaticky odovzdať hlavný telefón nočnému vodičovi"
                help="Po skončení dennej smeny preberie telefón vodič smeny 2. Každý vodič smeny 2 ho môže prevziať aj bez denného oprávnenia."
                checked={v.handover}
                change={(handover) => set({ ...v, handover })}
              />
            )}
          </div>
        );
      })}
      <button className="gold">Uložiť telefóny</button>
    </form>
  );
}
function TemplateView({ v, types }) {
  const codes = v.codes.split(" "),
    days = v.date ? String(new Date(v.date + "T12:00").getDay() || 7) : v.days;
  return (
    <>
      <small>
        {v.date
          ? new Date(v.date + "T12:00").toLocaleDateString("sk-SK")
          : dayName(days)}
      </small>
      <h3>{v.name === "24 h" ? "S 24-hodinovou smenou" : v.name}</h3>
      <div className="row">
        <Users size={16} />
        {people(codes.length)}
      </div>
      {[...new Set<string>(codes)].map((c) => {
        const t = types[c];
        return (
          <div key={c} className="position">
            <Code c={c} types={types} />
            <div>
              {title(c, t)}
              {[...new Set([...days].map((n) => t.times[+n - 1]))].map(
                (time: string) => (
                  <small key={time}>
                    {new Set([...days].map((n) => t.times[+n - 1])).size > 1
                      ? dayName(
                          [...days]
                            .filter((n) => t.times[+n - 1] === time)
                            .join(""),
                        ) + " · "
                      : ""}
                    {time.replace("-", " – ")}
                  </small>
                ),
              )}
            </div>
            <b>× {codes.filter((k) => k === c).length}</b>
          </div>
        );
      })}
    </>
  );
}
const tabs = [
    "Pracovné smeny",
    "Pravidlá prevádzky",
    "Telefóny",
    "Odpočinok",
    "Prihlasovanie",
  ],
  icons = [Clock, CalendarDays, Phone, Moon, KeyRound];
export function SettingsView({
  s,
  tab,
  setTab,
  show,
  run,
  pin,
  remove,
  focus,
  clear,
  go,
}) {
  const { types } = s,
    cfg = s.settings.main;
  function shift(id = "", restOnly = false) {
    show(
      id ? "Smena " + id + " · " + title(id, types[id]) : "Nová pracovná smena",
      <ShiftEditor
        {...{ types, id, restOnly }}
        save={(code, value) =>
          run("Uložiť", { table: "types", id: code, value })
        }
      />,
    );
  }
  function template(id = "", initial = null) {
    show(
      id ? "Upraviť dennú šablónu" : "Nová denná šablóna",
      <TemplateEditor
        types={types}
        initial={initial || s.templates[id]}
        save={(value) => run("Uložiť", { table: "templates", id, value })}
      />,
    );
  }
  const wizard = (back = false) =>
    show(
      "Víkendové časy",
      <Wizard
        v={types["3"]}
        back={back}
        save={(times) =>
          run("Potvrdiť časy", { times }, undefined, back ? 5 : 13)
        }
      />,
    );
  React.useEffect(() => {
    if (!focus) return;
    clear();
    if (focus.kind === "wizard") wizard(true);
    if (focus.kind === "type") shift(focus.id);
    if (focus.kind === "template")
      template(
        focus.id || "",
        focus.id
          ? null
          : {
              name: focus.name || "Klasická",
              days: focus.days,
              codes: focus.codes || "",
              date: focus.d,
            },
      );
  }, [focus]);
  const save = (value) =>
    run("Uložiť", { table: "settings", id: "main", value });
  const entries = Object.entries(s.templates) as [string, any][];
  return (
    <div className="prefs">
      <div className="prefTabs">
        {tabs.map((t, i) => {
          let Icon = icons[i];
          return (
            <button key={i} aria-pressed={tab === i} onClick={() => setTab(i)}>
              <Icon />
              {t}
            </button>
          );
        })}
      </div>
      {tab === 0 && (
        <>
          <div className={"guide " + (cfg.confirmed ? "done" : "")}>
            <CalendarCheck />
            <div>
              <b>
                {cfg.confirmed
                  ? "Víkendové časy sú potvrdené"
                  : "Potvrďte víkendové časy smeny 3"}
              </b>
              <small>
                {cfg.confirmed
                  ? "Piatok " +
                    types[3].times[4].replace("-", " – ") +
                    " · Sobota " +
                    types[3].times[5].replace("-", " – ")
                  : "Pred prvým výpočtom skontrolujte piatok a sobotu v dvoch krokoch."}
              </small>
            </div>
            <button onClick={() => wizard()}>
              {cfg.confirmed ? "Skontrolovať" : "Spustiť sprievodcu"}
              <ChevronRight />
            </button>
          </div>
          <div className="sheet flat">
            <div className="sectionHead">
              <h3>Typy smien</h3>
              <button className="gold" onClick={() => shift()}>
                <Plus />
                Pridať smenu
              </button>
            </div>
            <table className="shiftTable">
              <thead>
                <tr>
                  {[
                    "Kód smeny",
                    "Začiatok",
                    "Koniec",
                    "Trvanie",
                    "Povolené dni",
                    "",
                  ].map((k) => (
                    <th key={k}>{k}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {keys(types).map((c) => {
                  let t = types[c],
                    groups = [
                      ...new Set<string>(
                        [...t.days].map((n) => t.times[+n - 1]),
                      ),
                    ];
                  return (
                    <tr key={c}>
                      <td>
                        <div className="row">
                          <Code c={c} types={types} />
                          <b>{title(c, t)}</b>
                        </div>
                      </td>
                      {[0, 1, 2, 3].map((i) => (
                        <td
                          key={i}
                          data-label={
                            ["Začiatok", "Koniec", "Trvanie", "Povolené dni"][i]
                          }
                        >
                          {groups.map((time) => {
                            let [a, b] = time.split("-");
                            return (
                              <div
                                key={time}
                                title={dayName(
                                  [...t.days]
                                    .filter((n) => t.times[+n - 1] === time)
                                    .join(""),
                                )}
                              >
                                {
                                  [
                                    a,
                                    <>
                                      {b}
                                      {b <= a && (
                                        <sup title="Nasledujúci deň"> +1</sup>
                                      )}
                                    </>,
                                    lengthLabel(time),
                                    dayName(
                                      [...t.days]
                                        .filter((n) => t.times[+n - 1] === time)
                                        .join(""),
                                    ),
                                  ][i]
                                }
                              </div>
                            );
                          })}
                        </td>
                      ))}
                      <td>
                        <button onClick={() => shift(c)}>
                          <Pencil />
                          Upraviť
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <small className="hint">
              +1 znamená koniec na nasledujúci deň. Nové časy sa použijú pri
              ďalšom generovaní.
            </small>
          </div>
        </>
      )}
      {tab === 1 && (
        <>
          <div className="sheet">
            <h3>Plánovanie</h3>
            <Switch
              label="Schvaľovať dostupnosť vodičov"
              help="Kým ju nepotvrdíte, vodič na daný deň nedostane smenu."
              checked={cfg.approval}
              change={(approval) => save({ ...cfg, approval })}
            />
            <Switch
              label="Rozdeliť hodiny medzi mesiace"
              help="Pri prechode cez polnoc na konci mesiaca sa hodiny započítajú podľa skutočného dátumu. Inak patria k dňu nástupu."
              checked={cfg.split}
              change={(split) => save({ ...cfg, split })}
            />
          </div>
          <div className="sectionHead">
            <h3>Denné šablóny</h3>
            <button className="gold" onClick={() => template()}>
              <Plus />
              Pridať šablónu
            </button>
          </div>
          <div className="patterns">
            {entries
              .sort(
                ([, a], [, b]) =>
                  (a.date || a.days).localeCompare(b.date || b.days, "sk") ||
                  Number(a.codes.split(" ").includes("4")) -
                    Number(b.codes.split(" ").includes("4")),
              )
              .map(([id, v]) => (
                <div key={id} className="sheet">
                  <TemplateView v={v} types={types} />
                  <div className="row">
                    <button onClick={() => template(id)}>
                      <Pencil />
                      Upraviť
                    </button>
                    {remove("templates", id)}
                  </div>
                </div>
              ))}
          </div>
        </>
      )}
      {tab === 2 && <Phones key={s.rev} cfg={cfg} save={save} />}
      {tab === 3 && (
        <div className="sheet">
          <h3>Voľno po smene</h3>
          <p>
            Najviac tri pracovné dni za sebou. Po smene 3 nemôže nasledujúci deň
            prísť 3, 3+ ani 4. Pred týmito dlhými smenami musí byť
            predchádzajúca smena kratšia.
          </p>
          <p>
            Po smenách 2, 3+ a 4 sú povinné aspoň dva dni voľna. Po pondelkovej
            nočnej môže vodič opäť nastúpiť najskôr vo štvrtok.
          </p>
          {keys(types).map((c) => (
            <div className="quantity" key={c}>
              <Code c={c} types={types} />
              <span>{title(c, types[c])}</span>
              <b>
                {Math.max(baseRest(c), types[c].rest || 0)}{" "}
                {+types[c].rest === 1 ? "deň" : "dní"}
              </b>
              <button onClick={() => shift(c, true)}>Upraviť</button>
            </div>
          ))}
        </div>
      )}
      {tab === 4 && (
        <div className="sheet">
          <h3>Prístup do aplikácie</h3>
          {[
            [
              "admin",
              "Administrátor",
              "Úplný prístup. Po zmene sa prihláste novým PIN-om.",
            ],
            [
              "reader",
              "Spoločný PIN vodičov",
              "Iba prezeranie publikovaného rozpisu a oznamov.",
            ],
          ].map(([id, n, h]) => (
            <div key={id} className="settingLine">
              <div>
                <b>{n}</b>
                <small>{h}</small>
              </div>
              <button onClick={() => pin(id)}>Zmeniť PIN</button>
            </div>
          ))}
          <div className="settingLine">
            <div>
              <b>Osobné PIN-y</b>
              <small>Individuálny prístup nastavíte pri mene vodiča.</small>
            </div>
            <button onClick={() => go(4)}>Otvoriť vodičov</button>
          </div>
        </div>
      )}
    </div>
  );
}
export function HistoryDetails({ delta, s }) {
  const labels = {
    drivers: "Vodič",
    types: "Pracovná smena",
    templates: "Denná šablóna",
    avail: "Dostupnosť",
    leave: "Voľno",
    requests: "Žiadosť",
    cars: "Vozidlo",
    preferredCar: "Preferované auto",
    carPriority: "Prednosť pri pridelení auta",
    shortestFirst: "Prednosť pri najkratšej smene",
    replacedDriver: "Pôvodný vodič",
    shortest: "Najkratšia smena",
    skipSunday: "V nedeľu voľné",
    news: "Oznam",
    alerts: "Upozornenie",
    draft: "Návrh",
    live: "Publikovaný rozpis",
    settings: "Pravidlá prevádzky",
    periods: "Mesiac",
  };
  const fields = {
    name: "Názov",
    full: "Meno a priezvisko",
    tel: "Telefón",
    color: "Farba",
    status: "Stav",
    kind: "Druh",
    days: "Pracovné dni",
    allow: "Povolené smeny",
    deny: "Zakázané smeny",
    prefer: "Preferované smeny",
    long: "24-hodinová smena",
    longDays: "Dni pre 24-hodinovú smenu",
    h: "Hlavný telefón",
    v: "Vedľajší telefón",
    fair: "Vyrovnávanie hodín",
    minN: "Minimum smien",
    maxN: "Maximum smien",
    minH: "Minimum hodín",
    maxH: "Maximum hodín",
    target: "Cieľ",
    streak: "Najviac dní za sebou",
    pattern: "Cyklus",
    anchor: "Začiatok cyklu",
    soft: "Uprednostniť cyklus",
    weekly: "Týždenná dostupnosť",
    everyWeekend: "Povinná sobota a nedeľa",
    flexThree: "Aspoň tri smeny za týždeň",
    sundayDayOnly: "V nedeľu iba denná smena",
    availability: "Zadávanie dostupnosti",
    pick: "Výber smeny",
    swap: "Výmeny",
    off: "Voľno",
    notes: "Poznámky",
    phone: "Pridelenie telefónu",
    category: "Kategória",
    times: "Časy",
    rest: "Voľné dni",
    codes: "Smeny",
    d: "Deň",
    to: "Do",
    date: "Výnimka",
    u: "Vodič",
    text: "Text",
    time: "Čas",
    ok: "Potvrdenie",
    reason: "Dôvod",
    p: "Telefón",
    lock: "Uzamknuté",
    actual: "Skutočné hodiny",
    handover: "Automatické odovzdávanie",
    confirmed: "Víkendové časy potvrdené",
    split: "Rozdeliť hodiny medzi mesiace",
    approval: "Schvaľovať dostupnosť",
    plate: "Evidenčné číslo",
    a: "Začiatok",
    b: "Koniec",
    c: "Smena",
    car: "Vozidlo",
    state: "Dostupnosť",
    row: "Pôvodná smena",
  };
  function describe(k, x) {
    if (x == null || x === "") return "—";
    if (typeof x === "boolean") return x ? "Áno" : "Nie";
    if (k === "times")
      return x.map((t, i) => short[i] + " " + t.replace("-", " – ")).join(", ");
    if (k === "days") return dayName(x);
    if (k === "longDays") return dayName(x);
    if (k === "p") return x === "h" ? "Hlavný telefón" : "Vedľajší telefón";
    if (k === "codes")
      return x
        .split(" ")
        .map((c) => title(c, s.types[c] || {}))
        .join(", ");
    if (k === "u" || (k === "target" && s.drivers[x]))
      return s.drivers[x]?.name || "Vodič";
    if (k === "car" || k === "preferredCar")
      return s.cars[x] ? s.cars[x].name + " · " + s.cars[x].plate : "Bez auta";
    if (k === "row") return x.d + " · " + x.a + " – " + x.b;
    return String(x);
  }
  return JSON.parse(delta).map(([table, id, old, next], i) => {
    const a = old || {},
      b = next || {},
      item = next || old;
    return (
      <div key={i} className="item">
        <b>
          {labels[table]} ·{" "}
          {item.name ||
            item.d ||
            (table === "periods" ? id : next ? "Uložené" : "Odstránené")}
        </b>
        {Object.keys({ ...a, ...b })
          .filter(
            (k) => fields[k] && JSON.stringify(a[k]) !== JSON.stringify(b[k]),
          )
          .map((k) => (
            <p key={k}>
              {fields[k]} · {describe(k, a[k])} → {describe(k, b[k])}
            </p>
          ))}
      </div>
    );
  });
}

export function weekendOnly(v) {
  return v.kind === "Víkendový" || (!!v.days && /^[67]+$/.test(v.days));
}
export function regime(v) {
  const pattern =
    v.pattern === "1100"
      ? "2 dni práca / 2 dni voľno"
      : v.pattern
        ? "Vlastný cyklus"
        : "";
  return [
    weekendOnly(v)
      ? v.everyWeekend
        ? "Každú sobotu aj nedeľu"
        : "Iba víkendy"
      : dayName(v.days),
    !weekendOnly(v) && v.everyWeekend ? "Povinný víkend" : "",
    v.flexThree ? "Min. 3 smeny týždenne" : "",
    v.sundayDayOnly ? "Nedeľa iba cez deň" : "",
    v.long && v.longDays && v.longDays !== "1234567"
      ? "24 h · " + dayName(v.longDays)
      : "",
    pattern + (pattern && v.soft ? " · prednostne" : ""),
    v.weekly ? "Podľa dostupnosti" : "",
  ]
    .filter(Boolean)
    .join(" · ");
}
const splitCodes = (text) => (text || "").split(/\s+/).filter(Boolean);
export function DriverProfile({ initial, types, save, today, cars }) {
  const [v, set] = useState<any>({
    name: "",
    color: "#ffcc22",
    kind: "Bežný",
    days: "1234567",
    status: "Aktívny",
    fair: true,
    ...initial,
  });
  const [tab, open] = useState(0),
    [warning, warn] = useState("");
  function patch(changes) {
    set({ ...v, ...changes });
    warn("");
  }
  const field = (k, a) => patch({ [k]: a });
  const options = ["Kontakt", "Pracovné dni", "Smeny", "Hodiny", "Prístup"];
  const active = !!v.pattern;
  const [mode, setMode] = useState(
    !active ? "none" : v.pattern === "1100" ? "pair" : "custom",
  );
  function choose(m) {
    setMode(m);
    patch({
      pattern: m === "none" ? "" : m === "pair" ? "1100" : v.pattern || "10",
      anchor: v.anchor || today,
      soft: m === "none" ? false : !!v.soft,
    });
  }
  function status(c) {
    if (
      (c === "4" && !v.long) ||
      splitCodes(v.deny).includes(c) ||
      (splitCodes(v.allow).length && !splitCodes(v.allow).includes(c))
    )
      return "no";
    return splitCodes(v.prefer).includes(c) ? "prefer" : "yes";
  }
  function setStatus(c, next) {
    const change = (list, include) =>
      [
        ...new Set([
          ...splitCodes(list).filter((k) => k !== c),
          ...(include ? [c] : []),
        ]),
      ].join(" ");
    const allow = splitCodes(v.allow).length ? change(v.allow, true) : "";
    patch({
      allow,
      deny: change(v.deny, next === "no"),
      prefer: change(v.prefer, next === "prefer"),
      ...(c === "4" ? { long: next !== "no" } : {}),
    });
  }
  const input = (key, label, type = "text") => (
    <label key={key}>
      {label}
      <input
        type={type}
        min={type === "number" ? 0 : undefined}
        step={["target", "minH", "maxH"].includes(key) ? 0.25 : 1}
        value={v[key] ?? ""}
        onChange={(e) => field(key, e.target.value)}
      />
    </label>
  );
  const select = (key, label, values) => (
    <label>
      {label}
      <select value={v[key] || ""} onChange={(e) => field(key, e.target.value)}>
        {values.map((o) => (
          <option key={o[0]} value={o[0]}>
            {o[1]}
          </option>
        ))}
      </select>
    </label>
  );
  const toggle = (k, label, help = "") => (
    <Switch
      label={label}
      help={help}
      checked={v[k]}
      change={(a) => field(k, a)}
    />
  );
  function fail(i, msg) {
    open(i);
    warn(msg);
  }
  function submit(e) {
    e.preventDefault();
    if (!v.name.trim()) return fail(0, "Doplňte meno vodiča.");
    if (!v.days || (v.kind === "Víkendový" && !/[67]/.test(v.days)))
      return fail(1, "Vyberte aspoň jeden pracovný deň.");
    if (
      status("4") !== "no" &&
      v.longDays !== undefined &&
      ![...v.longDays].some(
        (n) => v.days.includes(n) && !(v.sundayDayOnly && n === "7"),
      )
    )
      return fail(
        2,
        "Vyberte pracovný deň pre 24-hodinovú smenu alebo ju zakážte.",
      );
    if (v.everyWeekend && (!v.days.includes("6") || !v.days.includes("7")))
      return fail(1, "Pre povinný víkend vyberte sobotu aj nedeľu.");
    if (active && (!v.anchor || !v.pattern.includes("1")))
      return fail(1, "Vyberte začiatok cyklu aj aspoň jeden pracovný deň.");
    if (v.status === "Aktívny" && keys(types).every((c) => status(c) === "no"))
      return fail(2, "Povoľte aspoň jednu smenu.");
    for (let [lo, hi] of [
      ["minH", "maxH"],
      ["minN", "maxN"],
    ])
      if (v[hi] !== "" && v[hi] != null && Number(v[lo]) > Number(v[hi]))
        return fail(3, "Minimum nemôže byť vyššie než maximum.");
    save({ ...v, name: v.name.trim() });
  }
  return (
    <form className="prefs driverEdit" onSubmit={submit}>
      <div className="profileTabs">
        {options.map((n, i) => (
          <button
            type="button"
            aria-pressed={i === tab}
            key={n}
            onClick={() => {
              open(i);
              warn("");
            }}
          >
            {n}
          </button>
        ))}
      </div>
      {tab === 0 && (
        <>
          <div className="inputPair">
            {input("name", "Meno v rozpise")}
            {input("color", "Farba", "color")}
          </div>
          <div className="inputPair">
            {input("full", "Meno a priezvisko")}
            {input("tel", "Telefón", "tel")}
            {select("preferredCar", "Preferované auto", [
              ["", "Automatický výber"],
              ...Object.entries(cars || {})
                .filter(
                  ([id, c]: [string, any]) =>
                    c.status === "Aktívne" || v.preferredCar === id,
                )
                .map(([id, c]: [string, any]) => [
                  id,
                  c.name +
                    " · " +
                    c.plate +
                    (c.status === "Aktívne" ? "" : " · " + c.status),
                ]),
            ])}
            <small>
              Ak auto nie je dostupné, vodič dostane iné voľné auto. Výber
              môžete zmeniť v konkrétnej smene.
            </small>
          </div>
          {Object.values(cars || {}).some((c: any) => c.shortest) &&
            toggle(
              "shortestFirst",
              "Prednosť pri najkratšej smene",
              "Ak je najkratších smien viac, tento vodič dostane auto vyhradené na najkratšiu smenu namiesto preferovaného auta.",
            )}
          {v.preferredCar &&
            toggle(
              "carPriority",
              "Prednosť pri pridelení auta",
              "Ak rovnaké auto chcú dvaja vodiči v rovnakom čase, dostane ho vodič so zapnutou prednosťou. Najkratšia smena má naďalej vyhradené auto.",
            )}
          {select(
            "status",
            "Stav vodiča",
            ["Aktívny", "Neaktívny", "Archivovaný"].map((k) => [k, k]),
          )}
          <label>
            Poznámky
            <textarea
              rows={3}
              value={v.notes || ""}
              onChange={(e) => field("notes", e.target.value)}
            />
          </label>
        </>
      )}
      {tab === 1 && (
        <>
          {select(
            "kind",
            "Typ vodiča",
            ["Bežný", "Víkendový", "Flexibilný", "Individuálny"].map((k) => [
              k,
              k,
            ]),
          )}
          <h4>Kedy môže pracovať?</h4>
          {v.kind !== "Víkendový" && (
            <div className="row">
              <button type="button" onClick={() => field("days", "1234567")}>
                Každý deň
              </button>
              <button type="button" onClick={() => field("days", "12345")}>
                Po – Pi
              </button>
              <button type="button" onClick={() => field("days", "67")}>
                Iba víkendy
              </button>
            </div>
          )}
          <Days
            value={
              v.kind === "Víkendový" ? v.days.replace(/[1-5]/g, "") : v.days
            }
            weekend={v.kind === "Víkendový"}
            onChange={(days) => field("days", days)}
          />
          <Switch
            label="Pracuje každú sobotu aj nedeľu"
            checked={v.everyWeekend}
            help="V oba dni musí mať smenu, okrem schváleného voľna. Sobotná smena musí byť kratšia ako nedeľná."
            change={(on) =>
              patch({
                everyWeekend: on,
                days: on
                  ? [...new Set([...v.days, "6", "7"])].sort().join("")
                  : v.days,
              })
            }
          />
          {toggle(
            "flexThree",
            "Aspoň tri smeny za týždeň",
            "V každom celom týždni od pondelka do nedele. Po jednej alebo dvoch smenách nasledujú aspoň dva dni voľna. Povinný odpočinok po nočnej zostáva.",
          )}
          {toggle(
            "sundayDayOnly",
            "V nedeľu iba denná smena",
            "Vylúči nočnú smenu 2, 24-hodinovú smenu 4 aj iné smeny končiace v pondelok.",
          )}
          {weekendOnly(v) && (
            <p>
              Pri plánovaní víkendov má vodič prednosť. Hodiny sa evidujú
              samostatne. Vodič sa neporovnáva s celotýždňovými vodičmi.
            </p>
          )}
          <label>
            Opakovanie smien
            <select value={mode} onChange={(e) => choose(e.target.value)}>
              <option value="none">Bez cyklu</option>
              <option value="pair">2 dni práca / 2 dni voľno</option>
              <option value="custom">Vlastný cyklus</option>
            </select>
          </label>
          {active && (
            <>
              {input("anchor", "Prvý deň cyklu", "date")}
              {mode === "custom" && (
                <div className="dayPick">
                  {[...v.pattern].map((c, i) => (
                    <button
                      key={i}
                      type="button"
                      aria-pressed={c === "1"}
                      onClick={() =>
                        field(
                          "pattern",
                          v.pattern.slice(0, i) +
                            (c === "1" ? "0" : "1") +
                            v.pattern.slice(i + 1),
                        )
                      }
                    >
                      {i + 1}. {c === "1" ? "Práca" : "Voľno"}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => field("pattern", v.pattern + "0")}
                  >
                    + Deň
                  </button>
                  <button
                    type="button"
                    disabled={v.pattern.length === 1}
                    onClick={() => field("pattern", v.pattern.slice(0, -1))}
                  >
                    − Deň
                  </button>
                </div>
              )}
              {v.anchor && (
                <div className="previewDays">
                  {Array.from({ length: 8 }, (_, i) => {
                    let d = new Date(v.anchor + "T12:00");
                    d.setDate(d.getDate() + i);
                    return (
                      <div
                        key={i}
                        className={
                          v.pattern[i % v.pattern.length] === "1" ? "onDay" : ""
                        }
                      >
                        <small>
                          {d.getDate()}. {d.getMonth() + 1}.
                        </small>
                        {v.pattern[i % v.pattern.length] === "1"
                          ? "Práca"
                          : "Voľno"}
                      </div>
                    );
                  })}
                </div>
              )}
              <Switch
                label="Cyklus je povinný"
                checked={!v.soft}
                change={(on) => field("soft", !on)}
                help={
                  v.soft
                    ? "Generátor môže zvoliť aj iné dni."
                    : v.pattern === "1100"
                      ? "Oba pracovné dni dostanú smenu, po nich nasledujú dva dni voľna. Výnimkou je schválené voľno."
                      : "Voľné dni zostanú voľné. V pracovné dni môže vodič dostať smenu."
                }
              />
            </>
          )}
          {toggle(
            "weekly",
            "Vyžadovať týždennú dostupnosť",
            "Bez potvrdenej dostupnosti sa smena nepridelí.",
          )}
        </>
      )}
      {tab === 2 && (
        <>
          <p>
            Pri každej smene vyberte, či ju vodič môže jazdiť. Prednostnú smenu
            dostane, ak to ostatné pravidlá dovolia.
          </p>
          {v.sundayDayOnly && (
            <p>
              V nedeľu sú povolené len denné smeny. Toto pravidlo môžete zmeniť
              v časti Pracovné dni.
            </p>
          )}
          {keys(types).map((c) => {
            const t = types[c];
            return (
              <div className="position" key={c}>
                <Code c={c} types={types} />
                <div>
                  {title(c, t)}
                  <small>
                    {[
                      ...new Set(
                        [...t.days].map((n) =>
                          t.times[+n - 1].replace("-", " – "),
                        ),
                      ),
                    ].join(" / ")}
                  </small>
                </div>
                <select
                  aria-label={"Smena " + c}
                  value={status(c)}
                  onChange={(e) => setStatus(c, e.target.value)}
                >
                  <option value="yes">Môže jazdiť</option>
                  <option value="prefer">Uprednostniť</option>
                  <option value="no">Nesmie jazdiť</option>
                </select>
              </div>
            );
          })}
          {status("4") !== "no" && (
            <div className="panel">
              <b>Kedy môže jazdiť 24-hodinovú smenu?</b>
              <p>
                Výber platí iba pre smenu 4. Na ostatné smeny sa vzťahujú bežné
                pracovné dni.
              </p>
              <Days
                value={v.longDays ?? "1234567"}
                onChange={(x) => field("longDays", x)}
              />
              <small>
                Prednosť majú pracovné dni a obmedzenie nedeľnej nočnej.
              </small>
            </div>
          )}
          {toggle(
            "h",
            "Hlavný telefón",
            "Platí pre denné pridelenie. Pri odovzdaní ho môže prevziať každý vodič smeny 2.",
          )}
          {toggle("v", "Vedľajší telefón")}
        </>
      )}
      {tab === 3 && (
        <>
          {weekendOnly(v) ? (
            <p>
              Víkendový vodič má vlastný súčet hodín. Ak potrebuješ určiť
              rozsah, nastav mu vlastné minimum alebo maximum.
            </p>
          ) : (
            toggle("fair", "Vyrovnávať hodiny s bežnými vodičmi")
          )}
          <p>Prázdne políčko znamená, že tento limit nie je nastavený.</p>
          {input("target", "Cieľ hodín za mesiac", "number")}
          <div className="inputPair">
            {input("minH", "Najmenej hodín", "number")}
            {input("maxH", "Najviac hodín", "number")}
          </div>
          <div className="inputPair">
            {input("minN", "Najmenej smien", "number")}
            {input("maxN", "Najviac smien", "number")}
          </div>
          {select("streak", "Najviac pracovných dní za sebou", [
            ["", "3 dni · bežný limit"],
            ["1", "1 deň"],
            ["2", "2 dni"],
            ["3", "3 dni"],
          ])}
        </>
      )}
      {tab === 4 && (
        <>
          <p>
            Práva platia po prihlásení osobným PIN-om. Spoločný PIN umožňuje iba
            prezeranie.
          </p>
          {select("pick", "Výber vlastných smien", [
            ["", "Zakázaný"],
            ["Schválenie", "So schválením správcu"],
            ["Priamo", "Bez schválenia"],
          ])}
          {toggle("availability", "Zadávať dostupnosť")}
          {toggle("swap", "Žiadať o výmenu")}
          {toggle("off", "Žiadať o voľno")}
        </>
      )}
      {warning && (
        <p role="alert" className="warn">
          {warning}
        </p>
      )}
      <div className="profileActions">
        <button className="gold">
          <Check />
          Uložiť profil
        </button>
      </div>
    </form>
  );
}
