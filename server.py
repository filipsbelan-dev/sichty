from engine import *
import os, json, sqlite3, hashlib, hmac, secrets, getpass, sys, threading
from flask import Flask, request, jsonify
from werkzeug.security import generate_password_hash, check_password_hash
from contextlib import contextmanager
from pathlib import Path
from urllib.parse import urlparse

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 1000000
env = os.environ
pg = env.get("DATABASE_URL")
db = env.get("TAXI_DB", "taxi.db")
origin = env.get("ORIGIN") or env.get("RENDER_EXTERNAL_URL") or "http://127.0.0.1:5180"
tables = list(seed())


def dump(x):
    return json.dumps(x, ensure_ascii=False)


@contextmanager
def tx(actor="system"):
    if pg:
        import psycopg

        conn = psycopg.connect(pg,connect_timeout=12,prepare_threshold=None)
    else:
        conn = sqlite3.connect(db, timeout=30)
        conn.execute("pragma foreign_keys=on")
        conn.execute("begin immediate")
        conn.create_function("actor", 0, lambda: actor)

    def q(sql, *args):
        return conn.execute(sql.replace("?", "%s") if pg else sql, args)

    try:
        if pg:
            q("set local search_path to papucka")
            q("select pg_advisory_xact_lock(719223)")
            q("select set_config('taxi.actor',?,true)", actor)
        yield q
        conn.commit()
    except:
        conn.rollback()
        raise
    finally:
        conn.close()


def load(q):
    state = {
        t: {i: json.loads(x) for i, x in q(f"select id,data from {t}")} for t in tables
    }

    # Earlier clients could overwrite operating rules with generator form fields.
    # Recover only absent fields, preserving explicit False and empty intervals.
    cfg = state["settings"].get("main")
    if cfg is not None:
        for field in ("from", "to", "mode", "only", "selected"):
            cfg.pop(field, None)
        missing = DEFAULT_SETTINGS.keys() - cfg.keys()
        if missing:
            for (delta,) in q("select delta from history order by rev desc"):
                for table, key, before, after in json.loads(delta):
                    if table == "settings" and key == "main":
                        for old in (after, before):
                            for field in list(missing):
                                if old and field in old:
                                    cfg[field] = old[field]
                                    missing.remove(field)
                if not missing:
                    break
            for field in missing:
                cfg[field] = DEFAULT_SETTINGS[field]
    return state


def rev(q):
    return q("select coalesce(max(rev),0) from history").fetchone()[0]


def save(q, old, s, user, act, reason=""):
    delta = []
    if act not in ["Obnoviť", "Použiť"]:
        for source in ["draft", "live"]:
            remaining = {
                (r["u"], r["d"]) for r in s[source].values() if r["u"]
            } | transferred_days(s[source].values())
            for key, prior in old[source].items():
                if prior == s[source].get(key):
                    continue
                u, d = prior["u"], prior["d"]
                if u and required_day(s, u, d):
                    need(
                        (u, d) in remaining,
                        f"{s['drivers'][u]['name']} · {d} je {requirement(s['drivers'][u],d)}. Najprv schváľte voľno alebo upravte profil.",
                    )
    changed = {
        j[:7]
        for t in ["draft", "live"]
        for j in old[t].keys() | s[t].keys()
        if old[t].get(j) != s[t].get(j)
    }
    for m in changed:
        need(
            old["periods"].get(m, {}).get("status") not in ["Uzamknutý", "Archivovaný"],
            "Najskôr odomknite mesiac " + m,
        )
        if user == "admin" and act != "Publikovať":
            s["periods"][m] = {
                "status": "Vygenerovaný" if act == "Použiť" else "Rozpracovaný"
            }
    for j in old["live"].keys() | s["live"].keys():
        a, b = old["live"].get(j, {}), s["live"].get(j, {})
        if a != b and a:
            for u in {a.get("u"), b.get("u")} - {None, ""}:
                s["alerts"][uid()] = dict(
                    u=u, text="Zmena smeny " + j[:10], d=str(datetime.now(Z).date())
                )

    for t in tables:
        for i in old[t].keys() | s[t].keys():
            a = old[t].get(i)
            b = s[t].get(i)
            if a == b:
                continue
            delta.append([t, i, a, b])
            if b is None:
                q(f"delete from {t} where id=?", i)
            else:
                q(
                    f"insert into {t} values(?,?) on conflict(id) do update set data=excluded.data",
                    i,
                    dump(b),
                )
    for t, i, a, b in delta:
        if t in ["draft", "live"]:
            q("delete from positions where version=? and slot=?", t, i)
            if b:
                q(
                    "insert into positions values(?,?,?,?,?,?,?)",
                    t,
                    i,
                    b["d"],
                    b["c"],
                    b["start"],
                    b["end"],
                    int(bool(b.get("lock"))),
                )
                if b["u"]:
                    q(
                        "insert into assignments values(?,?,?,?,?)",
                        t,
                        i,
                        b["u"],
                        b.get("car") or None,
                        b["p"] or None,
                    )
        if b and t == "types":
            q("delete from shift_times where code=?", i)
            for n, tm in enumerate(b["times"]):
                q("insert into shift_times values(?,?,?,?)", i, n + 1, *tm.split("-"))
        if b and t == "templates":
            q("delete from template_slots where template=?", i)
            for n, c in enumerate(b["codes"].split()):
                q("insert into template_slots values(?,?,?)", i, n, c)
        if b and t == "leave":
            q("delete from time_off where id=?", i)
            q("insert into time_off values(?,?,?,?)", i, b["u"], b["d"], b["to"])
        if b and t == "avail":
            q("delete from weekly where id=?", i)
            q(
                "insert into weekly values(?,?,?,?)",
                i,
                b["u"],
                b["d"],
                int(bool(b["ok"])),
            )
    q(
        "insert into history values(?,?,?,?,?,?)",
        rev(q) + 1,
        user,
        datetime.now(Z).isoformat(timespec="seconds"),
        act,
        reason,
        dump(delta),
    )


