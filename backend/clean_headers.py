#!/usr/bin/env python3
"""
Remove ASCII art headers from TypeScript files
"""
import re
import glob

def clean_file(filepath):
    with open(filepath, 'r', encoding='utf-8') as f:
        content = f.read()

    # Remove the ASCII art header (starts with /%%% and ends before /** or import)
    # Pattern: match from /%%% until we hit /** or import statement
    pattern = r'^/%%%%%%%%.*?(?=\/\*\*|import\s|export\s|interface\s|type\s|class\s|const\s|let\s|var\s|function\s)'
    cleaned = re.sub(pattern, '', content, flags=re.DOTALL | re.MULTILINE)

    # Remove the footer (starts with | at end and ends with %%%%%%%%/)
    pattern2 = r'\n\|.*?%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%/$'
    cleaned = re.sub(pattern2, '', cleaned, flags=re.DOTALL | re.MULTILINE)

    # Write back
    with open(filepath, 'w', encoding='utf-8') as f:
        f.write(cleaned.strip() + '\n')

    print(f"Cleaned: {filepath}")

# Find all TypeScript files
files = glob.glob('src/**/*.ts', recursive=True)

for file in files:
    try:
        clean_file(file)
    except Exception as e:
        print(f"Error cleaning {file}: {e}")

print(f"\nCleaned {len(files)} files")
