#!/usr/bin/env bash
# Release igual no Gitea e no GitHub (.github/workflows/release.yml):
#   1. VERSIONAR=true e changeset pendente: versiona (CHANGELOG + package.json),
#      cria as tags @argos/<pacote>@<versão> e dá push. Só um dos servidores
#      versiona (variável RELEASE_VERSIONAR), senão os históricos divergem
#   2. Cria a release de cada tag @argos/* que ainda não tem (idempotente)
#
# Precisa: rodar num clone com push autenticado e TOKEN com permissão de escrita
set -euo pipefail

if [ "${VERSIONAR:-}" = "true" ] && ls .changeset/*.md >/dev/null 2>&1; then
  command -v pnpm >/dev/null || npm install --global pnpm@11.11.0
  # sem scripts de instalação: só o @changesets/cli é usado aqui
  pnpm install --frozen-lockfile --ignore-scripts

  git config user.name "argos-release"
  git config user.email "release@argos.invalid"

  pnpm changeset version
  git add -A
  # os deploys ignoram commits com esta mensagem (só muda versão e CHANGELOG)
  git commit --quiet -m "chore: version packages"
  pnpm changeset tag
  git push --quiet origin HEAD:main --tags
fi

# Gitea expõe a api em /api/v1 com o mesmo formato do GitHub para releases
export API_URL="${GITHUB_API_URL:-$GITHUB_SERVER_URL/api/v1}/repos/$GITHUB_REPOSITORY/releases"

python3 - $(git tag --list '@argos/*') <<'PY'
import json, os, re, sys, urllib.error, urllib.request

cabecalhos = {
    "Authorization": "token " + os.environ["TOKEN"],
    "Accept": "application/json",
    "Content-Type": "application/json",
}

def pedir(metodo, url, corpo=None):
    dados = json.dumps(corpo).encode() if corpo is not None else None
    pedido = urllib.request.Request(url, data=dados, headers=cabecalhos, method=metodo)
    with urllib.request.urlopen(pedido) as resposta:
        return json.load(resposta)

# ponytail: só a primeira página (50 no Gitea); paginar quando passar disso
existentes = {r["tag_name"] for r in pedir("GET", os.environ["API_URL"] + "?per_page=100&limit=50")}

for tag in sys.argv[1:]:
    achou = re.fullmatch(r"@argos/(\w+)@(.+)", tag)
    if not achou or tag in existentes:
        continue
    pacote, versao = achou.groups()

    corpo = ""
    if os.path.exists(f"{pacote}/CHANGELOG.md"):
        changelog = open(f"{pacote}/CHANGELOG.md", encoding="utf-8").read()
        secao = re.search(rf"^## {re.escape(versao)}\n(.*?)(?=^## |\Z)", changelog, re.S | re.M)
        corpo = secao.group(1).strip() if secao else ""
        # @argos/api vira menção à organização "argos" no GitHub; em código não vira
        corpo = re.sub(r"(?<![\w`])(@[\w-]+(?:/[\w.@-]*[\w])?)", r"`\1`", corpo)

    try:
        pedir("POST", os.environ["API_URL"], {"tag_name": tag, "name": tag, "body": corpo})
        print("release criada:", tag)
    except urllib.error.HTTPError as erro:
        # outra execução criou ao mesmo tempo (push da tag dispara de novo)
        if erro.code in (409, 422):
            print("release já existe:", tag)
        else:
            raise
PY
