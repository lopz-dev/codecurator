"""Language-specific Docker execution configuration."""
from dataclasses import dataclass


@dataclass
class LangConfig:
    image: str
    filename: str
    compile_cmd: list[str] | None  # None = no compilation needed
    run_cmd: list[str]


LANGUAGE_CONFIGS: dict[str, LangConfig] = {
    "python": LangConfig(
        image="python:3.11-slim",
        filename="solution.py",
        compile_cmd=None,
        run_cmd=["python", "/code/solution.py"],
    ),
    "c": LangConfig(
        image="gcc:13",
        filename="solution.c",
        compile_cmd=["gcc", "-O2", "-o", "/code/solution", "/code/solution.c", "-lm"],
        run_cmd=["/code/solution"],
    ),
    "cpp": LangConfig(
        image="gcc:13",
        filename="solution.cpp",
        compile_cmd=["g++", "-O2", "-o", "/code/solution", "/code/solution.cpp"],
        run_cmd=["/code/solution"],
    ),
    "java": LangConfig(
        image="eclipse-temurin:21-jdk-alpine",
        filename="Solution.java",
        compile_cmd=["javac", "-d", "/code", "/code/Solution.java"],
        run_cmd=["java", "-cp", "/code", "Solution"],
    ),
}


def get_lang_config(language: str) -> LangConfig:
    config = LANGUAGE_CONFIGS.get(language.lower())
    if config is None:
        raise ValueError(f"Unsupported language: {language}")
    return config


DOCKER_BASE_FLAGS = [
    "--rm",
    "--network=none",
    "--user=1000:1000",
    "--read-only",
    "--tmpfs=/tmp:size=64m",
]


def build_docker_flags(memory_limit_mb: int, tmpdir: str) -> list[str]:
    return [
        *DOCKER_BASE_FLAGS,
        f"--memory={memory_limit_mb}m",
        "--cpus=1",
        f"-v={tmpdir}:/code:rw",
    ]
