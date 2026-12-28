#!/usr/bin/env python3
"""Build a generated, interactive HTML view of a spec folder.

The markdown files stay the source of truth; the page is a disposable build
output written to ``<spec>/.views/view.html``. Model-written illustrations
("exhibits") live as JSON in ``<spec>/.views/exhibits/``. Each one is stamped
with the hash of the sections it illustrates (and of the code it shows), so a
later build can tell which ones went stale and only those need redrawing.

Standard library only. Code excerpts and diffs read the repository given with
``--repo``; git diffs also need ``git`` on PATH.

    render_view.py plan  SPEC_DIR|DOC [--all]
    render_view.py translations SPEC_DIR|DOC [--repo DIR]...
    render_view.py build SPEC_DIR|DOC [--repo DIR]... [--out FILE]
    render_view.py check SPEC_DIR|DOC [--out FILE]

Given a doc instead of a folder, the view covers the doc's folder and opens on
that doc. A doc with a ``## Walkthrough — <date> (round N)`` section renders
its latest round as a decision round: premise cards, one card per item, and
answers that leave the page through Respond.
"""

from __future__ import annotations

import argparse
import datetime as dt
import difflib
import hashlib
import html
import json
import math
import os
import re
import shutil
import subprocess
import sys
from dataclasses import dataclass, field
from html.parser import HTMLParser
from pathlib import Path
from typing import Any


EXIT_OK = 0
EXIT_STALE = 1
EXIT_USAGE = 2
MANIFEST_VERSION = 6
SKILL_DIR = Path(__file__).resolve().parent.parent
ASSETS_DIR = SKILL_DIR / "assets"
VIEW_DIR = ".views"
EXHIBIT_TYPES = (
    "claims", "flow", "tree", "states", "graph", "sequence", "walk", "timeline", "code", "diff", "decisions", "decision",
    "compare", "chart", "scenario", "wireframe", "journey", "experiment", "topology",
)
ZONE_TONES = ("ui", "state", "api", "shared", "neutral")
STATE_TONES = ("", "ok", "warn", "risk", "info", "neutral")
CODE_EXHIBITS = ("code", "diff")
DOC_ORDER = ("user_story.md", "requirements.md", "techspec.md", "tasks.md")
DOC_LABELS = {
    "user_story.md": "User story",
    "requirements.md": "Requirements",
    "techspec.md": "Techspec",
    "tasks.md": "Tasks",
    "qa.md": "QA",
}
PRUNED_DIRS = {
    ".git", "node_modules", "bin", "obj", "dist", "build", ".next", "coverage",
    ".venv", "venv", "__pycache__", ".idea", ".vs", "packages", VIEW_DIR,
}
CODE_EXTENSIONS = (
    "tsx", "ts", "jsx", "js", "mjs", "cjs", "py", "cs", "csproj", "json", "md", "sql",
    "yaml", "yml", "tf", "tfvars", "css", "scss", "html", "sh", "ps1", "go", "rs",
    "java", "kt", "rb", "php", "xml", "config", "props", "toml", "ini", "mdc",
)
MAX_EXCERPT_LINES = 60

FENCE_RE = re.compile(r"^(\s*)(`{3,}|~{3,})(.*)$")
HEADING_RE = re.compile(r"^(#{1,6})\s+(.*?)\s*#*\s*$")
LIST_RE = re.compile(r"^(\s*)([-*+]|\d{1,9}[.)])(\s+|$)(.*)$")
TABLE_SEP_RE = re.compile(r"^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$")
HR_RE = re.compile(r"^\s{0,3}([-*_])(\s*\1){2,}\s*$")
QUOTE_RE = re.compile(r"^\s{0,3}>\s?(.*)$")
FOLD_OPEN_RE = re.compile(r"^\s{0,3}<details>\s*$", re.I)
FOLD_CLOSE_RE = re.compile(r"^\s{0,3}</details>\s*$", re.I)
SUMMARY_RE = re.compile(r"^\s*<summary>(.*?)</summary>\s*$", re.I)
ID_RE = re.compile(r"(?<![\w/.#\-])([A-Z][A-Z0-9]{0,3}(?:-[A-Z]{1,3})?-?\d{1,3}[a-z]?)(?![\w\-])")
ID_FULL_RE = re.compile(r"^[A-Z][A-Z0-9]{0,3}(?:-[A-Z]{1,3})?-?\d{1,3}[a-z]?$")
PATH_RE = re.compile(
    r"^(?P<path>(?:[a-z][\w-]*:)?(?:[\w.@-]+/)*[\w.@-]+\.(?:" + "|".join(CODE_EXTENSIONS) + r"))"
    r"(?::(?P<line>\d+)(?:-\d+)?)?$"
)
IMPL_HEADING_RE = re.compile(
    r"^(?P<lead>\d+[a-z]?\.\s*)?(?P<subject>.+?)\s+[—–-]{1,2}\s+"
    r"(?P<action>Create|Modify|Delete|Remove|Rename)\b(?P<rest>.*)$"
)
TEXT_DIAGRAM_RE = re.compile(r"[├└┬┴┼│─►▶→]|-->|─>")
BEFORE_AFTER_RE = re.compile(r"^\s*(?://|#|--)\s*(before|after)\b", re.I)
GIT_REF_RE = re.compile(r"^(?!-)[\w./^~@{}-]{1,80}$")
HUNK_RE = re.compile(r"^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@(.*)$")
STATUS_HEADERS = {"status", "disposition", "decision", "result", "outcome"}
ROUND_RE = re.compile(r"^Walkthrough\s+[—–-]{1,2}\s+(\d{4}-\d{2}-\d{2})\s+\(round\s+(\d+)\)", re.I)
ROUND_LINE_RE = re.compile(r"^##\s+Walkthrough\s+[—–-]{1,2}\s+\d{4}-\d{2}-\d{2}\s+\(round\s+\d+\)", re.I | re.M)
PREMISE_RE = re.compile(r"^\s*\*\*\s*([A-Z][A-Z0-9]{0,3}-?\d{1,3}[a-z]?)\s*[—–:-]+\s*(.+?)\s*\*\*\s*(.*)$", re.S)
PREMISE_STATUS_RE = re.compile(r"\s+→\s+\*\*(?:Confirmed|Corrected)\*\*.*$", re.S)
ITEM_ANSWER_HEADERS = ("disposition", "decision", "status", "outcome", "result", "answer")
ITEM_SOURCE_HEADERS = ("source", "sources", "from", "origin")
OPEN_ANSWERS = {"", "open", "pending", "tbd", "todo", "undecided", "—", "–", "-"}
STEP_RE = re.compile(r"^(S\d{1,2})\s+[—–-]{1,2}\s+(.+)$")
TOUR_LINE_RE = re.compile(r"^##\s+Change set\s*$", re.I | re.M)
WORKING_TREE = "working tree"
STATUS_CLASSES = (
    ("ok", ("complete", "completed", "done", "keep", "kept", "accepted", "passed", "pass",
            "applied", "approved", "fresh", "yes", "go")),
    ("info", ("in progress", "running", "started", "partial")),
    ("warn", ("blocked", "fail", "failed", "remove", "removed", "change", "changed",
              "stale", "no-go", "rejected", "deferred")),
    ("neutral", ("not started", "pending", "queued", "open", "todo", "planned", "n/a")),
)

LANG_FAMILIES = {
    "c": {"ts", "tsx", "typescript", "js", "jsx", "javascript", "mjs", "cjs", "json", "jsonc", "cs",
          "csharp", "java", "kt", "kotlin", "go", "rs", "rust", "c", "cpp", "h", "swift", "css",
          "scss", "dart", "php"},
    "hash": {"py", "python", "sh", "bash", "shell", "zsh", "yaml", "yml", "toml", "ps1",
             "powershell", "rb", "ruby", "tf", "hcl", "dockerfile", "ini", "conf"},
    "sql": {"sql", "psql", "plpgsql", "tsql"},
}
TOKEN_RES = {
    "c": re.compile(
        r"(?P<com>//[^\n]*|/\*.*?\*/)"
        r"|(?P<str>`(?:\\.|[^`\\])*`|\"(?:\\.|[^\"\\\n])*\"|'(?:\\.|[^'\\\n])*')"
        r"|(?P<num>\b\d[\w.]*)"
        r"|(?P<word>[A-Za-z_$][\w$]*)",
        re.S,
    ),
    "hash": re.compile(
        r"(?P<com>#[^\n]*)"
        r"|(?P<str>\"\"\".*?\"\"\"|'''.*?'''|\"(?:\\.|[^\"\\\n])*\"|'(?:\\.|[^'\\\n])*')"
        r"|(?P<num>\b\d[\w.]*)"
        r"|(?P<word>[A-Za-z_][\w-]*)",
        re.S,
    ),
    "sql": re.compile(
        r"(?P<com>--[^\n]*|/\*.*?\*/)"
        r"|(?P<str>'(?:''|[^'])*')"
        r"|(?P<num>\b\d[\d.]*)"
        r"|(?P<word>[A-Za-z_][\w$]*)",
        re.S,
    ),
}
KEYWORDS = frozenset(
    """abstract as async await break case catch class const continue debugger default delete do
    else enum export extends false finally for from function get if implements import in instanceof
    interface let new null of private protected public readonly return set static super switch this
    throw true try type typeof undefined var void while with yield namespace using bool string int
    long double decimal base override virtual sealed partial record struct out ref params def elif
    lambda None True False pass raise is not and or global nonlocal fn mut pub impl match func
    package go defer select chan map range nil keyof satisfies declare module""".split()
)
SQL_KEYWORDS = frozenset(
    """select from where and or not insert into values update set delete create table alter drop
    index on join left right inner outer full group by order having limit offset as case when then
    else end begin commit rollback returning with union all distinct null is in exists primary key
    references foreign default constraint unique check cascade function returns language declare
    if loop for while do grant to text uuid timestamptz integer bigint boolean varchar""".split()
)


class ViewError(Exception):
    """A user-actionable failure."""


@dataclass
class Heading:
    level: int
    text: str
    anchor: str
    line: int
    end: int = 0
    hash: str = ""


@dataclass
class RoundItem:
    """A premise or an item of a walkthrough round. The hash leaves out the answer, so recording one
    does not make the item's drawings stale."""

    ident: str
    kind: str  # "premise" or "item"
    hash: str
    text: str
    title: str = ""
    fields: list[tuple[str, str]] = field(default_factory=list)
    source: str = ""
    answer: str = ""
    status: str = "open"  # item: open, decided, deferred; premise: open, confirmed, corrected
    recorded: list[list[dict[str, Any]]] = field(default_factory=list)


@dataclass
class Round:
    number: int
    date: str
    anchor: str
    premises: list[RoundItem] = field(default_factory=list)
    items: list[RoundItem] = field(default_factory=list)
    table: dict[str, Any] | None = None
    premise_list: dict[str, Any] | None = None
    premise_heading: dict[str, Any] | None = None
    premise_anchor: str = ""
    dispositions_heading: dict[str, Any] | None = None

    def find(self, ident: str) -> RoundItem | None:
        return next((item for item in self.premises + self.items if item.ident == ident), None)


@dataclass
class ChangedFile:
    path: str  # relative to the repository root, with forward slashes
    status: str  # A, M, D, T, or "new" for an untracked file
    added: int
    deleted: int


@dataclass
class ChangeRow:
    """One repository of a tour's change set, compared from the merge base of `base` to `head`."""

    prefix: str
    path: Path
    base: str
    head: str
    top: Path | None = None
    merge_base: str = ""
    files: list[ChangedFile] = field(default_factory=list)
    fingerprint: str = ""
    problem: str = ""

    @property
    def working(self) -> bool:
        return self.head.lower() in ("", WORKING_TREE, "working-tree", "worktree")

    @property
    def name(self) -> str:
        return self.prefix or (self.top or self.path).name


@dataclass
class Tour:
    rows: list[ChangeRow] = field(default_factory=list)
    steps: list[tuple[str, str, str]] = field(default_factory=list)  # (id, heading anchor, title)
    table: dict[str, Any] | None = None


@dataclass
class Doc:
    path: Path
    file: str
    id: str
    label: str
    text: str
    sha: str
    title: str = ""
    headings: list[Heading] = field(default_factory=list)
    blocks: list[dict[str, Any]] = field(default_factory=list)
    main: bool = False
    round: Round | None = None
    tour: Tour | None = None

    def heading(self, anchor: str) -> Heading | None:
        return next((h for h in self.headings if h.anchor == anchor), None)


@dataclass
class Exhibit:
    path: Path
    data: dict[str, Any]
    doc: Doc | None = None
    anchor: str = ""
    item: str = ""
    status: str = "fresh"
    problems: list[str] = field(default_factory=list)
    code: dict[str, Any] | None = None

    @property
    def id(self) -> str:
        return str(self.data.get("id") or self.path.stem)

    @property
    def kind(self) -> str:
        return str(self.data.get("type") or "")


# ---------------------------------------------------------------- helpers


def short_hash(text: str) -> str:
    return hashlib.sha256(text.strip().encode("utf-8")).hexdigest()[:12]


def esc(text: str) -> str:
    return html.escape(text, quote=True)


def plain(text: str) -> str:
    """Markdown inline text to plain text, for labels and definitions."""
    text = re.sub(r"!?\[([^\]]*)\]\([^)]*\)", r"\1", text)
    text = re.sub(r"`+([^`]*)`+", r"\1", text)
    text = re.sub(r"(\*\*|__|~~)(.+?)\1", r"\2", text)
    text = text.replace("\\|", "|").replace("\\", "")
    return re.sub(r"\s+", " ", text).strip()


def shorten(text: str, limit: int = 150) -> str:
    """Plain text cut at a word boundary, for one-line summaries."""
    text = plain(text)
    if len(text) <= limit:
        return text
    return text[:limit].rsplit(" ", 1)[0].rstrip(",;:—– ") + "…"


def blocks_text(blocks: list[dict[str, Any]]) -> str:
    """The raw markdown text of parsed blocks, for searching."""
    parts: list[str] = []
    for block in blocks:
        if block["t"] in ("para", "code", "heading"):
            parts.append(block["text"])
        elif block["t"] == "quote":
            parts.append(blocks_text(block["blocks"]))
        elif block["t"] == "fold":
            parts.extend((block["text"], blocks_text(block["blocks"])))
        elif block["t"] == "list":
            parts.extend(blocks_text(item) for item in block["items"])
        elif block["t"] == "table":
            parts.extend(" | ".join(row) for row in [block["header"], *block["rows"]])
    return "\n".join(parts)


def slugify(text: str) -> str:
    """GitHub-style heading anchor, so links written in the markdown resolve."""
    text = re.sub(r"!?\[([^\]]*)\]\([^)]*\)", r"\1", text).strip().lower()
    text = re.sub(r"[^\w\- ]", "", text)
    return text.replace(" ", "-")


def indent_of(line: str) -> int:
    return len(line) - len(line.lstrip(" "))


def doc_id_for(file: str) -> str:
    stem = Path(file).stem.lower()
    return re.sub(r"[^a-z0-9]+", "-", stem).strip("-") or "doc"


def doc_label_for(file: str) -> str:
    if file in DOC_LABELS:
        return DOC_LABELS[file]
    match = re.match(r"task_(\d+)\.md$", file)
    if match:
        return f"Task {match.group(1)}"
    match = re.match(r"tour[_-](\d{4}-\d{2}-\d{2})\.md$", file)
    if match:
        return f"Tour {match.group(1)}"
    return Path(file).stem.replace("_", " ").replace("-", " ").capitalize()


def status_class(value: str) -> str | None:
    lowered = plain(value).lower()
    if not lowered or len(lowered) > 28:
        return None
    for css_class, words in STATUS_CLASSES:
        if any(lowered == word or lowered.startswith(word + " ") for word in words):
            return css_class
    return None


def read_asset(name: str) -> str:
    path = ASSETS_DIR / name
    if not path.is_file():
        raise ViewError(f"missing asset: {path}")
    return path.read_text(encoding="utf-8")


def parse_range(value: Any, total: int | None = None) -> tuple[int, int] | None:
    if value in (None, ""):
        return None
    match = re.fullmatch(r"\s*(\d+)\s*(?:[-–]\s*(\d+))?\s*", str(value))
    if not match:
        raise ViewError(f"lines must look like 40 or 40-72, not {value!r}")
    start = int(match.group(1))
    end = int(match.group(2) or start)
    if end < start:
        start, end = end, start
    if total is not None:
        start = max(1, min(start, total))
        end = max(start, min(end, total))
    return start, end


def parse_line_set(value: Any) -> set[int]:
    numbers: set[int] = set()
    items = value if isinstance(value, list) else str(value or "").split(",")
    for item in items:
        bounds = parse_range(item) if str(item).strip() else None
        if bounds:
            numbers.update(range(bounds[0], bounds[1] + 1))
    return numbers


# ---------------------------------------------------------------- markdown blocks


def scan_headings(lines: list[str]) -> list[Heading]:
    headings: list[Heading] = []
    fence: str | None = None
    seen: dict[str, int] = {}
    for index, line in enumerate(lines):
        fence_match = FENCE_RE.match(line)
        if fence_match:
            marker = fence_match.group(2)
            if fence is None:
                fence = marker
            elif marker[0] == fence[0] and len(marker) >= len(fence) and not fence_match.group(3).strip():
                fence = None
            continue
        if fence is not None:
            continue
        match = HEADING_RE.match(line)
        if not match:
            continue
        anchor = slugify(match.group(2))
        if anchor in seen:
            seen[anchor] += 1
            anchor = f"{anchor}-{seen[anchor]}"
        else:
            seen[anchor] = 0
        headings.append(Heading(len(match.group(1)), match.group(2), anchor, index))
    for position, heading in enumerate(headings):
        heading.end = len(lines)
        for later in headings[position + 1:]:
            if later.level <= heading.level:
                heading.end = later.line
                break
        heading.hash = short_hash("\n".join(lines[heading.line:heading.end]))
    return headings


def split_row(line: str) -> list[str]:
    row = line.strip()
    if row.startswith("|"):
        row = row[1:]
    if row.endswith("|") and not row.endswith("\\|"):
        row = row[:-1]
    return [cell.strip().replace("\\|", "|") for cell in re.split(r"(?<!\\)\|", row)]


def table_aligns(separator: str) -> list[str]:
    aligns = []
    for cell in split_row(separator):
        cell = cell.strip()
        if cell.startswith(":") and cell.endswith(":"):
            aligns.append("center")
        elif cell.endswith(":"):
            aligns.append("right")
        else:
            aligns.append("")
    return aligns


def starts_block(lines: list[str], index: int) -> bool:
    line = lines[index]
    if FENCE_RE.match(line) or HEADING_RE.match(line) or QUOTE_RE.match(line) or HR_RE.match(line):
        return True
    if FOLD_OPEN_RE.match(line):
        return True
    list_match = LIST_RE.match(line)
    if list_match and indent_of(line) <= 3 and list_match.group(4).strip():
        marker = list_match.group(2)
        if not marker[0].isdigit() or marker[:-1] == "1":
            return True
    return "|" in line and index + 1 < len(lines) and bool(TABLE_SEP_RE.match(lines[index + 1]))


def parse_blocks(lines: list[str]) -> list[dict[str, Any]]:
    blocks: list[dict[str, Any]] = []
    index = 0
    total = len(lines)
    while index < total:
        line = lines[index]
        if not line.strip():
            index += 1
            continue

        fence_match = FENCE_RE.match(line)
        if fence_match and len(fence_match.group(1)) <= 3:
            indent = len(fence_match.group(1))
            marker = fence_match.group(2)
            info = fence_match.group(3).strip()
            body = []
            index += 1
            while index < total:
                closing = FENCE_RE.match(lines[index])
                if (
                    closing
                    and closing.group(2)[0] == marker[0]
                    and len(closing.group(2)) >= len(marker)
                    and not closing.group(3).strip()
                ):
                    index += 1
                    break
                body_line = lines[index]
                body.append(body_line[min(indent, indent_of(body_line)):])
                index += 1
            blocks.append({"t": "code", "lang": info.split()[0] if info else "", "text": "\n".join(body)})
            continue

        heading_match = HEADING_RE.match(line)
        if heading_match:
            blocks.append({"t": "heading", "level": len(heading_match.group(1)), "text": heading_match.group(2)})
            index += 1
            continue

        if HR_RE.match(line):
            blocks.append({"t": "hr"})
            index += 1
            continue

        if FOLD_OPEN_RE.match(line):
            body = []
            fence = ""
            index += 1
            while index < total and (fence or not FOLD_CLOSE_RE.match(lines[index])):
                marker_match = FENCE_RE.match(lines[index])
                if marker_match:
                    marker = marker_match.group(2)
                    if not fence:
                        fence = marker
                    elif marker.startswith(fence) and not marker_match.group(3).strip():
                        fence = ""
                body.append(lines[index])
                index += 1
            index += 1
            while body and not body[0].strip():
                body.pop(0)
            summary = SUMMARY_RE.match(body[0]) if body else None
            blocks.append({"t": "fold", "text": summary.group(1).strip() if summary else "Details",
                           "blocks": parse_blocks(body[1:] if summary else body)})
            continue

        if QUOTE_RE.match(line):
            body = []
            while index < total and lines[index].strip():
                quote_match = QUOTE_RE.match(lines[index])
                if quote_match:
                    body.append(quote_match.group(1))
                elif body and body[-1].strip() and not starts_block(lines, index):
                    body.append(lines[index].strip())
                else:
                    break
                index += 1
            blocks.append({"t": "quote", "blocks": parse_blocks(body)})
            continue

        if "|" in line and index + 1 < total and TABLE_SEP_RE.match(lines[index + 1]) and "-" in lines[index + 1]:
            header = split_row(line)
            aligns = table_aligns(lines[index + 1])
            rows = []
            index += 2
            while index < total and lines[index].strip() and "|" in lines[index]:
                rows.append(split_row(lines[index]))
                index += 1
            blocks.append({"t": "table", "header": header, "aligns": aligns, "rows": rows})
            continue

        list_match = LIST_RE.match(line)
        if list_match and indent_of(line) <= 3:
            block, index = parse_list(lines, index)
            blocks.append(block)
            continue

        paragraph = [line.strip()]
        index += 1
        while index < total and lines[index].strip() and not starts_block(lines, index):
            paragraph.append(lines[index].strip())
            index += 1
        blocks.append({"t": "para", "text": "\n".join(paragraph)})
    return blocks


def parse_list(lines: list[str], index: int) -> tuple[dict[str, Any], int]:
    first = LIST_RE.match(lines[index])
    assert first is not None
    ordered = first.group(2)[0].isdigit()
    start = int(first.group(2)[:-1]) if ordered else 1
    items: list[list[dict[str, Any]]] = []
    total = len(lines)
    content_indent = 0
    while index < total:
        match = LIST_RE.match(lines[index])
        if not match or match.group(2)[0].isdigit() != ordered:
            break
        if items and indent_of(lines[index]) >= content_indent:
            break
        spacing = len(match.group(3)) if match.group(3) else 1
        if spacing > 4:
            spacing = 1
        content_indent = indent_of(lines[index]) + len(match.group(2)) + spacing
        body = [match.group(4)]
        index += 1
        while index < total:
            line = lines[index]
            if not line.strip():
                ahead = index
                while ahead < total and not lines[ahead].strip():
                    ahead += 1
                if ahead < total and indent_of(lines[ahead]) >= content_indent:
                    body.extend([""] * (ahead - index))
                    index = ahead
                    continue
                break
            if indent_of(line) >= content_indent:
                body.append(line[content_indent:])
                index += 1
                continue
            if LIST_RE.match(line):
                break
            if body[-1].strip() and not starts_block(lines, index) and "|" not in line:
                body.append(line.strip())
                index += 1
                continue
            break
        items.append(parse_blocks(body))
        ahead = index
        while ahead < total and not lines[ahead].strip():
            ahead += 1
        sibling = LIST_RE.match(lines[ahead]) if ahead < total else None
        if sibling and sibling.group(2)[0].isdigit() == ordered and indent_of(lines[ahead]) < content_indent:
            index = ahead
            continue
        break
    return {"t": "list", "ordered": ordered, "start": start, "items": items}, index


# ---------------------------------------------------------------- loading


def resolve_target(value: str) -> tuple[Path, str | None]:
    """A spec folder, or a doc in it: (folder, doc file name or None)."""
    path = Path(value).expanduser().resolve()
    if path.is_file():
        if path.suffix.lower() != ".md":
            raise ViewError(f"{path} is not a markdown doc")
        return path.parent, path.name
    if not path.is_dir():
        raise ViewError(f"{path} does not exist")
    return path, None


def read_text(path: Path) -> str:
    return path.read_text(encoding="utf-8").replace("\r\n", "\n").expandtabs(4)


def discover_docs(spec_dir: Path, focus: str | None = None) -> list[Doc]:
    files = [name for name in DOC_ORDER if (spec_dir / name).is_file()]
    files += sorted(path.name for path in spec_dir.glob("task_*.md") if path.is_file())
    if (spec_dir / "qa.md").is_file():
        files.append("qa.md")
    if not files:
        files = sorted(path.name for path in spec_dir.glob("*.md") if path.is_file())
    else:
        # Walkthrough files (decision rounds) and implementation tours belong with the spec they serve.
        files += sorted(
            path.name for path in spec_dir.glob("*.md")
            if path.is_file() and path.name not in files and is_round_or_tour(read_text(path))
        )
    files += [
        name for name in load_config(spec_dir).get("docs", [])
        if name not in files and name != focus and (spec_dir / name).is_file()
    ]
    if focus and focus not in files:
        files.append(focus)
    if not files:
        raise ViewError(f"no markdown docs found in {spec_dir}")
    docs = []
    used_ids: set[str] = set()
    for file in files:
        path = spec_dir / file
        text = read_text(path)
        doc_id = doc_id_for(file)
        while doc_id in used_ids:
            doc_id += "-x"
        used_ids.add(doc_id)
        doc = Doc(path=path, file=file, id=doc_id, label=doc_label_for(file), text=text, sha=short_hash(text),
                  main=file == focus)
        lines = text.split("\n")
        doc.headings = scan_headings(lines)
        doc.blocks = parse_blocks(lines)
        h1 = next((h for h in doc.headings if h.level == 1), None)
        doc.title = plain(h1.text) if h1 else doc.label
        doc.round = parse_round(doc)
        doc.tour = parse_tour(doc)
        docs.append(doc)
    return docs


def is_round_or_tour(text: str) -> bool:
    return bool(ROUND_LINE_RE.search(text) or (TOUR_LINE_RE.search(text) and re.search(r"^##\s+S\d", text, re.M)))


def main_doc(docs: list[Doc]) -> Doc:
    return next((doc for doc in docs if doc.main), None) or next((doc for doc in docs if doc.file == "techspec.md"), docs[0])


# ---------------------------------------------------------------- walkthrough rounds


def answer_status(answer: str) -> str:
    text = plain(answer).lower().strip(" *_.")
    if text in OPEN_ANSWERS or text.startswith("open"):
        return "open"
    if text.startswith("defer"):
        return "deferred"
    return "decided"


