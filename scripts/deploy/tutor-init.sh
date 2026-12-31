#!/bin/sh
# Set up the server's encryption secret once, without putting it in shell history or output.
set -eu
umask 077

file=${1:?usage: tutor-init.sh ENV_FILE}
if [ ! -f "$file" ] || [ -L "$file" ] || [ "${file%.example}" != "$file" ]; then
    printf '%s\n' 'Use a private env file, e.g. a copy of config/.env.example at config/.env.' >&2
    exit 1
fi
if [ -n "${MOG_TUTOR_ENCRYPTION_KEY:-}" ] || {
    grep -E '^[[:space:]]*(export[[:space:]]+)?MOG_TUTOR_ENCRYPTION_KEY[[:space:]]*=' "$file" |
        grep -qvE '^[[:space:]]*MOG_TUTOR_ENCRYPTION_KEY=[[:space:]]*$'
}; then
    printf '%s\n' 'Tutor encryption setting already present. Left unchanged.'
    exit 0
fi

# Only remove an empty setting in the template. Never replace an existing secret.
tmp=$(mktemp "$file.XXXXXX")
trap 'rm -f "$tmp"' EXIT
trap 'exit 1' INT TERM HUP
sed '/^[[:space:]]*MOG_TUTOR_ENCRYPTION_KEY=[[:space:]]*$/d' "$file" > "$tmp"
secret=$(openssl rand -base64 32)
printf '\nMOG_TUTOR_ENCRYPTION_KEY=' >> "$tmp"
printf '%s\n' "$secret" | tr '+/' '-_' >> "$tmp"
mv "$tmp" "$file"
printf '%s\n' 'Tutor encryption initialized. Back up this secret separately from the database.'
