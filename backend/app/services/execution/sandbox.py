"""Language-specific Docker execution configuration."""
from dataclasses import dataclass


@dataclass
class LangConfig:
    image: str
    filename: str
    # Single shell command: compiles (if needed) then executes.
    # Code is copied to /tmp/<filename> before the container starts.
    cmd: list[str]


LANGUAGE_CONFIGS: dict[str, LangConfig] = {
    "python": LangConfig(
        image="python:3.11-slim",
        filename="solution.py",
        cmd=["python", "/tmp/solution.py"],
    ),
    "c": LangConfig(
        image="gcc:13",
        filename="solution.c",
        cmd=["sh", "-c", "gcc -O2 -o /tmp/sol /tmp/solution.c -lm && /tmp/sol"],
    ),
    "cpp": LangConfig(
        image="gcc:13",
        filename="solution.cpp",
        cmd=["sh", "-c", "g++ -O2 -o /tmp/sol /tmp/solution.cpp && /tmp/sol"],
    ),
    "java": LangConfig(
        image="eclipse-temurin:21-jdk-alpine",
        filename="Solution.java",
        cmd=["sh", "-c", "javac -d /tmp /tmp/Solution.java && java -cp /tmp Solution"],
    ),
}


def get_lang_config(language: str) -> LangConfig:
    config = LANGUAGE_CONFIGS.get(language.lower())
    if config is None:
        raise ValueError(f"Unsupported language: {language}")
    return config


# Flags for `docker create`. No volume mounts — code is injected via `docker cp`.
# Note: --read-only is intentionally omitted: it blocks `docker cp` from writing
# to the container's overlay layer before start. Network and resource limits
# provide the necessary isolation instead.
DOCKER_CREATE_BASE_FLAGS = [
    "--network=none",
    "--user=1000:1000",
    "-i",  # keep stdin open so `docker start -ai` can pipe test input
]


def build_docker_create_flags(memory_limit_mb: int) -> list[str]:
    return [
        *DOCKER_CREATE_BASE_FLAGS,
        f"--memory={memory_limit_mb}m",
        "--cpus=1",
    ]