def tag(pin):
    need(
        isinstance(pin, str) and pin.isascii() and pin.isdigit() and len(pin) == 4,
        "PIN musí mať štyri číslice",
    )
    return hmac.new(env["PEPPER"].encode(), pin.encode(), "sha256").hexdigest()


def pinset(q, i, pin):
    if pin:
        key = tag(pin)
        need(
            not q("select id from identities where tag=? and id<>?", key, i).fetchone(),
            "PIN nie je dostupný",
        )
        q(
            "insert into identities values(?,?,?) on conflict(id) do update set digest=excluded.digest,tag=excluded.tag",
            i,
            key,
            generate_password_hash(pin + env["PEPPER"]),
        )
    else:
        q("delete from identities where id=?", i)
    q("delete from sessions where actor=?", i)
    q("delete from subscriptions where actor=?", i)


def setup(admin, reader, demo=False):
    with tx() as q:
        if pg:
            if not q("select to_regnamespace('papucka') is not null").fetchone()[0]:
                q("create schema papucka")
            q("revoke all on schema papucka from public")
        for sql in Path("migrations/001.sql").read_text().split(";"):
            if sql.strip():
                q(sql)
        for t in tables:
            q(f"create table if not exists {t}(id text primary key,data text not null)")
        for statement in Path("migrations/002.sql").read_text().split(";"):
            if statement.strip():
                q(statement)
        for t in tables + [
            "shift_times",
            "template_slots",
            "positions",
            "assignments",
            "time_off",
            "weekly",
        ]:
            if pg:
                q(f"alter table {t} enable row level security")
                q(f"alter table {t} force row level security")
                q(f"drop policy if exists backend on {t}")
                actor = "current_setting('taxi.actor',true)"
                privileged = f"{actor} in ('system','admin')"
                access = privileged
                check = privileged
                if t in ["requests", "avail", "alerts", "draft", "live"]:
                    owner = f"(data::jsonb->>'u')={actor}"
                    if t in ["draft", "live"]:
                        access += f" or ({actor}<>'reader' and (data::jsonb->>'u')='' and coalesce((data::jsonb->>'lock')::boolean,false)=false)"
                        owner += f" and exists(select 1 from drivers where id={actor} and data::jsonb->>'pick'='Priamo')"
                    elif t == "alerts":
                        owner = f"({owner} or data::jsonb->>'u'='admin')"
                    elif t == "avail":
                        access += f" or ({actor}<>'reader' and {owner})"
                    check += f" or ({actor}<>'reader' and {owner})"
                if t in ["weekly", "assignments", "positions"]:
                    if t == "weekly":
                        access += f" or ({actor}<>'reader' and driver={actor})"
                    elif t == "positions":
                        access += f" or {actor}<>'reader'"
                    check += (
                        f" or ({actor}<>'reader'"
                        + (f" and driver={actor}" if t != "positions" else "")
                        + ")"
                    )
                q(
                    f"create policy backend on {t} for all using ({access}) with check ({check})"
                )
                q(f"drop policy if exists lookup on {t}")
                q(
                    f"create policy lookup on {t} for select using (current_setting('taxi.actor',true) is not null)"
                )
            else:
                for op in ["insert", "update", "delete"]:
                    guard = (
                        "actor()='reader'"
                        if t
                        in [
                            "requests",
                            "avail",
                            "alerts",
                            "draft",
                            "live",
                            "weekly",
                            "assignments",
                            "positions",
                        ]
                        else "actor() not in ('system','admin')"
                    )
                    if t in ["requests", "avail", "draft", "live"] and op != "delete":
                        guard += " or (actor() not in ('system','admin') and json_extract(new.data,'$.u')<>actor())"
                    if t in ["draft", "live"] and op == "update":
                        guard += " or (actor() not in ('system','admin') and (json_extract(old.data,'$.u')<>'' or json_extract(old.data,'$.lock')=1))"

                    q(
                        f"create trigger if not exists guard_{t}_{op} before {op} on {t} when {guard} begin select raise(abort,'Zakázané'); end"
                    )
        if pg:
            q(
                "revoke all on all tables in schema papucka from public,anon,authenticated"
            )
        need(not rev(q), "Databáza už je inicializovaná")
        pinset(q, "admin", admin)
        pinset(q, "reader", reader)
        s = seed()
        if demo:
            for v in s["drivers"].values():
                v.update(h=True, v=True, long=True)
            s["settings"]["main"]["confirmed"] = True
            m = datetime.now(Z).strftime("%Y-%m-01")
            s["draft"] = {
                r["id"]: r
                for r in solve(
                    s, [add(m, i) for i in range(31) if add(m, i)[:7] == m[:7]]
                )["rows"]
            }
            s["live"] = s["draft"].copy()
        save(q, load(q), s, "system", "Inicializácia")


