from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo
from collections import defaultdict
from functools import lru_cache
import os, time, uuid

Z = ZoneInfo("Europe/Bratislava")


def uid():
    return uuid.uuid4().hex


def need(ok, msg="Neplatný vstup"):
    if not ok:
        raise ValueError(msg)


def day(d):
    return date.fromisoformat(d)


def add(d, n):
    return (day(d) + timedelta(days=n)).isoformat()


def wd(d):
    return day(d).weekday()


DEFAULT_SETTINGS = dict(approval=True, h="06:00-17:30", v="", handover=True)


def seed():
    s = {
        k: {}
        for k in "drivers types templates avail leave requests cars news alerts draft live settings periods".split()
    }
    for i in range(1,17):
        name=f"Vodič {i}"
        s["drivers"][uid()] = dict(
            name=name, status="Aktívny", kind="Bežný", days="1234567", fair=True
        )
    for c, a, b, col in [
        ("0", "05:00", "15:00", "#119574"),
        ("1", "06:00", "18:00", "#2875db"),
        ("1+", "06:00", "20:00", "#3475ac"),
        ("-1", "05:30", "17:30", "#b8720e"),
        ("2", "17:30", "05:30", "#7653c8"),
        ("3", "06:00", "22:00", "#23849a"),
        ("-3", "05:30", "22:00", "#c65464"),
        ("3+", "07:00", "03:00", "#915bb7"),
        ("4", "06:00", "06:00", "#d0473c"),
    ]:
        s["types"][c] = dict(
            name=c,
            days="56" if c in ["-3", "3+"] else "1234567",
            times=[a + "-" + b] * 7,
            color=col,
            phone=True,
            rest=2 if c in ["2", "3+", "4"] else 0,
        )
    for days, normal, alt in [
        ("1234", "0 0 -1 1 1+ 3 2", "0 0 -1 1+ 3 4"),
        ("56", "-1 -3 2 3 3 3+", "-3 3 3 3+ 4"),
        ("7", "-1 1 1+ 3 2", "1 1+ 3 4"),
    ]:
        for label, codes in [("Klasická", normal), ("24 h", alt)]:
            s["templates"][uid()] = dict(days=days, name=label, codes=codes)
    s["settings"]["main"] = DEFAULT_SETTINGS.copy()
    return s


@lru_cache(50000)
def stamp(d, t):
    x = datetime.fromisoformat(d + "T" + t).replace(tzinfo=Z)
    need(
        datetime.fromtimestamp(x.timestamp(), Z) == x, "Neexistujúci čas pri zmene času"
    )
    return int(x.timestamp() / 60)


def interval(d, t):
    a, b = t.split("-")
    return stamp(d, a), stamp(add(d, int(b <= a)), b)


def templates(s, d):
    ts = list(s["templates"].values())
    return [x for x in ts if x.get("date") == d] or [
        x for x in ts if not x.get("date") and str(wd(d) + 1) in x["days"]
    ]


def positions(s, d, t):
    rows = []
    for j, c in enumerate(t["codes"].split()):
        k = s["types"][c]
        i = wd(d)
        need(
            str(i + 1) in k["days"] and (c not in ["3+", "-3"] or i in [4, 5]),
            "Zakázaný deň pre " + c,
        )
        a, b = k["times"][i].split("-")
        start, end = interval(d, a + "-" + b)
        need(c != "4" or a == b, "Smena 4 musí trvať celý deň")
        rows.append(
            dict(
                d=d,
                c=c,
                a=a,
                b=b,
                start=start,
                end=end,
                rest=max(int(k.get("rest") or 0), 2 if c in ["2", "4", "3+"] else 0),
                p="",
                u="",
                id=d + "_" + str(j),
            )
        )
    codes = t["codes"].split()
    need(
        codes
        and (
            "4" not in codes
            or (
                codes.count("4") == 1
                and "2" not in codes
                and ("1" if wd(d) < 4 else "-1") not in codes
            )
        ),
        "Neplatná náhrada smenou 4",
    )
    return rows


def cycle(v, d):
    pat = v.get("pattern")
    if not pat:
        return True
    need(set(pat) <= set("01") and v.get("anchor"), "Skontrolujte cyklus")
    return pat[(day(d) - day(v["anchor"])).days % len(pat)] == "1"


def mandatory_weekend(v, d):
    return v.get("everyWeekend", False) and wd(d) in [5, 6]


def requirement(v, d):
    return (
        "povinná víkendová smena"
        if mandatory_weekend(v, d)
        else "pracovný deň cyklu 2/2"
    )


def required_day(s, u, d):
    v = s["drivers"][u]
    return (
        v["status"] == "Aktívny"
        and (
            mandatory_weekend(v, d)
            or (v.get("pattern") == "1100" and not v.get("soft") and cycle(v, d))
        )
        and not any(l["u"] == u and l["d"] <= d <= l["to"] for l in s["leave"].values())
    )


