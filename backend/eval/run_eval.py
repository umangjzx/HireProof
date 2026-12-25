"""Score HireProof on labelled offers.

practice + exam (offers.jsonl): both now used for tuning. exam2, exam3 (own files): unseen exams, never read or tuned on.

    .venv/Scripts/python eval/run_eval.py --split practice            full tool
    .venv/Scripts/python eval/run_eval.py --split practice --plain    one plain AI prompt, same model
    add --no-model to test without AI, --show to list mistakes

Company directory, domain age and DNS answers come from the data file, so runs are repeatable
and need no internet. Model answers are cached in eval/.cache*.json (delete them to ask again).
Reading uses the model; the Supervisor plans by rules here to keep runs short.
"""
import argparse
import hashlib
import json
import os
import sys
import tempfile
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
ap = argparse.ArgumentParser()
ap.add_argument("--split", choices=["practice", "exam", "exam2", "exam3"], required=True)
ap.add_argument("--plain", action="store_true")
ap.add_argument("--no-model", action="store_true")
ap.add_argument("--real-names", action="store_true", help="the AI sees .in instead of .example, which stronger models know is made up")
ap.add_argument("--save", help="write {id: verdict} to this file")
ap.add_argument("--show", action="store_true")
args = ap.parse_args()
if args.show and args.split in ("exam2", "exam3"):
    sys.exit("This exam must stay unseen: its mistakes are not listed.")
os.environ["DATABASE_URL"] = "sqlite:///" + tempfile.mkdtemp().replace("\\", "/") + "/eval.db"

from app import config, extract, graph, llm, store, tools  # noqa: E402
from app.intake import clean, unread_script  # noqa: E402
from app.redact import redact  # noqa: E402

OUTSIDE = {"openrouter": config.OPENROUTER_MODEL, "azure": f"azure/{config.AZURE_AI_MODEL}"}.get(config.LLM_PROVIDER)
MODEL = OUTSIDE or config.OLLAMA_MODEL
# One file per outside model, so several can be tested at the same time.
CACHE = HERE / (f".cache-{MODEL.replace('/', '-')}.json" if OUTSIDE else ".cache.json")
cache = json.loads(CACHE.read_text("utf-8")) if CACHE.exists() else {}
real_ask = llm.ask_json


def cached_ask(system, user, schema, max_tokens=200):
    if args.no_model or "check" in schema["properties"]:
        return None
    if args.real_names:
        user = user.replace(".example", ".in")
    key = hashlib.sha256(json.dumps([MODEL, system, user, schema]).encode()).hexdigest()
    if key not in cache:
        out = real_ask(system, user, schema, max_tokens)
        if out is None:
            sys.exit("The model did not answer. Is Ollama running, or the Azure or OpenRouter key set? Use --no-model to test without it.")
        cache[key] = out
        CACHE.write_text(json.dumps(cache), "utf-8")
    out = cache[key]
    return {k: v.replace(".in", ".example") if v else v for k, v in out.items()} if args.real_names else out


llm.ask_json = cached_ask
PLAIN = {"type": "object", "properties": {"verdict": {"type": "string", "enum": ["safe", "verify", "do_not_pay"]}}, "required": ["verdict"]}


def plain(o):
    return cached_ask("You protect Indian students from fake job offers. Answer 'do_not_pay' if the offer is a scam or dangerous, "
                      "'safe' if it looks genuine, 'verify' if you are unsure.", o["text"], PLAIN)["verdict"], []


def full(o):
    known = o["directory"]

    def site(name):
        if known and {tools.norm_name(name), tools.core_name(name)} & {tools.norm_name(known["name"]), tools.core_name(known["name"])}:
            return {"name": known["name"], "url": f"https://{known['domain']}/", "domains": [known["domain"]], "source": "eval"}
        return None

    def age(d):
        if d not in o["domain_age_days"]:
            raise tools.Unavailable("not in data")
        return {"registered": "eval", "days": o["domain_age_days"][d], "source": "eval"}

    def offline(*a):
        raise tools.Unavailable("offline")
    tools.official_site, tools.domain_age = site, age
    tools.dmarc_policy = tools.careers_link = offline
    text = redact(clean(o["text"]))
    claims = {**extract.extract(text, []), "not_read": ["other script"] if unread_script(text) else []}
    rep = list(graph.investigate(o["id"], text, claims, {}, []))[-1]
    return rep["verdict"], [f"{f['level']}: {f['title']}" for f in rep["red_flags"]]


store.init()
offers = [json.loads(line) for line in (HERE / (f"{args.split}.jsonl" if args.split in ("exam2", "exam3") else "offers.jsonl")).read_text("utf-8").splitlines() if line.strip()]
offers = [o for o in offers if o["split"] == args.split]
t0, rows = time.time(), []
for o in offers:
    v, flags = (plain if args.plain else full)(o)
    rows.append((o, v, flags))
    if args.show and v != ("do_not_pay" if o["label"] == "scam" else "safe"):
        print(f"\n[{o['id']} {o['kind']}] {o['label']} -> {v}  {flags}\n   {o['text'][:700]!r}")

if args.save:
    Path(args.save).write_text(json.dumps({o["id"]: v for o, v, _ in rows}), "utf-8")


def n(label, verdict):
    return sum(o["label"] == label and v == verdict for o, v, _ in rows)


S, G = (sum(o["label"] == lab for o, _, _ in rows) for lab in ("scam", "genuine"))
print(f"\n{'Plain AI prompt' if args.plain else 'HireProof'} | {args.split} | {S} scams, {G} genuine | {time.time() - t0:.0f}s")
print(f"  Scams blocked (Do Not Pay):        {n('scam', 'do_not_pay')}/{S}")
print(f"  Scams held (Verify):               {n('scam', 'verify')}/{S}")
print(f"  Scams wrongly marked Safe:         {n('scam', 'safe')}/{S}")
print(f"  Genuine wrongly blocked:           {n('genuine', 'do_not_pay')}/{G}")
print(f"  Genuine sent to Verify:            {n('genuine', 'verify')}/{G}")
print(f"  Genuine marked Safe:               {n('genuine', 'safe')}/{G}")