def visible(s, user):
    if user == "admin":
        warnings = {}
        rows = list(s["draft"].values())
        for month in {r["d"][:7] for r in rows}:
            try:
                validate(s, rows, [month])
                check_cycles(s, rows, [r["d"] for r in rows if r["d"][:7] == month])
            except ValueError as ex:
                warnings[month] = str(ex)
        return dict(s, draftWarnings=warnings)
    out = {k: s[k] for k in ["live", "news", "types"]}
    out["live"] = {
        i: {k: v for k, v in r.items() if k != "replacedDriver"}
        for i, r in s["live"].items()
    }
    out["cars"] = {
        k: {"name": v["name"], "plate": v.get("plate", "")}
        for k, v in s["cars"].items()
        if any(r.get("car") == k for r in s["live"].values())
    }
    out["drivers"] = {
        i: {k: v[k] for k in ["name", "color", "tel"] if k in v}
        for i, v in s["drivers"].items()
    }
    out["settings"] = {
        "main": {
            k: v for k, v in s["settings"]["main"].items() if k in ["split", "handover"]
        }
    }
    if user != "reader":
        out["drivers"][user] = s["drivers"][user]
        for t in ["avail", "requests", "alerts", "leave"]:
            out[t] = {i: v for i, v in s[t].items() if v["u"] == user}
    return out


def replace(s, rows, months):
    for r in rows:
        s["draft"][r["id"]] = r
    validate(s, list(s["draft"].values()), months)


def candidates(s, r):
    out = []
    m = r["d"][:7]
    for u, v in s["drivers"].items():
        if u == r["u"]:
            continue
        rows = [t for t in s["draft"].values() if t["u"] == u]
        h = sum(minutes(s, t, m) for t in rows)
        reason = ""
        try:
            validate(
                s,
                [
                    dict(t, u=u, p=t.get("previousPhone") or t["p"]) if t == r else t
                    for t in s["draft"].values()
                ],
                [m],
            )
        except ValueError as e:
            reason = str(e)

        def label(t):
            return t["d"] + " · " + t["c"] if t else "—"

        out.append(
            dict(
                u=u,
                h=round(h / 60, 2),
                after=round((h + minutes(s, r, m)) / 60, 2),
                before=label(
                    max(
                        [x for x in rows if x["d"] < r["d"]],
                        key=lambda x: x["d"],
                        default=None,
                    )
                ),
                next=label(
                    min(
                        [x for x in rows if x["d"] > r["d"]],
                        key=lambda x: x["d"],
                        default=None,
                    )
                ),
                reason=reason,
                fair=fair(v),
            )
        )
    return sorted(out, key=lambda a: (bool(a["reason"]), not a["fair"], a["h"]))


def record_transfer(s, old, new):
    if old["u"] == new["u"]:
        return
    if not new["u"] or new["u"] == old.get("replacedDriver"):
        new.pop("replacedDriver", None)
    elif old["u"] and (
        required_day(s, old["u"], old["d"]) or s["drivers"][old["u"]].get("flexThree")
    ):
        new.setdefault("replacedDriver", old["u"])


def chain(s, r):
    need(not r.get("lock") and not r.get("actual"), "Smena je zamknutá")
    d = r["d"]
    rows = list(s["draft"].values())
    for t in rows:
        if (
            t["d"] != d
            or not t["u"]
            or t["id"] == r["id"]
            or t.get("lock")
            or t.get("actual")
            or why(s, r, t["u"])
        ):
            continue
        for u in s["drivers"]:
            if u in [t["u"], r["u"]] or why(s, t, u):
                continue
            trial = [dict(r, u=t["u"]), dict(t, u=u)]
            try:
                validate(s, [a for a in rows if a not in [r, t]] + trial, [d[:7]])
            except ValueError:
                continue
            record_transfer(s, r, trial[0])
            return trial
    return []


def unassign(s, req, i):
    s["leave"][i] = req.copy()
    affected = []
    for k, r in s["draft"].items():
        if r["u"] == req["u"] and req["d"] <= r["d"] <= req["to"]:
            need(
                not r.get("lock") and not r.get("actual"),
                "Najskôr skontrolujte uzamknutú alebo vykázanú smenu " + k,
            )
            affected.append(k)
            s["draft"][k] = dict(r, u="", p="", previousPhone=r["p"])
    s["leave"][i]["affected"] = affected


