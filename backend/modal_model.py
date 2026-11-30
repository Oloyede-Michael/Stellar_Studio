"""Serve Studio's FP8 model on one available GPU."""

import json
import os
import subprocess
from pathlib import Path

import modal

PORT = 8000
KV_CACHE_BYTES = 10 * 1024**3
MODEL = "Qwen/Qwen3.8-27B-FP8"
REVISION = "c3a462cc3d38cf351f3b26cbd763469eeb74ef81"
SERVED_NAME = "stella-studio-qwen"
HF_CACHE = "/root/.cache/huggingface"
SNAPSHOT = (
    Path(HF_CACHE) / "hub" / "models--Qwen--Qwen3.8-27B-FP8" / "snapshots" / REVISION
)
app = modal.App("stella-studio-model-rtx")
weights = modal.Volume.from_name("stella-studio-model-weights", create_if_missing=True)
kernels = modal.Volume.from_name("stella-studio-vllm-cache", create_if_missing=True)
image = (
    modal.Image.from_registry(
        "vllm/vllm-openai@sha256:d392f621bb3e372ecc09f0b0cb88099afe9fa05d37a0450de45eeb8c12b6787e",
        add_python="3.12",
    )
    .entrypoint([])
    .env({"HF_XET_HIGH_PERFORMANCE": "1"})
)


@app.server(
    image=image,
    gpu=["RTX-PRO-6000", "L40S"],
    routing_region="us-east",
    cpu=(2, 8),
    memory=(8192, 49152),
    port=PORT,
    startup_timeout=900,
    target_concurrency=2,
    max_concurrency=4,
    min_containers=0,
    max_containers=1,
    scaledown_window=300,
    volumes={HF_CACHE: weights, "/root/.cache/vllm": kernels},
)
class Inference:
    @modal.enter()
    def start(self):
        index = SNAPSHOT / "model.safetensors.index.json"
        shards = (
            set(json.loads(index.read_text(encoding="utf-8"))["weight_map"].values())
            if index.is_file() else set()
        )
        if not shards or not all(
            (SNAPSHOT / name).is_file() for name in (*shards, "tokenizer.json", "chat_template.jinja")
        ):
            subprocess.run(["hf", "download", MODEL, "--revision", REVISION], check=True)
            weights.commit()
        self.process = subprocess.Popen([
            "vllm", "serve", str(SNAPSHOT), "--tokenizer", str(SNAPSHOT), "--served-model-name", SERVED_NAME,
            "--host", "0.0.0.0", "--port", str(PORT), "--max-model-len", "32768",
            "--safetensors-load-strategy", "prefetch", "--kv-cache-memory-bytes", str(KV_CACHE_BYTES),
            "--max-num-seqs", "4", "--language-model-only", "--enable-prefix-caching",
            "--enable-auto-tool-choice", "--tool-call-parser", "qwen3_coder",
            "--reasoning-parser", "qwen3", "--enforce-eager",
        ], env={**os.environ, "HF_HUB_OFFLINE": "1"})

    @modal.exit()
    def stop(self):
        if hasattr(self, "process") and self.process.poll() is None:
            self.process.terminate()
