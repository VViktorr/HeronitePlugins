"""Mirror the self-contained metadata source for the general extension."""
from pathlib import Path
root = Path(__file__).resolve().parents[1]
source = root / "metadata/gryonlinepl/source.js"
target = root / "extensions/gryonlinepl-description/source.js"
target.write_bytes(source.read_bytes())