def premise_from(item: list[dict[str, Any]]) -> RoundItem | None:
    if not item or item[0]["t"] != "para":
        return None
    first = PREMISE_STATUS_RE.sub("", item[0]["text"])
    match = PREMISE_RE.match(first)
    if match:
        ident, title, text = match.group(1), match.group(2).rstrip(" ."), match.group(3)
    else:
        ident = leading_id(first)
        if not ident:
            return None
        title = ""
        text = re.sub(r"^\s*(?:\*\*)?" + re.escape(ident) + r"(?:\*\*)?\s*(?::|—|–|\s-\s)\s*", "", first)
    marks = item[0]["text"] + "\n" + blocks_text(item[1:])
    status = "corrected" if "**Corrected**" in marks else "confirmed" if "**Confirmed**" in marks else "open"
    return RoundItem(ident, "premise", short_hash(first), text.strip(), title=title, status=status,
                     recorded=[item[1:]] if item[1:] else [])


def item_id(cell: str) -> str | None:
    """A round item's ID: a spec-style ID (`D4`) or an item number (`12`, `12a`)."""
    text = plain(cell).strip(" *#.")
    return text if re.fullmatch(r"\d{1,3}[a-z]?", text) else definition_id(cell)


def entry_id(text: str) -> str | None:
    """The item a disposition entry is about: `**D4 — Keep…**` or `**12 — Now…**` (also `Item 12`, `#12`)."""
    match = re.match(r"^\s*(?:\*\*)?(?:Item\s+|#)?(\d{1,3}[a-z]?)(?:\*\*)?\s*(?::|—|–|\.|\s-\s)", text)
    return match.group(1) if match else leading_id(text)


def display_id(ident: str) -> str:
    return f"#{ident}" if ident[:1].isdigit() else ident


def is_item_table(block: dict[str, Any]) -> bool:
    return len(block["header"]) >= 2 and any(row and item_id(row[0]) for row in block["rows"])


def items_from(block: dict[str, Any]) -> list[RoundItem]:
    header = [plain(cell).lower() for cell in block["header"]]
    answer_col = next((i for i in range(len(header) - 1, 0, -1) if header[i] in ITEM_ANSWER_HEADERS), None)
    source_col = next((i for i, name in enumerate(header) if i and name in ITEM_SOURCE_HEADERS), None)
    items = []
    for row in block["rows"]:
        ident = item_id(row[0]) if row else None
        if not ident:
            continue
        cells = row + [""] * (len(header) - len(row))
        fields = [
            (block["header"][i], cells[i]) for i in range(1, len(header))
            if i not in (answer_col, source_col) and plain(cells[i])
        ]
        text = max(fields, key=lambda pair: len(plain(pair[1])))[1] if fields else ""
        answer = cells[answer_col] if answer_col is not None else ""
        hashed = "\x1f".join(cell for i, cell in enumerate(cells) if i != answer_col)
        items.append(RoundItem(
            ident, "item", short_hash(hashed), text, fields=fields,
            source=cells[source_col] if source_col is not None else "", answer=answer, status=answer_status(answer),
        ))
    return items


def parse_round(doc: Doc) -> Round | None:
    """The latest walkthrough round of a doc: its premises, its item table and recorded dispositions."""
    rounds = [h for h in doc.headings if h.level == 2 and ROUND_RE.match(plain(h.text))]
    if not rounds:
        return None
    active = rounds[-1]
    match = ROUND_RE.match(plain(active.text))
    assert match is not None
    current = Round(int(match.group(2)), match.group(1), active.anchor)
    headings = iter(doc.headings)
    inside = False
    sub = ""
    entries: dict[str, list[list[dict[str, Any]]]] = {}
    for block in doc.blocks:
        if block["t"] == "heading":
            heading = next(headings, None)
            if block["level"] <= 2:
                inside = heading is active
                sub = ""
            elif inside and block["level"] == 3:
                sub = plain(block["text"]).lower()
                if sub.startswith("premises") and current.premise_heading is None and heading:
                    current.premise_heading = block
                    current.premise_anchor = heading.anchor
                elif sub.startswith("dispositions") and current.dispositions_heading is None:
                    current.dispositions_heading = block
            continue
        if not inside:
            continue
        if block["t"] == "list" and sub.startswith("premises") and current.premise_list is None:
            current.premise_list = block
            current.premises = [premise for premise in map(premise_from, block["items"]) if premise]
        elif block["t"] == "table" and current.table is None and not sub.startswith("premises") and is_item_table(block):
            current.table = block
            current.items = items_from(block)
        elif block["t"] == "list" and sub.startswith("dispositions"):
            for item in block["items"]:
                ident = entry_id(item[0]["text"]) if item and item[0]["t"] == "para" else None
                if ident:
                    entries.setdefault(ident, []).append(item)
    by_id = {item.ident: item for item in current.items}
    for ident, recorded in entries.items():
        # Sub-decisions (D40a) without a row of their own show in their parent's card.
        target = by_id.get(ident) or by_id.get(re.sub(r"[a-z]+$", "", ident))
        if target:
            target.recorded.extend(recorded)
    return current if current.items or current.premises else None


# ---------------------------------------------------------------- implementation tours


def parse_tour(doc: Doc) -> Tour | None:
    """A tour doc: a `## Change set` table (prefix, repo, base, head) and `## S<n> — <layer>` steps."""
    tour = Tour()
    for heading in doc.headings:
        match = STEP_RE.match(plain(heading.text)) if heading.level == 2 else None
        if match:
            tour.steps.append((match.group(1), heading.anchor, match.group(2)))
    headings = iter(doc.headings)
    inside = False
    for block in doc.blocks:
        if block["t"] == "heading":
            next(headings, None)
            if block["level"] <= 2:
                inside = plain(block["text"]).lower() == "change set"
            continue
        if not inside or block["t"] != "table" or tour.table is not None:
            continue
        header = [plain(cell).lower() for cell in block["header"]]
        path_col = next((header.index(name) for name in ("repo", "path", "repository") if name in header), None)
        if "base" not in header or path_col is None:
            continue
        tour.table = block
        prefix_col = header.index("prefix") if "prefix" in header else None
        head_col = header.index("head") if "head" in header else None
        for row in block["rows"]:
            cells = row + [""] * (len(header) - len(row))
            raw = cells[path_col].strip().strip("`").strip()
            if not raw:
                continue
            path = Path(os.path.expanduser(raw.replace("\\", "/"))).resolve()
            tour.rows.append(ChangeRow(
                prefix=plain(cells[prefix_col]) if prefix_col is not None else "",
                path=path,
                base=plain(cells[header.index("base")]),
                head=plain(cells[head_col]) if head_col is not None else WORKING_TREE,
            ))
    return tour if tour.rows and tour.steps else None


def count_lines(path: Path) -> int:
    try:
        data = path.read_bytes()
    except OSError:
        return 0
    if b"\0" in data[:8000]:
        return 0
    return data.count(b"\n") + (1 if data and not data.endswith(b"\n") else 0)


def load_change(row: ChangeRow, seen: dict[str, str]) -> None:
    """Fill a change-set row from git: merge base, changed and untracked files, and a fingerprint."""
    if not row.path.exists():
        row.problem = f"{row.path.as_posix()} does not exist"
        return
    top = git_top(row.path if row.path.is_dir() else row.path.parent)
    if top is None:
        row.problem = f"{row.path.as_posix()} is not in a git repository"
        return
    key = os.path.normcase(str(top))
    if key in seen:
        row.problem = f"same repository as {seen[key]}"
        return
    seen[key] = row.name
    row.top = top
    try:
        base = check_ref(row.base or "HEAD", "base")
        head = None if row.working else check_ref(row.head, "head")
        row.merge_base = run_git(top, "merge-base", base, head or "HEAD").strip()
        target = [row.merge_base] + ([head] if head else [])
        statuses: dict[str, str] = {}
        parts = run_git(top, "diff", "--name-status", "--no-renames", "-z", *target).split("\0")
        for status, name in zip(parts[0::2], parts[1::2]):
            statuses[name] = status[:1]
        numstat = run_git(top, "diff", "--numstat", "--no-renames", "-z", *target)
        for entry in numstat.split("\0"):
            fields = entry.split("\t")
            if len(fields) != 3:
                continue
            added, deleted, name = fields
            row.files.append(ChangedFile(name, statuses.get(name, "M"),
                                         int(added) if added.isdigit() else 0, int(deleted) if deleted.isdigit() else 0))
        fingerprint = [run_git(top, "diff", *target)]
        if head is None:
            for name in run_git(top, "ls-files", "--others", "--exclude-standard", "-z").split("\0"):
                if name:
                    row.files.append(ChangedFile(name, "new", count_lines(top / name), 0))
                    try:
                        fingerprint.append(name + ":" + hashlib.sha256((top / name).read_bytes()).hexdigest())
                    except OSError:
                        fingerprint.append(name)
        row.files.sort(key=lambda changed: changed.path)
        row.fingerprint = short_hash("\n".join(fingerprint))
    except ViewError as exc:
        row.problem = str(exc)


def load_config(spec_dir: Path) -> dict[str, Any]:
    path = spec_dir / VIEW_DIR / "config.json"
    if not path.is_file():
        return {}
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        raise ViewError(f"{path}: invalid JSON: {exc}") from exc


def save_config(spec_dir: Path, config: dict[str, Any]) -> None:
    view_dir = ensure_view_dir(spec_dir)
    (view_dir / "config.json").write_text(json.dumps(config, indent=2) + "\n", encoding="utf-8")


def ensure_view_dir(spec_dir: Path) -> Path:
    view_dir = spec_dir / VIEW_DIR
    (view_dir / "exhibits").mkdir(parents=True, exist_ok=True)
    ignore = view_dir / ".gitignore"
    if not ignore.exists():
        ignore.write_text("# Generated views are build output; never commit them.\n*\n", encoding="utf-8")
    return view_dir


# UI translations ship with the renderer. Spec translations stay beside the exhibits.
CATALOG = Path(VIEW_DIR) / "languages" / "pt-BR.json"
LOCALIZED_ATTRS = ("aria-label", "title", "placeholder", "data-title", "data-question", "data-label",
                   "data-ctitle", "data-recorded")


def read_catalog(path: Path) -> dict[str, str]:
    try:
        values = json.loads(path.read_text(encoding="utf-8-sig"))
    except (OSError, ValueError) as exc:
        raise ViewError(f"cannot read translations in {path}: {exc}") from exc
    if not isinstance(values, dict) or not all(key.strip() and isinstance(val, str) for key, val in values.items()):
        raise ViewError(f"{path}: expected a JSON object mapping English text to strings")
    return values


class Language(HTMLParser):
    """Collect only the strings actually rendered, including folded content and SVG labels."""

    def __init__(self, spec_dir: Path, prepare: bool = False):
        super().__init__()
        self.path = spec_dir / CATALOG
        self.enabled = prepare or self.path.is_file()
        self.scopes: list[tuple[str, bool]] = []
        self.words: dict[str, str] = {}
        self.missing: dict[str, str] = {}
        self.local: dict[str, str] = {}
        self.note = ""
        self.fingerprint = ""
        if self.enabled:
            self.words = read_catalog(ASSETS_DIR / "pt-BR.json")
            if self.path.is_file():
                self.local = read_catalog(self.path)
            self.note = load_config(spec_dir).get("translationNote", "")
            if not isinstance(self.note, str):
                raise ViewError("translationNote must be plain text")
            self.fingerprint = short_hash(json.dumps([self.words, self.local, self.note], sort_keys=True))

    def handle_starttag(self, tag, attrs):
        # Pins are explanatory prose inside a code block. Inline code within a pin stays literal.
        if tag in ("pre", "code", "script", "style", "textarea"):
            self.scopes.append((tag, False))
        elif tag == "span":
            self.scopes.append((tag, self.readable or "pin" in dict(attrs).get("class", "").split()))
        if self.readable:
            for name, value in attrs:
                if name in LOCALIZED_ATTRS and value:
                    self.add(value)

    def handle_endtag(self, tag):
        if self.scopes and self.scopes[-1][0] == tag:
            self.scopes.pop()

    @property
    def readable(self) -> bool:
        return not self.scopes or self.scopes[-1][1]

    def handle_data(self, data):
        if self.readable:
            self.add(data)

    def add(self, text: str):
        text = text.strip()
        if not text or text in self.words or text in self.missing or not any(c.isalpha() for c in text):
            return
        if (ID_FULL_RE.fullmatch(text) or PATH_RE.fullmatch(text)
                or re.match(r"^(?:https?://|file:|www\.|\.\./|[a-z]:[\\/])", text, re.I)
                or re.fullmatch(r"(?:· [a-f0-9]{6} *)+|[a-f0-9]{7,40}|(?:[←→ ]*[A-Z]+-\d+,? *)+", text)):
            return
        value = self.local.get(text, "")
        if value.strip():
            self.words[text] = value
            return
        # Avoid asking for a new translation for each generated number or heading reference.
        cross_ref = re.fullmatch(r"(.+\.md § |[A-Z]+-?\d+[a-z]? · )(.+)", text)
        if cross_ref:
            prefix, label = cross_ref.groups()
            self.add(label)
            self.words[text] = prefix + self.words.get(label, label)
            return
        if re.fullmatch(r"[A-Z][A-Z0-9/.-]{0,7}", text):
            return
        for prefix, translated in (("Comment on ", "Comentar em "), ("Collapse ", "Recolher "),
                                   ("§ ", "§ "), ("↳ ", "↳ ")):
            if text.startswith(prefix):
                label = text[len(prefix):]
                self.add(label)
                self.words[text] = translated + self.words.get(label, label)
                return
        for pattern, template in (
            (r"Figure (\d+)\.", r"Figura \1."), (r"Go to step (\d+)", r"Ir para a etapa \1"),
            (r"Step (\d+)", r"Etapa \1"), (r"Task (\d+)", r"Tarefa \1"),
            (r"1 illustration", "1 ilustração"), (r"(\d+) illustrations", r"\1 ilustrações"),
            (r"Recommendation confidence (\d+)%", r"Confiança na recomendação \1%"),
            (r"Confidence (\d+%)", r"Confiança \1"),
            (r"Walkthrough, round (\d+)", r"Revisão, rodada \1"),
            (r"Tour · (\d+) steps", r"Roteiro · \1 etapas"),
            (r"of (\d+) steps reviewed", r"de \1 etapas revisadas"),
            (r"(\d+) of (\d+) files cited", r"\1 de \2 arquivos citados"),
            (r"(\d+) repos · (\d+) files (.+)", r"\1 repositórios · \2 arquivos \3"),
            (r"Recommendation confidence (\d+)% · model-drawn(.*)", r"Confiança na recomendação \1% · ilustração gerada\2"),
            (r"model-drawn( · .*)?", r"ilustração gerada\1"),
            (r"· lines (.+)", r"· linhas \1"),
        ):
            match = re.fullmatch(pattern, text)
            if match:
                self.words[text] = match.expand(template)
                return
        self.missing[text] = ""

    def collect(self, docs, fragments, definitions):
        if not self.enabled:
            return
        for doc in docs:
            self.add(doc.label)
        for fragment in fragments:
            self.feed(fragment)
        self.close()
        for entry in definitions.values():
            self.add(entry["l"])

    def report(self):
        if self.enabled:
            print(f"Languages: en-US, pt-BR ({len(self.missing)} untranslated strings)")
            if self.missing:
                print(f"Run translations and fill the blank values in {self.path.as_posix()}.")


def load_exhibits(spec_dir: Path, docs: list[Doc]) -> list[Exhibit]:
    exhibit_dir = spec_dir / VIEW_DIR / "exhibits"
    if not exhibit_dir.is_dir():
        return []
    by_file = {doc.file: doc for doc in docs}
    default = main_doc(docs)
    exhibits = []
    for path in sorted(exhibit_dir.glob("*.json")):
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
            if not isinstance(data, dict):
                raise ValueError("an exhibit must be a JSON object")
        except (ValueError, json.JSONDecodeError) as exc:
            exhibit = Exhibit(path=path, data={}, status="invalid")
            exhibit.problems.append(str(exc))
            exhibits.append(exhibit)
            continue
        exhibit = Exhibit(path=path, data=data)
        exhibit.item = str(data.get("item") or "").strip()
        if exhibit.item and not data.get("doc"):
            # An item exhibit belongs to the round that lists the item, the main doc's first.
            exhibit.doc = next(
                (doc for doc in [default, *docs] if doc.round and doc.round.find(exhibit.item)),
                next((doc for doc in [default, *docs] if doc.round), None),
            )
        else:
            exhibit.doc = by_file.get(str(data.get("doc") or default.file))
        exhibit.anchor = "" if exhibit.item else str(data.get("anchor") or "top")
        if exhibit.kind not in EXHIBIT_TYPES:
            exhibit.status = "invalid"
            exhibit.problems.append(f"type must be one of {', '.join(EXHIBIT_TYPES)}")
        elif exhibit.kind == "decision" and not exhibit.item:
            exhibit.status = "invalid"
            exhibit.problems.append("a decision exhibit needs item (the round item it answers, such as D4)")
        elif not isinstance(data.get("data", {}), dict):
            exhibit.status = "invalid"
            exhibit.problems.append("data must be an object")
        elif problem := visual_problem(exhibit.kind, data.get("data", {})):
            exhibit.status = "invalid"
            exhibit.problems.append(problem)
        elif exhibit.kind == "decision" and decision_problem(data.get("data") or {}):
            exhibit.status = "invalid"
            exhibit.problems.append(decision_problem(data.get("data") or {}))
        elif exhibit.doc is None:
            exhibit.status = "orphan"
            exhibit.problems.append(
                f"doc {data.get('doc')!r} is not in this spec folder" if data.get("doc")
                else "no doc in this folder has a walkthrough round"
            )
        elif exhibit.item and (exhibit.doc.round is None or exhibit.doc.round.find(exhibit.item) is None):
            exhibit.status = "orphan"
            exhibit.problems.append(f"item {exhibit.item!r} is not in the latest round of {exhibit.doc.file}")
        elif not exhibit.item and exhibit.anchor != "top" and exhibit.doc.heading(exhibit.anchor) is None:
            exhibit.status = "orphan"
            exhibit.problems.append(f"anchor {exhibit.anchor!r} is not a heading in {exhibit.doc.file}")
        exhibits.append(exhibit)
    return exhibits


def journey_problem(plan: Exhibit, exhibits: list[Exhibit], docs: dict[str, Doc]) -> str:
    """Validate the whole route before replacing a document's default Explore layout."""
    doc = plan.doc
    assert doc is not None
    if not plan.data.get("doc"):
        return "supply the journey's doc file"
    if plan.item or plan.anchor != "top" or "sources" in plan.data:
        return "a journey belongs at top and uses chapter sources, not exhibit-level sources"
    local = [e for e in exhibits if e.doc is doc]
    if sum(e.kind == "journey" for e in local) != 1:
        return f"expected one journey for {doc.file}"
    if any(e is not plan and e.id == plan.id for e in exhibits):
        return f"duplicate journey ID {plan.id!r}"
    data = plan.data.get("data", {})
    if "next" in data:
        link = data["next"]
        if (not isinstance(link, dict) or not isinstance(link.get("doc"), str)
                or link["doc"] not in docs or link["doc"] == doc.file
                or not isinstance(link.get("label"), str) or not link["label"].strip()):
            return "next needs another doc in this folder and a link label"
    chapters = data.get("chapters")
    if not isinstance(chapters, list) or not chapters:
        return "chapters must be a nonempty list"
    used = set()
    for i, chapter in enumerate(chapters, 1):
        prefix = f"chapter {i}: "
        if not isinstance(chapter, dict) or not isinstance(chapter.get("question"), str) or not chapter["question"].strip():
            return prefix + "supply a question"
        for key in ("point", "takeaway", "challenge"):
            if not isinstance(chapter.get(key, ""), str):
                return prefix + key + " must be text"
        sources = chapter.get("sources")
        if not isinstance(sources, list) or not sources:
            return prefix + "supply source anchors"
        for anchor in sources:
            if not isinstance(anchor, str):
                return prefix + "source anchors must be strings"
            heading = doc.heading(anchor)
            if not (heading and heading.level > 1 or doc.round and doc.round.find(anchor)):
                return prefix + f"unknown source {anchor!r} in {doc.file}"
        more = chapter.get("more", [])
        if not isinstance(more, list):
            return prefix + "more must be a list of exhibit IDs"
        if "show" not in chapter and not chapter.get("point", "").strip():
            return prefix + "supply a main exhibit (show) or a point"
        for ident in ([chapter["show"]] if "show" in chapter else []) + more:
            matches = [e for e in local if e.id == ident and e.kind != "journey" and not e.item]
            if len(matches) != 1:
                return prefix + f"expected one non-item exhibit {ident!r} in {doc.file}"
            if ident in used:
                return prefix + f"repeated exhibit {ident!r}"
            used.add(ident)
            if matches[0].status in {"invalid", "orphan", "stale"}:
                return prefix + f"{ident} is {matches[0].status}"
    return ""


def experiment_problem(data: dict[str, Any]) -> str:
    """Every case supplies the visible states and consequences. Never infer a missing outcome."""
    def label(value: Any) -> bool:
        return isinstance(value, str) and bool(value.strip())

    def labels(values: Any, size: int) -> bool:
        return isinstance(values, list) and len(values) == size and all(map(label, values))

    if not label(data.get("prompt")) or not labels(data.get("stages"), 3) or not labels(data.get("compare"), 2):
        return "supply a prompt, three stage labels and two comparison labels"
    cases = data.get("cases")
    if not isinstance(cases, list) or len(cases) < 2:
        return "an experiment needs at least two cases"
    seen = set()
    for i, case in enumerate(cases, 1):
        if (not isinstance(case, dict) or not label(case.get("label")) or case["label"] in seen
                or not label(case.get("why")) or not labels(case.get("states"), 3)):
            return f"case {i} needs a unique label, three states and a reason (why)"
        seen.add(case["label"])
        results = case.get("results")
        if not isinstance(results, list) or len(results) != 2 or not all(
            isinstance(r, dict) and label(r.get("text")) and r.get("tone", "") in ("", "ok", "risk", "warn")
            for r in results
        ):
            return f"case {i} needs two results with text and optional ok, risk or warn tone"
        if "event" in case or "after" in case:
            if not label(case.get("event")) or type(case.get("after")) is not int or case["after"] not in (1, 2):
                return f"case {i} needs an event label and after equal to 1 or 2"
    return ""


def topology_problem(data: dict[str, Any]) -> str:
    def non_empty(value: Any) -> bool:
        return isinstance(value, str) and bool(value.strip())

    zones = data.get("zones")
    if not isinstance(zones, list) or not zones or not all(isinstance(z, dict) for z in zones):
        return "zones must be a nonempty list of objects"
    zone_ids: set[str] = set()
    for i, zone in enumerate(zones, 1):
        zid = str(zone.get("id") or "").strip()
        if not zid or zid in zone_ids or not non_empty(zone.get("label")):
            return f"zone {i} needs a unique id and label"
        if zone.get("tone", "") not in ("", *ZONE_TONES):
            return f"zone {i} tone must be one of {', '.join(ZONE_TONES)}"
        zone_ids.add(zid)

    nodes = data.get("nodes")
    if not isinstance(nodes, list) or not nodes or not all(isinstance(n, dict) for n in nodes):
        return "nodes must be a nonempty list of objects"
    node_ids: set[str] = set()
    for i, node in enumerate(nodes, 1):
        nid = str(node.get("id") or "").strip()
        if not nid or nid in node_ids:
            return f"node {i} needs a unique id"
        if str(node.get("zone") or "") not in zone_ids:
            return f"node {i} references an unknown zone"
        if node.get("mark", "") not in ("", "new", "changed", "shared", "removed", "same"):
            return f"node {i} has an unsupported mark"
        node_ids.add(nid)

    if "toggle" in data and data["toggle"] is not None:
        toggle = data["toggle"]
        if not isinstance(toggle, dict) or not non_empty(toggle.get("label")):
            return "toggle needs a label"

    def check_steps(steps: Any, label: str) -> str:
        if not isinstance(steps, list) or not steps or not all(isinstance(s, dict) for s in steps):
            return f"{label} must be a nonempty list of objects"
        for i, step in enumerate(steps, 1):
            if str(step.get("from") or "") not in node_ids or str(step.get("to") or "") not in node_ids:
                return f"{label} step {i} references an unknown node"
            if not non_empty(step.get("label")):
                return f"{label} step {i} needs a label"
            if step.get("kind", "") not in ("", "call", "reply", "lost", "fail"):
                return f"{label} step {i} has an unsupported kind"
            if step.get("tone", "") not in ("", "ok", "warn", "risk", "info"):
                return f"{label} step {i} has an unsupported tone"
            if "state" in step and step["state"] is not None:
                st = step["state"]
                if not isinstance(st, dict):
                    return f"{label} step {i} state must be an object"
                for k, v in st.items():
                    if not non_empty(k):
                        return f"{label} step {i} state keys must be nonempty"
                    if isinstance(v, dict):
                        if not isinstance(v.get("value"), (str, int, float, bool)) or v.get("tone", "") not in ("", "ok", "warn", "risk", "info", "chg"):
                            return f"{label} step {i} state entry {k!r} needs a value and valid tone"
                    elif not isinstance(v, (str, int, float, bool)):
                        return f"{label} step {i} state entry {k!r} must be text or an object"
            if step.get("lines") not in (None, ""):
                try:
                    parse_line_set(step["lines"])
                except ViewError as exc:
                    return f"{label} step {i}: {exc}"
            if "pin" in step and step["pin"] is not None:
                pin = step["pin"]
                if (not isinstance(pin, dict) or not non_empty(pin.get("text"))
                        or pin.get("tone", "") not in ("", "info", "ok", "warn", "risk")):
                    return f"{label} step {i} pin needs text and optional info, ok, warn or risk tone"
        return ""

    if "scenarios" in data and data["scenarios"] is not None:
        scenarios = data["scenarios"]
        if not isinstance(scenarios, list) or not scenarios or not all(isinstance(s, dict) for s in scenarios):
            return "scenarios must be a nonempty list of objects"
        seen_s: set[str] = set()
        for i, sc in enumerate(scenarios, 1):
            sid = str(sc.get("id") or "").strip()
            if not sid or sid in seen_s or not non_empty(sc.get("label")):
                return f"scenario {i} needs a unique id and label"
            seen_s.add(sid)
            if err := check_steps(sc.get("steps"), f"scenario {sid}"):
                return err
            if "offSteps" in sc and sc["offSteps"] is not None:
                if err := check_steps(sc["offSteps"], f"scenario {sid} offSteps"):
                    return err
        return ""

    if err := check_steps(data.get("steps"), "steps"):
        return err
    if "offSteps" in data and data["offSteps"] is not None:
        if err := check_steps(data["offSteps"], "offSteps"):
            return err
    return ""


