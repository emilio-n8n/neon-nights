#!/usr/bin/env python3
"""Write the Buildings.ts file with detailed architecture."""
import base64, sys

# Content encoded as base64 to avoid shell quoting issues
b64 = ""
with open(sys.argv[0].replace('write_buildings.py', 'buildings_b64.txt'), 'r') as f:
    b64 = f.read().strip()

content = base64.b64decode(b64).decode('utf-8')
with open(sys.argv[0].replace('write_buildings.py', 'Buildings.ts'), 'w') as f:
    f.write(content)
print("Written successfully")
