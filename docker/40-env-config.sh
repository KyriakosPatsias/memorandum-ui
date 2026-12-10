#!/bin/sh
set -eu

OUTPUT_FILE="${ENV_CONFIG_OUTPUT_FILE:-/usr/share/nginx/html/env-config.js}"

json_escape() {
  printf '%s' "$1" | awk '
    {
      gsub(/\\/, "\\\\")
      gsub(/"/, "\\\"")
      gsub(/\r/, "\\r")
      gsub(/\t/, "\\t")
      if (NR > 1) printf "\\n"
      printf "%s", $0
    }
  '
}

write_field() {
  key="$1"
  escaped_val="$(json_escape "$2")"
  printf '  "%s": "%s"' "$key" "$escaped_val"
}

{
  printf 'window.__ENV__ = {\n'
  write_field "VITE_API_URL" "${VITE_API_URL:-}"
  printf ',\n'
  write_field "VITE_COGNITO_AUTHORITY" "${VITE_COGNITO_AUTHORITY:-}"
  printf ',\n'
  write_field "VITE_COGNITO_CLIENT_ID" "${VITE_COGNITO_CLIENT_ID:-}"
  printf ',\n'
  write_field "VITE_COGNITO_REDIRECT_URI" "${VITE_COGNITO_REDIRECT_URI:-}"
  printf ',\n'
  write_field "VITE_GEMINI_API_KEY" "${VITE_GEMINI_API_KEY:-}"
  printf '\n};\n'
} > "$OUTPUT_FILE"