def simulator_problem(sim: Any, state_ids: set[str]) -> str:
    def non_empty(value: Any) -> bool:
        return isinstance(value, str) and bool(value.strip())

    if not isinstance(sim, dict):
        return "simulator must be an object"
    inputs = sim.get("inputs")
    if not isinstance(inputs, list) or not inputs or not all(isinstance(i, dict) for i in inputs):
        return "simulator inputs must be a nonempty list of objects"
    input_opts: dict[str, list[str]] = {}
    for idx, inp in enumerate(inputs, 1):
        iid = str(inp.get("id") or "").strip()
        if not iid or iid in input_opts or not non_empty(inp.get("label")):
            return f"simulator input {idx} needs a unique id and label"
        opts = inp.get("options")
        if not isinstance(opts, list) or len(opts) < 2 or not all(isinstance(o, dict) for o in opts):
            return f"simulator input {iid!r} needs at least two options"
        vals: list[str] = []
        for opt in opts:
            val = str(opt.get("value") or "").strip()
            if not val or val in vals or not non_empty(opt.get("label")):
                return f"simulator input {iid!r} options need unique value and label"
            vals.append(val)
        input_opts[iid] = vals

    rules = sim.get("rules")
    if not isinstance(rules, list) or not rules or not all(isinstance(r, dict) for r in rules):
        return "simulator rules must be a nonempty list of objects"
    parsed_when: list[dict[str, str]] = []
    for idx, rule in enumerate(rules, 1):
        when = rule.get("when")
        if not isinstance(when, dict):
            return f"simulator rule {idx} needs a when object"
        cleaned: dict[str, str] = {}
        for k, v in when.items():
            if k not in input_opts or str(v) not in input_opts[k]:
                return f"simulator rule {idx} references unknown input or value {k!r}={v!r}"
            cleaned[k] = str(v)
        if str(rule.get("state") or "") not in state_ids:
            return f"simulator rule {idx} references an unknown state"
        if not non_empty(rule.get("why")):
            return f"simulator rule {idx} needs a reason (why)"
        if rule.get("tone", "") not in STATE_TONES:
            return f"simulator rule {idx} has an unsupported tone"
        if "fields" in rule and rule["fields"] is not None:
            fields_list = rule["fields"]
            if not isinstance(fields_list, list) or not all(
                isinstance(f, dict) and non_empty(f.get("label")) and non_empty(f.get("value"))
                and f.get("tone", "") in STATE_TONES
                for f in fields_list
            ):
                return f"simulator rule {idx} fields need label, value and optional valid tone"
        parsed_when.append(cleaned)

    total = 1
    for vals in input_opts.values():
        total *= len(vals)
    if total <= 512:
        keys = list(input_opts.keys())
        combos: list[dict[str, str]] = [{}]
        for k in keys:
            combos = [c | {k: v} for c in combos for v in input_opts[k]]
        for combo in combos:
            if not any(all(combo[k] == v for k, v in w.items()) for w in parsed_when):
                return "simulator rules must cover every input combination"
    elif not any(not w for w in parsed_when):
        return "simulator needs a fallback rule with empty when for large input spaces"
    return ""


def visual_problem(kind: str, data: dict[str, Any]) -> str:
    """Check visual contracts before stamping or trying to render an embedded walk."""
    if kind == "experiment":
        return experiment_problem(data)
    if kind == "topology":
        return topology_problem(data)
    if kind == "diff" and data.get("pins") is not None:
        pins = data["pins"]
        if not isinstance(pins, list) or not all(
            isinstance(p, dict) and isinstance(p.get("line"), int) and isinstance(p.get("text"), str) and p["text"].strip()
            for p in pins
        ):
            return "diff pins must be a list of objects with integer line and text"
    if kind == "decision" and data.get("walk") is not None:
        walk = data["walk"]
        return visual_problem("walk", walk) if isinstance(walk, dict) else "walk must be an object"
    fields = {
        "chart": ("bars", ("label", "value")), "compare": ("rows", ("label", "before", "after")),
        "scenario": ("cases", ("label", "result")), "wireframe": ("screens", ("id", "title")),
        "walk": ("steps", ("text",)), "sequence": ("steps", ()), "flow": ("steps", ("label",)),
        "timeline": ("points", ("label",)), "graph": ("nodes", ("id",)), "states": ("states", ("id",)),
    }
    if kind not in fields:
        return ""
    key, required = fields[kind]
    rows = data.get(key)
    if not isinstance(rows, list) or not rows or not all(isinstance(row, dict) for row in rows):
        return f"{key} must be a nonempty list of objects"
    for i, row in enumerate(rows, 1):
        for field_name in required:
            if row.get(field_name) is None or not str(row[field_name]).strip():
                return f"{key} entry {i} needs {field_name}"
    if kind == "scenario" and ("group" in data or any("group" in row for row in rows)):
        if not isinstance(data.get("group"), str) or not data["group"].strip():
            return "supply a group label"
        if any(not isinstance(row.get("group"), str) or not row["group"].strip() for row in rows):
            return "each case needs a group"
        pairs = {(row["group"], str(row["label"])) for row in rows}
        if len(pairs) != len(rows) or len({g for g, _ in pairs}) * len({v for _, v in pairs}) != len(rows):
            return "supply exactly one result for each group and case combination"
    if kind == "chart":
        for row in rows:
            value = row["value"]
            if type(value) not in (int, float) or not 0 <= value <= sys.float_info.max:
                return "bar values must be finite nonnegative numbers"
    if kind == "walk":
        if not isinstance(data.get("lanes", []), list):
            return "lanes must be a list"
        for lane in data.get("lanes", []):
            if not isinstance(lane, dict) or not lane.get("label") or not isinstance(lane.get("events"), list):
                return "each lane needs a label and an events list"
            if len(lane["events"]) != len(rows):
                return "supply one short label or null per step in each lane"
            for event in lane["events"]:
                if event is None or isinstance(event, str):
                    continue
                if (not isinstance(event, dict) or not event.get("label")
                        or not isinstance(event.get("icon", "dot"), str)
                        or event.get("icon", "dot") not in EVENT_ICONS):
                    return "use a label and a supported icon for each lane event"
        if any("seconds" in step for step in rows):
            times = [step.get("seconds") for step in rows]
            if (not all(type(t) in (int, float) and 0 <= t <= sys.float_info.max for t in times)
                    or times[0] != 0 or any(a >= b for a, b in zip(times, times[1:]))):
                return "seconds must start at zero and increase at every step"
            if any((b - a) / times[-1] < 0.015 for a, b in zip(times, times[1:])):
                return "events too close to label at scale, omit seconds for equal spacing"
    if kind == "sequence" and all("divider" in row for row in rows):
        return "a sequence needs a message or note"
    if kind in {"graph", "states", "sequence", "wireframe"}:
        nodes = data.get("participants") if kind == "sequence" else rows
        if not isinstance(nodes, list) or not nodes or not all(isinstance(n, dict) and n.get("id") for n in nodes):
            return "each participant or node needs an id"
        ids = {str(n["id"]) for n in nodes}
        if len(ids) != len(nodes) or str(data.get("initial", nodes[0]["id"])) not in ids:
            return "use unique ids and an existing initial id"
        if kind == "wireframe":
            for screen in rows:
                actions = screen.get("actions", [])
                if not isinstance(actions, list) or not all(isinstance(a, dict) and a.get("label")
                        and str(a.get("to")) in ids for a in actions):
                    return "screen actions need a label and an existing target screen"
        else:
            links = data.get({"graph": "edges", "states": "transitions", "sequence": "steps"}[kind], [])
            if not isinstance(links, list) or not all(isinstance(link, dict) for link in links):
                return "connections must be a list of objects"
            for link in links:
                if kind == "sequence" and ("note" in link or "divider" in link):
                    continue
                if str(link.get("from")) not in ids or str(link.get("to")) not in ids:
                    return "connection references an unknown endpoint"
        if kind == "states" and data.get("simulator") is not None:
            if err := simulator_problem(data["simulator"], ids):
                return err
    return ""


EVENT_ICONS = {
    "dot": "M8 12h8",
    "document": "M5 2h10l4 4v16H5zM9 11h6m-6 4h4M14 2v5h5",
    "check": "M4 12l5 5L20 6",
    "read": "M16 10a6 6 0 1 1-12 0 6 6 0 1 1 12 0M15 15l6 6",
    "mail": "M2 5h20v14H2zM3 6l9 7 9-7",
    "stop": "M5 5l14 14M5 19L19 5",
    "clock": "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2",
}


def decision_problem(data: dict[str, Any]) -> str:
    options = data.get("options") or []
    if not isinstance(options, list):
        return "options must be a list"
    suggested = sum(1 for option in options if isinstance(option, dict) and option.get("suggested"))
    if options and suggested != 1:
        return f"exactly one option needs \"suggested\": true (found {suggested})"
    return ""


def exhibit_sources(exhibit: Exhibit) -> list[str]:
    sources = exhibit.data.get("sources")
    if isinstance(sources, list) and sources:
        return [str(source) for source in sources]
    if exhibit.item:
        return [exhibit.item]
    return ["*"] if exhibit.anchor == "top" else [exhibit.anchor]


def source_hash(source: str, doc: Doc, by_file: dict[str, Doc]) -> str | None:
    """The current hash of one exhibit source: `*`, an anchor, a round item, or `file.md#anchor`."""
    if source == "*":
        return doc.sha
    if "#" in source or source.lower().endswith(".md"):
        file, _, anchor = source.partition("#")
        target = by_file.get(Path(file).name) if file else doc
        if target is None:
            return None
        if not anchor:
            return target.sha
        heading = target.heading(anchor)
        return heading.hash if heading else None
    heading = doc.heading(source)
    if heading:
        return heading.hash
    item = doc.round.find(source) if doc.round else None
    return item.hash if item else None


