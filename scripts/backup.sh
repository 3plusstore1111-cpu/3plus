#!/usr/bin/env bash
# 3PLUS — غلاف تشغيل النسخ الاحتياطي الأسبوعي
# يحمّل متغيرات البيئة من ملف .env إن وجد، ثم يشغّل weekly-backup.mjs
# الاستخدام: bash scripts/backup.sh
# (أو: npm run backup)

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

# تحميل .env إن وجد (بدون الكتابة فوق متغيرات البيئة الموجودة)
if [ -f "$PROJECT_DIR/.env" ]; then
  set -a
  # shellcheck disable=SC1091
  source "$PROJECT_DIR/.env"
  set +a
fi

exec node "$SCRIPT_DIR/weekly-backup.mjs" "$@"