def full_weeks(dates):
    dates = set(dates)
    for d in sorted(dates):
        if wd(d) == 0:
            week = [add(d, n) for n in range(7)]
            if dates.issuperset(week):
                yield week


def transferred_days(rows):
    # A direct admin replacement excuses only the original driver on this date.
    return {
        (r["replacedDriver"], r["d"])
        for r in rows
        if r.get("replacedDriver") and r["u"]
    }


def check_cycles(s, rows, dates):
    rows = list(rows)
    assigned = {(r["u"], r["d"]) for r in rows} | transferred_days(rows)
    for u, v in s["drivers"].items():
        if v.get("flexThree") and v["status"] == "Aktívny":
            for week in full_weeks(dates):
                need(
                    sum((u, d) in assigned for d in week) >= 3,
                    f"{v['name']} · od {week[0]} do {week[-1]} potrebuje aspoň tri smeny.",
                )
        for d in sorted(set(dates)):
            if required_day(s, u, d):
                need(
                    (u, d) in assigned,
                    f"{v['name']} · {d} je {requirement(v,d)}. Priraďte smenu alebo schváľte voľno.",
                )


def why(s, r, u):
    v = s["drivers"][u]
    d = r["d"]
    c = r["c"]
    p = r["p"]
    if v["status"] != "Aktívny":
        return "Neaktívny"
    if str(wd(d) + 1) not in v["days"] or v["kind"] == "Víkendový" and wd(d) < 5:
        return "Nepovolený deň"
    if c == "4" and str(wd(d) + 1) not in v.get("longDays", "1234567"):
        return "V tento deň nemá povolenú 24-hodinovú smenu"
    if wd(d) == 6 and v.get("sundayDayOnly") and (c in ("2", "4") or r["b"] <= r["a"]):
        return "V nedeľu iba denná smena bez prechodu do pondelka"
    if v.get("everyWeekend") or (v.get("pattern") == "1100" and not v.get("soft")):
        rest = max(int(r.get("rest") or 0), 2 if c in ("2", "3+", "4") else 0)
        if any(required_day(s, u, add(d, n)) for n in range(1, rest + 1)):
            return "Povinný odpočinok by zasiahol do nasledujúcej povinnej smeny"
    if not v.get("soft") and not cycle(v, d):
        return "Voľno v cykle"
    if (
        (v.get("allow") and c not in v["allow"].split())
        or c in v.get("deny", "").split()
        or (c == "4" and not v.get("long"))
    ):
        return "Nepovolená smena"
    # The night handover is automatic, independent of daytime phone privileges.
    if p and (
        not v.get(p) or not s["types"][c].get("phone") or (c == "2" and p == "h")
    ):
        return "Telefón bez oprávnenia"
    if any(x["u"] == u and x["d"] <= d <= x["to"] for x in s["leave"].values()):
        return "Schválené voľno"
    av = s["avail"].get(u + d)
    if not av:
        if v.get("weekly"):
            return "Chýba dostupnosť"
    elif not av.get("ok") or av["state"] in ["Nie", "Neznáma"]:
        return "Nedostupný alebo nepotvrdený"
    elif av["state"] == "Smeny" and c not in av["codes"].split():
        return "Mimo dostupnosti"
    elif av["state"] == "Interval":
        a, b = interval(d, av["time"])
        if a > r["start"] or b < r["end"]:
            return "Mimo intervalu"
    return ""


def clash(a, b):
    if a["d"] > b["d"]:
        a, b = b, a
    if a["d"] == b["d"]:
        return "Má inú smenu"
    if (
        a["end"] > b["start"]
        or add(a["d"], max(a["rest"], 2 if a["c"] in ["2", "4", "3+"] else 0)) >= b["d"]
    ):
        return "Povinný odpočinok alebo prekrytie"
    if add(a["d"], 1) == b["d"]:
        if a["c"] == "3" and b["c"] in ("3", "3+", "4"):
            return "Pri dvoch smenách po sebe nesmie po smene 3 nasledovať smena 3, 3+ ani 4."
        if (wd(a["d"]) in (4, 5) or b["c"] in ("3", "3+", "4")) and a["end"] - a[
            "start"
        ] >= b["end"] - b["start"]:
            return "Pri dvoch víkendových smenách alebo pred smenou 3, 3+ či 4 musí byť prvá smena kratšia."
    return ""


def weekend_only(v):
    return (
        v["kind"] == "Víkendový" or bool(v.get("days")) and set(v["days"]) <= set("67")
    )


def streak_limit(v):
    return min(3, int(v.get("streak") or 3) or 3)


def fair(v):
    return v.get("fair") and not weekend_only(v) and v["status"] == "Aktívny"


def minutes(s, r, m):
    if not s["settings"]["main"].get("split"):
        return (r["end"] - r["start"]) if r["d"][:7] == m else 0
    d = m + "-01"
    return max(
        0,
        min(r["end"], stamp(add(d, 32)[:7] + "-01", "00:00"))
        - max(r["start"], stamp(d, "00:00")),
    )


