#!/usr/bin/env bash
set -euo pipefail

project=$(cd -- "$(dirname -- "$0")" && pwd -P)
upstream="$project/.upstream"
skills="$project/.agents/skills"
archives="${1:-$upstream}"
bmad_commit=e435a22574fe55722841086e5566420178b98df3
penpot_commit=fe4f99e51c7149512d50cd75f0d55204c2458664

export PATH="$upstream/bin:$PATH"
command -v uv >/dev/null || { echo '请先安装 uv。' >&2; exit 1; }
node -e 'if (Number(process.versions.node.split(".")[0]) < 22) process.exit(1)' || { echo '需要 Node.js 22 或更新版本。' >&2; exit 1; }
mkdir -p "$upstream" "$skills"

unpack() {
  local name=$1 url=$2 expected=$3 archive actual staging
  archive="$archives/$name.tar.gz"
  if [[ -e "$upstream/$name" || -L "$upstream/$name" ]]; then
    if [[ ! -L "$upstream/$name" && -f "$upstream/$name/.source-sha256" && "$(cat "$upstream/$name/.source-sha256")" == "$expected" ]]; then
      return
    fi
    echo "$upstream/$name 已存在且与固定来源不匹配，请移到备份位置后重试。" >&2
    exit 1
  fi
  if [[ ! -f "$archive" && "$archives" == "$upstream" ]]; then
    curl --fail --silent --show-error --location "$url" --output "$archive.part"
    mv "$archive.part" "$archive"
  fi
  actual=$(shasum -a 256 "$archive")
  if [[ "${actual%% *}" != "$expected" ]]; then
    echo "$name 源码归档校验失败。" >&2
    exit 1
  fi
  staging=$(mktemp -d "$upstream/.unpack-$name.XXXXXX")
  if ! tar -xzf "$archive" --strip-components 1 -C "$staging"; then
    echo "$name 解包失败。" >&2
    exit 1
  fi
  printf '%s\n' "$expected" > "$staging/.source-sha256"
  mv "$staging" "$upstream/$name"
}

link_skills() {
  local source destination target
  for source in "$upstream/$1"/*; do
    [[ -f "$source/SKILL.md" ]] || continue
    destination="$skills/$(basename "$source")"
    target="../../.upstream/$1/$(basename "$source")"
    if [[ -L "$destination" && "$(readlink "$destination")" == "$target" ]]; then continue; fi
    if [[ -e "$destination" || -L "$destination" ]]; then
      echo "项目技能路径已被占用：$destination" >&2
      exit 1
    fi
    node -e 'require("node:fs").symlinkSync(process.argv[1], process.argv[2], "dir")' "$target" "$destination"
  done
}

unpack bmad "https://codeload.github.com/bmad-code-org/BMAD-METHOD/tar.gz/$bmad_commit" \
  4321fffeeeb640379d276a5821664f3de44b32f13240fb9a8944cfad0811ec70
unpack penpot-ai-kit "https://codeload.github.com/penpot/penpot-ai-kit/tar.gz/$penpot_commit" \
  cfbb3218e4d44881037fdf1f25a54728cb6b66263d2930ad7993019f92e981a7

link_skills bmad/skills/core-tools
link_skills bmad/skills/method

penpot_project="$upstream/penpot-project"
mkdir -p "$penpot_project"
node "$upstream/penpot-ai-kit/scripts/install/install-behavior.mjs" --client codex \
  --scope project --target-dir "$penpot_project" --kit-path "$upstream/penpot-ai-kit" \
  > "$upstream/penpot-install.json"
link_skills penpot-project/.agents/skills

uv run --no-cache "$skills/bmad/scripts/setup.py" --project-root "$project" \
  --skill "$skills/bmad" --root "$skills" > "$upstream/bmad-setup.json"
node --input-type=module - "$upstream/bmad-setup.json" <<'JS'
import { readFileSync } from 'node:fs';
const state = JSON.parse(readFileSync(process.argv[2], 'utf8'));
if (!state.current || state.unmet_requirements.length || state.missing_module_records.length || state.problems.length) {
  console.error('BMAD 尚有待处理的安装项，详见 .upstream/bmad-setup.json。');
  process.exitCode = 1;
}
JS
echo 'BMAD 和 Penpot AI Kit 项目依赖已就绪。'
