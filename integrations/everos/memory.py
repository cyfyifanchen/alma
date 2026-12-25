"""Profile-scoped command line for a trusted local Alma operator."""

import argparse
import asyncio
import contextlib
import json
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from bridge import SAFE, digest, sync


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument(
        "--data-dir", type=Path, required=True, help="Alma userData directory"
    )
    ap.add_argument("--workspace", required=True, help="exact Alma workspace ID")
    subs = ap.add_subparsers(dest="op", required=True)
    for op in ("list", "index", "path"):
        subs.add_parser(op)
    for op in ("search", "kb-search"):
        subs.add_parser(op).add_argument("query")
    for op in ("add", "edit", "delete", "kb-add", "kb-replace", "kb-delete"):
        sub = subs.add_parser(op)
        if op in ("edit", "delete"):
            sub.add_argument("id")
        if op in ("add", "edit"):
            sub.add_argument("text")
        if op in ("kb-replace", "kb-delete"):
            sub.add_argument("doc")
        if op in ("kb-add", "kb-replace"):
            sub.add_argument("file", type=Path)
    subs.add_parser(
        "reflect", help="Select revisions of a single fact, newest wins"
    ).add_argument("ids", nargs="+")
    req = vars(ap.parse_args())
    owner = os.environ.get("ALMA_EVEROS_OWNER", "")
    workspace = req.pop("workspace")
    if not SAFE.fullmatch(owner) or not workspace:
        ap.error("Provide ALMA_EVEROS_OWNER and workspace")
    req["partition"] = digest(
        json.dumps([owner, workspace], separators=(",", ":"), ensure_ascii=False)
    )
    req["root"] = str(req.pop("data_dir").resolve() / "everos-personal")
    op = req["op"]
    if op == "path":
        print(Path(req["root"]) / req["partition"])
        return
    if "file" in req:
        source = req.pop("file")
        if source.suffix.lower() != ".md" or source.stat().st_size > 256000:
            ap.error("Use Markdown up to 256 KB")
        req.update(title=source.stem[:100], text=source.read_text(encoding="utf-8"))
    req["indexed"] = True
    with contextlib.redirect_stdout(sys.stderr):
        result = asyncio.run(sync(req))
    if op.startswith("kb-"):
        output = result["knowledge"]
    elif op == "reflect":
        output = result["reflection"]
    elif op in ("search", "list"):
        output = result["records"]
    else:
        output = {k: result[k] for k in ("indexed", "written", "removed")}
        if op == "add":
            output["id"] = result["added"][0]
    print(json.dumps(output, ensure_ascii=False, indent=2, default=str))


if __name__ == "__main__":
    os.umask(0o077)
    main()