def validate(s, rows, months):
    seen = defaultdict(list)
    resources = defaultdict(list)
    groups = defaultdict(list)
    for r in rows:
        d = r["d"]
        u = r["u"]
        groups[d].append(r["c"])
        if not u:
            continue
        if d[:7] in months:
            k = s["types"][r["c"]]
            need(
                str(wd(d) + 1) in k["days"]
                and (r["c"] not in ["3+", "-3"] or wd(d) in [4, 5]),
                "Nepovolená smena " + d,
            )
            r = dict(r, rest=max(r["rest"], int(k.get("rest") or 0)))
            err = why(s, r, u)
            need(not err, s["drivers"][u]["name"] + " " + d + " · " + err)
            if r.get("car"):
                need(s["cars"][r["car"]]["status"] == "Aktívne", "Vozidlo je odstavené")
        seen[u].append(r)
        for key in [r["p"], r.get("car")]:
            if key:
                resources[key].append(r)
    for d, codes in groups.items():
        if d[:7] in months:
            need(
                any(
                    sorted(t["codes"].split()) == sorted(codes) for t in templates(s, d)
                ),
                "Neplatná šablóna " + d,
            )
    for rs in resources.values():
        rs.sort(key=lambda r: r["start"])
        for a, b in zip(rs, rs[1:]):
            need(a["end"] <= b["start"], "Prekrytie telefónu alebo vozidla")
    for u, rs in seen.items():
        v = s["drivers"][u]
        rs.sort(key=lambda r: r["d"])
        if v.get("flexThree"):
            worked = {r["d"] for r in rs}
            for d in sorted(worked):
                if d[:7] in months or add(d, 2)[:7] in months:
                    need(
                        add(d, 2) not in worked,
                        f"{v['name']} · po jednej alebo dvoch smenách od {d} musia nasledovať aspoň dva dni voľna.",
                    )
        run = 1
        for a, b in zip(rs, rs[1:]):
            err = clash(a, b)
            if (
                a["d"][:7] not in months
                and b["d"][:7] not in months
                and err.startswith("Pri dvoch")
            ):
                err = ""
            need(not err, v["name"] + " " + b["d"] + " · " + err)
            run = run + 1 if add(a["d"], 1) == b["d"] else 1
            need(
                run <= streak_limit(v)
                or not any(
                    add(b["d"], -i)[:7] in months for i in range(streak_limit(v) + 1)
                ),
                f"{v['name']} · najviac {streak_limit(v)} pracovné dni za sebou. Skontrolujte {b['d']}.",
            )
        for m in months:
            need(
                sum(minutes(s, r, m) for r in rs) <= float(v.get("maxH") or 10000) * 60
                and sum(r["d"].startswith(m) for r in rs) <= int(v.get("maxN") or 99),
                "Mesačný limit · " + v["name"],
            )


class ScheduleIssue(ValueError):
    def __init__(self, message, kind, **data):
        super().__init__(message)
        self.target = dict(kind=kind, **data)


def planning_options(s, d, mode):
    options = []
    for t in templates(s, d):
        if mode not in ["Auto", "Doplniť"] and mode != t["name"]:
            continue
        tid = next(i for i, v in s["templates"].items() if v is t)
        for c in t["codes"].split():
            if c not in s["types"] or (c in ["3+", "-3"] and wd(d) not in [4, 5]):
                raise ScheduleIssue(
                    f"{d} · Šablóna {t['name']} obsahuje nepovolenú smenu {c}.",
                    "template",
                    id=tid,
                    d=d,
                )
            if str(wd(d) + 1) not in s["types"][c]["days"]:
                raise ScheduleIssue(
                    f"{d} · Šablóna {t['name']} vyžaduje smenu {c}, ktorá v tento deň nie je povolená.",
                    "type",
                    id=c,
                    d=d,
                )
            try:
                interval(d, s["types"][c]["times"][wd(d)])
            except ValueError:
                raise ScheduleIssue(
                    f"{d} · Čas smeny {c} neexistuje pri zmene času.", "type", id=c, d=d
                )
        try:
            options.append(positions(s, d, t))
        except ValueError as ex:
            raise ScheduleIssue(
                f"{d} · Šablóna {t['name']} · {ex}", "template", id=tid, d=d
            )
    if not options:
        basic = mode in ["Auto", "Doplniť"]
        example = next(
            (
                v
                for v in seed()["templates"].values()
                if str(wd(d) + 1) in v["days"]
                and v["name"] == ("Klasická" if basic else mode)
            ),
            {},
        )
        raise ScheduleIssue(
            f"{d} · Chýba denná šablóna"
            + ("." if basic else f" s názvom {mode}.")
            + " Vytvorte výnimku pre tento deň alebo zmeňte výber šablóny.",
            "template",
            d=d,
            days=str(wd(d) + 1),
            name=example.get("name", mode),
            codes=example.get("codes", ""),
        )
    return options