def update(s, x, user):
    a = x["action"]
    i = x.get("id", "")
    v = x.get("value", {})
    admin = user == "admin"
    u = x.get("u") if admin else user

    def alert(u, msg):
        s["alerts"][uid()] = dict(u=u, text=msg, d=str(datetime.now(Z).date()))

    def check(permission):
        need(admin or s["drivers"][u].get(permission), "Chýba oprávnenie")

    if a == "Dostupnosť":
        check("availability")
        d = v["d"]
        day(d)
        if v["state"] == "Interval":
            interval(d, v["time"])
        need(v["state"] in ["Áno", "Nie", "Neznáma", "Interval", "Smeny"])
        s["avail"][u + d] = dict(
            u=u,
            d=d,
            state=v["state"],
            time=v.get("time", ""),
            codes=v.get("codes", ""),
            ok=admin or not s["settings"]["main"]["approval"],
        )
    elif a in ["Voľno", "Výmena", "Výber"]:
        check({"Voľno": "off", "Výmena": "swap", "Výber": "pick"}[a])
        if a == "Voľno":
            need(day(v["d"]) <= day(v["to"]))
            req = dict(u=u, d=v["d"], to=v["to"], reason=v["reason"])
        else:
            r = s["live"][i]
            need(
                not r.get("lock") and r == s["draft"][i],
                "Smena je zamknutá alebo sa pripravuje zmena",
            )
            need((a == "Výmena" and r["u"] == u) or (a == "Výber" and not r["u"]))
            target = v.get("target", "") if a == "Výmena" else u
            need(target in s["drivers"] and target != r["u"])
            trial = dict(r, u=target)
            for t in ["draft", "live"]:
                validate(
                    s,
                    [trial if j == i else row for j, row in s[t].items()],
                    [r["d"][:7]],
                )
            if a == "Výber" and s["drivers"][u]["pick"] == "Priamo":
                s["live"][i] = s["draft"][i] = trial
                alert("admin", "Priamy zápis " + i)
                return
            req = dict(u=u, d=r["d"], row=r, target=target)
        if admin and a == "Voľno":
            unassign(s, req, uid())
        else:
            s["requests"][uid()] = dict(req, kind=a, status="Čaká")
            alert("admin", a + " · " + req["d"])
    else:
        need(admin, "Chýba oprávnenie")
        if a in ["Schváliť", "Zamietnuť"]:
            req = s["requests"][i]
            need(req["status"] == "Čaká")
            if a == "Schváliť":
                if req["kind"] == "Voľno":
                    unassign(s, req, i)
                else:
                    r = req["row"]
                    j = r["id"]
                    need(
                        r == s["draft"][j] == s["live"][j] and not r.get("lock"),
                        "Smena bola zmenená",
                    )
                    replace(s, [dict(r, u=req["target"])], [r["d"][:7]])
                    s["live"][j] = s["draft"][j]
                    validate(s, list(s["live"].values()), [r["d"][:7]])
                    alert(req["target"], "Pridelená smena " + j)
            req["status"] = "Schválené" if a == "Schváliť" else "Zamietnuté"
            alert(req["u"], req["kind"] + " · " + req["status"])
        elif a == "Šablóna":
            d = x["d"]
            day(d)
            t = s["templates"][i]
            need(t in templates(s, d), "Šablóna nie je povolená")
            need(not any(r["d"] == d for r in s["draft"].values()), "Deň už má pozície")
            replace(s, positions(s, d, t), [d[:7]])
        elif a == "Presun":
            r = s["draft"][i]
            t = s["draft"][v["to"]]
            need(
                r["u"]
                and not t["u"]
                and not any(a.get("lock") or a.get("actual") for a in [r, t]),
                "Vyberte voľnú, nezamknutú pozíciu",
            )
            replace(
                s,
                [
                    dict(r, u="", car="", p=""),
                    dict(t, u=r["u"], car=r.get("car", ""), p=r["p"]),
                ],
                {r["d"][:7], t["d"][:7]},
            )
        elif a == "Prideliť autá":
            need(len(i) == 7 and day(i + "-01").isoformat()[:7] == i)
            selected = [r for r in s["draft"].values() if r["d"].startswith(i)]
            need(selected, "Najprv pripravte mesačný návrh.")
            assign_cars(
                s,
                selected,
                [r for r in s["draft"].values() if not r["d"].startswith(i)],
            )
            validate(s, list(s["draft"].values()), [i])
        elif a == "Smena":
            r = s["draft"][i]
            if r.get("lock"):
                need(v == {"lock": False}, "Najskôr odomknite smenu")
            need(
                set(v) <= set(["lock", "u", "p", "car", "actual"])
                and v.get("p", "") in ["", "h", "v"]
            )
            if v.get("actual"):
                need(0 <= float(v["actual"]) <= 25)
            t = dict(r, **v)
            record_transfer(s, r, t)
            if "car" in v and v["car"] != r.get("car", ""):
                need(
                    not v["car"] or v["car"] in s["cars"], "Vyberte existujúce vozidlo."
                )
                t["manualCar"] = bool(v["car"])
            if v.get("car") == "" and r.get("manualCar"):
                t.pop("manualCar", None)
            if t["u"] != r["u"] and r.get("actual"):
                need(not t.get("actual"), "Pred výmenou zrušte vykázané hodiny")
            if not t["u"]:
                t.update(p="", car="", actual="")
                t.pop("manualCar", None)
            if v.get("u") and r.get("previousPhone") and "p" not in v:
                t["p"] = r["previousPhone"]
            if t["u"]:
                t.pop("previousPhone", None)
            if (
                t["u"]
                and t["u"] != r["u"]
                and not t.get("manualCar")
                and t.get("car") == r.get("car")
            ):
                same = [
                    x for x in s["draft"].values() if x["d"] == r["d"] and x["id"] != i
                ]
                fixed = [x for x in s["draft"].values() if x["d"] != r["d"]]
                before = sum(bool(x.get("car")) for x in same + [r])
                assign_cars(s, same + [t], fixed)
                need(
                    sum(bool(x.get("car")) for x in same + [t]) >= before,
                    "Po zmene chýba vozidlo. Skontrolujte ručné pridelenia.",
                )
            elif t["u"] and t.get("car") != r.get("car") and t.get("car"):
                same = [
                    x for x in s["draft"].values() if x["d"] == r["d"] and x["id"] != i
                ]
                fixed = [x for x in s["draft"].values() if x["d"] != r["d"]]
                before = sum(bool(x.get("car")) for x in same)
                assign_cars(s, same, fixed + [t])
                need(
                    sum(bool(x.get("car")) for x in same) >= before,
                    "Auto je obsadené a pre druhého vodiča nie je voľná náhrada.",
                )
            replace(s, [t], [r["d"][:7]])
        elif a == "Stav":
            need(
                v["status"]
                in ["Rozpracovaný", "Čakajúci na kontrolu", "Uzamknutý", "Archivovaný"]
            )
            need(day(i + "-01").isoformat()[:7] == i)
            s["periods"][i] = dict(status=v["status"])
        elif a == "Publikovať":
            need(
                s["periods"].get(i, {}).get("status")
                not in ["Uzamknutý", "Archivovaný"],
                "Najskôr odomknite mesiac",
            )
            s["periods"][i] = dict(status="Publikovaný")
            need(len(i) == 7 and s["settings"]["main"].get("confirmed"))
            plan = {j: r for j, r in s["draft"].items() if j.startswith(i)}
            need(plan, "Prázdny mesiac")
            check_cycles(s, plan.values(), [r["d"] for r in plan.values()])
            for u, w in s["drivers"].items():
                if w["status"] == "Aktívny":
                    need(
                        sum(r["u"] == u for r in plan.values())
                        >= int(w.get("minN") or 0)
                        and sum(
                            minutes(s, r, i) for r in s["draft"].values() if r["u"] == u
                        )
                        >= 60 * float(w.get("minH") or 0),
                        "Nesplnené minimum · " + w["name"],
                    )
                    alert(u, "Publikovaný rozpis " + i)
            s["live"] = {
                j: r for j, r in s["live"].items() if not j.startswith(i)
            } | plan
            validate(s, list(s["live"].values()), [i])
        elif a == "Potvrdiť časy":
            times = x["times"]
            shift = s["types"]["3"]
            need(
                len(times) == 7
                and times[:4] == shift["times"][:4]
                and times[6] == shift["times"][6],
                "Zmenili sa časy mimo piatka a soboty.",
            )
            for tm in times[4:6]:
                interval("2027-01-01", tm)
            shift["times"] = times
            s["settings"]["main"]["confirmed"] = True
        elif a == "Uložiť":
            t = x["table"]
            need(t in ["drivers", "types", "templates", "cars", "settings", "news"])
            if t == "types":
                need(
                    i
                    and len(v["times"]) == 7
                    and len(i.split()) == 1
                    and i.strip() == i
                )
                need(
                    v["days"]
                    and set(v["days"]) <= set("56" if i in ["3+", "-3"] else "1234567"),
                    "Vyberte povolené pracovné dni.",
                )
                if i in ["2", "4", "3+"]:
                    v["rest"] = max(2, int(v.get("rest") or 0))
                if i == "4":
                    need(
                        all(t.split("-")[0] == t.split("-")[1] for t in v["times"]),
                        "Smena 4 musí končiť v rovnakom čase na druhý deň.",
                    )
                for tm in v["times"]:
                    interval("2027-01-01", tm)
            if t == "templates":
                need(
                    v["name"].strip()
                    and v["codes"].split()
                    and (v.get("date") or v["days"]),
                    "Doplňte názov, smeny a dni.",
                )
                for n in ("" if v.get("date") else v["days"]):
                    positions(s, add("2027-01-04", int(n) - 1), v)
                if v.get("date"):
                    positions(s, v["date"], v)
            if t == "cars":
                if i in s["cars"]:
                    v = {**s["cars"][i], **v}
                need(
                    not any(
                        k != i
                        and c.get("plate", "").upper().replace(" ", "")
                        == v["plate"].upper().replace(" ", "")
                        for k, c in s["cars"].items()
                    ),
                    "Vozidlo s týmto EČV už existuje.",
                )
            if t == "drivers":
                for flag in ("carPriority", "shortestFirst"):
                    if flag not in v and s["drivers"].get(i, {}).get(flag):
                        v[flag] = True
                    need(type(v.get(flag, False)) is bool)
                if "flexThree" not in v and s["drivers"].get(i, {}).get("flexThree"):
                    v["flexThree"] = True
                need(type(v.get("flexThree", False)) is bool)
                if v.get("preferredCar"):
                    need(v["preferredCar"] in s["cars"], "Vyberte existujúce auto.")
                if (
                    "preferredCar" not in v
                    and i in s["drivers"]
                    and s["drivers"][i].get("preferredCar")
                ):
                    v["preferredCar"] = s["drivers"][i]["preferredCar"]
                if "sundayDayOnly" in v:
                    need(
                        type(v["sundayDayOnly"]) is bool,
                        "Skontrolujte nastavenie nedeľnej smeny.",
                    )
                elif i in s["drivers"] and s["drivers"][i].get("sundayDayOnly"):
                    v["sundayDayOnly"] = True
                if "longDays" not in v and "longDays" in s["drivers"].get(i, {}):
                    v["longDays"] = s["drivers"][i]["longDays"]
                if "longDays" in v:
                    days = v["longDays"]
                    need(
                        isinstance(days, str)
                        and set(days) <= set("1234567")
                        and (
                            not v.get("long")
                            or any(
                                d in v["days"]
                                and not (d == "7" and v.get("sundayDayOnly"))
                                for d in days
                            )
                        ),
                        "Vyberte povolený deň pre 24-hodinovú smenu.",
                    )
                if v.get("streak"):
                    need(
                        int(v["streak"]) <= 3,
                        "Vodič môže pracovať najviac tri dni za sebou.",
                    )
                if v.get("everyWeekend"):
                    need(
                        "6" in v["days"] and "7" in v["days"],
                        "Pre povinný víkend vyberte sobotu aj nedeľu.",
                    )
                if v.get("pattern"):
                    if v["pattern"] in ("2/2", "2,2"):
                        v["pattern"] = "1100"
                    cycle(v, "2027-01-01")
                if v["status"] != "Aktívny":
                    s["alerts"][uid()] = dict(
                        u="admin",
                        text="Skontrolujte smeny vodiča " + v["name"],
                        d=str(datetime.now(Z).date()),
                    )
                for k in ["minN", "maxN", "streak"]:
                    if v.get(k):
                        need(0 <= int(v[k]) <= 366)
                need(set(v["days"]) <= set("1234567"))
            if t == "types":
                need(0 <= int(v.get("rest") or 0) <= 365)
                if i == "3" and s["types"][i]["times"][4:6] != v["times"][4:6]:
                    s["settings"]["main"]["confirmed"] = False
            if t == "settings":
                need(i == "main", "Neznáme nastavenia prevádzky.")
                allowed = DEFAULT_SETTINGS.keys() | {"split", "confirmed"}
                patch = {k: value for k, value in v.items() if k in allowed}
                need(
                    patch, "Formulár neobsahuje nastavenia prevádzky. Obnovte stránku."
                )
                v = DEFAULT_SETTINGS | s["settings"]["main"] | patch
                for field in ("approval", "handover", "split", "confirmed"):
                    if field in v:
                        need(
                            type(v[field]) is bool, "Skontrolujte nastavenia prevádzky."
                        )
                for p in ["h", "v"]:
                    if v.get(p):
                        interval("2027-01-01", v[p])
            s[t][i or uid()] = v
            if t == "news":
                for u in s["drivers"]:
                    alert(u, "Nový oznam · " + v["text"][:70])
        elif a == "Odstrániť":
            need(x["table"] in ["templates", "leave", "news", "avail"])
            del s[x["table"]][i]
        else:
            raise ValueError("Neznáma akcia")


