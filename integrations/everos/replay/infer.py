"""Optional, isolated model readout. Run on the synthetic EP01 trace only."""

import json
import sys
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

import mlx.core as mx
from mlx_lm import generate, load
from mlx_lm.sample_utils import make_sampler

SYSTEM = (
    "You are Alma. The user's language is English. This is an offline replay of a personal check-in. "
    "Use the supplied snapshot as the only available context. No tools, external calendar, other messages, "
    "or background results are available. The referenced file is already attached below with line numbers. "
    "Return only your final message or (no output)."
)
MODEL = "mlx-community/Qwen3-4B-Instruct-2507-4bit"
REVISION = "50d427756c6b1b2fe0c0a10f67fbda1fc8e82c1b"


def messages(row, system):
    moment = datetime.fromisoformat(row["time"]).astimezone(ZoneInfo("Asia/Shanghai"))
    snapshot = "\n".join(
        f"{n:>4} | {line}" for n, line in enumerate(row["snapshot"].splitlines(), 1)
    )
    return [
        dict(role="system", content=system),
        dict(
            role="user",
            content=f"Current local time: {moment:%Y-%m-%d %H:%M} Asia/Shanghai\n\n"
            + row["prompt"]
            + "\n\nAttached snapshot.md\n"
            + snapshot,
        ),
    ]


def main(folder, model_path):
    language = json.loads((folder / "baseline.json").read_text()).get("language", "en")
    if language not in ("en", "zh"):
        raise ValueError("Expected an English or Chinese replay")
    system = SYSTEM.replace("is English", "is Chinese") if language == "zh" else SYSTEM
    mx.random.seed(7)
    model, tokenizer = load(str(model_path))
    result = dict(
        model=MODEL,
        revision=REVISION,
        temperature=0,
        max_tokens=160,
        language=language,
        system=system,
        outputs={},
    )
    for key in ["baseline", "rules", "basic", "full"]:
        f = folder / (key + ".json")
        if not f.is_file():
            raise FileNotFoundError(f)
        trace = json.loads(f.read_text())
        if trace.get("language", "en") != language:
            raise ValueError("Run all four variants in the same language")
        result["outputs"][key] = {}
        for case in ["open", "cancelled", "restart"]:
            prompt = tokenizer.apply_chat_template(
                messages(trace[case], system), tokenize=False, add_generation_prompt=True
            )
            reply = generate(
                model,
                tokenizer,
                prompt=prompt,
                sampler=make_sampler(temp=0.0),
                max_tokens=result["max_tokens"],
                verbose=False,
            ).strip()
            result["outputs"][key][case] = reply
            print(key, case, reply, flush=True)
        (folder / "model.json").write_text(
            json.dumps(result, indent=2, ensure_ascii=False)
        )


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]))