def small_server():
    return bool(os.environ.get("RENDER_EXTERNAL_URL"))


def configure_solver(solver):
    if not small_server():
        solver.parameters.num_search_workers = 4
        return
    params = solver.parameters
    params.num_search_workers = 1
    params.cp_model_probing_level = 0
    params.symmetry_level = 0
    params.max_presolve_iterations = 1


def assign_cars(s, rows, fixed=(), keep_existing=False):
    """Match vehicles across midnight. A manual selection takes precedence."""
    if not s["cars"]:
        return
    from ortools.sat.python import cp_model as cp

    m = cp.CpModel()
    active = {k: v for k, v in s["cars"].items() if v["status"] == "Aktívne"}
    use = defaultdict(list)
    shortest = {}
    single = defaultdict(list)
    choices = []
    rewards = []
    size = len(rows) + 1

    def reserve(r, k, flag):
        use[k].append(
            m.new_optional_fixed_size_interval_var(
                r["start"], r["end"] - r["start"], flag, ""
            )
        )
        if active[k].get("shortest"):
            single[k, r["d"]].append(flag)

    for r in fixed:
        if r.get("car") in active and r["u"]:
            reserve(r, r["car"], 1)
    for r in [*fixed, *rows]:
        if r["u"]:
            shortest[r["d"]] = min(shortest.get(r["d"], 100000), r["end"] - r["start"])
    for r in rows:
        if not r["u"]:
            continue
        old = r.get("car")
        if (
            r.get("lock")
            or r.get("actual")
            or r.get("manualCar")
            or (keep_existing and old)
        ):
            if old in active:
                reserve(r, old, 1)
            continue
        options = {}
        for k, car in active.items():
            if car.get("skipSunday") and wd(r["d"]) == 6:
                continue
            if car.get("shortest") and r["end"] - r["start"] != shortest[r["d"]]:
                continue
            x = m.new_bool_var("")
            options[k] = x
            reserve(r, k, x)
            priority = bool(car.get("shortest"))
            driver = s["drivers"][r["u"]]
            pref = k == driver.get("preferredCar")
            first = pref and bool(driver.get("carPriority"))
            rewards.append(
                x
                * (
                    size**5
                    + priority * size**4
                    + (priority and bool(driver.get("shortestFirst"))) * size**3
                    + first * size**2
                    + pref * size
                    + int(k == old)
                )
            )
        m.add_at_most_one(list(options.values()))
        choices.append((r, options))
    for lst in use.values():
        m.add_no_overlap(lst)
    for lst in single.values():
        m.add(sum(lst) <= 1)
    m.maximize(sum(rewards))
    solver = cp.CpSolver()
    solver.parameters.max_time_in_seconds = 10 if small_server() else 3
    configure_solver(solver)
    status = solver.solve(m)
    if status == cp.UNKNOWN:
        raise ScheduleIssue(
            "Server nestihol dokončiť pridelenie áut. Pôvodný rozpis zostal nezmenený. Skúste výpočet znova.",
            "retry",
        )
    need(
        status in (cp.OPTIMAL, cp.FEASIBLE),
        "Vozidlo je už pridelené inej smene. Skontrolujte ručne pridelené a uzamknuté autá.",
    )
    for r, options in choices:
        r["car"] = next((k for k, x in options.items() if solver.value(x)), "")