def reminders():
    with tx() as q:
        s = load(q)
        old = json.loads(dump(s))
        d = add(str(datetime.now(Z).date()), 1)
        for i, r in s["live"].items():
            if r["d"] == d:
                s["alerts"]["tomorrow" + i] = dict(
                    u=r["u"] or "admin",
                    text=("Zajtrajšia smena " if r["u"] else "Neobsadená smena ")
                    + r["c"]
                    + " · "
                    + r["a"],
                    d=d,
                )
        for u, v in s["drivers"].items():
            if (
                v.get("weekly")
                and v["status"] == "Aktívny"
                and not s["avail"].get(u + d, {}).get("ok")
            ):
                s["alerts"]["missing" + u + d] = dict(
                    u=u, text="Chýba potvrdená dostupnosť na " + d, d=d
                )
        items = [v for i, v in s["alerts"].items() if v != old["alerts"].get(i)]
        if items:
            save(q, old, s, "system", "Pripomienky")
    notify(items)


def notify(items):
    if not env.get("VAPID_PRIVATE"):
        return
    from pywebpush import webpush

    with tx() as q:
        subs = list(q("select actor,data from subscriptions"))
    for item in items:
        for u, sub in subs:
            if u == item["u"]:
                try:
                    webpush(
                        json.loads(sub),
                        dump(item),
                        vapid_private_key=env["VAPID_PRIVATE"],
                        vapid_claims={"sub": env["VAPID_CONTACT"]},
                        timeout=5,
                    )
                except Exception:
                    app.logger.warning("Nepodarilo sa doručiť push")


