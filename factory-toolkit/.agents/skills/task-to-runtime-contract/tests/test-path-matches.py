#!/usr/bin/env python3
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "scripts"))
from _runtime_contract import path_allowed, path_matches

route = "src/app/api/runs/[id]/[passo]/route.ts"
assert path_matches(route, route)
assert path_matches("./" + route, route)
assert path_matches(route, "src/app/api/runs/[id]")
assert path_matches(route, "src/app/api/runs/[id]/*/route.ts")
assert path_matches("app/[...slug]/page.tsx", "app/[...slug]/page.tsx")
# brackets never widen the scope to another path
for other in ("src/app/api/runs/i/p/route.ts", "src/app/api/runs/d/[passo]/route.ts"):
    assert not path_matches(other, route), other
    assert not path_matches(other, "src/app/api/runs/[id]/[passo]/*"), other
assert not path_matches("src/i/x.ts", "src/[id]/*.ts")
assert not path_allowed(route, [route], ["src/app/api/runs/[id]"])