def solve(s, dates, mode="Auto", only="", seed=1):
    from ortools.sat.python import cp_model as cp

    start = time.monotonic()
    m = cp.CpModel()
    D = s["drivers"]
    if not dates:
        raise ScheduleIssue(
            "Vo vybranom období nie sú žiadne dni. Skontrolujte začiatok a koniec.",
            "range",
        )
    month = dates[0][:7]
    cfg = s["settings"]["main"]
    if not cfg.get("confirmed"):
        raise ScheduleIssue(
            "Pred výpočtom ešte treba potvrdiť piatkový a sobotný čas smeny 3.",
            "wizard",
        )
    if any(d[:7] != month for d in dates):
        raise ScheduleIssue(
            "Vybrané dni zasahujú do dvoch mesiacov. Vyberte dni v jednom mesiaci.",
            "range",
        )
    status = s["periods"].get(month, {}).get("status")
    if status in ["Uzamknutý", "Archivovaný"]:
        raise ScheduleIssue(
            f"{month} · Mesiac má stav {status}. Pred úpravou ho prepnite na Rozpracovaný.",
            "period",
            d=dates[0],
        )
    for d in dates:
        for ph, label in [("h", "hlavného"), ("v", "vedľajšieho")]:
            if cfg.get(ph):
                try:
                    interval(d, cfg[ph])
                except ValueError:
                    raise ScheduleIssue(
                        f"{d} · Čas {label} telefónu nie je platný pri zmene času.",
                        "phone",
                    )
    whole_month = (
        not only
        and mode != "Doplniť"
        and len(set(dates))
        == (day(add(month + "-01", 32)[:7] + "-01") - day(month + "-01")).days
    )
    limits = {}
    old = list(s["draft"].values())
    fixed = [r for r in old if r["d"] not in dates]
    kept = fixed + [
        r
        for r in old
        if r["d"] in dates
        and (
            mode == "Doplniť"
            or only
            or any(t.get("lock") or t.get("actual") for t in old if t["d"] == r["d"])
        )
    ]
    for r in kept:
        if not r["u"] or not r["d"].startswith(month):
            continue
        reason = why(s, r, r["u"])
        if reason:
            raise ScheduleIssue(
                f"{r['d']} · Smena {r['c']} musí zostať obsadená. {D[r['u']]['name']} · {reason}.",
                "slot",
                id=r["id"],
                d=r["d"],
            )
    try:
        validate(s, kept, [month])
    except ScheduleIssue:
        raise
    except ValueError as ex:
        for u, v in D.items():
            if str(ex).startswith(v["name"] + " ") or str(ex).endswith(
                "· " + v["name"]
            ):
                raise ScheduleIssue(str(ex), "driver", id=u)
        for r in kept:
            if r["d"] in str(ex):
                raise ScheduleIssue(str(ex), "day", d=r["d"])
        raise ScheduleIssue(str(ex), "month", d=dates[0])
    transferred = transferred_days(kept)
    opts = []
    by = defaultdict(list)
    vac = []
    pref = []
    changes = []
    phones = defaultdict(list)
    missing = []

    def bit():
        return m.new_bool_var("")

    for r in fixed:
        if r["u"]:
            by[r["u"]].append((r, 1))
        if r["p"]:
            phones[r["p"]].append((r, 1))
    for d in sorted(set(dates)):
        prev = [r for r in old if r["d"] == d]
        choices = []
        keep = (
            only
            or mode == "Doplniť"
            or any(r.get("lock") or r.get("actual") for r in prev)
        )
        if only and not prev:
            raise ScheduleIssue(
                f"{d} · Vodiča možno doplniť iba do pripravených pozícií. Vytvorte najprv smeny na tento deň.",
                "day",
                d=d,
            )
        plans = [prev] if prev and keep else planning_options(s, d, mode)
        previous = {r["id"]: r for r in prev}
        for plan in plans:
            z = bit()
            matches = (
                whole_month
                and len(plan) == len(prev)
                and all(previous.get(r["id"], {}).get("c") == r["c"] for r in plan)
            )
            if matches:
                m.add_hint(z, 1)
            choices.append(z)
            covered = defaultdict(list)
            for r in plan:
                locked = r.get("lock") or r.get("actual") or (keep and r["u"])
                xs = {}
                ps = {}
                for u, v in D.items():
                    if (
                        (locked and r["u"] != u)
                        or (only and not locked and u != only)
                        or why(s, r, u)
                    ):
                        continue
                    x = bit()
                    xs[u] = x
                    by[u].append((r, x))
                    if r["c"] in v.get("prefer", "").split() or (
                        v.get("soft") and cycle(v, d)
                    ):
                        pref.append(x)
                    if not any(a["u"] == u and a["c"] == r["c"] for a in prev):
                        changes.append(x)
                empty = bit()
                vac.append(empty)
                m.add(sum(xs.values()) + empty == z)
                if locked:
                    m.add((xs.get(r["u"], 0) if r["u"] else empty) == z)
                for p in ["h", "v"]:
                    if p == "h" and r["c"] == "2":
                        continue
                    if not cfg.get(p) and r["p"] != p:
                        continue
                    a, b = interval(d, cfg[p]) if cfg.get(p) else (0, 0)
                    if locked and r["p"] != p:
                        continue
                    if r["p"] != p and (r["start"] > a or r["end"] < b):
                        continue
                    y = bit()
                    ps[p] = y
                    phones[p].append((r, y))
                    m.add(
                        y
                        <= sum(x for u, x in xs.items() if not why(s, dict(r, p=p), u))
                    )
                    if r["p"] == p:
                        m.add(y == z)
                    if r["start"] <= a and r["end"] >= b:
                        covered[p].append(y)
                m.add(sum(ps.values()) <= 1)
                if matches:
                    prior = previous[r["id"]]
                    for u, x in xs.items():
                        m.add_hint(x, int(u == prior["u"]))
                    for p, y in ps.items():
                        m.add_hint(y, int(p == prior["p"]))
                opts.append((z, r, xs, ps))
            for p in ["h", "v"]:
                if cfg.get(p):
                    miss = bit()
                    missing.append(miss)
                    m.add(sum(covered[p]) + miss == z)
        m.add(sum(choices) == 1)
    for pairs in phones.values():
        for i, (r, x) in enumerate(pairs):
            for t, y in pairs[:i]:
                if r["start"] < t["end"] and t["start"] < r["end"]:
                    m.add(x + y <= 1)
    hours = []
    nights = defaultdict(list)
    groups = defaultdict(list)
    no_options = []
    staffing = []
    weekends = []
    goals = []
    weekend_counts = []

    def var(expr):
        a = m.new_int_var(0, 100000, "")
        m.add(a == expr)
        return a

    for u, v in D.items():
        if v["status"] != "Aktívny":
            continue
        pairs = by[u]
        days = defaultdict(list)
        for r, x in pairs:
            days[r["d"]].append((r, x))
        if not only or only == u:
            for d in sorted(set(dates)):
                if (u, d) in transferred or not required_day(s, u, d):
                    continue
                options = days.get(d, [])
                if not options:
                    raise ScheduleIssue(
                        f"{v['name']} · {d} je {requirement(v,d)}, ale nie je voľná žiadna povolená smena. Skontrolujte dostupnosť, obsadené pozície a zámky.",
                        "driver",
                        id=u,
                    )
                flag = bit()
                m.add(sum(x for _, x in options) == 1).only_enforce_if(flag)
                limits[flag.index] = (u, f"{v['name']} · {requirement(v,d)} · {d}")
                m.add_assumption(flag)
        if v.get("flexThree"):
            if not only or only == u:
                for week in full_weeks(set(dates) | {r["d"] for r in fixed}):
                    if not set(dates).intersection(week):
                        continue
                    flag = bit()
                    m.add(
                        sum(
                            (
                                1
                                if (u, d) in transferred
                                else sum(x for _, x in days.get(d, []))
                            )
                            for d in week
                        )
                        >= 3
                    ).only_enforce_if(flag)
                    limits[flag.index] = (
                        u,
                        f"{v['name']} · aspoň tri smeny za týždeň od {week[0]}",
                    )
                    m.add_assumption(flag)
            for d in days:
                if d[:7] == month or add(d, 2)[:7] == month:
                    m.add(
                        sum(x for date in (d, add(d, 2)) for _, x in days.get(date, []))
                        <= 1
                    )
        for d, l in days.items():
            m.add(sum(x for _, x in l) <= 1)
            for n in range(1, max(1, max(r["rest"] for r, _ in l)) + 1):
                for t, y in days.get(add(d, n), []):
                    if d[:7] != month and t["d"][:7] != month:
                        continue
                    m.add(y + sum(x for r, x in l if clash(r, t)) <= 1)
            limit = streak_limit(v)
            if all(add(d, n) in days for n in range(limit + 1)) and any(
                add(d, n)[:7] == month for n in range(limit + 1)
            ):
                m.add(
                    sum(x for n in range(limit + 1) for _, x in days.get(add(d, n), []))
                    <= limit
                )
        cur = [(r, x) for r, x in pairs if r["d"].startswith(month)]
        h = var(sum(minutes(s, r, month) * x for r, x in pairs))
        cnt = sum(x for _, x in cur)
        if whole_month:
            if cur:
                available = len({r["d"] for r, _ in cur})
                staffing.append((cnt, available))
                flag = bit()
                m.add(cnt >= 1).only_enforce_if(flag)
                limits[flag.index] = (u, v["name"] + " · aspoň jedna smena za mesiac")
                m.add_assumption(flag)
            else:
                no_options.append(u)
        for val, lo, hi, k in [(h, "minH", "maxH", 60), (cnt, "minN", "maxN", 1)]:
            if v.get(hi):
                m.add(val <= int(float(v[hi]) * k))
            if (
                v.get(lo)
                and len(set(dates))
                == day(add(month + "-01", 32)[:7] + "-01").replace(day=1).toordinal()
                - day(month + "-01").toordinal()
            ):
                if lo == "minN":
                    n = len(set(dates))
                    upper = min(
                        n - n // (streak_limit(v) + 1), len({r["d"] for r, _ in cur})
                    )
                    if int(v[lo]) > upper:
                        raise ScheduleIssue(
                            f"{v['name']} · požadované minimum {v[lo]} smien presahuje dostupný počet dní. Pri nastavenom odpočinku a dostupnosti je možné najviac {upper}.",
                            "driver",
                            id=u,
                        )
                flag = bit()
                m.add(val >= int(float(v[lo]) * k)).only_enforce_if(flag)
                limits[flag.index] = (
                    u,
                    v["name"]
                    + " · "
                    + str(v[lo])
                    + (" hodín" if k == 60 else " smien"),
                )
                m.add_assumption(flag)
        if fair(v):
            hours.append(h)
        combined = [x for r, x in cur if r["c"] in ("2", "3+")]
        if combined:
            combined_count = var(sum(combined))
            nights["total"].append(combined_count)
        for code in ("2", "3+", "4"):
            eligible = [x for r, x in cur if r["c"] == code]
            if eligible:
                count = var(sum(eligible))
                nights[code].append(count)
                if whole_month and code in ("2", "3+"):
                    groups[code, weekend_only(v)].append((u, count))
                    if code == "2":
                        groups["total", weekend_only(v)].append((u, combined_count))
        if (fair(v) or weekend_only(v)) and any(wd(r["d"]) >= 5 for r, x in cur):
            weekends.append(var(sum(x for r, x in cur if wd(r["d"]) >= 5)))
            if weekend_only(v):
                weekend_counts.append(weekends[-1])
        if v.get("target"):
            a = m.new_int_var(0, 100000, "")
            m.add_abs_equality(a, h - int(float(v["target"]) * 60))
            goals.append(a)

    def spread(xs):
        if not xs:
            return 0
        a, b = [m.new_int_var(0, 100000, "") for _ in range(2)]
        m.add_max_equality(a, xs)
        m.add_min_equality(b, xs)
        return a - b

    # Enforce rotation before the first feasible solution can be returned.
    # Only compare drivers who can take this shift and have similar availability.
    for (code, weekend), members in groups.items():
        if len(members) < 2:
            continue
        low = m.new_int_var(0, 31, "")
        flag = bit()
        for u, count in members:
            m.add_linear_constraint(count - low, 0, 1).only_enforce_if(flag)
        label = "2 a 3+ spolu" if code == "total" else code
        limits[flag.index] = (
            members[0][0],
            f"rovnomerné rozdelenie nočných smien {label} (rozdiel najviac jedna)",
        )
        m.add_assumption(flag)
    weekend_priority = (
        spread(weekend_counts) - 4 * sum(weekend_counts) if weekend_counts else 0
    )
    night_balance = (
        3 * spread(nights["total"])
        + 2 * spread(nights["2"])
        + spread(nights["3+"])
        + 2 * spread(nights["4"])
    )
    hour_gap = spread(hours)
    solver = cp.CpSolver()
    configure_solver(solver)
    solver.parameters.random_seed = seed
    result = None
    stages = []
    cloud = small_server()
    for phase, (obj, seconds) in enumerate(
        [
            (sum(vac) * 100 + sum(missing), 4),
            (weekend_priority, 1),
            (hour_gap + 360 * night_balance, 4),
            (sum(goals), 1),
            (night_balance * 10 + spread(weekends), 1),
            (sum(changes) - 500 * sum(pref), 1),
        ]
    ):
        if isinstance(obj, int):
            continue
        m.minimize(obj)
        if cloud:
            seconds = (18, 6, 16, 3, 4, 4)[phase]
            solver.parameters.linearization_level = 0 if phase == 0 else 2
        solver.parameters.max_time_in_seconds = seconds
        if whole_month and phase == 0:
            exact = m.clone()
            exact.add(sum(vac) + sum(missing) == 0)
            for count, available in staffing:
                exact.add(count >= min(6, (available + 1) // 2))
            exact.add(hour_gap <= 72 * 60)
            solver.parameters.linearization_level = 1
            solver.parameters.max_time_in_seconds = 10 if cloud else 2
            status = solver.solve(exact)
            if status in (cp.FEASIBLE, cp.OPTIMAL):
                # Retain this feasible workload floor even if a later phase times out.
                for count, available in staffing:
                    m.add(count >= min(6, (available + 1) // 2))
                m.add(hour_gap <= 72 * 60)
            else:
                exact = m.clone()
                exact.add(sum(vac) + sum(missing) == 0)
                solver.parameters.max_time_in_seconds = 6 if cloud else 1
                solver.parameters.linearization_level = 1
                status = solver.solve(exact)
            if status not in (cp.FEASIBLE, cp.OPTIMAL):
                solver.parameters.max_time_in_seconds = seconds
                status = solver.solve(m)
        else:
            status = solver.solve(m)
        if cloud and phase == 0 and status == cp.UNKNOWN:
            m.clear_hints()
            solver.parameters.linearization_level = 1
            solver.parameters.max_time_in_seconds = 20
            status = solver.solve(m)
        if status not in [cp.OPTIMAL, cp.FEASIBLE]:
            break
        if cloud or weekend_counts or whole_month:
            m.clear_hints()
            for index, value in enumerate(solver.response_proto.solution):
                m.add_hint(m.get_int_var_from_proto_index(index), value)
        stages.append("optimum" if status == cp.OPTIMAL else "prípustné")
        m.add(obj <= round(solver.objective_value))
        result = [
            dict(
                r,
                u=next((u for u, x in xs.items() if solver.value(x)), ""),
                p=next((p for p, x in ps.items() if solver.value(x)), ""),
            )
            for z, r, xs, ps in opts
            if solver.value(z)
        ]
    if not result:
        if status == cp.UNKNOWN:
            raise ScheduleIssue(
                "Server nestihol dokončiť výpočet. Pôvodný rozpis zostal nezmenený. Skúste výpočet znova s rovnakými nastaveniami.",
                "retry",
            )
        if status == cp.INFEASIBLE and limits:
            m.clear_hints()
            m.clear_objective()
            solver.parameters.max_time_in_seconds = 8 if cloud else 4
            solver.parameters.num_search_workers = 1
            if solver.solve(m) == cp.INFEASIBLE:
                core = [
                    limits[k]
                    for k in solver.sufficient_assumptions_for_infeasibility()
                    if k in limits
                ]
                if core:
                    raise ScheduleIssue(
                        "Pri dostupných smenách a povinnom odpočinku nemožno splniť povinné pravidlá pre "
                        + ", ".join(t for _, t in core)
                        + ".",
                        "driver",
                        id=core[0][0],
                    )
        raise ScheduleIssue(
            "Zachované smeny sa nedajú skombinovať s povinnými pravidlami. Skontrolujte priradenia a zámky v tomto mesiaci.",
            "month",
            d=dates[0],
        )
    try:
        assign_cars(s, result, fixed, keep_existing=bool(only or mode == "Doplniť"))
        validate(s, fixed + result, [month])
        if not only:
            check_cycles(s, result, dates)
    except ScheduleIssue:
        raise
    except ValueError as ex:
        for u, v in D.items():
            if str(ex).startswith(v["name"] + " ") or str(ex).endswith(
                "· " + v["name"]
            ):
                raise ScheduleIssue(str(ex), "driver", id=u)
        raise ScheduleIssue(str(ex), "month", d=dates[0])
    issues = {}
    suggestions = {}
    for u in no_options:
        suggestions["skip" + u] = dict(
            kind="driver",
            id=u,
            message=f"{D[u]['name']} nemá v tomto mesiaci žiadnu dostupnú pozíciu. Skontrolujte voľno, oprávnenia a zámky.",
        )
    if s["cars"]:
        unassigned = [r for r in result if r["u"] and not r.get("car")]
        if unassigned:
            suggestions["cars"] = dict(
                kind="cars",
                message=f"Počet smien bez auta: {len(unassigned)}. Prvá je {unassigned[0]['d']} od {unassigned[0]['a']}. Skontrolujte dostupnosť vozidiel.",
            )
    for ph, label in [("h", "hlavný"), ("v", "vedľajší")]:
        if not cfg.get(ph):
            continue
        for d in sorted(set(dates)):
            a, b = interval(d, cfg[ph])
            possible = [
                r
                for r in result
                if r["d"] == d
                and r["start"] <= a
                and r["end"] >= b
                and s["types"][r["c"]].get("phone")
                and not (ph == "h" and r["c"] == "2")
            ]
            if any(r["p"] == ph and r["u"] for r in possible):
                continue
            if not any(v.get(ph) and v["status"] == "Aktívny" for v in D.values()):
                suggestions[ph] = dict(
                    message=f"Žiadny aktívny vodič nemá oprávnenie na {label} telefón.",
                    kind="drivers",
                )
            elif not possible:
                suggestions[ph] = dict(
                    message=f"{d} · Žiadna povolená smena nepokryje {label} telefón v čase {cfg[ph].replace('-', ' – ')}.",
                    kind="phone",
                )
            else:
                suggestions[ph] = dict(
                    message=f"{d} · Pre {label} telefón sa nepodarilo prideliť oprávneného vodiča na celý interval.",
                    kind="day",
                    d=d,
                )
            break
    for r in result:
        if r["u"]:
            continue
        counts = defaultdict(int)
        for u in D:
            reason = why(s, r, u) or next(
                (clash(a, r) for a in fixed + result if a["u"] == u and clash(a, r)),
                None,
            )
            if not reason:
                v = D[u]
                assigned = [a for a in fixed + result if a["u"] == u]
                if only and u != only:
                    reason = "Mimo výberu vodičov"
                elif r.get("lock"):
                    reason = "Zamknutá pozícia"
                elif (
                    sum(minutes(s, t, month) for t in assigned + [r])
                    > float(v.get("maxH") or 10000) * 60
                ):
                    reason = "Prekročený limit hodín"
                elif sum(t["d"].startswith(month) for t in assigned) >= int(
                    v.get("maxN") or 99
                ):
                    reason = "Dosiahnutý počet smien"
                elif any(
                    sum(
                        add(r["d"], j) in {a["d"] for a in assigned}
                        for j in range(i, i + streak_limit(v) + 1)
                    )
                    >= streak_limit(v)
                    for i in range(-streak_limit(v), 1)
                ):
                    reason = "Skontrolujte počet dní za sebou"
            counts[reason or "Bez pridelenia v tomto návrhu"] += 1
        issues[r["id"]] = ", ".join(k + " (" + str(n) + ")" for k, n in counts.items())
    return dict(
        rows=result,
        issues=issues,
        suggestions=list(suggestions.values()),
        stages=stages,
        seconds=round(time.monotonic() - start, 2),
        empty=sum(not r["u"] for r in result),
        gap=round(
            (
                max(
                    [
                        sum(minutes(s, r, month) for r in fixed + result if r["u"] == u)
                        for u, v in D.items()
                        if fair(v)
                    ]
                    or [0]
                )
                - min(
                    [
                        sum(minutes(s, r, month) for r in fixed + result if r["u"] == u)
                        for u, v in D.items()
                        if fair(v)
                    ]
                    or [0]
                )
            )
            / 60,
            2,
        ),
    )