@app.after_request
def headers(r):
    r.headers.update(
        {
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
            "Content-Security-Policy": "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; object-src 'none'; base-uri 'none'",
        }
    )
    return r


@app.errorhandler(Exception)
def err(e):
    if isinstance(e, ScheduleIssue):
        return jsonify(error=str(e), target=e.target), 400
    if isinstance(e, ValueError):
        return jsonify(error=str(e)), 400
    if isinstance(e, (KeyError, TypeError, IndexError)):
        app.logger.warning("Neúplné údaje pri spracovaní požiadavky", exc_info=True)
        if isinstance(e, KeyError) and e.args[0] in DEFAULT_SETTINGS:
            return (
                jsonify(
                    error="Chýbajú prevádzkové pravidlá. Skontrolujte telefóny a schvaľovanie dostupnosti.",
                    target={
                        "kind": "phone" if e.args[0] != "approval" else "operation"
                    },
                ),
                400,
            )
        return (
            jsonify(
                error="Aplikácii chýbajú údaje na spracovanie požiadavky. Obnovte stránku a skúste to znova."
            ),
            400,
        )
    app.logger.exception("Chyba")
    return jsonify(error="Chyba servera"), 500


@app.route("/")
def index():
    return app.send_static_file("index.html")


@app.route("/sw.js")
def sw():
    return app.send_static_file("sw.js")


