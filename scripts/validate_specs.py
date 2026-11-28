"""Validate starter docs, schemas and task traceability; not application tests."""
from pathlib import Path
import json, re
import yaml
from jsonschema import Draft202012Validator
ROOT = Path(__file__).resolve().parents[1]

def read(p):
    return (ROOT / p).read_text(encoding="utf-8")

def load(p):
    return json.loads(read(p))

specs = list((ROOT / "docs/specs").glob("*.md"))
ids = []
for p in specs:
    text = p.read_text(encoding="utf-8")
    reqs = re.findall(r"^### (REQ-[A-Z]+-\d{3}) —", text, re.M)
    for rid in reqs:
        assert f"AC-{rid[4:]}-01" in text, rid
    ids.extend(reqs)
assert len(ids) == len(set(ids)) and ids
refs = set(re.findall(r"REQ-[A-Z]+-\d{3}", read("docs/TASKS.md")))
assert refs == set(ids), (refs - set(ids), set(ids) - refs)
for p in (ROOT / ".claude/skills").glob("*/SKILL.md"):
    meta = yaml.safe_load(p.read_text().split("---", 2)[1])
    assert meta["name"] == p.parent.name and meta["description"]
for p in (ROOT / ".cursor/rules").glob("*.mdc"):
    meta = yaml.safe_load(p.read_text().split("---", 2)[1])
    assert meta["description"] and meta["globs"] and meta["alwaysApply"] is False
for p in ["contracts/stage.schema.json", "contracts/speech.schema.json"]:
    Draft202012Validator.check_schema(load(p))
validator = Draft202012Validator(load("contracts/stage.schema.json"))
validator.validate(load("examples/house-01.json"))
speech = Draft202012Validator(load("contracts/speech.schema.json"))
for msg in [{"type":"prepare"},{"type":"start","drawSeconds":60},{"type":"started"},{"type":"final","segmentId":1,"text":"丸"},{"type":"stop"},{"type":"ended"}]:
    speech.validate(msg)
for msg in [{"type":"start","drawSeconds":61},{"type":"final","segmentId":0,"text":"丸"},{"type":"unknown"}]:
    assert not speech.is_valid(msg), msg
# Product goals and priority wiring (static only)
product = read("docs/PRODUCT.md")
contest = read("docs/specs/CONTEST.md")
evidence = read("docs/EVIDENCE.md")
for i in range(1, 7):
    k = f"KPI-{i:02}"
    assert k in product and k in evidence, k
for f in ["AGENTS.md", "START_HERE.md", "docs/SPEC.md"]:
    assert "PRODUCT.md" in read(f), f
rows = re.findall(r"^\| (TASK-\d{3}) \|[^\n]+", read("docs/TASKS.md"), re.M)
assert len(rows) == len(set(rows)) == 19
for line in read("docs/TASKS.md").splitlines():
    if line.startswith("| TASK-"):
        fields = [x.strip() for x in line.strip("|").split("|")]
        for dep in re.findall(r"\d{3}", fields[4]):
            assert f"TASK-{dep}" in rows and f"TASK-{dep}" != fields[0]
print("PASS: product KPI references, 19 task IDs and dependency references")
print(f"PASS: {len(ids)} requirements, task coverage, rules/skills metadata, 2 schemas and sample messages/stage")
