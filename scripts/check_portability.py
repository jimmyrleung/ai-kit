import ast
import hashlib
import json
import os
import re
import sys
from pathlib import Path

NAME_PATTERN = re.compile(r"^(?!.*--)[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$")
LINK_PATTERN = re.compile(r"\[[^\]]*\]\(([^)]+)\)")
REFERENCE_PATTERN = re.compile(r"`((?:\./)?references?/[^\s`]+\.md)`")


def parse_scalar(value):
    value = value.strip()
    if value.startswith('"'):
        return json.loads(value)
    if value.startswith("'"):
        return ast.literal_eval(value)
    return value


def is_linked_directory(path):
    is_junction = getattr(path, "is_junction", lambda: False)
    return path.is_symlink() or is_junction()


def check_portability(root):
    skills_root = root / "skills"
    errors = []

    skill_dirs = sorted(
        p for p in skills_root.iterdir()
        if p.is_dir() and not is_linked_directory(p)
    )
    live_names = {p.name for p in skill_dirs}

    for skill_dir in skill_dirs:
        skill_file = skill_dir / "SKILL.md"
        if not skill_file.is_file():
            errors.append(f"{skill_dir}: missing SKILL.md")
            continue

        text = skill_file.read_text(encoding="utf-8")
        if not text.startswith("---\n") or "\n---\n" not in text[4:]:
            errors.append(f"{skill_file}: invalid frontmatter fences")
            continue

        end = text.index("\n---\n", 4)
        fields = {}
        for line in text[4:end].splitlines():
            match = re.match(r"^([A-Za-z0-9_-]+):\s*(.*)$", line)
            if match:
                fields[match.group(1)] = match.group(2)

        try:
            name = parse_scalar(fields["name"])
            description = parse_scalar(fields["description"])
        except (KeyError, ValueError, SyntaxError, json.JSONDecodeError) as exc:
            errors.append(f"{skill_file}: invalid required frontmatter: {exc}")
            continue

        if not isinstance(name, str) or not NAME_PATTERN.fullmatch(name):
            errors.append(f"{skill_file}: invalid skill name {name!r}")
        elif name != skill_dir.name:
            errors.append(
                f"{skill_file}: name {name!r} does not match directory {skill_dir.name!r}"
            )

        if not isinstance(description, str) or not 1 <= len(description) <= 1024:
            errors.append(f"{skill_file}: description must contain 1-1024 characters")
        if not text[end + 5:].strip():
            errors.append(f"{skill_file}: instruction body is empty")

        singular_ref = skill_dir / "reference"
        if singular_ref.exists() and any(singular_ref.iterdir()):
            errors.append(f"{skill_dir}: use plural 'references/' instead of singular 'reference/'")

    inventory = (root / "INVENTORY.md").read_text(encoding="utf-8")
    inventory_names = set(
        re.findall(r"^\| `([a-z0-9-]+)` \|", inventory, flags=re.MULTILINE)
    )
    if inventory_names != live_names:
        errors.append(
            "INVENTORY.md skill rows differ from the live directories: "
            f"missing={sorted(live_names - inventory_names)}, "
            f"extra={sorted(inventory_names - live_names)}"
        )

    readme = (root / "README.md").read_text(encoding="utf-8")
    expected_count = len(skill_dirs)
    if f"{expected_count} live skills" not in readme:
        errors.append(f"README.md does not state the live count: {expected_count}")
    if f"contains {expected_count} skills" not in inventory:
        errors.append(f"INVENTORY.md does not state the live count: {expected_count}")

    full_link_files = {root / "README.md", root / "INVENTORY.md"}
    full_link_files.update((root / "adapters").rglob("*.md"))
    markdown_files = list(full_link_files)
    for skill_dir in skill_dirs:
        markdown_files.extend(skill_dir.rglob("*.md"))

    for source in markdown_files:
        text = source.read_text(encoding="utf-8")
        targets = LINK_PATTERN.findall(text)
        if source.name == "SKILL.md":
            targets.extend(REFERENCE_PATTERN.findall(text))
        for raw_target in targets:
            target = raw_target.strip().strip("<>").split("#", 1)[0]
            if not target or re.match(r"^[a-z][a-z0-9+.-]*:", target, re.I):
                continue
            if source not in full_link_files:
                if not target.startswith(("./", "../", "references/", "reference/")):
                    continue
            resolved = Path(os.path.abspath(source.parent / target))
            try:
                resolved.relative_to(root)
            except ValueError:
                errors.append(f"{source}: link escapes repository: {raw_target}")
                continue
            if not resolved.exists():
                errors.append(f"{source}: missing link target: {raw_target}")

    shared_hashes = {}
    for skill_dir in skill_dirs:
        shared_dir = skill_dir / "references" / "shared"
        if not shared_dir.is_dir():
            continue
        for shared_file in sorted(shared_dir.glob("*.md")):
            digest = hashlib.sha256(shared_file.read_bytes()).hexdigest()
            shared_hashes.setdefault(shared_file.name, []).append(
                (str(shared_file.relative_to(root)), digest)
            )
    for filename, entries in sorted(shared_hashes.items()):
        digests = {d for _, d in entries}
        if len(digests) > 1:
            detail = ", ".join(f"{rel} ({d[:10]})" for rel, d in entries)
            errors.append(f"references/shared/{filename} drifted across skills: {detail}")

    return expected_count, len(shared_hashes), errors


def main():
    root = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else Path(__file__).resolve().parents[1]
    expected_count, shared_count, errors = check_portability(root)
    if errors:
        print("\n".join(f"ERROR: {e}" for e in errors), file=sys.stderr)
        raise SystemExit(1)
    print(f"Validated {expected_count} live skills, local Markdown links, and {shared_count} shared reference families.")


if __name__ == "__main__":
    main()