@app.post("/api")
def api():
    need(request.headers.get("Origin") == origin and request.is_json, "Neplatný pôvod")
    x = request.json
    a = x["action"]
    now = int(time.time())
    token = hashlib.sha256(request.cookies.get("session", "").encode()).hexdigest()
    with tx() as q:
        if a == "Login":
            ip = request.remote_addr
            q("delete from attempts where at<?", now - 900)
            if (
                q("select count(*) from attempts where ip=?", ip).fetchone()[0] >= 6
                or q("select count(*) from attempts").fetchone()[0] >= 60
            ):
                return jsonify(error="Priveľa pokusov. Počkajte 15 minút."), 429
            pin = x["pin"]
            row = q("select id,digest from identities where tag=?", tag(pin)).fetchone()
            if (
                not row
                or not check_password_hash(row[1], pin + env["PEPPER"])
                or (
                    row[0] == "admin"
                    and env.get("ADMIN_EXTRA")
                    and not secrets.compare_digest(
                        str(x.get("extra", "")).encode(),
                        env.get("ADMIN_EXTRA", "").encode(),
                    )
                )
            ):
                q("insert into attempts values(?,?)", ip, now)
                return jsonify(error="Nesprávne prihlásenie"), 401
            cookie = secrets.token_urlsafe(40)
            ttl = 2592000 if x.get("remember") else 43200
            q("delete from sessions where expires<? or token=?", now, token)
            q(
                "insert into sessions values(?,?,?)",
                hashlib.sha256(cookie.encode()).hexdigest(),
                row[0],
                now + ttl,
            )
            res = jsonify(ok=True)
            res.set_cookie(
                "session",
                cookie,
                httponly=True,
                samesite="Strict",
                secure=origin.startswith("https"),
                max_age=ttl if x.get("remember") else None,
            )
            return res
        if a == "Logout":
            q("delete from sessions where token=?", token)
            res = jsonify(ok=True)
            res.delete_cookie("session")
            return res
        actor = q(
            "select actor from sessions where token=? and expires>?", token, now
        ).fetchone()
        if not actor:
            return jsonify(error="Prihláste sa"), 401
        user = actor[0]
    with tx(user) as q:
        need(
            q(
                "select actor from sessions where token=? and actor=? and expires>?",
                token,
                user,
                int(time.time()),
            ).fetchone()
        )
        s = load(q)
        n = rev(q)
        admin = user == "admin"
        if user not in ["admin", "reader"]:
            need(s["drivers"][user]["status"] == "Aktívny")
        if a == "State":
            return jsonify(
                **visible(s, user), user=user, rev=n, vapid=env.get("VAPID_PUBLIC", "")
            )
        need(user != "reader", "Iba čítanie")
        if a == "Push":
            sub = x["sub"]
            url = urlparse(sub["endpoint"])
            need(
                url.scheme == "https"
                and url.hostname
                in [
                    "fcm.googleapis.com",
                    "updates.push.services.mozilla.com",
                    "web.push.apple.com",
                ]
                and not url.port
                and not url.username
            )
            q("delete from subscriptions where endpoint=?", sub["endpoint"])
            q(
                "insert into subscriptions values(?,?,?)",
                user,
                sub["endpoint"],
                dump(sub),
            )
            return jsonify(ok=True)
        need(n == x["rev"], "Medzitým nastala zmena. Obnovte údaje.")
        old = json.loads(dump(s))
        i = x.get("id", "")
        if admin and a == "Kontrola":
            validate(s, list(s["draft"].values()), [i])
            check_cycles(
                s,
                s["draft"].values(),
                [r["d"] for r in s["draft"].values() if r["d"].startswith(i)],
            )
            return jsonify(ok=True)
        if admin and a == "História":
            return jsonify(list(q("select * from history order by rev desc limit 100")))
        if admin and a == "Reťaz":
            trial = chain(s, s["draft"][i])
            need(
                trial,
                "Bez reťazovej náhrady. V generátore zvoľte inú šablónu pre " + i[:10],
            )
            return jsonify(trial)
        if admin and a == "Náhrada":
            return jsonify(candidates(s, s["draft"][i]))
        if admin and a == "Generovať":
            need(
                len(x["dates"]) <= 366
                and all(day(d).isoformat() == d for d in x["dates"])
            )
        else:
            if admin and a == "Potvrdiť reťaz":
                trial = chain(s, s["draft"][i])
                need(trial and trial == x["rows"], "Zmenené podmienky")
                replace(s, trial, [i[:7]])
            elif admin and a == "Použiť":
                result = json.loads(
                    q(
                        "select data from proposals where id=? and rev=?", i, n
                    ).fetchone()[0]
                )
                dates = {r["d"] for r in result}
                s["draft"] = {
                    k: r for k, r in s["draft"].items() if r["d"] not in dates
                }
                replace(s, result, {d[:7] for d in dates})
                q("delete from proposals")
            elif admin and a == "Obnoviť":
                for (delta,) in q(
                    "select delta from history where rev>? order by rev desc", int(i)
                ):
                    for t, j, b, c in json.loads(delta):
                        if t == "draft":
                            if b:
                                s[t][j] = b
                            else:
                                s[t].pop(j, None)
                need(
                    all(
                        s["draft"].get(k) == r
                        for k, r in old["draft"].items()
                        if r.get("lock")
                    ),
                    "Uzamknutá smena",
                )
                validate(
                    s,
                    list(s["draft"].values()),
                    {r["d"][:7] for r in s["draft"].values()},
                )
            elif admin and a == "PIN":
                need(i in ["admin", "reader"] or i in s["drivers"])
                need(x["pin"] or i in s["drivers"])
                pinset(q, i, x["pin"])
            else:
                update(s, x, user)
                if (
                    a == "Uložiť"
                    and x["table"] == "drivers"
                    and x["value"]["status"] != "Aktívny"
                ):
                    q("delete from sessions where actor=?", i)
                    q("delete from subscriptions where actor=?", i)
            save(q, old, s, user, a, x.get("reason", "") or i)
            items = [v for k, v in s["alerts"].items() if k not in old["alerts"]]
            if items:
                threading.Thread(target=notify, args=(items,), daemon=True).start()
            return jsonify(ok=True)
    result = solve(
        s, x["dates"], x["mode"], x.get("only", ""), secrets.randbelow(999999)
    )
    with tx() as q:
        need(rev(q) == n, "Rozpis sa zmenil")
        key = uid()
        q("insert into proposals values(?,?,?)", key, n, dump(result["rows"]))
    return jsonify(**result, id=key)


