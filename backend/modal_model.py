"""Serve Studio's Qwen model on a single RTX PRO 6000."""

import subprocess

import modal

PORT = 8000
MODEL = "Qwen/Qwen3.8-27B-FP8"
REVISION = "c3a462cc3d38cf351f3b26cbd763469eeb74ef81"
SERVED_NAME = "stella-studio-qwen"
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
    gpu="RTX-PRO-6000",
    routing_region="us-east",
    cpu=(2, 8),
    memory=(8192, 32768),
    port=PORT,
    startup_timeout=900,
    target_concurrency=2,
    max_concurrency=4,
    min_containers=0,
    max_containers=1,
    scaledown_window=300,
    volumes={"/root/.cache/huggingface": weights, "/root/.cache/vllm": kernels},
)
class Inference:
    @modal.enter()
    def start(self):
        subprocess.Popen([
            "vllm", "serve", MODEL, "--revision", REVISION, "--served-model-name", SERVED_NAME,
            "--host", "0.0.0.0", "--port", str(PORT), "--max-model-len", "32768",
            "--max-num-seqs", "4", "--language-model-only", "--enable-prefix-caching",
            "--enable-auto-tool-choice", "--tool-call-parser", "qwen3_coder",
            "--reasoning-parser", "qwen3",
        ])