def evaluate_exhibit(exhibit: Exhibit, repo: Repo, by_file: dict[str, Doc], *, stamp_new: bool) -> None:
    """Compare an exhibit's stamp with its sources (and its code); stamp new ones."""
    if exhibit.status in {"invalid", "orphan"} or exhibit.doc is None:
        return
    sources = exhibit_sources(exhibit)
    current = {source: source_hash(source, exhibit.doc, by_file) for source in sources}
    missing = [source for source, value in current.items() if value is None]
    if missing:
        exhibit.status = "orphan"
        exhibit.problems.append(f"sources not found from {exhibit.doc.file}: {', '.join(missing)}")
        return
    hashes: dict[str, str] = {source: value for source, value in current.items() if value is not None}
    if exhibit.kind in CODE_EXHIBITS:
        try:
            exhibit.code = load_code(exhibit.data, repo)
        except ViewError as exc:
            exhibit.status = "invalid"
            exhibit.problems.append(str(exc))
            return
        hashes["code"] = exhibit.code["hash"]
    stamp = exhibit.data.get("stamp")
    if not isinstance(stamp, dict) or not stamp:
        if stamp_new:
            exhibit.data["stamp"] = hashes
            exhibit.path.write_text(json.dumps(exhibit.data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
            exhibit.status = "stamped"
        else:
            exhibit.status = "unstamped"
        return
    changed = [key for key, value in hashes.items() if stamp.get(key) != value]
    if changed:
        exhibit.status = "stale"
        named = ["the code it shows" if key == "code" else key for key in changed]
        exhibit.problems.append("changed since drawn: " + ", ".join(named))


# ---------------------------------------------------------------- repository links


class Repo:
    def __init__(self, roots: list[Path], aliases: list[tuple[str, str]]):
        self.roots = [root for root in roots if root.is_dir()]
        self.aliases = sorted(aliases, key=lambda pair: -len(pair[0]))
        self._files: list[str] | None = None
        self._by_name: dict[str, list[str]] = {}
        self.cache: dict[str, Path | None] = {}
        self.change_rows: list[ChangeRow] = []

    def change_row(self, path: Path) -> ChangeRow | None:
        """The tour change-set row whose repository holds path."""
        target = os.path.normcase(os.path.abspath(path))
        for row in self.change_rows:
            top = os.path.normcase(os.path.abspath(row.top)) if row.top else ""
            if top and target.startswith(top + os.sep):
                return row
        return None

    def _index(self) -> list[str]:
        if self._files is None:
            self._files = []
            for root in self.roots:
                for current, dirs, files in os.walk(root):
                    dirs[:] = [name for name in dirs if name not in PRUNED_DIRS and not name.startswith(".")]
                    for name in files:
                        absolute = Path(current, name).as_posix()
                        self._files.append(absolute)
                        self._by_name.setdefault(name, []).append(absolute)
        return self._files

    def resolve(self, ref: str) -> Path | None:
        if ref in self.cache:
            return self.cache[ref]
        found = self._resolve(ref) if self.roots else None
        self.cache[ref] = found
        return found

    def _resolve(self, ref: str) -> Path | None:
        candidates = [ref]
        for prefix, target in self.aliases:
            if ref.startswith(prefix):
                candidates[:0] = [target + ref[len(prefix):], ref[len(prefix):]]
                break
        else:
            bare = re.sub(r"^[a-z][\w-]*:", "", ref)
            if bare != ref:
                candidates.insert(0, bare)
        for candidate in candidates:
            for root in self.roots:
                path = root / candidate
                if path.is_file():
                    return path
        files = self._index()
        if "/" not in ref:
            hits = self._by_name.get(ref, [])
            return Path(hits[0]) if len(hits) == 1 else None
        for candidate in candidates:
            suffix = "/" + candidate.lstrip("/")
            hits = [path for path in files if path.endswith(suffix)]
            if len(hits) == 1:
                return Path(hits[0])
        return None


def collect_aliases(docs: list[Doc]) -> list[tuple[str, str]]:
    aliases: list[tuple[str, str]] = []

    def visit(blocks: list[dict[str, Any]]) -> None:
        for block in blocks:
            if block["t"] == "table":
                header = [plain(cell).lower() for cell in block["header"]]
                if len(header) >= 2 and header[0] == "prefix" and header[1] == "path":
                    for row in block["rows"]:
                        if len(row) >= 2 and plain(row[0]) and plain(row[1]):
                            aliases.append((plain(row[0]), plain(row[1])))
            elif block["t"] in ("quote", "fold"):
                visit(block["blocks"])
            elif block["t"] == "list":
                for item in block["items"]:
                    visit(item)

    for doc in docs:
        visit(doc.blocks)
    return aliases


# ---------------------------------------------------------------- code, git and diffs


def lang_family(lang: str) -> str | None:
    lang = (lang or "").lower()
    return next((family for family, names in LANG_FAMILIES.items() if lang in names), None)


def highlight_lines(text: str, lang: str) -> list[str]:
    """Escape and colour code, returned one HTML string per source line."""
    family = lang_family(lang)
    if family is None:
        return [esc(line) for line in text.split("\n")]
    keywords = SQL_KEYWORDS if family == "sql" else KEYWORDS
    lines: list[list[str]] = [[]]

    def emit(kind: str | None, chunk: str) -> None:
        for number, piece in enumerate(chunk.split("\n")):
            if number:
                lines.append([])
            if piece:
                lines[-1].append(f'<span class="tk-{kind}">{esc(piece)}</span>' if kind else esc(piece))

    position = 0
    for match in TOKEN_RES[family].finditer(text):
        if match.start() > position:
            emit(None, text[position:match.start()])
        kind: str | None = match.lastgroup
        token = match.group()
        if kind == "word":
            word = token.lower() if family == "sql" else token
            if word in keywords:
                kind = "kw"
            elif text[match.end():match.end() + 1] == "(":
                kind = "fn"
            elif family == "c" and token[:1].isupper():
                kind = "ty"
            else:
                kind = None
        emit(kind, token)
        position = match.end()
    emit(None, text[position:])
    return ["".join(parts) for parts in lines]


def git_top(path: Path) -> Path | None:
    for parent in [path, *path.parents]:
        if (parent / ".git").exists():
            return parent
    return None


def run_git(cwd: Path, *args: str) -> str:
    git = shutil.which("git")
    if not git:
        raise ViewError("git is not on PATH")
    result = subprocess.run(
        [git, "-C", str(cwd), *args], capture_output=True, text=True, encoding="utf-8", errors="replace"
    )
    if result.returncode != 0:
        raise ViewError(f"git {' '.join(args[:3])} failed: {result.stderr.strip()[:200]}")
    return result.stdout


def check_ref(ref: Any, name: str) -> str:
    ref = str(ref).strip()
    if not GIT_REF_RE.match(ref):
        raise ViewError(f"{name} {ref!r} is not a plain git ref")
    return ref


def head_label(path: Path) -> str:
    if git_top(path) is None:
        return "working tree"
    try:
        return "working tree at " + run_git(path.parent, "rev-parse", "--short", "HEAD").strip()
    except ViewError:
        return "working tree"


def load_code(data: dict[str, Any], repo: Repo) -> dict[str, Any]:
    """The code a code/diff exhibit shows, plus a hash used to notice when it changes."""
    spec = data.get("data") or {}
    if data.get("type") == "diff" and isinstance(spec.get("before"), str) and isinstance(spec.get("after"), str):
        before, after = spec["before"], spec["after"]
        return {"mode": "text", "before": before, "after": after, "lang": str(spec.get("lang") or ""),
                "hash": short_hash(before + "\x00" + after)}
    reference = str(spec.get("path") or "").strip()
    if not reference:
        raise ViewError("needs data.path (or data.before and data.after for a diff)")
    if not repo.roots:
        raise ViewError("needs --repo so the code can be read")
    resolved = repo.resolve(reference)
    if resolved is None:
        raise ViewError(f"path {reference!r} not found under the repo roots")
    lang = str(spec.get("lang") or resolved.suffix.lstrip("."))
    if data.get("type") == "code":
        ref = check_ref(spec["ref"], "ref") if spec.get("ref") else None
        if ref:
            text = run_git(resolved.parent, "show", f"{ref}:./{resolved.name}")
        else:
            text = resolved.read_text(encoding="utf-8", errors="replace")
        lines = text.replace("\r\n", "\n").split("\n")
        bounds = parse_range(spec.get("lines"), len(lines)) or (1, min(len(lines), 40))
        start, end = bounds[0], min(bounds[1], bounds[0] + MAX_EXCERPT_LINES - 1)
        excerpt = "\n".join(lines[start - 1:end])
        return {"mode": "code", "path": resolved, "reference": reference, "start": start, "end": end,
                "text": excerpt, "lang": lang, "at": ref or head_label(resolved), "hash": short_hash(excerpt)}
    if git_top(resolved) is None:
        raise ViewError(f"{reference} is not in a git repository")
    row = repo.change_row(resolved)
    if spec.get("base"):
        base = check_ref(spec["base"], "base")
        head = check_ref(spec["head"], "head") if spec.get("head") else None
        base_label = base
    elif row:
        # In a tour, a diff defaults to the change set: merge base → head (or the working tree).
        base, head = row.merge_base, None if row.working else row.head
        base_label = f"{row.base} (merge base {row.merge_base[:7]})"
    else:
        base, head, base_label = "HEAD", None, "HEAD"
    context = max(0, min(int(spec.get("context", 3)), 12))
    if head is None and not is_tracked(resolved):
        lines = resolved.read_text(encoding="utf-8", errors="replace").replace("\r\n", "\n").split("\n")
        if lines and lines[-1] == "":
            lines.pop()
        diff_text = f"@@ -0,0 +1,{len(lines)} @@\n" + "\n".join("+" + line for line in lines)
        base_label = "untracked (new file)"
    else:
        args = ["diff", "--no-color", "--no-ext-diff", f"-U{context}", base] + ([head] if head else []) + ["--", resolved.name]
        diff_text = run_git(resolved.parent, *args)
    if not diff_text.strip():
        raise ViewError(f"git diff {base_label} {head or '(working tree)'} shows no change in {reference}")
    return {"mode": "git", "path": resolved, "reference": reference, "diff": diff_text, "lang": lang,
            "base": base_label, "head": head or WORKING_TREE, "window": parse_range(spec.get("lines")),
            "hash": short_hash(diff_text)}


def is_tracked(path: Path) -> bool:
    try:
        run_git(path.parent, "ls-files", "--error-unmatch", "--", path.name)
        return True
    except ViewError:
        return False


def parse_unified(diff_text: str) -> list[dict[str, Any]]:
    hunks: list[dict[str, Any]] = []
    current: dict[str, Any] | None = None
    for line in diff_text.split("\n"):
        match = HUNK_RE.match(line)
        if match:
            current = {"old": int(match.group(1)), "new": int(match.group(3)), "section": match.group(5).strip(), "lines": []}
            hunks.append(current)
        elif current is not None and line[:1] in ("+", "-", " ") and not line.startswith(("+++", "---")):
            current["lines"].append((line[0], line[1:]))
    return hunks


def git_diff_rows(diff_text: str, lang: str, window: tuple[int, int] | None) -> list[tuple[str, int | None, int | None, str]]:
    rows: list[tuple[str, int | None, int | None, str]] = []
    for hunk in parse_unified(diff_text):
        old, new = hunk["old"], hunk["new"]
        hunk_rows = []
        for sign, content in hunk["lines"]:
            line_html = highlight_lines(content, lang)[0] if content else ""
            if sign == " ":
                hunk_rows.append((" ", old, new, line_html))
                old += 1
                new += 1
            elif sign == "-":
                hunk_rows.append(("-", old, None, line_html))
                old += 1
            else:
                hunk_rows.append(("+", None, new, line_html))
                new += 1
        if window:
            kept = []
            position = hunk["new"]
            for row in hunk_rows:
                at = row[2] if row[2] is not None else position
                if window[0] <= at <= window[1]:
                    kept.append(row)
                if row[2] is not None:
                    position = row[2] + 1
            hunk_rows = kept
        if not hunk_rows:
            continue
        numbers = [row[2] for row in hunk_rows if row[2] is not None] or [hunk["new"]]
        label = f"@@ lines {min(numbers)}–{max(numbers)}" + (f" · {hunk['section']}" if hunk["section"] else "")
        rows.append(("@", None, None, esc(label)))
        rows.extend(hunk_rows)
    return rows


def text_diff_rows(before: str, after: str, lang: str) -> list[tuple[str, int | None, int | None, str]]:
    before_lines, after_lines = before.split("\n"), after.split("\n")
    before_html, after_html = highlight_lines(before, lang), highlight_lines(after, lang)
    rows: list[tuple[str, int | None, int | None, str]] = []
    matcher = difflib.SequenceMatcher(None, before_lines, after_lines, autojunk=False)
    for tag, i1, i2, j1, j2 in matcher.get_opcodes():
        if tag == "equal":
            rows.extend((" ", i1 + k + 1, j1 + k + 1, after_html[j1 + k]) for k in range(i2 - i1))
            continue
        rows.extend(("-", k + 1, None, before_html[k]) for k in range(i1, i2))
        rows.extend(("+", None, k + 1, after_html[k]) for k in range(j1, j2))
    return rows


def split_before_after(text: str) -> tuple[str, str] | None:
    """A fenced block holding `// before` then `// after` sections, as two texts."""
    lines = text.split("\n")
    marks = [(index, match.group(1).lower()) for index, line in enumerate(lines) if (match := BEFORE_AFTER_RE.match(line))]
    if len(marks) != 2 or marks[0][1] != "before" or marks[1][1] != "after":
        return None
    before_at, after_at = marks[0][0], marks[1][0]
    preamble = lines[:before_at]
    before = lines[before_at + 1:after_at]
    while before and not before[-1].strip():
        before.pop()
    after = lines[after_at + 1:]
    return "\n".join(preamble + before), "\n".join(preamble + after)


# ---------------------------------------------------------------- diagrams


def text_width(text: str, size: float = 13.0) -> float:
    total = 0.0
    for char in text:
        if char in "ilIjt.,:;'|!()[] ":
            total += 0.33
        elif char.isupper() or char in "mwMW@%":
            total += 0.7
        else:
            total += 0.56
    return total * size


def border_point(cx: float, cy: float, half_w: float, half_h: float, dx: float, dy: float) -> tuple[float, float]:
    tx = half_w / abs(dx) if dx else math.inf
    ty = half_h / abs(dy) if dy else math.inf
    t = min(tx, ty)
    return cx + dx * t, cy + dy * t


def grid_positions(ids: list[str], grid: Any) -> tuple[dict[str, tuple[int, int]], int, int]:
    positions: dict[str, tuple[int, int]] = {}
    used_rows = 0
    if isinstance(grid, list):
        used_rows = len(grid)
        for row_index, row in enumerate(grid):
            if not isinstance(row, list):
                continue
            for col_index, cell in enumerate(row):
                if cell is not None and str(cell) in ids and str(cell) not in positions:
                    positions[str(cell)] = (row_index, col_index)
    missing = [ident for ident in ids if ident not in positions]
    for number, ident in enumerate(missing):
        positions[ident] = (used_rows + number // 3, number % 3)
    rows = max((row for row, _ in positions.values()), default=0) + 1
    cols = max((col for _, col in positions.values()), default=0) + 1
    return positions, rows, cols


def svg_open(kind: str, uid: str, width: float, height: float, label: str) -> str:
    heads = "".join(
        f'<marker id="{uid}-head{suffix}" viewBox="0 0 10 10" refX="8.5" refY="5" markerUnits="userSpaceOnUse" '
        f'markerWidth="9" markerHeight="9" orient="auto-start-reverse"><path class="dg-head{css}" d="M0 0 L10 5 L0 10 z"/></marker>'
        for suffix, css in (("", ""), ("-new", " new"), ("-del", " del"), ("-sig", " sig"))
    )
    return (
        f'<div class="dg-wrap"><svg class="dg dg-{kind}" width="{width:.0f}" height="{height:.0f}" '
        f'style="--svg-w:{width:.0f}px" viewBox="0 0 {width:.0f} {height:.0f}" '
        f'role="group" aria-label="{esc(label)}"><defs>{heads}</defs>'
    )


def label_right(x: float, text: str, anchor: str = "middle") -> float:
    width = text_width(text, 12) + 10
    return {"middle": x + width / 2, "start": x - 4 + width, "end": x + 4}[anchor]


def label_box(x: float, y: float, text: str, *, anchor: str = "middle", css: str = "elabel") -> str:
    width = text_width(text, 12) + 10
    left = {"middle": x - width / 2, "start": x - 4, "end": x - width + 4}[anchor]
    return (
        f'<g class="{css}"><rect x="{left:.1f}" y="{y - 10:.1f}" width="{width:.1f}" height="18" rx="4"/>'
        f'<text x="{x:.1f}" y="{y + 3:.1f}" text-anchor="{anchor}">{esc(text)}</text></g>'
    )


# ---------------------------------------------------------------- id index


def definition_id(text: str) -> str | None:
    candidate = plain(text).strip(" :.*")
    return candidate if ID_FULL_RE.match(candidate) else None


def item_element_id(doc: Doc, ident: str) -> str:
    return f"{doc.id}__item-{slugify(ident)}"


def item_label(item: RoundItem) -> str:
    if item.kind == "premise":
        label = f"{item.ident} · {plain(item.title)} — {plain(item.text)}" if item.title else f"{item.ident} · {plain(item.text)}"
    else:
        label = f"{item.ident} · " + " · ".join(f"{plain(name)}: {plain(cell)}" for name, cell in item.fields)
        if plain(item.answer):
            label += f" · Disposition: {plain(item.answer)}"
    return label[:320]


def leading_id(text: str) -> str | None:
    match = re.match(r"^\s*(?:\*\*)?([A-Z][A-Z0-9]{0,3}(?:-[A-Z]{1,3})?-?\d{1,3}[a-z]?)(?:\*\*)?\s*(?::|—|–|\s-\s)", text)
    return match.group(1) if match else None


class Index:
    """IDs defined in the spec set (table first cells, list items, headings)."""

    def __init__(self, docs: list[Doc]):
        self.defs: dict[str, dict[str, str]] = {}
        self.assigned: set[str] = set()
        self.task_docs = {}
        for doc in docs:
            match = re.match(r"task_(\d+)\.md$", doc.file)
            if match:
                self.task_docs[f"T{int(match.group(1))}"] = doc
        for doc in docs:
            self._visit(doc, doc.blocks)
        for task_id, doc in self.task_docs.items():
            self.defs.setdefault(task_id, {"t": doc.id, "l": doc.title, "d": doc.file})
        for doc in docs:
            # A round's IDs point at its cards, not at an earlier round's row of the same item.
            for item in (doc.round.premises + doc.round.items) if doc.round else []:
                entry = self.defs.get(item.ident)
                if entry is None or entry["d"] == doc.file:
                    self.defs[item.ident] = {"t": item_element_id(doc, item.ident), "l": item_label(item), "d": doc.file}
                    self.assigned.add(item.ident)
            # A tour's step IDs point at the step headings, not at the roadmap rows.
            for ident, anchor, title in doc.tour.steps if doc.tour else []:
                entry = self.defs.get(ident)
                if entry is None or entry["d"] == doc.file:
                    self.defs[ident] = {"t": f"{doc.id}__{anchor}", "l": f"{ident} — {plain(title)}", "d": doc.file}
                    self.assigned.add(ident)

    def _add(self, ident: str, doc: Doc, label: str, anchor: str) -> None:
        if ident not in self.defs:
            self.defs[ident] = {"t": f"{doc.id}__{anchor}", "l": label[:320], "d": doc.file}

    def _visit(self, doc: Doc, blocks: list[dict[str, Any]]) -> None:
        heading_anchors = iter(doc.headings)
        for block in blocks:
            kind = block["t"]
            if kind == "heading":
                heading = next(heading_anchors, None)
                ident = leading_id(block["text"] + " :") or definition_id(block["text"].split(" ")[0])
                if ident and heading:
                    self._add(ident, doc, plain(block["text"]), heading.anchor)
            elif kind == "table":
                self._table(doc, block)
            elif kind == "list":
                self._list(doc, block)
            elif kind in ("quote", "fold"):
                self._nested(doc, block["blocks"])

    def _table(self, doc: Doc, block: dict[str, Any]) -> None:
        header = [plain(cell) for cell in block["header"]]
        for row in block["rows"]:
            ident = definition_id(row[0]) if row else None
            if ident:
                parts = [
                    f"{header[i]}: {plain(cell)}" if i < len(header) and header[i] else plain(cell)
                    for i, cell in enumerate(row[1:], start=1)
                    if plain(cell)
                ]
                self._add(ident, doc, f"{ident} · " + " · ".join(parts), "id-" + slugify(ident))

    def _list(self, doc: Doc, block: dict[str, Any]) -> None:
        for item in block["items"]:
            if item and item[0]["t"] == "para":
                ident = leading_id(item[0]["text"])
                if ident:
                    self._add(ident, doc, plain(item[0]["text"]), "id-" + slugify(ident))
            self._nested(doc, item)

    def _nested(self, doc: Doc, blocks: list[dict[str, Any]]) -> None:
        for block in blocks:
            if block["t"] == "list":
                self._list(doc, block)
            elif block["t"] == "table":
                self._table(doc, block)
            elif block["t"] == "fold":
                self._nested(doc, block["blocks"])

    def claim(self, ident: str, doc: Doc) -> str | None:
        """Return the element id for the first definition of ident in doc, once."""
        entry = self.defs.get(ident)
        if not entry or entry["d"] != doc.file or ident in self.assigned:
            return None
        target = entry["t"].split("__", 1)
        if len(target) != 2 or not target[1].startswith("id-"):
            return None
        self.assigned.add(ident)
        return entry["t"]


# ---------------------------------------------------------------- rendering


class Renderer:
    def __init__(self, spec_dir: Path, docs: list[Doc], exhibits: list[Exhibit], repo: Repo):
        self.spec_dir = spec_dir
        self.docs = docs
        self.by_file = {doc.file: doc for doc in docs}
        self.exhibits = exhibits
        self.repo = repo
        self.index = Index(docs)
        self.lint: dict[str, set[str]] = {"unresolved paths": set(), "unresolved links": set(), "unresolved refs": set()}
        self.counts: dict[str, dict[str, int]] = {}
        self.guided: dict[str, int] = {}
        self.drawn: set[str] = set()
        self.figure = 0
        self.doc: Doc = docs[0]
        self.lint_paths = True
        self.step: str | None = None  # the tour step being rendered
        self.cites: dict[str, set[str]] = {}  # file (normalized absolute path) -> tour steps that cite it
        self.tour_stats: dict[str, dict[str, int]] = {}
        self.round_stats: dict[str, list[str]] = {}

    def cite(self, path: Path) -> None:
        if self.step:
            self.cites.setdefault(os.path.normcase(os.path.abspath(path)), set()).add(self.step)

    # ---- inline

    def inline(self, text: str, *, ids: bool = True) -> str:
        slots: list[str] = []

        def keep(fragment: str) -> str:
            slots.append(fragment)
            return f"\x00{len(slots) - 1}\x00"

        def code_span(match: re.Match[str]) -> str:
            code = match.group(2)
            if len(code) > 2 and code[0] == " " and code[-1] == " " and code.strip():
                code = code[1:-1]
            return keep(self.code_span(code))

        text = re.sub(r"(`+)(.+?)(?<!`)\1(?!`)", code_span, text, flags=re.S)
        text = re.sub(r"\\([\\`*_{}\[\]()#+\-.!|~<>])", lambda m: keep(esc(m.group(1))), text)

        def link(match: re.Match[str]) -> str:
            label = match.group(2)
            target = re.sub(r"\s+\"[^\"]*\"$", "", match.group(3)).strip().strip("<>")
            href, external = self.link_target(target)
            if match.group(1) == "!":
                return keep(f'<img src="{esc(href)}" alt="{esc(plain(label))}" loading="lazy">')
            attrs = ' target="_blank" rel="noopener"' if external else ""
            return keep(f'<a href="{esc(href)}"{attrs}>{self.emphasis(label, ids=False)}</a>')

        text = re.sub(r"(!?)\[((?:[^\[\]]|\[[^\]]*\])*)\]\(([^()\s]*(?:\([^()\s]*\))?[^()\s]*(?:\s+\"[^\"]*\")?)\)", link, text)
        text = re.sub(
            r"<(https?://[^>\s]+)>",
            lambda m: keep(f'<a href="{esc(m.group(1))}" target="_blank" rel="noopener">{esc(m.group(1))}</a>'),
            text,
        )
        text = re.sub(
            r"(?<![\"'=\w/])(https?://[^\s<>()\]\x00]+[^\s<>()\].,;:!?'\"\x00])",
            lambda m: keep(f'<a href="{esc(m.group(1))}" target="_blank" rel="noopener">{esc(m.group(1))}</a>'),
            text,
        )
        rendered = self.emphasis(text, ids=ids)
        while "\x00" in rendered:
            rendered = re.sub(r"\x00(\d+)\x00", lambda m: slots[int(m.group(1))], rendered)
        return rendered

    def emphasis(self, text: str, *, ids: bool) -> str:
        text = html.escape(text, quote=False)
        text = re.sub(r"\*\*(?=\S)(.+?)(?<=\S)\*\*", r"<strong>\1</strong>", text)
        text = re.sub(r"(?<![\w_])__(?=\S)(.+?)(?<=\S)__(?![\w_])", r"<strong>\1</strong>", text)
        text = re.sub(r"(?<![\w*])\*(?=[^\s*])(.+?)(?<=[^\s*])\*(?![\w*])", r"<em>\1</em>", text)
        text = re.sub(r"(?<![\w_])_(?=[^\s_])(.+?)(?<=[^\s_])_(?![\w_])", r"<em>\1</em>", text)
        text = re.sub(r"~~(?=\S)(.+?)(?<=\S)~~", r"<del>\1</del>", text)
        if ids:
            text = ID_RE.sub(lambda m: self.id_anchor(m.group(1)), text)
        return text

    def id_anchor(self, ident: str) -> str:
        entry = self.index.defs.get(ident)
        if not entry:
            return esc(ident)
        return f'<a class="idref" href="#{esc(entry["t"])}" data-id="{esc(ident)}">{esc(ident)}</a>'

    def editor_link(self, path: Path, line: int | str, inner: str) -> str:
        href = "vscode://file/" + path.as_posix() + f":{line}"
        title = f"Open in VS Code: {path.as_posix()}"
        return f'<a class="code-ref" href="{esc(href)}" title="{esc(title)}">{inner}</a>'

    def code_span(self, code: str) -> str:
        inner = f"<code>{esc(code)}</code>"
        match = PATH_RE.match(code.strip())
        if not match or not self.repo.roots:
            return inner
        resolved = self.repo.resolve(match.group("path"))
        if resolved is None:
            if "/" in match.group("path") and self.lint_paths:
                self.lint["unresolved paths"].add(f"{self.doc.file}: {match.group('path')}")
            return inner
        self.cite(resolved)
        return self.editor_link(resolved, match.group("line") or "1", inner)

    def link_target(self, target: str) -> tuple[str, bool]:
        if re.match(r"^[a-z][a-z0-9+.-]*:", target, re.I):
            return target, True
        if target.startswith("#"):
            anchor = target[1:]
            if not anchor:
                return f"#{self.doc.id}", False
            if self.doc.heading(anchor) is None:
                self.lint["unresolved links"].add(f"{self.doc.file}: {target}")
            return f"#{self.doc.id}__{anchor}", False
        path_part, _, anchor = target.partition("#")
        resolved = (self.doc.path.parent / path_part).resolve()
        for doc in self.docs:
            if doc.path.resolve() == resolved:
                if anchor and doc.heading(anchor) is None:
                    self.lint["unresolved links"].add(f"{self.doc.file}: {target}")
                return (f"#{doc.id}__{anchor}" if anchor else f"#{doc.id}"), False
        if not resolved.exists():
            self.lint["unresolved links"].add(f"{self.doc.file}: {target}")
        relative = os.path.relpath(resolved, self.spec_dir / VIEW_DIR).replace(os.sep, "/")
        return relative + (f"#{anchor}" if anchor else ""), False

    # ---- blocks

    def blocks(self, blocks: list[dict[str, Any]], *, tight: bool = False) -> str:
        return "".join(self.block(block, tight=tight) for block in blocks)

    def block(self, block: dict[str, Any], *, tight: bool = False) -> str:
        kind = block["t"]
        if kind == "para":
            body = self.inline(block["text"])
            return body if tight else f"<p>{body}</p>"
        if kind == "code":
            return self.code_block(block)
        if kind == "quote":
            return f"<blockquote>{self.blocks(block['blocks'])}</blockquote>"
        if kind == "fold":
            return (f'<details class="fold wide"><summary>{self.caret_icon()}<span>{self.inline(block["text"])}</span></summary>'
                    f'<div class="fold-body">{self.blocks(block["blocks"])}</div></details>')
        if kind == "hr":
            return "<hr>"
        if kind == "list":
            return self.list_block(block)
        if kind == "table":
            return self.table(block)
        if kind == "heading":
            return f"<h{block['level']}>{self.inline(block['text'])}</h{block['level']}>"
        return ""

    def list_block(self, block: dict[str, Any]) -> str:
        tag = "ol" if block["ordered"] else "ul"
        start = f' start="{block["start"]}"' if block["ordered"] and block["start"] != 1 else ""
        items = []
        for item in block["items"]:
            ident = leading_id(item[0]["text"]) if item and item[0]["t"] == "para" else None
            element_id = self.index.claim(ident, self.doc) if ident else None
            attr = f' id="{esc(element_id)}"' if element_id else ""
            tight = len(item) == 1 and item[0]["t"] == "para"
            items.append(f"<li{attr}>{self.blocks(item, tight=tight)}</li>")
        return f"<{tag}{start}>{''.join(items)}</{tag}>"

    def code_block(self, block: dict[str, Any]) -> str:
        lang = block["lang"]
        text = block["text"]
        is_diagram = (not lang or lang in {"text", "txt", "plain"}) and bool(TEXT_DIAGRAM_RE.search(text))
        if is_diagram:
            return (
                '<figure class="codeblock diagram"><figcaption><span>text diagram</span></figcaption>'
                f"<pre><code>{esc(text)}</code></pre></figure>"
            )
        split = split_before_after(text) if lang_family(lang) else None
        if split:
            rows = text_diff_rows(split[0], split[1], lang)
            return self.diff_figure(rows, f"{esc(lang)} · before → after, from the spec")
        return self.code_figure(highlight_lines(text, lang), f'<span>{esc(lang or "text")}</span>')

    def code_figure(self, lines_html: list[str], caption: str, *, start: int = 1,
                    highlight: set[int] | None = None, pins: dict[int, list[str]] | None = None) -> str:
        highlight = highlight or set()
        pins = pins or {}
        rows = []
        for offset, line_html in enumerate(lines_html):
            number = start + offset
            css = "cl hl" if number in highlight else "cl"
            rows.append(f'<span class="{css}" data-line="{number}"><span class="ln" aria-hidden="true">{number}</span>'
                        f'<span>{line_html or " "}</span></span>')
            rows.extend(pins.get(number, []))
        return (
            f'<figure class="codeblock"><figcaption>{caption}</figcaption>'
            f'<pre><code>{"".join(rows)}</code></pre></figure>'
        )

    def diff_figure(self, rows: list[tuple[str, int | None, int | None, str]], caption: str, *,
                    pins: dict[int, list[str]] | None = None) -> str:
        pins = pins or {}
        adds = sum(1 for row in rows if row[0] == "+")
        dels = sum(1 for row in rows if row[0] == "-")
        body = []
        for sign, old, new, line_html in rows:
            if sign == "@":
                body.append(f'<span class="dl hunk"><span>{line_html}</span></span>')
                continue
            css = {"+": "add", "-": "del", " ": "ctx"}[sign]
            line_attr = f' data-line="{new}"' if new is not None else ""
            body.append(
                f'<span class="dl {css}"{line_attr}><span class="ln" aria-hidden="true">{old or ""}</span>'
                f'<span class="ln" aria-hidden="true">{new or ""}</span>'
                f'<span class="sg">{"" if sign == " " else sign}</span><span>{line_html or " "}</span></span>'
            )
            if new is not None and new in pins:
                body.extend(pins[new])
        return (
            f'<figure class="codeblock"><figcaption><span>{caption}</span>'
            f'<span class="diffstat"><span class="add">+{adds}</span><span class="del">−{dels}</span></span></figcaption>'
            f'<pre><code>{"".join(body)}</code></pre></figure>'
        )

    def table(self, block: dict[str, Any]) -> str:
        header = block["header"]
        lowered = [plain(cell).lower() for cell in header]
        if "weight" in lowered and "score" in lowered:
            confidence = self.confidence(block, lowered)
            if confidence:
                return confidence
        status_columns = {i for i, name in enumerate(lowered) if name in STATUS_HEADERS}
        aligns = block["aligns"]
        head_cells = "".join(
            f'<th scope="col"{self.align(aligns, i)}>{self.inline(cell)}</th>' for i, cell in enumerate(header)
        )
        rows = []
        for row in block["rows"]:
            ident = definition_id(row[0]) if row else None
            element_id = self.index.claim(ident, self.doc) if ident else None
            attr = f' id="{esc(element_id)}"' if element_id else ""
            cells = []
            for i, cell in enumerate(row):
                content = self.inline(cell)
                if i in status_columns:
                    css = status_class(cell)
                    if css:
                        tag_class = "tag" if css == "neutral" else f"tag {css}"
                        content = f'<span class="{tag_class}">{content}</span>'
                cells.append(f"<td{self.align(aligns, i)}>{content}</td>")
            rows.append(f"<tr{attr}>{''.join(cells)}</tr>")
        return (
            f'<div class="tbl"><table><thead><tr>{head_cells}</tr></thead>'
            f"<tbody>{''.join(rows)}</tbody></table></div>"
        )

    @staticmethod
    def align(aligns: list[str], index: int) -> str:
        if index >= len(aligns) or not aligns[index]:
            return ""
        if aligns[index] == "right":
            return ' class="num"'
        return f' style="text-align:{aligns[index]}"'

    def confidence(self, block: dict[str, Any], lowered: list[str]) -> str:
        weight_col = lowered.index("weight")
        score_col = lowered.index("score")
        evidence_col = next((i for i, name in enumerate(lowered) if name in {"evidence", "notes", "why"}), None)
        factors = []
        total = ""
        for row in block["rows"]:
            if len(row) <= max(weight_col, score_col):
                continue
            weight = re.search(r"(\d+(?:\.\d+)?)", plain(row[weight_col]))
            score = re.search(r"(\d+(?:\.\d+)?)", plain(row[score_col]))
            if plain(row[0]).lower().startswith("total"):
                total = plain(row[score_col])
                continue
            if not weight or not score:
                continue
            factors.append((row, weight.group(1), score.group(1)))
        if not factors:
            return ""
        as_percent = any(float(score) > float(weight) or "%" in row[score_col] for row, weight, score in factors)
        rows = []
        for row, weight, score in factors:
            weight_value = float(weight)
            if as_percent:
                percent = max(0.0, min(100.0, float(score)))
                score_text = f"{score}%"
                bar_label = f"{percent:.0f}%"
            else:
                percent = max(0.0, min(100.0, 100.0 * float(score) / weight_value)) if weight_value else 0.0
                score_text = f"{score} / {weight}"
                bar_label = f"{percent:.0f}% of the weight"
            evidence = ""
            if evidence_col is not None and evidence_col < len(row) and plain(row[evidence_col]):
                evidence = f'<div class="conf-evidence">{self.inline(row[evidence_col])}</div>'
            rows.append(
                f'<div class="conf-row"><div class="conf-label">{self.inline(row[0])}'
                f' <span class="muted">· {esc(plain(row[weight_col]))}</span></div>'
                f'<div class="conf-score">{score_text}</div>'
                f'<div class="conf-bar" role="img" aria-label="{bar_label}">'
                f'<span style="width:{percent:.0f}%"></span></div>{evidence}</div>'
            )
        total_html = f'<div class="conf-total">Total <strong>{esc(total)}</strong></div>' if total else ""
        return f'<div class="confidence">{total_html}{"".join(rows)}</div>'

    # ---- documents

    def journey(self, plan: Exhibit) -> tuple[str, str]:
        """The browser moves live figures into these slots, preserving IDs and form state."""
        chapters = plan.data["data"]["chapters"]
        figures = {e.id: e for e in self.exhibits if e.doc is self.doc and e.kind != "journey"}
        sections, links = [], []
        for i, chapter in enumerate(chapters, 1):
            target = f"{self.doc.id}__journey__{i}"
            question = esc(chapter["question"])
            number = f'<span class="chapter-number">{i:02}</span>'
            links.append(f'<li class="chapter-link"><a href="#{target}">{number}{question}</a></li>')
            content = [f'<section class="chapter"><h2 id="{target}" tabindex="-1">{number}{question}</h2>']
            if chapter.get("point"):
                content.append(f'<p class="chapter-point">{esc(chapter["point"])}</p>')
            if "show" in chapter:
                content.append(f'<div class="primary-visual" data-slot="{esc(chapter["show"])}"></div>')
            if chapter.get("takeaway"):
                content.append(f'<p class="chapter-point">{esc(chapter["takeaway"])}</p>')
            if chapter.get("challenge"):
                content.append(f'<blockquote class="challenge">{esc(chapter["challenge"])}</blockquote>')
            for ident in chapter.get("more", []):
                title = esc(plain(str(figures[ident].data.get("title") or ident)))
                content.append(f'<details class="chapter-more"><summary>{title}</summary>'
                               f'<div data-slot="{esc(ident)}"></div></details>')
            refs, actions = [], []
            for anchor in chapter["sources"]:
                heading = self.doc.heading(anchor)
                if heading:
                    refs.append(self.refs(["#" + anchor]))
                else:
                    target_id = item_element_id(self.doc, anchor)
                    item = self.doc.round.find(anchor)
                    if item.status == "open":
                        verb = "Check premise" if item.kind == "premise" else "Review"
                        actions.append(f'<a class="chapter-action" href="#{esc(target_id)}">'
                                       f'<span>{verb}</span> {esc(anchor)} →</a>')
                    else:
                        refs.append(f'<span class="refs"><a href="#{esc(target_id)}">{esc(anchor)}</a></span>')
            if refs:
                actions.append(f'<span>Read</span>{"".join(refs)}')
            content.append(f'<div class="chapter-sources">{"".join(actions)}</div></section>')
            sections.extend(content)
        finish = '<button type="button" class="btn primary" data-review>Review open items</button>'
        link = plan.data["data"].get("next")
        if link:
            target_doc = self.by_file[link["doc"]]
            finish = f'<a class="chapter-action" href="#{target_doc.id}">{esc(link["label"])} →</a>'
        return f'<div class="journey">{"".join(sections)}<div class="journey-end">{finish}</div></div>', "".join(links)

    def render_doc(self, doc: Doc) -> tuple[str, str]:
        self.doc = doc
        self.drawn.clear()
        counts = {"create": 0, "modify": 0, "delete": 0}
        by_anchor: dict[str, list[Exhibit]] = {}
        unavailable = {e.anchor for e in self.exhibits if e.doc is doc and e.kind != "journey"
                       and e.status in ("invalid", "orphan")}
        plan = None
        for exhibit in self.exhibits:
            if exhibit.doc is doc and exhibit.status not in {"invalid", "orphan"} and not exhibit.item:
                if exhibit.kind == "journey":
                    if exhibit.status != "stale":
                        plan = exhibit
                else:
                    by_anchor.setdefault(exhibit.anchor, []).append(exhibit)
        self.figure = 0
        top = "".join(self.exhibit(exhibit) for exhibit in by_anchor.get("top", []))
        headings = iter(doc.headings)
        out: list[str] = []
        stack: list[int] = []
        intro: list[str] = []
        notes: list[str] = []
        seen_section = False
        current = doc.round
        tour = doc.tour
        steps = tour.steps if tour else []
        step_nav = {
            anchor: (ident, steps[i - 1][1] if i else None, steps[i + 1][1] if i + 1 < len(steps) else None)
            for i, (ident, anchor, _) in enumerate(steps)
        }
        coverage_slot = "\x00coverage\x00"
        self.step = None
        fold = False
        source: list[str] = []

        def flush_source() -> None:
            if source:
                out.append(self.source_block("".join(source)))
                source.clear()

        for block in doc.blocks:
            if block["t"] == "heading":
                flush_source()
                fold = False
                heading = next(headings, None) or Heading(block["level"], block["text"], slugify(block["text"]), 0)
                if block["level"] == 1 and not seen_section:
                    continue
                if current and block is current.premise_heading:
                    continue  # its list is drawn as Round 0 at the top of the round
                seen_section = True
                if block["level"] <= 2:
                    nav = step_nav.get(heading.anchor)
                    self.step = nav[0] if nav else None
                collapsed = bool(current) and block is current.dispositions_heading
                step = step_nav.get(heading.anchor) if block["level"] == 2 else None
                out.append(self.heading(block, heading, stack, counts, collapsed=collapsed, step=step))
                figures = by_anchor.get(heading.anchor, [])
                rendered_figures = "".join(self.exhibit(exhibit) for exhibit in figures)
                out.append(rendered_figures)
                fold = not current and heading.anchor not in unavailable and self.can_fold(figures, rendered_figures)
                continue
            if current and block is current.premise_list:
                if current.table is None:
                    out.append(self.round_panel(doc, current))
                continue
            if current and block is current.table:
                out.append(self.round_panel(doc, current))
                continue
            if tour and block is tour.table:
                flush_source()
                out.append(self.block(block) + coverage_slot)
                continue
            if not seen_section and block["t"] == "quote":
                notes.append(self.blocks(block["blocks"]))
                continue
            rendered = self.block(block)
            if not seen_section:
                intro.append(rendered)
            elif fold:
                source.append(rendered)
            else:
                out.append(rendered)
        flush_source()
        while stack:
            stack.pop()
            out.append("</div></section>")
        self.step = None
        self.counts[doc.id] = counts
        body = "".join(out)
        if tour:
            # Rendered last: it marks every changed file with the steps that cited it.
            body = body.replace(coverage_slot, self.coverage(doc, tour))
        notes_html = f'<aside class="note">{"".join(notes)}</aside>' if notes else ""
        intro_html = f'<div class="doc-intro">{"".join(intro)}</div>' if intro else ""
        opening = notes_html + intro_html
        if opening and "top" not in unavailable and self.can_fold(by_anchor.get("top", []), top):
            opening = self.source_block(opening)
        source = opening + top + body
        links = ""
        if plan:
            chapters = plan.data["data"]["chapters"]
            needed = {chapter["show"] for chapter in chapters if "show" in chapter}
            needed.update(ident for chapter in chapters for ident in chapter.get("more", []))
            missing = needed - self.drawn
            if missing:
                plan.status = "invalid"
                plan.problems.append("could not display: " + ", ".join(sorted(missing)))
            else:
                self.guided[doc.file] = len(chapters)
                journey, links = self.journey(plan)
                source = f'{journey}<div class="source-document">{source}</div>'
        article = (f'<article class="doc" id="{doc.id}" data-doc="{doc.id}" hidden>'
                   f'{self.doc_head(doc, counts)}{source}</article>')
        return article, self.outline(doc, by_anchor, links)

    @staticmethod
    def source_block(content: str) -> str:
        return f'<details class="source-block wide"><summary>View source text</summary>{content}</details>'

    @staticmethod
    def can_fold(figures: list[Exhibit], html_body: str) -> bool:
        return (any(fig.kind not in ("claims", "code", "diff") or fig.data.get("fold") is True for fig in figures)
                and all(fig.status != "stale" and fig.data.get("fold") is not False for fig in figures)
                and 'class="ex-error"' not in html_body)

    def heading(self, block: dict[str, Any], heading: Heading, stack: list[int], counts: dict[str, int],
                *, collapsed: bool = False, step: tuple[str, str | None, str | None] | None = None) -> str:
        level = block["level"]
        element_id = f"{self.doc.id}__{heading.anchor}"
        text_html = self.heading_text(block["text"], counts)
        if level > 3:
            return f'<h{level} id="{esc(element_id)}">{text_html}</h{level}>'
        closing = []
        while stack and stack[-1] >= level:
            stack.pop()
            closing.append("</div></section>")
        stack.append(level)
        title = esc(plain(block["text"]))
        step_attr = step_tools = ""
        if step:
            ident, before, after = step
            step_attr = f' data-step="{esc(ident)}"'
            arrows = {
                "Previous": '<svg class="icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M13 8H3m4-4L3 8l4 4"/></svg>',
                "Next": '<svg class="icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4"/></svg>',
            }
            links = [
                f'<a class="tool" href="#{esc(self.doc.id)}__{esc(target)}" aria-label="{label} step">{arrows[label]}</a>'
                for target, label in ((before, "Previous"), (after, "Next")) if target
            ]
            step_tools = (
                "".join(links)
                + f'<button type="button" class="tool" data-action="reviewed" aria-pressed="false">{self.check_icon()}Reviewed</button>'
            )
        return (
            "".join(closing)
            + f'<section class="sec lvl{level}{" collapsed" if collapsed else ""}" data-anchor="{esc(heading.anchor)}" data-title="{title}"{step_attr}>'
            f'<div class="sec-head"><h{level} id="{esc(element_id)}">{text_html}</h{level}>'
            f'<div class="sec-tools">{step_tools}'
            f'<button type="button" class="tool" data-action="comment" aria-label="Comment on {title}">Comment</button>'
            f'<button type="button" class="tool" data-action="collapse" aria-expanded="{"false" if collapsed else "true"}" aria-label="Collapse {title}">'
            f'<svg class="icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6 L8 10 L12 6"></path></svg></button>'
            f"</div></div><div class=\"sec-body\">"
        )

    def heading_text(self, text: str, counts: dict[str, int]) -> str:
        match = IMPL_HEADING_RE.match(text)
        if not match:
            return self.inline(text)
        action = match.group("action").lower()
        key = {"create": "create", "modify": "modify"}.get(action, "delete")
        counts[key] += 1
        mark = {"create": "+", "modify": "~", "delete": "−"}[key]
        lead = esc(match.group("lead") or "")
        rest = self.inline(match.group("rest")) if match.group("rest").strip() else ""
        self.lint_paths = key != "create"
        subject = self.inline(match.group("subject"))
        self.lint_paths = True
        return (
            f'<span class="impl"><span class="mark {key}" aria-label="{esc(match.group("action"))}">{mark}</span>'
            f'{lead}{subject}<span class="impl-action">{esc(match.group("action"))}{rest}</span></span>'
        )

    def doc_head(self, doc: Doc, counts: dict[str, int]) -> str:
        chips = []
        mode = re.search(r"Mode:\s*\*\*([^*]+)\*\*", doc.text)
        approach = re.search(r"Design approach:\s*\*\*([^*]+)\*\*", doc.text)
        if mode:
            chips.append(esc(mode.group(1).strip()))
        if approach:
            chips.append(esc(approach.group(1).strip()))
        total = self.confidence_total(doc)
        if total:
            chips.append(f"Confidence {esc(total)}")
        files = counts["create"] + counts["modify"] + counts["delete"]
        if files:
            parts = [f"+{counts['create']} create"] if counts["create"] else []
            parts += [f"~{counts['modify']} modify"] if counts["modify"] else []
            parts += [f"−{counts['delete']} delete"] if counts["delete"] else []
            chips.append(f"Implementation map · {files} entries · " + " · ".join(parts))
        progress = re.search(r"\*\*Overall Progress\*\*:\s*([^\n]+)", doc.text)
        if progress:
            chips.append(esc(plain(progress.group(1))))
        if doc.round:
            chips[:0] = [f"Walkthrough, round {doc.round.number}", esc(doc.round.date)] + [esc(text) for text in self.round_stats.get(doc.id, [])]
        stats = self.tour_stats.get(doc.id)
        if doc.tour and stats:
            chips[:0] = [
                f"Tour · {len(doc.tour.steps)} steps",
                f"{stats['repos']} repos · {stats['files']} files · +{stats['added']} −{stats['deleted']}",
                f"{stats['cited']} of {stats['files']} files cited",
                f'<span data-reviewed-count>0</span>&nbsp;of {len(doc.tour.steps)} steps reviewed',
            ]
        exhibits = sum(1 for exhibit in self.exhibits if exhibit.doc is doc and exhibit.kind != "journey"
                       and exhibit.status not in {"invalid", "orphan"})
        if exhibits:
            chips.append(f"{exhibits} {'illustration' if exhibits == 1 else 'illustrations'}")
        meta_html = f'<span class="mono">{esc(doc.file)}</span>' + "".join(f"<span>{chip}</span>" for chip in chips)
        return (
            f'<header class="doc-head"><h1>{esc(doc.title)}</h1>'
            f'<p class="doc-meta">{meta_html}</p></header>'
        )

    @staticmethod
    def confidence_total(doc: Doc) -> str:
        for line in doc.text.split("\n"):
            if re.match(r"^\|\s*\**total\**\s*\|", line, re.I):
                percents = re.findall(r"(\d{1,3}(?:\.\d+)?)\s*%", line)
                if percents:
                    return percents[-1] + "%"
        return ""

    def outline(self, doc: Doc, by_anchor: dict[str, list[Exhibit]], links: str) -> str:
        items = [links]
        for heading in doc.headings:
            if heading.level not in (2, 3):
                continue
            marks = ""
            exhibits = by_anchor.get(heading.anchor, [])
            if exhibits:
                stale = any(exhibit.status == "stale" for exhibit in exhibits)
                marks = f'<span class="dot{" stale" if stale else ""}" title="{"Stale illustration" if stale else "Illustration"}"></span>'
            items.append(
                f'<li class="lvl{heading.level}"><a href="#{doc.id}__{esc(heading.anchor)}">'
                f"{esc(plain(heading.text))}{marks}</a></li>"
            )
        return f'<ol class="outline" data-doc="{doc.id}" hidden>{"".join(items)}</ol>'

    # ---- exhibits

    def refs(self, refs: Any) -> str:
        if not isinstance(refs, list) or not refs:
            return ""
        chips = []
        for ref in refs:
            ref = str(ref)
            if ref in self.index.defs:
                chips.append(self.id_anchor(ref))
                continue
            if ref.startswith("#") or re.match(r"^[\w./-]+\.md(#|$)", ref):
                href, _ = self.link_target(ref)
                path_part, _, anchor = ref.partition("#")
                doc = self.by_file.get(Path(path_part).name) if path_part else self.doc
                heading = doc.heading(anchor) if doc and anchor else None
                if heading:
                    label = "§ " + plain(heading.text)
                elif doc and not anchor:
                    label = doc.label
                else:
                    label = ref
                    self.lint["unresolved refs"].add(f"{self.doc.file}: {ref}")
                chips.append(f'<a href="{esc(href)}">{esc(label)}</a>')
                continue
            self.lint["unresolved refs"].add(f"{self.doc.file}: {ref}")
            chips.append(f"<span>{esc(ref)}</span>")
        return f'<span class="refs">{"".join(chips)}</span>'

    def source_links(self, exhibit: Exhibit) -> str:
        links = []
        for source in exhibit_sources(exhibit):
            file, separator, anchor = source.partition("#")
            if not separator and not source.lower().endswith(".md"):
                file, anchor = "", "" if source == "*" else source
            doc = self.by_file.get(Path(file).name) if file else self.doc
            if not doc:
                links.append(esc(source))
                continue
            heading = doc.heading(anchor) if anchor else None
            target = doc.id
            label = doc.file
            if heading and heading.level > 1:
                target = f"{doc.id}__{heading.anchor}"
                label = (doc.file + " " if file else "") + "§ " + plain(heading.text)
            elif anchor and doc.round and doc.round.find(anchor):
                target = item_element_id(doc, anchor)
                label = anchor
            links.append(f'<a href="#{esc(target)}">{esc(label)}</a>')
        return ", ".join(links)

    def exhibit(self, exhibit: Exhibit) -> str:
        data = exhibit.data
        kind = exhibit.kind
        try:
            body = getattr(self, f"exhibit_{kind}")(exhibit, data.get("data") or {})
            self.drawn.add(exhibit.id)
        except (ViewError, KeyError, TypeError, ValueError, AttributeError, IndexError) as exc:
            self.lint.setdefault("illustrations", set()).add(f"{exhibit.id}: {exc}")
            body = f'<p class="ex-error">This illustration could not be drawn: {esc(str(exc))}</p>'
        if exhibit.code and exhibit.code.get("path"):
            self.cite(exhibit.code["path"])
        stamp = data.get("stamp") or {}
        stamp_text = " · ".join(sorted({str(value)[:6] for key, value in stamp.items() if key != "code"})) if isinstance(stamp, dict) else ""
        status = ""
        if exhibit.status == "stale":
            status = f'<span class="tag warn">Stale: {esc("; ".join(exhibit.problems) or "a source changed")}</span>'
        title = f'<div class="ex-title">{self.inline(str(data["title"]))}</div>' if data.get("title") else ""
        self.figure += 1
        caption = f" {self.inline(str(data['caption']))}" if data.get("caption") else ""
        meta = (f'<details class="ex-origin"><summary>Sources</summary>'
                f'Model-drawn · {self.source_links(exhibit)}{" · " + esc(stamp_text) if stamp_text else ""}</details>')
        expand = ('<button class="tool" type="button" data-expand>Expand</button>'
                  if kind not in {"claims", "decisions"} else "")
        return (
            f'<figure class="exhibit ex-{kind}{" is-stale" if exhibit.status == "stale" else ""}" '
            f'id="{esc(self.doc.id)}__figure-{esc(exhibit.id)}" data-exhibit="{esc(exhibit.id)}">'
            f'<div class="ex-heading">{title}{expand}</div>{body}'
            f'<figcaption class="ex-caption">{status}<b>Figure {self.figure}.</b>{caption}{meta}</figcaption></figure>'
        )

    def exhibit_claims(self, exhibit: Exhibit, data: dict[str, Any]) -> str:
        items = []
        for number, item in enumerate(data.get("items") or [], start=1):
            items.append(
                f'<li><span class="n">{number}</span><span class="t">{self.inline(str(item.get("text", "")))}</span>'
                f'{self.refs(item.get("refs"))}</li>'
            )
        return f'<ol class="claims">{"".join(items)}</ol>'

    @staticmethod
    def lane_event(value: str | dict, index: int, position: float) -> str:
        event = value if isinstance(value, dict) else {"label": value}
        tone = event.get("tone")
        css = tone if tone in ("ok", "risk") else ""
        path = EVENT_ICONS[event.get("icon", "dot")]
        return (f'<span class="event {css}" data-event="{index}" style="left:{position:.5f}%">'
                f'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="{path}"/></svg>'
                f'<b>{esc(str(event["label"]))}</b></span>')

    def state_hud(self, steps: list[dict[str, Any]], *, default_index: int | None = None, run_key: str = "") -> str:
        keys: list[str] = []
        for step in steps:
            st = step.get("state")
            if isinstance(st, dict):
                for key in st:
                    if key not in keys:
                        keys.append(key)
        if not keys:
            return ""
        shown = (len(steps) - 1) if default_index is None else default_index
        prev_vals: dict[str, str] = {}
        panels: list[str] = []
        run_attr = f' data-hud-run="{esc(run_key)}"' if run_key else ""
        for idx, step in enumerate(steps):
            st = step.get("state") if isinstance(step.get("state"), dict) else {}
            cells: list[str] = []
            curr_vals: dict[str, str] = {}
            for key in keys:
                raw = st.get(key)
                if raw is None:
                    val = prev_vals.get(key, "—")
                    tone = ""
                elif isinstance(raw, dict):
                    val = str(raw.get("value", ""))
                    tone = str(raw.get("tone") or "")
                else:
                    val = str(raw)
                    tone = ""
                curr_vals[key] = val
                changed = idx > 0 and key in prev_vals and prev_vals[key] != val
                css = f"hud-cell t-{esc(tone)}" if tone else ("hud-cell chg" if changed else "hud-cell")
                cells.append(f'<div class="{css}"><dt>{esc(str(key))}</dt><dd>{esc(val)}</dd></div>')
            prev_vals = curr_vals
            panels.append(
                f'<dl class="state-hud"{run_attr} data-hud-step="{idx}"{" hidden" if idx != shown else ""} '
                f'aria-label="Live state">{"".join(cells)}</dl>'
            )
        return "".join(panels)

    def player(self, items: list[dict[str, Any]], *, diagram: str = "", lanes: list | None = None,
               timed: bool = False, hud: str = "") -> str:
        """Share one step index between the visual, the controls and the permanent transcript."""
        if not items:
            raise ViewError("no playable steps")
        markers, rows = [], []
        count = len(items)
        end = items[-1]["seconds"] if timed else 0
        positions = [100 * (item["seconds"] / end if end else i / max(1, count - 1))
                     for i, item in enumerate(items)]
        for i, item in enumerate(items):
            number = f'<span class="step-number">{i + 1}</span>'
            label = self.inline(str(item.get("label") or item.get("when") or item.get("at") or ""))
            if item.get("when") and item.get("label"):
                label += f'<small>{esc(str(item["when"]))}</small>'
            wrong = '<strong class="bad">Wrong outcome. </strong>' if item.get("wrong") else ""
            detail = self.inline(str(item.get("detail") or item.get("text") or ""))
            if item.get("exit"):
                detail += f' <span class="branch">↳ {self.inline(str(item["exit"]))}</span>'
            if item.get("tone") in ("ok", "warn"):
                label = f'<span class="tone-{item["tone"]}">{label}</span>'
            kind = item.get("kind")
            if kind in ("new", "end", "key"):
                label = f'<span class="tag">{esc(kind)}</span> {label}'
            markers.append(
                f'<button type="button" data-jump="{i}" style="left:{positions[i]:.5f}%" '
                f'aria-label="Go to step {i + 1}">{number}</button>'
            )
            # Keep links outside the button. Clicking the rest of the row also seeks.
            rows.append(
                f'<li data-at="{positions[i]:.5f}"><button type="button" data-jump="{i}" '
                f'aria-label="Go to step {i + 1}">{number}</button><b>{label}</b>'
                f'<span>{wrong}{detail}{self.refs(item.get("refs"))}</span></li>'
            )
        if not diagram:
            tracks = []
            for lane in lanes or []:
                marks = "".join(
                    self.lane_event(value, j, positions[j])
                    for j, value in enumerate(lane["events"]) if value
                )
                tracks.append(f'<b>{esc(str(lane["label"]))}</b><div class="track">{marks}</div>')
            gap = min((b - a for a, b in zip(positions, positions[1:])), default=100)
            if gap < 0.001:
                raise ViewError("events too close for a legible timeline")
            width = min(8000, int((120 if lanes else 44) * 100 / gap))
            diagram = (f'<div class="track-wrap"><div class="tracks{" has-lanes" if lanes else ""}" '
                       f'style="--run:{width}px"><div class="markers">{"".join(markers)}</div>'
                       f'{"".join(tracks)}</div></div>')
        duration = min(30, max(1, end)) if timed else 1.6 * (count - 1)
        speed = (
            '<div class="seg player-speed" role="group" aria-label="Playback speed">'
            '<button type="button" data-speed="0.5" aria-pressed="false">0.5×</button>'
            '<button type="button" data-speed="1" aria-pressed="true">1×</button>'
            '<button type="button" data-speed="2" aria-pressed="false">2×</button></div>'
        )
        return (
            f'<div class="player" data-duration="{duration}">'
            '<div class="transport"><button type="button" class="btn" data-play>Replay</button>'
            '<button type="button" class="tool" data-prev aria-label="Previous step">‹</button>'
            '<button type="button" class="tool" data-next aria-label="Next step">›</button>'
            '<input type="range" min="0" max="100" step="any" value="100" aria-label="Playback position">'
            f'<span class="player-count" data-player-count>{count} / {count}</span>{speed}</div>'
            f'{diagram}{hud}<ol class="step-list" aria-label="Steps">{"".join(rows)}</ol></div>'
        )

    def exhibit_flow(self, exhibit: Exhibit, data: dict[str, Any]) -> str:
        return self.player(data["steps"])

    def exhibit_tree(self, exhibit: Exhibit, data: dict[str, Any]) -> str:
        def nodes(items: Any) -> str:
            if not isinstance(items, list) or not items:
                return ""
            parts = []
            for node in items:
                mark = str(node.get("mark") or "same")
                detail = f'<span class="detail">{self.inline(str(node["detail"]))}</span>' if node.get("detail") else ""
                parts.append(
                    f'<li><div class="node m-{esc(mark)}"><span class="mark-chip">{esc(mark)}</span>'
                    f'<b>{self.inline(str(node.get("label", "")))}</b>{detail}{self.refs(node.get("refs"))}</div>'
                    f'{nodes(node.get("children"))}</li>'
                )
            return f"<ul>{''.join(parts)}</ul>"

        return f'<div class="tree">{nodes(data.get("nodes"))}</div>'

    def exhibit_walk(self, exhibit: Exhibit, data: dict[str, Any]) -> str:
        outcome = f'<p class="walk-outcome">{self.inline(str(data["outcome"]))}</p>' if data.get("outcome") else ""
        return self.player(data["steps"], lanes=data.get("lanes"), timed="seconds" in data["steps"][0]) + outcome

    def exhibit_timeline(self, exhibit: Exhibit, data: dict[str, Any]) -> str:
        return self.player([dict(point, label=point.get("at", ""),
                                 detail=point["label"] + (" · " + point["detail"] if point.get("detail") else ""))
                            for point in data["points"]])

    def exhibit_chart(self, exhibit: Exhibit, data: dict[str, Any]) -> str:
        bars = data["bars"]
        peak = max(bar["value"] for bar in bars) or 1
        rows = []
        for bar in bars:
            value = bar["value"]
            rows.append(
                f'<li data-value="{value}"><span>{self.inline(str(bar["label"]))}{self.refs(bar.get("refs"))}</span>'
                f'<i style="--value:{100 * (value / peak):.5f}%"></i>'
                f'<b>{value}{esc(str(data.get("unit", "")))}</b></li>'
            )
        return ('<div class="bar-tools"><input type="search" placeholder="Filter bars" aria-label="Filter bars">'
                '<button type="button" class="tool" data-sort aria-pressed="false">Largest first</button></div>'
                f'<ul class="bars">{"".join(rows)}</ul><p hidden class="no-bars">No matching labels</p>')

    @staticmethod
    def lines(value: Any) -> list[Any]:
        return value if isinstance(value, list) else [value or ""]

    def exhibit_compare(self, exhibit: Exhibit, data: dict[str, Any]) -> str:
        before = esc(str(data.get("before") or "Before"))
        after = esc(str(data.get("after") or "After"))
        extra = esc(str(data.get("extra") or ""))
        rows = "".join(
            f'<tr><th scope="row">{self.inline(str(row["label"]))}{self.refs(row.get("refs"))}</th>'
            f'<td>{self.inline(str(row["before"]))}</td><td>{self.inline(str(row["after"]))}</td>'
            + (f'<td>{"<br>".join(self.inline(str(line)) for line in self.lines(row.get("extra")))}</td>' if extra else "")
            + '</tr>'
            for row in data["rows"]
        )
        extra_control = f'<button data-side="extra" aria-pressed="false">{extra}</button>' if extra else ""
        extra_head = f'<th>{extra}</th>' if extra else ""
        return (f'<div class="seg compare-controls"><button data-side="both" aria-pressed="true">{"All" if extra else "Both"}</button>'
                f'<button data-side="before" aria-pressed="false">{before}</button>'
                f'<button data-side="after" aria-pressed="false">{after}</button>{extra_control}</div>'
                f'<div class="tbl"><table><thead><tr><th>Aspect</th><th>{before}</th><th>{after}</th>{extra_head}</tr></thead>'
                f'<tbody>{rows}</tbody></table></div>')

    def exhibit_experiment(self, exhibit: Exhibit, data: dict[str, Any]) -> str:
        controls, panels = [], []
        for i, case in enumerate(data["cases"]):
            controls.append(f'<button type="button" aria-pressed="{str(i == 0).lower()}">'
                            f'{esc(case["label"])}</button>')
            event = (f'<span class="case-event after-{case["after"]}">{esc(case["event"])}</span>'
                     if "event" in case else "")
            stages = "".join(f'<div><b>{esc(name)}</b><span>{esc(state)}</span></div>'
                             for name, state in zip(data["stages"], case["states"]))
            results = "".join(
                f'<div class="result {result.get("tone", "")}"><span>{esc(name)}</span>'
                f'<b>{esc(result["text"])}</b></div>'
                for name, result in zip(data["compare"], case["results"])
            )
            panels.append(f'<div class="case-panel"{" hidden" if i else ""}>'
                          f'<b class="print-case">{esc(case["label"])}</b>'
                          f'<div class="case-line">{stages}{event}</div>'
                          f'<div class="case-results">{results}</div>'
                          f'<p>{esc(case["why"])}{self.refs(case.get("refs"))}</p></div>')
        return (f'<fieldset class="case-picker"><legend>{esc(data["prompt"])}</legend>'
                f'<div>{"".join(controls)}</div></fieldset>'
                f'<div aria-live="polite" aria-atomic="true">{"".join(panels)}</div>')

    def exhibit_scenario(self, exhibit: Exhibit, data: dict[str, Any]) -> str:
        options, cases = [], []
        groups = list(dict.fromkeys(row["group"] for row in data["cases"])) if data.get("group") else []
        labels = list(dict.fromkeys(str(row["label"]) for row in data["cases"]))
        for i, case in enumerate(data["cases"]):
            label = esc(str(case["label"]))
            options.append(f'<option value="{i}">{label}</option>')
            attrs = ""
            if groups:
                attrs = f' data-pair="{groups.index(case["group"])}-{labels.index(str(case["label"]))}"'
                label = f'<span>{esc(case["group"])}</span> · <span>{label}</span>'
            cases.append(f'<li{attrs}><b>{label}</b><span>→</span><span>{self.inline(str(case["result"]))}'
                         f'{self.refs(case.get("refs"))}</span></li>')
        if groups:
            def choices(name: str, values: list[str]) -> str:
                buttons = "".join(f'<button type="button" class="tool" aria-pressed="{str(i == 0).lower()}">'
                                  f'{esc(value)}</button>' for i, value in enumerate(values))
                return f'<fieldset><legend>{esc(name)}</legend>{buttons}</fieldset>'
            return (f'<div class="scenario matrix">{choices(data["group"], groups)}'
                    f'{choices(str(data.get("input") or "Try a case"), labels)}</div>'
                    f'<ul class="cases" aria-live="polite" aria-atomic="true">{"".join(cases)}</ul>')
        return (f'<label class="scenario">{esc(str(data.get("input") or "Try a case"))} '
                f'<select>{"".join(options)}</select></label><ul class="cases">{"".join(cases)}</ul>')

    def exhibit_wireframe(self, exhibit: Exhibit, data: dict[str, Any]) -> str:
        screens = []
        start = str(data.get("initial") or data["screens"][0]["id"])
        for screen in data["screens"]:
            actions = "".join(f'<button class="btn" type="button" data-screen-to="{esc(str(a["to"]))}">'
                              f'{esc(str(a["label"]))}</button>' for a in screen.get("actions", []))
            screens.append(f'<div class="screen" data-screen="{esc(str(screen["id"]))}">'
                           f'<b>{esc(str(screen["title"]))}</b><p>{self.inline(str(screen.get("body", "")))}</p>'
                           f'{actions}{self.refs(screen.get("refs"))}</div>')
        return (f'<div class="mock" data-start="{esc(start)}"><button type="button" class="tool" '
                f'data-screen-to="{esc(start)}">Reset preview</button>{"".join(screens)}</div>')

    def exhibit_decision(self, exhibit: Exhibit, data: dict[str, Any]) -> str:
        raise ViewError("a decision exhibit answers an item of the round's table, not a premise")

    def exhibit_decisions(self, exhibit: Exhibit, data: dict[str, Any]) -> str:
        fieldsets = []
        origin = "" if exhibit.anchor == "top" else exhibit.anchor
        for number, item in enumerate(data.get("items") or [], start=1):
            item_id = str(item.get("id") or number)
            name = f"dec-{exhibit.id}-{item_id}"
            options = []
            for option in item.get("options") or []:
                suggested = bool(option.get("suggested"))
                note = f'<span class="hint">{self.inline(str(option["note"]))}</span>' if option.get("note") else ""
                tag = '<span class="suggested">Suggested</span>' if suggested else ""
                options.append(
                    f'<label class="opt"><input type="radio" name="{esc(name)}" value="{esc(str(option.get("value", "")))}"'
                    f'{" checked" if suggested else ""} data-label="{esc(plain(str(option.get("label", ""))))}"'
                    f'{" data-suggested" if suggested else ""}>'
                    f'<span><span class="opt-label">{self.inline(str(option.get("label", "")))}{tag}</span>{note}</span></label>'
                )
            confidence = f'<span class="muted">Recommendation confidence {esc(str(item["confidence"]))}%</span>' if item.get("confidence") else ""
            fieldsets.append(
                f'<fieldset class="decision" data-decision="{esc(name)}" data-item="{esc(item_id)}" '
                f'data-origin="{esc(origin)}" data-question="{esc(plain(str(item.get("question", ""))))}">'
                f'<legend>{esc(item_id)} · {self.inline(str(item.get("question", "")))}</legend>'
                f'{"".join(options)}<div class="decision-foot">{confidence}{self.refs(item.get("refs"))}</div></fieldset>'
            )
        return f"<div>{''.join(fieldsets)}</div>"

    # ---- walkthrough rounds

    def round_panel(self, doc: Doc, current: Round) -> str:
        by_item: dict[str, list[Exhibit]] = {}
        for exhibit in self.exhibits:
            if exhibit.doc is doc and exhibit.item and exhibit.status not in {"invalid", "orphan"}:
                by_item.setdefault(exhibit.item, []).append(exhibit)
        premises = {premise.ident: premise for premise in current.premises}
        cards: list[str] = []
        tags: dict[str, int] = {}
        counts = {"open": 0, "decided": 0, "deferred": 0, "needs": 0}
        any_suggested = False
        for item in current.items:
            card, info = self.item_card(doc, item, by_item.get(item.ident, []), premises)
            cards.append(card)
            counts[item.status] += 1
            counts["needs"] += 1 if info["needs"] else 0
            any_suggested = any_suggested or info["suggested"]
            for tag in info["tags"]:
                tags[tag] = tags.get(tag, 0) + 1

        to_confirm = sum(1 for premise in current.premises if premise.status == "open")
        item_parts = [f"{counts['needs']} need you"] if counts["needs"] else []
        item_parts += [f"{counts[key]} {key}" for key in ("open", "decided", "deferred") if counts[key]]
        stats = [f"{len(current.items)} items" + (": " + ", ".join(item_parts) if item_parts else "")]
        if current.premises:
            stats.append(f"{len(current.premises)} premises" + (f", {to_confirm} to confirm" if to_confirm else ""))
        self.round_stats[doc.id] = stats

        premise_html = ""
        if current.premises:
            section_id = f' id="{esc(doc.id)}__{esc(current.premise_anchor)}"' if current.premise_anchor else ""
            premise_html = (
                f'<section class="round-premises"{section_id}><div class="round-label-row">'
                '<div class="round-label">Premises</div>'
                '<button type="button" class="tool" data-action="expand-cards">Expand all</button></div>'
                '<p>Confirm these first. Each decision links to the premises it uses.</p>'
                '<div class="cards">'
                + "".join(self.premise_card(doc, premise, by_item.get(premise.ident, [])) for premise in current.premises)
                + "</div></section>"
            )

        states = [("all", "All", len(current.items)), ("needs", "Need you", counts["needs"]),
                  ("open", "Open", counts["open"]), ("decided", "Decided", counts["decided"]),
                  ("deferred", "Deferred", counts["deferred"])]
        state_buttons = "".join(
            f'<button type="button" data-filter="{esc(key)}" aria-pressed="{"true" if key == "all" else "false"}">'
            f'{esc(label)} <span class="n">{count}</span></button>'
            for key, label, count in states if count or key == "all"
        )
        topic_buttons = "".join(
            f'<button type="button" class="btn" data-topic="{esc(tag)}" aria-pressed="false">'
            f'{esc(tag.replace("-", " ").capitalize())} <span class="n">{count}</span></button>'
            for tag, count in sorted(tags.items())
        )
        bulk = (
            '<button type="button" class="btn" data-action="bulk-accept" disabled>'
            'Accept suggested for <span data-bulk-count>0</span> shown</button>'
            if any_suggested else ""
        )
        items_html = (
            '<section class="round-items"><div class="round-label-row"><div class="round-label">Decisions</div>'
            '<button type="button" class="tool" data-action="expand-cards">Expand all</button></div>'
            f'<div class="filters"><div class="seg" role="group" aria-label="Show">{state_buttons}</div>'
            f'{topic_buttons}{bulk}<span class="status" role="status" data-showing></span></div>'
            f'<div class="cards">{"".join(cards)}</div></section>'
        )
        return (
            f'<div class="round" data-label="{esc(doc.title)}, round {current.number}">'
            f'{premise_html}{items_html}</div>'
        )

    @staticmethod
    def caret_icon() -> str:
        return '<svg class="icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 4l4 4-4 4"/></svg>'

    @staticmethod
    def check_icon() -> str:
        return '<svg class="icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5"/></svg>'

    def premise_card(self, doc: Doc, premise: RoundItem, exhibits: list[Exhibit]) -> str:
        state = {
            "open": '<span class="tag">Not confirmed</span>',
            "confirmed": f'<span class="c-answer">{self.check_icon()}Confirmed</span>',
            "corrected": '<span class="tag warn">Corrected</span>',
        }[premise.status]
        title = f"{esc(plain(premise.title))}: " if premise.title else ""
        drawn = "".join(self.exhibit(exhibit) for exhibit in exhibits)
        recorded = ""
        if premise.recorded:
            entries = "".join(self.blocks(blocks) for blocks in premise.recorded)
            recorded = f'<div class="c-recorded"><div class="c-label">Recorded</div>{entries}</div>'
        actions = ""
        if premise.status == "open":
            actions = (
                '<div class="p-actions">'
                '<button type="button" class="btn" data-action="premise" data-value="correct" aria-pressed="false">Needs correction</button>'
                '<button type="button" class="btn" data-action="premise" data-value="confirm" aria-pressed="false">Confirm</button></div>'
            )
        name = plain(premise.title) or shorten(premise.text, 60)
        return (
            f'<details class="card premise" id="{esc(item_element_id(doc, premise.ident))}" data-ckey="{esc(doc.id)}#item:{esc(premise.ident)}" '
            f'data-item="{esc(premise.ident)}" data-status="{premise.status}" data-ctitle="{esc(premise.ident)} · {esc(name)}">'
            f'<summary>{self.caret_icon()}<span class="cid">{esc(premise.ident)}</span>'
            f'<span class="c-headline">{title}{esc(shorten(premise.text, 120))}</span>'
            f'<span class="c-state">{state}<span class="c-answer yours" data-premise-chip hidden>{self.check_icon()}<span></span></span></span></summary>'
            f'<div class="c-body"><p>{self.inline(premise.text)}</p>{drawn}{recorded}'
            f'<div class="c-foot"><button type="button" class="tool" data-action="comment">Comment on {esc(premise.ident)}</button>{actions}</div>'
            '<div class="comment-slot"></div></div></details>'
        )

    def item_card(self, doc: Doc, item: RoundItem, exhibits: list[Exhibit],
                  premises: dict[str, RoundItem]) -> tuple[str, dict[str, Any]]:
        decision = next((exhibit for exhibit in exhibits if exhibit.kind == "decision"), None)
        data = (decision.data.get("data") or {}) if decision else {}
        others = [exhibit for exhibit in exhibits if exhibit is not decision]
        is_open = item.status == "open"
        needs = bool(data.get("needs")) and is_open
        tags = [slug for slug in (re.sub(r"[^\w]+", "-", str(tag).lower()).strip("-") for tag in data.get("tags") or []) if slug]
        uses = [str(ident) for ident in data.get("uses") or []]
        options = [option for option in data.get("options") or [] if isinstance(option, dict)]
        suggested = next((option for option in options if option.get("suggested")), None)
        headline = plain(str(data["headline"])) if data.get("headline") else shorten(item.text)

        state = [f'<span class="tag topic">{esc(tag.replace("-", " "))}</span>' for tag in tags[:2]]
        if is_open:
            state.append('<span class="tag warn">Needs you</span>' if needs else '<span class="tag">Open</span>')
        else:
            state.append(f'<span class="c-answer">{self.check_icon()}{esc(shorten(item.answer, 48))}</span>')
        state.append(f'<span class="c-answer yours" data-answer-chip hidden>{self.check_icon()}<span></span></span>')

        rows = []
        if plain(item.source):
            rows.append(f"<dt>Source</dt><dd>{self.inline(item.source)}</dd>")
        rows += [f"<dt>{self.inline(name)}</dt><dd>{self.inline(cell)}</dd>" for name, cell in item.fields]
        if uses:
            links = []
            for ident in uses:
                premise = premises.get(ident)
                if premise:
                    name = plain(premise.title) or shorten(premise.text, 40)
                    links.append(f'<a href="#{esc(item_element_id(doc, ident))}">{esc(ident)} · {esc(name)}</a>')
                else:
                    self.lint["unresolved refs"].add(f"{doc.file}: {item.ident} uses {ident}, not a premise of this round")
                    links.append(f"<span>{esc(ident)}</span>")
            rows.append(
                f'<dt>Uses</dt><dd>{", ".join(links)} '
                '<span class="tag warn" data-premise-flag hidden>Rests on a premise marked for correction</span></dd>'
            )
        fields_html = f'<dl class="c-fields">{"".join(rows)}</dl>' if rows else ""
        if fields_html and data.get("headline") and decision and decision.status != "stale" and not uses:
            fields_html = self.source_block(fields_html)
        walk_html = self.exhibit_walk(decision, data["walk"]) if decision and isinstance(data.get("walk"), dict) else ""
        drawn = "".join(self.exhibit(exhibit) for exhibit in others)
        recorded = ""
        if not is_open or item.recorded:
            if item.recorded:
                content = "".join(self.blocks(blocks) for blocks in item.recorded)
            else:
                content = f"<p>{self.inline(item.answer)}</p>" if plain(item.answer) else ""
            recorded = f'<div class="c-recorded"><div class="c-label">Recorded</div>{content}</div>'
        form = ""
        if is_open and options:
            name = f"rd-{doc.id}-{slugify(item.ident)}"
            choices = []
            for option in options:
                is_suggested = bool(option.get("suggested"))
                note = f'<span class="hint">{self.inline(str(option["note"]))}</span>' if option.get("note") else ""
                marker = '<span class="suggested">Suggested</span>' if is_suggested else ""
                choices.append(
                    f'<label class="opt"><input type="radio" name="{esc(name)}" value="{esc(str(option.get("value", "")))}" '
                    f'data-label="{esc(plain(str(option.get("label", ""))))}"{" data-suggested" if is_suggested else ""}>'
                    f'<span><span class="opt-label">{self.inline(str(option.get("label", "")))}</span>{marker}{note}</span></label>'
                )
            form = f'<fieldset class="rdecision"><legend>Your decision</legend>{"".join(choices)}</fieldset>'
        elif is_open:
            form = '<p class="muted">No options are drawn for this item yet. Answer it with a comment.</p>'
        foot = []
        if data.get("confidence"):
            foot.append(f"Recommendation confidence {esc(str(data['confidence']))}%")
        if decision:
            stamp = decision.data.get("stamp") or {}
            stamp_text = " · ".join(sorted({str(value)[:6] for value in stamp.values()})) if isinstance(stamp, dict) else ""
            foot.append("model-drawn" + (f" · {esc(stamp_text)}" if stamp_text else ""))
        stale = (
            f'<span class="tag warn">Stale: {esc("; ".join(decision.problems) or "the row changed")}</span> '
            if decision and decision.status == "stale" else ""
        )
        foot_html = f'<span>{stale}{" · ".join(foot)}</span>' if foot or stale else ""
        card = (
            f'<details class="card" id="{esc(item_element_id(doc, item.ident))}" data-ckey="{esc(doc.id)}#item:{esc(item.ident)}" '
            f'data-item="{esc(item.ident)}" data-status="{item.status}" data-needs="{"1" if needs else ""}" '
            f'data-tags="{esc(" ".join(tags))}" data-uses="{esc(" ".join(uses))}" '
            f'data-ctitle="{esc(display_id(item.ident))} · {esc(shorten(headline, 90))}" data-recorded="{esc(shorten(item.answer, 80))}"'
            f'{" open" if needs else ""}>'
            f'<summary>{self.caret_icon()}<span class="cid">{esc(display_id(item.ident))}</span>'
            f'<span class="c-headline">{esc(headline)}</span><span class="c-state">{"".join(state)}</span></summary>'
            f'<div class="c-body">{fields_html}{walk_html}{drawn}{recorded}{form}'
            f'<div class="c-foot">{foot_html}<button type="button" class="tool" data-action="comment">Comment on {esc(display_id(item.ident))}</button></div>'
            '<div class="comment-slot"></div></div></details>'
        )
        return card, {"needs": needs, "tags": tags, "suggested": bool(suggested) and is_open}

    # ---- implementation tours

    def coverage(self, doc: Doc, tour: Tour) -> str:
        """Every changed file of the change set, by repository and folder, with the steps that cite it."""
        order = {ident: index for index, (ident, _, _) in enumerate(tour.steps)}
        anchors = {ident: anchor for ident, anchor, _ in tour.steps}
        statuses = {"A": ("A", "added"), "M": ("M", "modified"), "D": ("D", "deleted"),
                    "T": ("T", "type changed"), "new": ("N", "new, untracked")}
        totals = {"repos": 0, "files": 0, "added": 0, "deleted": 0, "cited": 0}
        repos = []
        for row in tour.rows:
            if row.problem or row.top is None:
                repos.append(f'<p class="ex-error">{esc(row.name)}: {esc(row.problem or "not loaded")}</p>')
                continue
            totals["repos"] += 1
            folders: dict[str, list[str]] = {}
            folder_stats: dict[str, list[int]] = {}
            for changed in row.files:
                absolute = row.top / changed.path
                steps = sorted(self.cites.get(os.path.normcase(os.path.abspath(absolute)), set()),
                               key=lambda ident: order.get(ident, len(order)))
                folder, _, name = changed.path.rpartition("/")
                folder = folder or "."
                short, label = statuses.get(changed.status, (changed.status, changed.status))
                inner = f"<code>{esc(name)}</code>"
                link = self.editor_link(absolute, 1, inner) if changed.status != "D" and absolute.is_file() else inner
                step_links = "".join(f'<a href="#{esc(doc.id)}__{esc(anchors[ident])}">{esc(ident)}</a>' for ident in steps)
                folders.setdefault(folder, []).append(
                    f'<tr data-cited="{"1" if steps else ""}"><td><span class="st st-{esc(short)}" title="{esc(label)}">{esc(short)}</span></td>'
                    f'<td>{link}</td><td class="num add">+{changed.added}</td><td class="num del">−{changed.deleted}</td>'
                    f'<td><span class="refs">{step_links}</span></td></tr>'
                )
                stats = folder_stats.setdefault(folder, [0, 0, 0, 0])
                stats[0] += 1
                stats[1] += changed.added
                stats[2] += changed.deleted
                stats[3] += 0 if steps else 1
                totals["cited"] += 1 if steps else 0
            files = sum(stats[0] for stats in folder_stats.values())
            added = sum(stats[1] for stats in folder_stats.values())
            deleted = sum(stats[2] for stats in folder_stats.values())
            totals["files"] += files
            totals["added"] += added
            totals["deleted"] += deleted
            groups = "".join(
                f'<details class="cov-dir" data-uncited="{stats[3]}"><summary><code>{esc(folder)}/</code>'
                f'<span class="muted">{stats[0]} files · +{stats[1]} −{stats[2]}'
                f'{f" · {stats[3]} not in a step" if stats[3] else ""}</span></summary>'
                f'<div class="tbl"><table class="cov"><tbody>{"".join(folders[folder])}</tbody></table></div></details>'
                for folder, stats in sorted(folder_stats.items())
            )
            head = row.head if not row.working else WORKING_TREE
            repos.append(
                f'<div class="cov-repo"><div class="cov-head"><b>{esc(row.prefix or row.top.name)}</b> <code>{esc(row.top.name)}</code>'
                f'<span class="muted">{esc(row.base)} → {esc(head)} · merge base {esc(row.merge_base[:7])} · '
                f'{files} files · +{added} −{deleted}</span></div>{groups}</div>'
            )
        self.tour_stats[doc.id] = totals
        uncited = totals["files"] - totals["cited"]
        filters = (
            f'<button type="button" data-cov-filter="all" aria-pressed="true">All files <span class="n">{totals["files"]}</span></button>'
            f'<button type="button" data-cov-filter="uncited" aria-pressed="false">Not in any step <span class="n">{uncited}</span></button>'
        )
        return (
            '<div class="coverage" data-coverage><p class="muted">Every changed file, from git</p>'
            f'<div class="filters"><div class="seg" role="group" aria-label="Files">{filters}</div></div>{"".join(repos)}</div>'
        )

    # ---- code exhibits

    def render_pins(self, items: Any) -> dict[int, list[str]]:
        pins: dict[int, list[str]] = {}
        for pin in items or []:
            line = int(pin.get("line", 0))
            tone = str(pin.get("tone") or "info")
            title = f"<b>{esc(str(pin['title']))}</b>" if pin.get("title") else ""
            text = self.inline(str(pin.get("text", "")))
            pins.setdefault(line, []).append(f'<span class="pin tone-{esc(tone)}">{title}{text}</span>')
        return pins

    def exhibit_code(self, exhibit: Exhibit, data: dict[str, Any]) -> str:
        code = exhibit.code
        if not code:
            raise ViewError("the code could not be read (check --repo and the path)")
        pins = self.render_pins(data.get("pins"))
        where = self.editor_link(code["path"], code["start"], f"<code>{esc(code['reference'])}</code>")
        caption = f'<span>{where} · lines {code["start"]}–{code["end"]} · {esc(code["at"])}</span>'
        return self.code_figure(
            highlight_lines(code["text"], code["lang"]), caption,
            start=code["start"], highlight=parse_line_set(data.get("highlight")), pins=pins,
        )

    def exhibit_diff(self, exhibit: Exhibit, data: dict[str, Any]) -> str:
        code = exhibit.code
        if not code:
            raise ViewError("the diff could not be read (check --repo, the path and the refs)")
        pins = self.render_pins(data.get("pins"))
        if code["mode"] == "text":
            label = esc(str(data.get("label") or "proposed change"))
            return self.diff_figure(text_diff_rows(code["before"], code["after"], code["lang"]), label, pins=pins)
        rows = git_diff_rows(code["diff"], code["lang"], code["window"])
        if not rows:
            raise ViewError("no diff lines fall inside data.lines")
        where = self.editor_link(code["path"], 1, f"<code>{esc(code['reference'])}</code>")
        return self.diff_figure(rows, f"{where} · {esc(code['base'])} → {esc(code['head'])}", pins=pins)

    # ---- diagrams

    @staticmethod
    def text_list(items: list[str]) -> str:
        if not items:
            return ""
        listed = "".join(f"<li>{item}</li>" for item in items)
        return f'<details class="dg-text"><summary>As text</summary><ul>{listed}</ul></details>'

    def resolve_exhibit_ref(self, ident: Any, *, kinds: tuple[str, ...] | None = None) -> Exhibit | None:
        if not ident:
            return None
        name = str(ident)
        ref = next((
            e for e in self.exhibits
            if e.id == name and e.doc and e.status not in ("invalid", "orphan")
            and e.kind not in ("decision", "journey")
            and (kinds is None or e.kind in kinds)
        ), None)
        if ref is None:
            self.lint["unresolved refs"].add(f"{self.doc.file}: exhibit {name}")
        return ref

    def inspector(self, nodes: list[dict], edges: list[dict], initial: str = "", *,
                  kind: str = "graph") -> str:
        labels = {str(node["id"]): str(node.get("label") or node["id"]) for node in nodes}
        is_states = kind == "states"
        panels = []
        has_host = False
        for node in nodes:
            ident = str(node["id"])
            links = []
            for edge in edges:
                a, b = str(edge["from"]), str(edge["to"])
                if ident != a and (is_states or ident != b):
                    continue
                other = b if ident == a else a
                event = str(edge.get("label") or edge.get("event") or "")
                direction = "→" if a == ident else "←"
                links.append(f'<button class="tool" type="button" data-follow="{esc(other)}">'
                             f'{esc(event)} {direction} {esc(labels[other])}</button>')
            if is_states and node.get("final"):
                links.append('<span class="tag">Final</span>')
            ex_attr = ""
            if node.get("exhibit"):
                ref = self.resolve_exhibit_ref(node["exhibit"])
                if ref:
                    if ref.doc is self.doc:
                        ex_attr = f' data-exhibit-ref="{esc(ref.id)}"'
                        has_host = True
                    links.append(f'<a class="ex-jump" href="#{esc(ref.doc.id)}__figure-{esc(ref.id)}">'
                                 f'{esc(str(ref.data.get("title") or ref.id))}</a>')
            panels.append(f'<div data-inspect="{esc(ident)}"{ex_attr} hidden><b>{esc(labels[ident])}</b> '
                          f'{self.inline(str(node.get("detail") or ""))}{self.refs(node.get("refs"))}'
                          f'<div class="connections">{"".join(links)}</div></div>')
        prompt = "Choose an event or select a state" if is_states else "Select a node to inspect its connections"
        host = '<div class="dg-exhibit-host" hidden></div>' if has_host else ""
        return (f'<div class="inspector" data-initial="{esc(initial)}" data-kind="{esc(kind)}">'
                '<button class="tool" type="button" data-reset-node>Reset</button>'
                f'<span class="hint">{prompt}</span><div aria-live="polite">{"".join(panels)}</div></div>{host}')

    def render_simulator(self, sim: dict[str, Any], labels: dict[str, str]) -> str:
        inputs = sim["inputs"]
        rules = sim["rules"]
        initial_vals = {str(inp["id"]): str(inp["options"][0]["value"]) for inp in inputs}
        init_rule = next(
            (i for i, rule in enumerate(rules)
             if all(initial_vals[k] == str(v) for k, v in rule["when"].items())),
            0,
        )
        controls = []
        for inp in inputs:
            iid = str(inp["id"])
            buttons = "".join(
                f'<button type="button" class="tool" data-sim-input="{esc(iid)}" '
                f'data-sim-val="{esc(str(opt["value"]))}" aria-pressed="{"true" if j == 0 else "false"}">'
                f'{esc(str(opt["label"]))}</button>'
                for j, opt in enumerate(inp["options"])
            )
            controls.append(f'<fieldset class="sim-field"><legend>{esc(str(inp["label"]))}</legend>'
                            f'<div class="sim-opts">{buttons}</div></fieldset>')
        outcomes, reasons, rule_map = [], [], []
        for i, rule in enumerate(rules):
            state_id = str(rule["state"])
            tone = str(rule.get("tone") or "")
            tag_css = "tag" + (f" {tone if tone != 'risk' else 'danger'}" if tone and tone != "neutral" else "")
            badge_text = str(rule.get("badge") or labels.get(state_id, state_id))
            fields_html = ""
            if rule.get("fields"):
                rows = []
                for fld in rule["fields"]:
                    ftone = str(fld.get("tone") or "")
                    fcss = f' class="sim-val t-{esc(ftone)}"' if ftone else ' class="sim-val"'
                    rows.append(f'<dt>{esc(str(fld["label"]))}</dt><dd{fcss}>{self.inline(str(fld["value"]))}</dd>')
                fields_html = f'<dl class="sim-fields">{"".join(rows)}</dl>'
            hidden = "" if i == init_rule else " hidden"
            outcomes.append(
                f'<div class="sim-card" data-sim-rule="{i}"{hidden}>'
                f'<div class="sim-state"><span class="{tag_css}">{esc(badge_text)}</span>'
                f'<span class="sim-state-id">{esc(labels.get(state_id, state_id))}</span></div>'
                f'{fields_html}</div>'
            )
            reasons.append(
                f'<div class="sim-card" data-sim-why="{i}"{hidden}>'
                f'<p>{self.inline(str(rule["why"]))}{self.refs(rule.get("refs"))}</p></div>'
            )
            rule_map.append({"when": {k: str(v) for k, v in rule["when"].items()}, "state": state_id})
        payload = json.dumps(rule_map, ensure_ascii=False, separators=(",", ":")).replace("<", r"\u003c")
        return (
            '<div class="sim-deck">'
            f'<div class="sim-col sim-inputs"><div class="sim-head">Inputs</div>{"".join(controls)}</div>'
            f'<div class="sim-col sim-outcomes" aria-live="polite"><div class="sim-head">Outcome</div>{"".join(outcomes)}</div>'
            f'<div class="sim-col sim-reasons" aria-live="polite"><div class="sim-head">Rule</div>{"".join(reasons)}</div>'
            f'<script type="application/json" class="sim-rules">{payload}</script></div>'
        )

    def exhibit_states(self, exhibit: Exhibit, data: dict[str, Any]) -> str:
        uid = "dg-" + re.sub(r"[^\w-]", "-", exhibit.id)
        states = [state for state in data.get("states") or [] if state.get("id")]
        ids = [str(state["id"]) for state in states]
        labels = {str(state["id"]): str(state.get("label") or state["id"]) for state in states}
        positions, rows, cols = grid_positions(ids, data.get("grid"))
        node_w = max((text_width(labels[ident], 14.5) for ident in ids), default=72) + 48
        node_h, gap_x, gap_y, left, top = 46, 138, 86, 82, 28
        width = left + cols * node_w + (cols - 1) * gap_x + 36
        height = top + rows * node_h + (rows - 1) * gap_y + 28
        centers = {
            ident: (left + col * (node_w + gap_x) + node_w / 2, top + row * (node_h + gap_y) + node_h / 2)
            for ident, (row, col) in positions.items()
        }
        transitions = [t for t in data.get("transitions") or [] if str(t.get("from")) in centers and str(t.get("to")) in centers]
        pairs = {(str(t["from"]), str(t["to"])) for t in transitions}
        edges, edge_labels, text_items = [], [], []
        for transition in transitions:
            source, target = str(transition["from"]), str(transition["to"])
            label = str(transition.get("label") or transition.get("event") or "")
            text_items.append(f"<b>{esc(source)}</b> → <b>{esc(target)}</b>{': ' + esc(label) if label else ''}")
            if source == target:
                continue
            (ax, ay), (bx, by) = centers[source], centers[target]
            dx, dy = bx - ax, by - ay
            length = math.hypot(dx, dy) or 1.0
            nx, ny = -dy / length, dx / length
            offset = 7.0 if (target, source) in pairs else 0.0
            sx, sy = border_point(ax + nx * offset, ay + ny * offset, node_w / 2, node_h / 2, dx, dy)
            ex, ey = border_point(bx + nx * offset, by + ny * offset, node_w / 2, node_h / 2, -dx, -dy)
            edges.append(
                f'<g class="edge" data-from="{esc(source)}" data-to="{esc(target)}">'
                f'<path d="M{sx:.1f} {sy:.1f} L{ex:.1f} {ey:.1f}" marker-end="url(#{uid}-head)"/></g>'
            )
            if label:
                mid_x, mid_y = (sx + ex) / 2, (sy + ey) / 2
                if abs(dy) > abs(dx):
                    side = 1 if nx > 0 or (nx == 0 and offset == 0) else -1
                    anchor = "start" if side > 0 else "end"
                    label_x, label_y = mid_x + side * 10, mid_y
                else:
                    anchor, label_x, label_y = "middle", mid_x + nx * 13, mid_y + ny * 13
                edge_labels.append(label_box(label_x, label_y, label, anchor=anchor))
                width = max(width, label_right(label_x, label, anchor) + 12)
        nodes = []
        for state in states:
            ident = str(state["id"])
            cx, cy = centers[ident]
            x, y = cx - node_w / 2, cy - node_h / 2
            tone = str(state.get("tone") or "")
            tone_css = f" t-{esc(tone)}" if tone in ("ok", "warn", "risk", "info", "neutral") else ""
            inner = (
                f'<rect class="inner" x="{x + 4:.1f}" y="{y + 4:.1f}" width="{node_w - 8:.1f}" height="{node_h - 8:.1f}" rx="7"/>'
                if state.get("final") else ""
            )
            nodes.append(
                f'<g class="node{" final" if state.get("final") else ""}{tone_css}" data-node="{esc(ident)}" tabindex="0">'
                f'<rect x="{x:.1f}" y="{y:.1f}" width="{node_w:.1f}" height="{node_h:.1f}" rx="10"/>{inner}'
                f'<text class="sname" x="{cx:.1f}" y="{cy + 5:.1f}" text-anchor="middle">{esc(labels[ident])}</text></g>'
            )
        start = str(data.get("initial") or (ids[0] if ids else ""))
        initial = ""
        if start in centers:
            ix, iy = centers[start]
            edge_x = ix - node_w / 2
            initial = (
                f'<circle class="init" cx="{edge_x - 42:.1f}" cy="{iy:.1f}" r="6"/>'
                f'<g class="edge"><path d="M{edge_x - 34:.1f} {iy:.1f} L{edge_x - 2:.1f} {iy:.1f}" marker-end="url(#{uid}-head)"/></g>'
            )
        svg = (
            '<div class="dg-stage"><div class="dg-canvas">'
            + svg_open("states", uid, width, height, f"State diagram: {', '.join(labels[i] for i in ids)}")
            + "".join(edges) + initial + "".join(nodes) + "".join(edge_labels) + "</svg></div></div></div>"
        )
        sim_html = self.render_simulator(data["simulator"], labels) if data.get("simulator") else ""
        details = "".join(
            f"<dt>{esc(labels[str(state['id'])])}</dt><dd>{self.inline(str(state['detail']))}</dd>"
            for state in states if state.get("detail")
        )
        notes = f'<dl class="dg-notes">{details}</dl>' if details else ""
        return svg + sim_html + self.inspector(states, transitions, start, kind="states") + notes + self.text_list(text_items)

    def exhibit_graph(self, exhibit: Exhibit, data: dict[str, Any]) -> str:
        uid = "dg-" + re.sub(r"[^\w-]", "-", exhibit.id)
        nodes = [node for node in data.get("nodes") or [] if node.get("id")]
        ids = [str(node["id"]) for node in nodes]
        info = {str(node["id"]): node for node in nodes}
        positions, rows, cols = grid_positions(ids, data.get("grid"))
        has_sub = any(node.get("sub") for node in nodes)
        node_h = 58 if has_sub else 40
        col_w = [148.0] * cols
        for ident, (_, col) in positions.items():
            node = info[ident]
            need = max(text_width(str(node.get("label") or ident), 14.5) * 1.08, text_width(str(node.get("sub") or ""), 12)) + 38
            col_w[col] = max(col_w[col], need)
        gap_x, gap_y, pad = 64, 66, 24
        col_left = []
        cursor = float(pad)
        for column_width in col_w:
            col_left.append(cursor)
            cursor += column_width + gap_x
        width = cursor - gap_x + pad
        height = pad * 2 + rows * node_h + (rows - 1) * gap_y
        centers = {ident: (col_left[col] + col_w[col] / 2, pad + row * (node_h + gap_y) + node_h / 2)
                   for ident, (row, col) in positions.items()}
        edges, edge_labels, text_items = [], [], []
        for edge in data.get("edges") or []:
            source, target = str(edge.get("from")), str(edge.get("to"))
            if source not in centers or target not in centers or source == target:
                continue
            label = str(edge.get("label") or "")
            text_items.append(f"<b>{esc(source)}</b> → <b>{esc(target)}</b>{': ' + esc(label) if label else ''}")
            (ax, ay), (bx, by) = centers[source], centers[target]
            (row_a, col_a), (row_b, col_b) = positions[source], positions[target]
            if row_b > row_a:
                sy, ey = ay + node_h / 2, by - node_h / 2
                mid = sy + gap_y / 2
                if abs(ax - bx) > 0.5:
                    path = f"M{ax:.1f} {sy:.1f} L{ax:.1f} {mid:.1f} L{bx:.1f} {mid:.1f} L{bx:.1f} {ey - 1:.1f}"
                else:
                    path = f"M{ax:.1f} {sy:.1f} L{bx:.1f} {ey - 1:.1f}"
                label_at = (bx + 8, (mid + ey) / 2 + 4, "start")
            else:
                sx, sy = border_point(ax, ay, col_w[col_a] / 2, node_h / 2, bx - ax, by - ay)
                ex, ey = border_point(bx, by, col_w[col_b] / 2, node_h / 2, ax - bx, ay - by)
                path = f"M{sx:.1f} {sy:.1f} L{ex:.1f} {ey:.1f}"
                label_at = ((sx + ex) / 2, (sy + ey) / 2 - 10, "middle")
            dashed = " dashed" if edge.get("dashed") else ""
            edges.append(
                f'<g class="edge{dashed}" data-from="{esc(source)}" data-to="{esc(target)}">'
                f'<path d="{path}" marker-end="url(#{uid}-head)"/></g>'
            )
            if label:
                edge_labels.append(label_box(label_at[0], label_at[1], label, anchor=label_at[2]))
                width = max(width, label_right(label_at[0], label, label_at[2]) + 12)
        boxes, marks_used = [], []
        any_linked = False
        for ident in ids:
            node = info[ident]
            row, col = positions[ident]
            cx, cy = centers[ident]
            mark = str(node.get("mark") or "same")
            if mark not in marks_used:
                marks_used.append(mark)
            label = esc(str(node.get("label") or ident))
            sub = str(node.get("sub") or "")
            if sub:
                text = (f'<text class="nlabel" x="{cx:.1f}" y="{cy - 4:.1f}" text-anchor="middle">{label}</text>'
                        f'<text class="sub" x="{cx:.1f}" y="{cy + 14:.1f}" text-anchor="middle">{esc(sub)}</text>')
            else:
                text = f'<text class="nlabel" x="{cx:.1f}" y="{cy + 5:.1f}" text-anchor="middle">{label}</text>'
            has_ex = bool(node.get("exhibit"))
            if has_ex:
                any_linked = True
            dot = (f'<circle class="has-ex-dot" cx="{col_left[col] + col_w[col] - 11:.1f}" '
                   f'cy="{cy - node_h / 2 + 11:.1f}" r="4"/>' if has_ex else "")
            boxes.append(
                f'<g class="node m-{esc(mark)}" data-node="{esc(ident)}"'
                f'{" data-has-exhibit=\"1\"" if has_ex else ""} tabindex="0">'
                f'<rect x="{col_left[col]:.1f}" y="{cy - node_h / 2:.1f}" width="{col_w[col]:.1f}" height="{node_h}" rx="9"/>'
                f'{dot}{text}</g>'
            )
        legend = "".join(f'<span class="lg m-{esc(mark)}"><i></i>{esc(mark)}</span>' for mark in marks_used if mark != "same")
        hint = '<span class="dg-hint">Click a marked node to view its code or diff</span>' if any_linked else ""
        stage_bar = f'<div class="dg-stage-bar"><div class="dg-legend">{legend}</div>{hint}</div>' if (legend or hint) else ""
        svg = (
            f'<div class="dg-stage">{stage_bar}<div class="dg-canvas">'
            + svg_open("graph", uid, width, height, "Diagram: " + ", ".join(str(info[i].get("label") or i) for i in ids))
            + "".join(edges) + "".join(boxes) + "".join(edge_labels) + "</svg></div></div></div>"
        )
        initial = str(data.get("initial") or "")
        return svg + self.inspector(nodes, data.get("edges", []), initial, kind="graph") + self.text_list(text_items)

    def exhibit_sequence(self, exhibit: Exhibit, data: dict[str, Any]) -> str:
        uid = "dg-" + re.sub(r"[^\w-]", "-", exhibit.id)
        parts = [part for part in data.get("participants") or [] if part.get("id")]
        ids = [str(part["id"]) for part in parts]
        labels = {str(part["id"]): str(part.get("label") or part["id"]) for part in parts}
        lane_w = max([168.0] + [text_width(labels[i], 14) + 46 for i in ids])
        pad = 48
        xs = {ident: pad + index * lane_w + lane_w / 2 for index, ident in enumerate(ids)}
        steps = data.get("steps") or []
        fail_w = max([text_width("↳ " + str(step["fail"]), 12.5) for step in steps if step.get("fail")] or [0])
        lanes_right = pad + len(ids) * lane_w
        width = lanes_right + (fail_w + 22 if fail_w else 0) + pad
        y = 72.0
        body, playable, playable_raw = [], [], []
        for step in steps:
            fail = str(step.get("fail") or "")
            fail_svg = f'<text class="fail" x="{lanes_right + 10:.1f}" y="{y + 4:.1f}">↳ {esc(fail)}</text>' if fail else ""
            if step.get("divider") is not None:
                text = str(step["divider"])
                body.append(f'<g class="divider"><line x1="{pad}" y1="{y:.1f}" x2="{lanes_right:.1f}" y2="{y:.1f}"/></g>'
                            + label_box((pad + lanes_right) / 2, y, text, css="dlabel"))
                y += 34
                continue
            index = len(playable)
            marker = (f'<g data-jump="{index}" role="button" tabindex="0" aria-label="Step {index + 1}">'
                      f'<circle cx="18" cy="{y}" r="12"/><text x="18" y="{y + 4}" '
                      f'text-anchor="middle">{index + 1}</text>')
            if step.get("note") is not None:
                text = str(step["note"])
                over = [str(item) for item in step.get("over") or [] if str(item) in xs] or ids[:1]
                left, right = min(xs[item] for item in over), max(xs[item] for item in over)
                box_w = max(text_width(text, 12.5) + 28, right - left + 86)
                cx = (left + right) / 2
                body.append(
                    marker + f'<g class="note"><rect x="{cx - box_w / 2:.1f}" y="{y - 14:.1f}" width="{box_w:.1f}" height="28" rx="6"/>'
                    f'<text x="{cx:.1f}" y="{y + 4:.1f}" text-anchor="middle">{esc(text)}</text></g>' + fail_svg + "</g>"
                )
                playable.append({"label": "Note", "text": step.get("detail") or text, "exit": fail, "refs": step.get("refs")})
                playable_raw.append(step)
                y += 42
                continue
            source, target = str(step.get("from")), str(step.get("to"))
            if source not in xs or target not in xs:
                continue
            raw = str(step.get("text") or "")
            text = ("+ " if str(step.get("mark") or "") == "new" else "") + raw
            kind = str(step.get("kind") or "call")
            mark = str(step.get("mark") or "")
            css = "msg" + (f" {kind}" if kind != "call" else "") + (f" m-{mark}" if mark else "")
            head = {"new": "-new", "removed": "-del"}.get(mark, "")
            x1, x2 = xs[source], xs[target]
            if source == target:
                shape = (f'<path d="M{x1:.1f} {y - 6:.1f} h34 v18 h-32" marker-end="url(#{uid}-head{head})"/>'
                         f'<text x="{x1 + 40:.1f}" y="{y + 1:.1f}">{esc(text)}</text>')
                y_step = 52
            else:
                direction = 1 if x2 > x1 else -1
                if kind == "lost":
                    xe = x1 + (x2 - x1) * 0.82
                    shape = (f'<line x1="{x1:.1f}" y1="{y:.1f}" x2="{xe:.1f}" y2="{y:.1f}"/>'
                             f'<path class="x" d="M{xe - 6:.1f} {y - 6:.1f} l12 12 M{xe + 6:.1f} {y - 6:.1f} l-12 12"/>')
                else:
                    shape = (f'<line x1="{x1:.1f}" y1="{y:.1f}" x2="{x2 - direction * 2:.1f}" y2="{y:.1f}" '
                             f'marker-end="url(#{uid}-head{head})"/>')
                shape += f'<text x="{(x1 + x2) / 2:.1f}" y="{y - 8:.1f}" text-anchor="middle">{esc(text)}</text>'
                y_step = 46
            body.append(marker + f'<g class="{css}">{shape}</g>' + fail_svg + "</g>")
            flags = ", ".join(v for v in (kind if kind != "call" else "", mark) if v)
            playable.append({"label": f"{labels[source]} → {labels[target]}",
                             "text": (f"({flags}) " if flags else "") + (step.get("detail") or raw),
                             "exit": fail, "refs": step.get("refs")})
            playable_raw.append(step)
            y += y_step
        height = y + 10
        heads = "".join(
            f'<line class="life" x1="{xs[i]:.1f}" y1="38" x2="{xs[i]:.1f}" y2="{height - 4:.1f}"/>'
            f'<g class="actor"><rect x="{xs[i] - (lane_w - 28) / 2:.1f}" y="6" width="{lane_w - 28:.1f}" height="32" rx="8"/>'
            f'<text x="{xs[i]:.1f}" y="27" text-anchor="middle">{esc(labels[i])}</text></g>'
            for i in ids
        )
        packet = '<g class="seq-packet" hidden><circle class="pkt-halo" r="10"/><circle class="pkt-dot" r="5"/></g>'
        svg = (
            '<div class="dg-stage"><div class="dg-canvas">'
            + svg_open("sequence", uid, width, height, "Sequence: " + ", ".join(labels[i] for i in ids))
            + heads + "".join(body) + packet + "</svg></div></div></div>"
        )
        return self.player(playable, diagram=svg, hud=self.state_hud(playable_raw))

    def exhibit_topology(self, exhibit: Exhibit, data: dict[str, Any]) -> str:
        uid = "dg-" + re.sub(r"[^\w-]", "-", exhibit.id)
        zones = data["zones"]
        nodes = data["nodes"]
        zone_index = {str(z["id"]): i for i, z in enumerate(zones)}
        zone_tone = {
            str(z["id"]): str(z.get("tone") or ZONE_TONES[i % len(ZONE_TONES)])
            for i, z in enumerate(zones)
        }
        zone_nodes: dict[str, list[dict[str, Any]]] = {str(z["id"]): [] for z in zones}
        node_info: dict[str, dict[str, Any]] = {}
        for node in nodes:
            nid = str(node["id"])
            node_info[nid] = node
            zone_nodes[str(node["zone"])].append(node)

        has_sub = any(node.get("sub") for node in nodes)
        node_h = 58.0 if has_sub else 42.0
        node_gap_y = 34.0
        zone_head = 40.0
        zone_pad_x = 16.0
        zone_pad_b = 20.0
        zone_gap_x = 64.0
        pad_x = 24.0
        pad_y = 22.0

        zone_w: list[float] = []
        for z in zones:
            zid = str(z["id"])
            need = text_width(str(z["label"]).upper(), 11.5) + 42
            for node in zone_nodes[zid]:
                nw = max(text_width(str(node.get("label") or node["id"]), 14.5) * 1.08,
                         text_width(str(node.get("sub") or ""), 12)) + 34
                need = max(need, nw + zone_pad_x * 2)
            zone_w.append(max(196.0, need))

        max_rows = max((len(ns) for ns in zone_nodes.values()), default=1)
        body_h = max_rows * node_h + max(0, max_rows - 1) * node_gap_y
        zone_h = zone_head + body_h + zone_pad_b
        zone_left: list[float] = []
        cursor = pad_x
        for zw in zone_w:
            zone_left.append(cursor)
            cursor += zw + zone_gap_x
        width = cursor - zone_gap_x + pad_x
        height = pad_y * 2 + zone_h + 38.0

        centers: dict[str, tuple[float, float]] = {}
        box_w: dict[str, float] = {}
        for i, z in enumerate(zones):
            zid = str(z["id"])
            ns = zone_nodes[zid]
            nw = zone_w[i] - zone_pad_x * 2
            cx = zone_left[i] + zone_w[i] / 2
            stack_h = len(ns) * node_h + max(0, len(ns) - 1) * node_gap_y
            start_y = pad_y + zone_head + (body_h - stack_h) / 2
            for row, node in enumerate(ns):
                nid = str(node["id"])
                centers[nid] = (cx, start_y + row * (node_h + node_gap_y) + node_h / 2)
                box_w[nid] = nw

        scenarios = data.get("scenarios") or [{
            "id": "default",
            "label": "",
            "steps": data["steps"],
            **({"offSteps": data["offSteps"]} if data.get("offSteps") else {}),
        }]
        toggle_cfg = data.get("toggle")
        has_toggle = any(sc.get("offSteps") for sc in scenarios)
        toggle_default = True if not toggle_cfg else bool(toggle_cfg.get("default", True))

        runs: list[tuple[str, str, str, list[dict[str, Any]]]] = []
        for sc in scenarios:
            sid = str(sc["id"])
            runs.append((f"{sid}:on", sid, "on", sc["steps"]))
            if sc.get("offSteps"):
                runs.append((f"{sid}:off", sid, "off", sc["offSteps"]))

        first_sid = str(scenarios[0]["id"])
        default_run = f"{first_sid}:on" if (toggle_default or not scenarios[0].get("offSteps")) else f"{first_sid}:off"

        wire_pairs: set[tuple[str, str]] = set()
        for _, _, _, steps in runs:
            for step in steps:
                wire_pairs.add((str(step["from"]), str(step["to"])))

        zone_mid_y = pad_y + zone_head + body_h / 2
        wires_svg: list[str] = []
        wire_mids: dict[str, tuple[float, float]] = {}
        for src, dst in sorted(wire_pairs):
            key = f"{src}->{dst}"
            za, zb = zone_index[str(node_info[src]["zone"])], zone_index[str(node_info[dst]["zone"])]
            (ax, ay), (bx, by) = centers[src], centers[dst]
            aw, bw = box_w[src], box_w[dst]
            if src == dst:
                sx, sy = ax + aw / 2, ay - 11
                ex, ey = ax + aw / 2, ay + 11
                path = f"M{sx:.1f} {sy:.1f} C{sx + 46:.1f} {sy - 20:.1f} {ex + 46:.1f} {ey + 20:.1f} {ex:.1f} {ey:.1f}"
                wire_mids[key] = (sx + 34, ay)
            elif za == zb:
                off = (-12.0 if ay < by else 12.0) if (dst, src) in wire_pairs else 0.0
                between = any(
                    min(ay, by) + 1 < centers[str(n["id"])][1] < max(ay, by) - 1
                    for n in zone_nodes[str(node_info[src]["zone"])]
                )
                if between:
                    sx, sy = ax + aw / 2, ay
                    ex, ey = bx + bw / 2, by
                    cx = max(sx, ex) + 36 + (10 if off > 0 else 0)
                    path = f"M{sx:.1f} {sy:.1f} C{cx:.1f} {sy:.1f} {cx:.1f} {ey:.1f} {ex:.1f} {ey:.1f}"
                    wire_mids[key] = (cx - 8, (sy + ey) / 2)
                else:
                    dir_y = 1 if by > ay else -1
                    sx, sy = ax + off, ay + dir_y * (node_h / 2)
                    ex, ey = bx + off, by - dir_y * (node_h / 2)
                    path = f"M{sx:.1f} {sy:.1f} L{ex:.1f} {ey:.1f}"
                    wire_mids[key] = ((sx + ex) / 2, (sy + ey) / 2)
            elif abs(za - zb) == 1:
                go_right = zb > za
                off_y = (-11.0 if go_right else 11.0) if (dst, src) in wire_pairs else 0.0
                sx = ax + (aw / 2 if go_right else -aw / 2)
                ex = bx + (-bw / 2 if go_right else bw / 2)
                sy, ey = ay + off_y, by + off_y
                mx = (sx + ex) / 2
                path = f"M{sx:.1f} {sy:.1f} C{mx:.1f} {sy:.1f} {mx:.1f} {ey:.1f} {ex:.1f} {ey:.1f}"
                wire_mids[key] = (mx, (sy + ey) / 2)
            else:
                go_right = zb > za
                sx = ax + (aw / 2 if go_right else -aw / 2)
                ex = bx + (-bw / 2 if go_right else bw / 2)
                lo, hi = min(za, zb), max(za, zb)
                blocked = False
                for zm in range(lo + 1, hi):
                    for n in zone_nodes[str(zones[zm]["id"])]:
                        nx, ny = centers[str(n["id"])]
                        t = (nx - sx) / (ex - sx) if abs(ex - sx) > 1 else 0.5
                        line_y = ay + (by - ay) * t
                        if abs(line_y - ny) < node_h * 0.65:
                            blocked = True
                            break
                    if blocked:
                        break
                if blocked:
                    use_top = (ay + by) / 2 < zone_mid_y and go_right
                    corridor = (pad_y + zone_head - 12) if use_top else (pad_y + zone_h + (16 if go_right else 28))
                    path = f"M{sx:.1f} {ay:.1f} C{sx + (28 if go_right else -28):.1f} {corridor:.1f} {ex - (28 if go_right else -28):.1f} {corridor:.1f} {ex:.1f} {by:.1f}"
                    wire_mids[key] = ((sx + ex) / 2, corridor)
                else:
                    off_y = (-11.0 if go_right else 11.0) if (dst, src) in wire_pairs else 0.0
                    sy, ey = ay + off_y, by + off_y
                    mx = (sx + ex) / 2
                    path = f"M{sx:.1f} {sy:.1f} C{mx:.1f} {sy:.1f} {mx:.1f} {ey:.1f} {ex:.1f} {ey:.1f}"
                    wire_mids[key] = (mx, (sy + ey) / 2)
            wires_svg.append(
                f'<path class="tp-wire" data-wire="{esc(key)}" d="{path}" marker-end="url(#{uid}-head)"/>'
            )

        zones_svg: list[str] = []
        legend_items: list[str] = []
        for i, z in enumerate(zones):
            zid = str(z["id"])
            tone = zone_tone[zid]
            zx, zw = zone_left[i], zone_w[i]
            zones_svg.append(
                f'<g class="tp-zone z-{esc(tone)}">'
                f'<rect x="{zx:.1f}" y="{pad_y:.1f}" width="{zw:.1f}" height="{zone_h:.1f}" rx="12"/>'
                f'<text x="{zx + 14:.1f}" y="{pad_y + 24:.1f}">{esc(str(z["label"]))}</text></g>'
            )
            legend_items.append(f'<span class="lg z-{esc(tone)}"><i></i>{esc(str(z["label"]))}</span>')

        nodes_svg: list[str] = []
        node_panels: list[str] = []
        for node in nodes:
            nid = str(node["id"])
            cx, cy = centers[nid]
            nw = box_w[nid]
            tone = zone_tone[str(node["zone"])]
            mark = str(node.get("mark") or "same")
            label = str(node.get("label") or nid)
            sub = str(node.get("sub") or "")
            if sub:
                text = (f'<text class="nlabel" x="{cx:.1f}" y="{cy - 4:.1f}" text-anchor="middle">{esc(label)}</text>'
                        f'<text class="sub" x="{cx:.1f}" y="{cy + 14:.1f}" text-anchor="middle">{esc(sub)}</text>')
            else:
                text = f'<text class="nlabel" x="{cx:.1f}" y="{cy + 5:.1f}" text-anchor="middle">{esc(label)}</text>'
            nodes_svg.append(
                f'<g class="node tp-node z-{esc(tone)} m-{esc(mark)}" data-tp-node="{esc(nid)}" '
                f'role="button" tabindex="0" aria-label="{esc(label)}">'
                f'<rect x="{cx - nw / 2:.1f}" y="{cy - node_h / 2:.1f}" width="{nw:.1f}" height="{node_h:.1f}" rx="9"/>'
                f'{text}</g>'
            )
            ex_link = ""
            if node.get("exhibit"):
                ref = self.resolve_exhibit_ref(node["exhibit"])
                if ref:
                    ex_link = f' <a href="#{esc(ref.doc.id)}__figure-{esc(ref.id)}">{esc(str(ref.data.get("title") or ref.id))}</a>'
            sub_html = f' <span class="muted">· {esc(sub)}</span>' if sub else ""
            detail_html = f'<p>{self.inline(str(node.get("detail") or ""))}{self.refs(node.get("refs"))}{ex_link}</p>' if (node.get("detail") or node.get("refs") or ex_link) else ""
            node_panels.append(
                f'<div class="tp-node-panel" data-tp-inspect="{esc(nid)}" hidden>'
                f'<div class="tp-node-meta"><b>{esc(label)}</b>{sub_html}</div>{detail_html}</div>'
            )

        pins_svg: list[str] = []
        huds_html: list[str] = []
        details_html: list[str] = []
        rails_html: list[str] = []
        pin_store: list[str] = []
        meta_runs: dict[str, list[dict[str, Any]]] = {}

        for run_key, sid, variant, steps in runs:
            active_run = run_key == default_run
            last_idx = len(steps) - 1
            wire_counts: dict[str, list[int]] = {}
            for i, step in enumerate(steps):
                wkey = f"{step['from']}->{step['to']}"
                wire_counts.setdefault(wkey, []).append(i)
            run_pins: list[str] = []
            run_rows: list[str] = []
            run_meta: list[dict[str, Any]] = []
            for i, step in enumerate(steps):
                src, dst = str(step["from"]), str(step["to"])
                wkey = f"{src}->{dst}"
                siblings = wire_counts[wkey]
                slot_pos = siblings.index(i)
                t_pos = (slot_pos + 1) / (len(siblings) + 1)
                mx, my = wire_mids[wkey]
                tone = str(step.get("tone") or ("risk" if step.get("kind") in ("lost", "fail") else ""))
                kind = str(step.get("kind") or "call")
                src_lbl = str(node_info[src].get("label") or src)
                dst_lbl = str(node_info[dst].get("label") or dst)
                slabel = str(step["label"])
                detail = str(step.get("detail") or step.get("text") or slabel)
                pin_cls = "tp-pin" + (f" t-{esc(tone)}" if tone else "")
                run_pins.append(
                    f'<g class="{pin_cls}" data-tp-pin="{i}" data-wire="{esc(wkey)}" data-t="{t_pos:.3f}" '
                    f'transform="translate({mx:.1f} {my:.1f})" role="button" tabindex="0" aria-label="Go to step {i + 1}">'
                    f'<circle r="11"/><text y="4" text-anchor="middle">{i + 1}</text></g>'
                )
                badge_css = "tp-badge" + (f" t-{esc(tone)}" if tone else "")
                details_html.append(
                    f'<div class="tp-step-summary" data-tp-detail-run="{esc(run_key)}" data-tp-detail-step="{i}"'
                    f'{" hidden" if not (active_run and i == last_idx) else ""}>'
                    f'<div class="tp-step-top"><span class="{badge_css}">Step {i + 1}</span>'
                    f'<b class="tp-step-route">{esc(src_lbl)} → {esc(dst_lbl)}</b>'
                    f'<span class="tp-step-label">{esc(slabel)}</span></div>'
                    f'<p>{self.inline(detail)}{self.refs(step.get("refs"))}</p></div>'
                )
                row_css = ("active" if i == last_idx else "") + (f" t-{esc(tone)}" if tone else "")
                run_rows.append(
                    f'<li class="{row_css.strip()}" data-tp-step="{i}">'
                    f'<button type="button" data-tp-jump="{i}" aria-label="Go to step {i + 1}">'
                    f'<span class="step-number">{i + 1}</span></button>'
                    f'<b>{esc(src_lbl)} → {esc(dst_lbl)}<small>{esc(slabel)}</small></b>'
                    f'<span>{self.inline(detail)}{self.refs(step.get("refs"))}</span></li>'
                )
                lines_list = sorted(parse_line_set(step["lines"])) if step.get("lines") not in (None, "") else []
                has_pin = False
                if step.get("pin"):
                    has_pin = True
                    p = step["pin"]
                    ptone = str(p.get("tone") or tone or "info")
                    ptitle = f"<b>{esc(str(p['title']))}</b>" if p.get("title") else ""
                    pin_store.append(
                        f'<span class="pin tone-{esc(ptone)}" data-tp-pin-run="{esc(run_key)}" '
                        f'data-tp-pin-step="{i}">{ptitle}{self.inline(str(p["text"]))}</span>'
                    )
                run_meta.append({
                    "wire": wkey, "from": src, "to": dst, "kind": kind, "tone": tone,
                    "lines": lines_list, "hasPin": has_pin,
                })
            pins_svg.append(
                f'<g class="tp-run-pins" data-tp-pins-run="{esc(run_key)}"{" hidden" if not active_run else ""}>'
                f'{"".join(run_pins)}</g>'
            )
            hud = self.state_hud(steps, default_index=last_idx, run_key=run_key)
            if hud:
                huds_html.append(
                    f'<div class="tp-hud-run" data-tp-hud-run="{esc(run_key)}"{" hidden" if not active_run else ""}>{hud}</div>'
                )
            rails_html.append(
                f'<ol class="step-list tp-rail" data-tp-rail-run="{esc(run_key)}"'
                f'{" hidden" if not active_run else ""} aria-label="Steps">{"".join(run_rows)}</ol>'
            )
            meta_runs[run_key] = run_meta

        bar_parts: list[str] = []
        if len(scenarios) > 1:
            sc_btns = "".join(
                f'<button type="button" data-tp-scenario="{esc(str(sc["id"]))}" '
                f'data-has-off="{"1" if sc.get("offSteps") else ""}" '
                f'aria-pressed="{"true" if idx == 0 else "false"}">{esc(str(sc["label"]))}</button>'
                for idx, sc in enumerate(scenarios)
            )
            bar_parts.append(f'<div class="seg tp-scenarios" role="group" aria-label="Scenario">{sc_btns}</div>')
        if has_toggle:
            t_label = str(toggle_cfg["label"]) if toggle_cfg else "Enable mitigation"
            t_hidden = "" if scenarios[0].get("offSteps") else " hidden"
            bar_parts.append(
                f'<label class="tp-toggle"{t_hidden}><input type="checkbox" data-tp-toggle'
                f'{" checked" if toggle_default else ""}><span>{esc(t_label)}</span></label>'
            )
        top_bar = f'<div class="tp-bar">{"".join(bar_parts)}</div>' if bar_parts else ""

        code_ref = self.resolve_exhibit_ref(data.get("codeExhibit"), kinds=CODE_EXHIBITS) if data.get("codeExhibit") else None
        code_attr = f' data-code-exhibit="{esc(code_ref.id)}"' if (code_ref and code_ref.doc is self.doc) else ""
        code_fallback = (
            f'<div class="tp-code-fallback"><span>Synced code:</span> '
            f'<a href="#{esc(code_ref.doc.id)}__figure-{esc(code_ref.id)}">'
            f'{esc(str(code_ref.data.get("title") or code_ref.id))}</a></div>'
            if code_ref else ""
        )
        code_slot = '<div class="tp-code-slot" hidden></div>' if code_attr else ""

        default_len = len(meta_runs[default_run])
        speed = (
            '<div class="seg player-speed" role="group" aria-label="Playback speed">'
            '<button type="button" data-tp-speed="0.5" aria-pressed="false">0.5×</button>'
            '<button type="button" data-tp-speed="1" aria-pressed="true">1×</button>'
            '<button type="button" data-tp-speed="2" aria-pressed="false">2×</button></div>'
        )
        packet = (
            '<g class="tp-packet" hidden><circle class="pkt-halo" r="13"/>'
            '<circle class="pkt-dot" r="6"/>'
            '<text class="pkt-lbl" x="0" y="-16" text-anchor="middle"></text></g>'
        )
        svg = (
            '<div class="dg-stage">'
            f'<div class="dg-stage-bar"><div class="dg-legend">{"".join(legend_items)}</div>'
            '<span class="dg-hint">Click a node to inspect</span></div>'
            '<div class="dg-canvas">'
            + svg_open("topology", uid, width, height, "Topology: " + ", ".join(str(z["label"]) for z in zones))
            + f'<g class="tp-zones">{"".join(zones_svg)}</g>'
            + f'<g class="tp-wires">{"".join(wires_svg)}</g>'
            + f'<g class="tp-nodes">{"".join(nodes_svg)}</g>'
            + f'<g class="tp-pins">{"".join(pins_svg)}</g>'
            + packet + "</svg></div></div>"
            + (f'<div class="tp-huds">{"".join(huds_html)}</div>' if huds_html else "")
            + '<div class="transport tp-transport">'
            + '<button type="button" class="btn" data-tp-play>Replay</button>'
            + '<button type="button" class="tool" data-tp-prev aria-label="Previous step">‹</button>'
            + '<button type="button" class="tool" data-tp-next aria-label="Next step">›</button>'
            + f'<input type="range" min="0" max="{max(0, default_len - 1)}" step="1" value="{max(0, default_len - 1)}" aria-label="Playback position" data-tp-range>'
            + f'<span class="player-count" data-tp-count>{default_len} / {default_len}</span>{speed}</div>'
            + f'<div class="tp-detail" aria-live="polite">{"".join(details_html)}</div>'
            + '</div>'
        )
        inspector = (
            '<div class="tp-inspector" hidden aria-live="polite">'
            '<button type="button" class="tool" data-tp-close-inspect>Close</button>'
            f'{"".join(node_panels)}</div>'
        )
        pins_store_html = f'<div class="tp-pins-store" hidden>{"".join(pin_store)}</div>' if pin_store else ""
        meta_json = json.dumps(
            {"uid": uid, "initial": default_run, "runs": meta_runs},
            ensure_ascii=False, separators=(",", ":"),
        ).replace("<", r"\u003c")
        return (
            f'<div class="topology" data-default-run="{esc(default_run)}"{code_attr}>'
            f'{top_bar}{svg}{inspector}<div class="tp-rails">{"".join(rails_html)}</div>'
            f'{pins_store_html}{code_fallback}{code_slot}'
            f'<script type="application/json" class="tp-meta">{meta_json}</script></div>'
        )


# ---------------------------------------------------------------- page


def git_head(path: Path) -> str:
    top = git_top(path)
    if top is None or not (top / ".git").is_dir():
        return ""
    head = top / ".git"
    try:
        ref = (head / "HEAD").read_text(encoding="utf-8").strip()
        if ref.startswith("ref: "):
            ref_path = head / ref[5:]
            return ref_path.read_text(encoding="utf-8").strip()[:9] if ref_path.is_file() else ""
        return ref[:9]
    except OSError:
        return ""


def build_page(spec_dir: Path, docs: list[Doc], exhibits: list[Exhibit], repo: Repo,
               *, prepare_language: bool = False) -> tuple[str, Renderer]:
    renderer = Renderer(spec_dir, docs, exhibits, repo)
    language = renderer.language = Language(spec_dir, prepare_language)
    articles = []
    outlines = []
    for doc in docs:
        article, outline = renderer.render_doc(doc)
        articles.append(article)
        outlines.append(outline)

    primary = main_doc(docs)
    built_at = dt.datetime.now().astimezone().replace(microsecond=0)
    language.collect(docs, articles + outlines, renderer.index.defs)
    nav_docs = []
    task_items = []
    for doc in docs:
        button = (
            f'<li><a class="doclink" href="#{doc.id}" data-doc="{doc.id}">{esc(doc.label)}</a></li>'
        )
        (task_items if doc.file.startswith("task_") else nav_docs).append(button)
    if task_items:
        nav_docs.append(
            f'<li class="group"><details><summary>Task files <span class="n">{len(task_items)}</span></summary>'
            f'<ul>{"".join(task_items)}</ul></details></li>'
        )
    docs_html = f'<ul class="docs">{"".join(nav_docs)}</ul>'
    built_rows = [f"<dt>{esc(doc.file)}</dt><dd>{esc(doc.sha[:7])}</dd>" for doc in docs]
    for root in repo.roots:
        head = git_head(root)
        if head:
            built_rows.append(f"<dt>{esc(root.name)} (repo)</dt><dd>{esc(head[:7])}</dd>")
    built_html = "".join(built_rows)

    report = []
    for kind, entries in renderer.lint.items():
        if entries:
            listed = "".join(f"<li>{esc(entry)}</li>" for entry in sorted(entries)[:60])
            more = f"<li>… {len(entries) - 60} more</li>" if len(entries) > 60 else ""
            report.append(f"<h3><span>{esc(kind.capitalize())}</span> · {len(entries)}</h3><ul>{listed}{more}</ul>")
    exhibit_problems = [
        f"<li>{esc(exhibit.id)} ({esc(exhibit.status)}): {esc('; '.join(exhibit.problems))}</li>"
        for exhibit in exhibits if exhibit.problems
    ]
    if exhibit_problems:
        report.append(f"<h3><span>Illustrations</span> · {len(exhibit_problems)}</h3><ul>{''.join(exhibit_problems)}</ul>")
    notes = sum(len(v) for v in renderer.lint.values()) + len(exhibit_problems)
    report_html = (
        f'<details><summary><span>Build report</span> · {notes}</summary>{"".join(report)}</details>'
        if report else '<p>Build report: no unresolved links, paths or refs.</p>'
    )

    manifest = {
        "version": MANIFEST_VERSION,
        "languageHash": language.fingerprint,
        "untranslated": len(language.missing),
        "spec": spec_dir.name,
        "specDir": spec_dir.resolve().as_posix(),
        "viewKey": "render-view:" + short_hash(spec_dir.resolve().as_posix()),
        "builtAt": built_at.isoformat(),
        "git": git_head(spec_dir),
        "mainDoc": primary.id,
        "docs": [{"id": doc.id, "file": doc.file, "sha": doc.sha, "title": doc.title} for doc in docs],
        "exhibits": [
            {"id": exhibit.id, "doc": exhibit.doc.file if exhibit.doc else None, "anchor": exhibit.anchor,
             "status": exhibit.status, "stamp": exhibit.data.get("stamp"),
             "hash": short_hash(json.dumps(exhibit.data, sort_keys=True))}
            for exhibit in exhibits
        ],
        "defs": renderer.index.defs,
        "tours": tour_fingerprints(docs),
    }
    manifest_json = json.dumps(manifest, ensure_ascii=False).replace("<", r"\u003c")
    selector = note = locale_css = catalog = ""
    if language.enabled:
        selector = ('<select id="view-language" aria-label="Language">'
                    '<option lang="en-US" value="en-US">EN-US</option>'
                    '<option lang="pt-BR" value="pt-BR">PT-BR</option></select>')
        if language.note:
            note = f'<p class="translation-note" lang="pt-BR">{esc(language.note)}</p>'
        locale_css = f'<style>{read_asset("language.css")}</style>'
        payload = json.dumps({"words": language.words, "attributes": LOCALIZED_ATTRS},
                             ensure_ascii=False, separators=(",", ":")).replace("<", r"\u003c")
        catalog = f'<script type="application/json" id="view-translations">{payload}</script>'
    title = f"{spec_dir.name} · {primary.label} view"
    built_text = built_at.strftime("%Y-%m-%d %H:%M")
    document_unit = "document" if len(docs) == 1 else "documents"
    git_text = f" · <span>vault at</span> {esc(manifest['git'])}" if manifest["git"] else ""
    page = f"""<!doctype html>
<html lang="en-US">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="generator" content="ai-kit render-view">
<title>{esc(title)}</title>
<script>try{{var t=localStorage.getItem('rv-theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}}catch(e){{}}</script>
<style>{read_asset("fonts.css")}</style>
<style>{read_asset("view.css")}</style>
<style>{read_asset("explore.css")}</style>
{locale_css}
</head>
<body data-mode="explore">
<header class="topbar">
  <div class="spec"><b translate="no">{esc(spec_dir.name)}</b><span class="muted">{len(docs)} <span>{document_unit}</span></span></div>
  <nav class="seg modes" aria-label="View mode">
    <button type="button" data-mode="explore" aria-pressed="true">Explore</button>
    <button type="button" data-mode="read" aria-pressed="false">Read</button>
    <button type="button" data-mode="review" aria-pressed="false">Review</button>
  </nav>
  <details class="menu"><summary class="btn">Contents</summary>
    <div class="menu-body">
      {docs_html}
      <div class="nav-title">On this page</div>
      {"".join(outlines)}
      <button type="button" class="tool" data-action="collapse-all">Collapse all</button>
    </div>
  </details>
  {selector}
  <fieldset class="theme" aria-label="Theme">
    <label><input type="radio" name="theme" value="system" checked><span>System</span></label>
    <label><input type="radio" name="theme" value="light"><span>Light</span></label>
    <label><input type="radio" name="theme" value="dark"><span>Dark</span></label>
  </fieldset>
  <button type="button" class="btn primary" data-action="respond">Respond <span class="count" data-count>0</span></button>
</header>
<div class="layout">
  <nav class="side" aria-label="Documents">
    <div class="nav-title">Documents</div>
    {docs_html}
  </nav>
  <main id="main">
    <nav class="review-list" aria-label="Review queue" hidden></nav>
    {"".join(articles)}
    <footer class="doc-foot">
      <p>Generated from <code>{esc(spec_dir.name)}/</code> <span>on</span> {esc(built_text)} · {len(docs)} <span>{document_unit}</span>{git_text}. <span>Edit the Markdown and rebuild to update this page.</span></p>
      {note}
      {report_html}
    </footer>
  </main>
  <nav class="rail" aria-label="On this page">
    <div class="nav-title">On this page</div>
    {"".join(outlines)}
    <button type="button" class="tool" data-action="collapse-all">Collapse all</button>
  </nav>
  <aside class="respond-panel" id="respond" aria-label="Respond">
    <div class="respond-head"><h2>Respond</h2><button type="button" class="tool" data-action="close-respond" aria-label="Close"><svg class="icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button></div>
    <p class="respond-progress" data-progress></p>
    <div class="respond-actions"><button type="button" class="btn" data-action="next-open" hidden>Next unanswered</button><button type="button" class="btn" data-action="copy">Copy response</button></div>
    <p class="respond-status" role="status"></p>
    <pre class="live" data-live></pre>
    <button type="button" class="tool" data-action="clear-answers">Clear my answers</button>
    <div class="confirm" data-confirm hidden><span>Clear every answer and comment?</span><button type="button" class="btn" data-action="cancel-clear">Cancel</button><button type="button" class="btn" data-action="confirm-clear">Clear</button></div>
    <h3>Built from</h3>
    <dl class="built">{built_html}</dl>
  </aside>
</div>
<div class="popover" id="popover" role="tooltip" hidden></div>
<dialog class="stage" aria-label="Expanded illustration"><button class="btn" type="button" data-close>Close</button></dialog>
<script type="application/json" id="view-manifest">{manifest_json}</script>
{catalog}
<script>{read_asset("language.js")}</script>
<script>{read_asset("explore.js")}</script>
<script>{read_asset("view.js")}</script>
</body>
</html>
"""
    return page, renderer


# ---------------------------------------------------------------- commands


def repo_for(spec_dir: Path, docs: list[Doc], repo_args: list[str] | None, *, persist: bool) -> Repo:
    config = load_config(spec_dir)
    if repo_args:
        roots = [str(Path(root).expanduser().resolve()) for root in repo_args]
        if persist and roots != config.get("repo"):
            config["repo"] = roots
            save_config(spec_dir, config)
    else:
        roots = config.get("repo") or []
    missing = [root for root in roots if not Path(root).is_dir()]
    if missing:
        print(f"warning: repo roots not found: {', '.join(missing)}", file=sys.stderr)
    paths = [Path(root) for root in roots]
    aliases = collect_aliases(docs)
    # A tour's change set names its repositories, so they need no --repo.
    rows = [row for doc in docs if doc.tour for row in doc.tour.rows]
    seen: dict[str, str] = {}
    for row in rows:
        load_change(row, seen)
        if row.path.is_dir() and all(os.path.normcase(str(row.path)) != os.path.normcase(str(path)) for path in paths):
            paths.append(row.path)
        if row.prefix:
            aliases.append((row.prefix, row.path.as_posix().rstrip("/") + "/"))
    repo = Repo(paths, aliases)
    repo.change_rows = [row for row in rows if row.top]
    return repo


def load_view(target: str, repo_args: list[str] | None = None, *, persist: bool = False,
              stamp_new: bool = False) -> tuple[Path, list[Doc], Repo, list[Exhibit]]:
    spec_dir, focus = resolve_target(target)
    docs = discover_docs(spec_dir, focus)
    repo = repo_for(spec_dir, docs, repo_args, persist=persist)
    exhibits = load_exhibits(spec_dir, docs)
    by_file = {doc.file: doc for doc in docs}
    for exhibit in exhibits:
        if exhibit.kind != "journey":
            evaluate_exhibit(exhibit, repo, by_file, stamp_new=stamp_new)
    for plan in exhibits:
        if plan.kind == "journey" and plan.status not in {"invalid", "orphan", "stale"}:
            if problem := journey_problem(plan, exhibits, by_file):
                plan.status = "invalid"
                plan.problems.append(problem)
            else:
                evaluate_exhibit(plan, repo, by_file, stamp_new=stamp_new)
    return spec_dir, docs, repo, exhibits


def describe_exhibits(exhibits: list[Exhibit]) -> None:
    print(f"\nExhibits ({VIEW_DIR}/exhibits):")
    if not exhibits:
        print("  none")
    for exhibit in exhibits:
        file = exhibit.doc.file if exhibit.doc else exhibit.data.get("doc")
        location = f"{file} item {exhibit.item}" if exhibit.item else f"{file}#{exhibit.anchor}"
        problems = f"  ({'; '.join(exhibit.problems)})" if exhibit.problems else ""
        print(f"  {exhibit.id:<28} {exhibit.kind:<9} {location:<44} {exhibit.status}{problems}")
        if exhibit.kind == "journey" and exhibit.status not in {"invalid", "orphan"}:
            for i, chapter in enumerate(exhibit.data["data"]["chapters"], 1):
                print(f"    {i:02}  {chapter.get('show', 'text'):<24} {chapter['question']}")


def describe_round(doc: Doc) -> None:
    current = doc.round
    assert current is not None
    counts: dict[str, int] = {}
    for item in current.items:
        counts[item.status] = counts.get(item.status, 0) + 1
    summary = ", ".join(f"{count} {status}" for status, count in sorted(counts.items()))
    print(f"\nRound {current.number} ({current.date}) of {doc.file}: {len(current.items)} items ({summary}), "
          f"{len(current.premises)} premises  (id, kind, status, hash, text; exhibits attach with \"item\")")
    for item in current.premises + current.items:
        text = f"{plain(item.title)}: {item.text}" if item.title else item.text
        print(f"  {item.ident:<7} {item.kind:<8} {item.status:<9} {item.hash}  {shorten(text, 90)}")


def describe_tour(doc: Doc, show_files: bool) -> None:
    tour = doc.tour
    assert tour is not None
    print(f"\nTour {doc.file}: {len(tour.steps)} steps  (exhibits anchor to a step heading)")
    for ident, anchor, title in tour.steps:
        print(f"  {ident:<4} {anchor:<56} {shorten(title, 60)}")
    for row in tour.rows:
        if row.problem or row.top is None:
            print(f"\n  {row.name}: {row.problem}")
            continue
        head = WORKING_TREE if row.working else row.head
        print(f"\n  {row.name} {row.top.as_posix()}  {row.base} → {head}, merge base {row.merge_base[:9]}: "
              f"{len(row.files)} files, +{sum(f.added for f in row.files)} −{sum(f.deleted for f in row.files)}")
        folders: dict[str, list[int]] = {}
        for changed in row.files:
            stats = folders.setdefault(changed.path.rpartition("/")[0] or ".", [0, 0, 0])
            stats[0] += 1
            stats[1] += changed.added
            stats[2] += changed.deleted
        for folder, (count, added, deleted) in sorted(folders.items()):
            print(f"    {folder + '/':<70} {count:>4} files  +{added} −{deleted}")
            if show_files:
                for changed in row.files:
                    if (changed.path.rpartition("/")[0] or ".") == folder:
                        print(f"      {changed.status:<4} {changed.path.rpartition('/')[2]:<60} +{changed.added} −{changed.deleted}")


def tour_fingerprints(docs: list[Doc]) -> dict[str, dict[str, str]]:
    return {
        doc.file: {row.name: row.fingerprint for row in doc.tour.rows if row.fingerprint}
        for doc in docs if doc.tour
    }


def command_plan(args: argparse.Namespace) -> int:
    spec_dir, docs, repo, exhibits = load_view(args.spec)
    primary = main_doc(docs)
    print(f"Spec: {spec_dir.as_posix()}  (main doc: {primary.file})")
    print("Repo roots: " + (", ".join(root.as_posix() for root in repo.roots) or "none (code and diff exhibits need build --repo)"))
    print("Docs:")
    for doc in docs:
        print(f"  {doc.file:<22} sha {doc.sha}  {doc.text.count(chr(10)) + 1:>5} lines  {len(doc.headings):>3} headings")
    for doc in docs if args.all else [primary]:
        print(f"\nSections of {doc.file}  (anchor, hash, lines; * marks a text diagram)")
        lines = doc.text.split("\n")
        for heading in doc.headings:
            if heading.level < 2 or heading.level > 4:
                continue
            body = "\n".join(lines[heading.line:heading.end])
            has_diagram = bool(re.search(r"```(?:text)?\s*\n[^`]*?(?:├|└|─►|─>|-->|→)", body))
            indent = "  " * (heading.level - 2)
            marker = " *" if has_diagram else ""
            print(f"  {indent}{heading.anchor:<{56 - len(indent)}} {heading.hash}  {heading.end - heading.line:>4}{marker}")
    for doc in sorted((doc for doc in docs if doc.round), key=lambda doc: doc is not primary):
        describe_round(doc)
    for doc in sorted((doc for doc in docs if doc.tour), key=lambda doc: doc is not primary):
        describe_tour(doc, args.all)
    describe_exhibits(exhibits)
    if (spec_dir / CATALOG).is_file():
        _, renderer = build_page(spec_dir, docs, exhibits, repo)
        renderer.language.report()
    return EXIT_OK


def command_translations(args: argparse.Namespace) -> int:
    spec_dir, docs, repo, exhibits = load_view(args.spec, args.repo, persist=True)
    ensure_view_dir(spec_dir)
    _, renderer = build_page(spec_dir, docs, exhibits, repo, prepare_language=True)
    language = renderer.language
    additions = language.missing.keys() - language.local.keys()
    if additions or not language.path.exists():
        language.path.parent.mkdir(exist_ok=True)
        data = language.missing | language.local
        language.path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{language.path.as_posix()}: {len(additions)} new, {len(language.missing)} to translate.")
    return EXIT_OK


def command_build(args: argparse.Namespace) -> int:
    spec_dir, docs, repo, exhibits = load_view(args.spec, args.repo, persist=True, stamp_new=True)
    view_dir = ensure_view_dir(spec_dir)
    page, renderer = build_page(spec_dir, docs, exhibits, repo)
    out = Path(args.out).expanduser().resolve() if args.out else view_dir / "view.html"
    out.write_text(page, encoding="utf-8")
    statuses: dict[str, int] = {}
    for exhibit in exhibits:
        statuses[exhibit.status] = statuses.get(exhibit.status, 0) + 1
    print(f"Wrote {out.as_posix()} ({len(page.encode('utf-8')) // 1024} KB, {len(docs)} docs, {len(renderer.index.defs)} linked IDs)")
    print("Exhibits: " + (", ".join(f"{count} {status}" for status, count in sorted(statuses.items())) or "none"))
    guided = ", ".join(f"{file} ({count})" for file, count in renderer.guided.items())
    print(f"Explore: {len(renderer.guided)}/{len(docs)} guided documents" + (f" - chapters by file: {guided}" if guided else ""))
    for doc in docs:
        if doc.file not in renderer.guided and (doc is main_doc(docs) or any(
                e.kind == "journey" and e.doc is doc for e in exhibits)):
            print(f"  {doc.file}: section layout (no usable journey)")
    renderer.language.report()
    for exhibit in exhibits:
        if exhibit.problems:
            print(f"  {exhibit.id}: {exhibit.status}: {'; '.join(exhibit.problems)}")
    for kind, entries in renderer.lint.items():
        if entries:
            print(f"{kind.capitalize()}: {len(entries)}")
            for entry in sorted(entries)[:args.max_report]:
                print(f"  {entry}")
            if len(entries) > args.max_report:
                print(f"  ... {len(entries) - args.max_report} more (see the build report in the page)")
    if not repo.roots:
        print("Note: no --repo given, so code paths are not linked and code/diff exhibits cannot be drawn.")
    return EXIT_OK


def read_manifest(view: Path) -> dict[str, Any]:
    if not view.is_file():
        raise ViewError(f"no view at {view}; run build first")
    text = view.read_text(encoding="utf-8")
    match = re.search(r'<script type="application/json" id="view-manifest">(.*?)</script>', text, re.S)
    if not match:
        raise ViewError(f"{view}: no view manifest found")
    return json.loads(match.group(1).replace("<\\/", "</"))


def command_check(args: argparse.Namespace) -> int:
    spec_dir, docs, repo, exhibits = load_view(args.spec)
    view = Path(args.out).expanduser().resolve() if args.out else spec_dir / VIEW_DIR / "view.html"
    manifest = read_manifest(view)
    built = {entry["file"]: entry["sha"] for entry in manifest.get("docs", [])}
    current = {doc.file: doc.sha for doc in docs}
    changed = sorted(file for file in current if file in built and built[file] != current[file])
    added = sorted(set(current) - set(built))
    removed = sorted(set(built) - set(current))
    failed_plans = {entry["id"] for entry in manifest.get("exhibits", []) if entry.get("status") == "invalid"}
    for exhibit in exhibits:
        if exhibit.kind == "journey" and exhibit.status == "fresh" and exhibit.id in failed_plans:
            exhibit.status = "invalid"
            exhibit.problems.append("journey unavailable at last build")
    stale = [exhibit for exhibit in exhibits if exhibit.status in {"stale", "orphan", "invalid", "unstamped"}]
    built_tours = manifest.get("tours") or {}
    code_changed = [
        f"{file} {name}" for file, rows in tour_fingerprints(docs).items()
        for name, fingerprint in rows.items() if (built_tours.get(file) or {}).get(name) != fingerprint
    ]
    print(f"View built {manifest.get('builtAt')} for {spec_dir.as_posix()}")
    for label, files in (("changed", changed), ("new", added), ("removed", removed)):
        if files:
            print(f"Docs {label} since the build: {', '.join(files)}")
    for entry in code_changed:
        print(f"Code changed since the build (tour {entry}): re-read the steps that cite it")
    for exhibit in stale:
        print(f"Exhibit {exhibit.id}: {exhibit.status}" + (f" ({'; '.join(exhibit.problems)})" if exhibit.problems else ""))
    rebuilt = manifest.get("version") != MANIFEST_VERSION
    changed_language = manifest.get("languageHash", "") != Language(spec_dir).fingerprint
    if changed_language:
        print("Translations changed since the build.")
    incomplete = manifest.get("untranslated", 0)
    if incomplete:
        print(f"pt-BR: {incomplete} untranslated strings in the built view.")
    if rebuilt:
        print("View format changed since the build.")
    built_exhibits = {entry["id"]: entry.get("hash") for entry in manifest.get("exhibits", [])}
    exhibit_changes = built_exhibits != {e.id: short_hash(json.dumps(e.data, sort_keys=True)) for e in exhibits}
    if exhibit_changes:
        print("Exhibit files changed since the build.")
    if changed or added or removed or stale or code_changed or rebuilt or exhibit_changes or changed_language or incomplete:
        print("Stale: rebuild (and redraw the exhibits listed above).")
        return EXIT_STALE
    print("Fresh: the view matches its sources.")
    return EXIT_OK


def parser() -> argparse.ArgumentParser:
    root = argparse.ArgumentParser(description="Build a generated HTML view of a spec folder.")
    commands = root.add_subparsers(dest="command", required=True)

    plan = commands.add_parser("plan", help="List docs, section anchors and hashes, and exhibit status.")
    plan.add_argument("spec", help="spec folder (specs/<slug>), or a doc in it to open first")
    plan.add_argument("--all", action="store_true", help="list sections of every doc, not only the main doc")
    plan.set_defaults(handler=command_plan)

    translations = commands.add_parser("translations", help="Prepare or extend the local pt-BR catalog.")
    translations.add_argument("spec", help="spec folder (or a doc in it)")
    translations.add_argument("--repo", action="append", help="code root, as for build")
    translations.set_defaults(handler=command_translations)

    build = commands.add_parser("build", help="Stamp new exhibits and write .views/view.html.")
    build.add_argument("spec", help="spec folder (specs/<slug>), or a doc in it to open first")
    build.add_argument("--repo", action="append", help="code root for code links, excerpts and diffs (repeatable; remembered)")
    build.add_argument("--out", help="output file (default: SPEC/.views/view.html)")
    build.add_argument("--max-report", type=int, default=15, help="report lines per lint kind (default 15)")
    build.set_defaults(handler=command_build)

    check = commands.add_parser("check", help="Exit 1 when the view or an exhibit is stale.")
    check.add_argument("spec", help="spec folder (specs/<slug>), or a doc in it")
    check.add_argument("--out", help="view file to check (default: SPEC/.views/view.html)")
    check.set_defaults(handler=command_check)
    return root


def main(argv: list[str] | None = None) -> int:
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(errors="replace")
    args = parser().parse_args(argv)
    try:
        return args.handler(args)
    except ViewError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return EXIT_USAGE


if __name__ == "__main__":
    sys.exit(main())
