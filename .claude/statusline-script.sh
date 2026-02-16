#!/bin/bash

# Read JSON input from stdin
input=$(cat)

# Extract information from JSON
cwd=$(echo "$input" | jq -r '.workspace.current_dir // empty')
model_name=$(echo "$input" | jq -r '.model.display_name // empty')
context_remaining=$(echo "$input" | jq -r '.context_window.remaining_percentage // empty')
session_name=$(echo "$input" | jq -r '.session_name // empty')
output_style=$(echo "$input" | jq -r '.output_style.name // empty')

# Get git branch
git_branch=""
if [ -d ".git" ] || git rev-parse --git-dir > /dev/null 2>&1; then
  git_branch=$(git -c core.fileMode=false symbolic-ref --short HEAD 2>/dev/null || git rev-parse --short HEAD 2>/dev/null)
fi

# Build status line parts
parts=()

# Current directory (basename only for brevity)
if [ -n "$cwd" ]; then
  dir_name=$(basename "$cwd")
  parts+=("$(printf '\033[36m%s\033[0m' "$dir_name")")
fi

# Git branch
if [ -n "$git_branch" ]; then
  parts+=("$(printf '\033[32m⎇ %s\033[0m' "$git_branch")")
fi

# Model name
if [ -n "$model_name" ]; then
  parts+=("$(printf '\033[35m%s\033[0m' "$model_name")")
fi

# Context remaining
if [ -n "$context_remaining" ]; then
  if (( $(echo "$context_remaining >= 50" | bc -l 2>/dev/null || echo 0) )); then
    color='\033[32m'  # Green
  elif (( $(echo "$context_remaining >= 20" | bc -l 2>/dev/null || echo 0) )); then
    color='\033[33m'  # Yellow
  else
    color='\033[31m'  # Red
  fi
  parts+=("$(printf "${color}ctx: %.0f%%\033[0m" "$context_remaining")")
fi

# Output style (if not default)
if [ -n "$output_style" ] && [ "$output_style" != "default" ]; then
  parts+=("$(printf '\033[34m[%s]\033[0m' "$output_style")")
fi

# Session name (if set)
if [ -n "$session_name" ]; then
  parts+=("$(printf '\033[37m(%s)\033[0m' "$session_name")")
fi

# Join all parts with separator
if [ ${#parts[@]} -gt 0 ]; then
  printf '%s' "${parts[0]}"
  for ((i=1; i<${#parts[@]}; i++)); do
    printf ' | %s' "${parts[i]}"
  done
fi