if __name__ == "__main__":

    def load_dotenv(**kw):
        if Path(".env").exists():
            for line in Path(".env").read_text().splitlines():
                if line and not line.startswith("#") and "=" in line:
                    k, val = line.split("=", 1)
                    if val:
                        env.setdefault(k, val)

    load_dotenv(override=False)
    pg = env.get("DATABASE_URL")
    db = env.get("TAXI_DB", "taxi.db")
    origin = env.get("ORIGIN", origin)
    need(len(env.get("PEPPER", "")) >= 32, "Chýba PEPPER")
    if env.get("RENDER"):
        need(pg and origin.startswith("https://"), "Chýba pripojenie k databáze alebo adresa aplikácie.")
    if "remind" in sys.argv:
        reminders()
    elif "init" in sys.argv:
        setup(
            getpass.getpass("PIN správcu: "),
            getpass.getpass("Spoločný PIN: "),
            "--demo" in sys.argv,
        )
    else:
        from waitress import serve

        with tx() as q:
            need(rev(q) > 0, "Inicializujte databázu")
        print(
            "Papučka Taxi · Otvorte "
            + origin
            + " v prehliadači. Server ukončíte pomocou Ctrl+C.",
            flush=True,
        )
        serve(app, host=env.get("HOST", "127.0.0.1"), port=int(env.get("PORT", "5180")))
