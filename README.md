# mogformulas<img src="frontend/public/icon.svg" alt="" align="right" width="40" height="40">

Тренажер формул з математики й фізики для 7–11 класів. У 39 курсах є 123 інтерактивні уроки, розібрані приклади та 254 запитання для самоперевірки. Повторюйте формули з інтервалами, працюйте над помилками й змагайтеся в онлайн-дуелях.

[Курси, робота над помилками й оновлення](LEARNING.md) · [Тренування та скарбничка](frontend/src/components/games/README.md) · [Сезони, друзі та кімнати](docs/competition.md) · [Підключення ШІ-помічника](api/ASSISTANT.md) · [Перевірка змін](docs/testing.md)

## Архітектура

```
frontend/   React 19 + Vite + Tailwind 4 (PWA). Шрифти, KaTeX і всі ресурси — локальні, без зовнішніх CDN.
  src/features/     курси, довідник, задачі, фізика, вправи, пам’ять, колекції, профілі, хвилина й дуелі
  src/components/   екрани, уроки, класика, ігри, дуелі, прогрес і помічник
  src/context/      PlayerProvider для активного профілю, налаштувань і навчального прогресу
  src/hooks/        навігація, життєвий цикл вправ і підключення до матчу
  src/data/         каталог формул та матеріали курсів
  src/engine/       обчислення, генератори вправ, перевірка, інтервали повторення та правила ігор
  src/services/     HTTP, підключення ШІ, localStorage, IndexedDB та звук
api/        Python 3.14 + FastAPI + SQLAlchemy + Alembic
  src/main.py       створення застосунку та життєвий цикл БД
  src/api/          маршрути /api, WebSocket /ws/team, залежності та окрема локальна програма
  src/core/         налаштування, спільні константи й винятки предметної області
  src/schemas/      контракти запитів, відповідей і подій
  src/services/     правила навчання й матчів, авторизація, рейтинги та провайдери ШІ
  src/crud/         читання та запис даних через SQLAlchemy
  src/models/       моделі PostgreSQL
  src/database/     з’єднання, сесії та міграції Alembic
config/     шаблон змінних оточення
```

[Як додати урок, режим чи маршрут API](docs/architecture.md)

У меню тренувань доступні «Навчання», «Аркада» й «Змагання». На [карті знань](LEARNING.md#майстерність-формул) можна знайти кожну з 616 карток, переглянути помилки, додати асоціацію та перевірити пам’ять за тиждень і за місяць. Класика зберігає попередні завдання й правила нарахування балів. Колекції та оформлення впливають тільки на вигляд.

Навчальний прогрес зберігається окремо для кожного профілю в браузері й після входу синхронізується з акаунтом. [Особисті ключі ШІ](api/ASSISTANT.md) зберігаються зашифрованими в PostgreSQL, окремо від прогресу. Результати дуелей і рейтингової хвилини записує сервер. Друзям, кімнатам і сезонам потрібна міграція `006_competition`. Активні матчі належать одному процесу API.

## Запуск (Docker Compose)

Для нового встановлення потрібні Docker з Compose v2 і (за бажання) [just](https://just.systems).

```bash
git clone https://github.com/CBoYXD/mogformulas.git
cd mogformulas
cp config/.env.example config/.env
just tutor-init # за бажанням, для особистих ключів ШІ. Потрібен OpenSSL
just up        # або: docker compose --env-file config/.env up -d --build
```

**Оновлення наявної інсталяції.** Перед запуском збережіть резервну копію та перенесіть дані
у томи нового проєкту (`mogformulas` або `mogformulas-prod`), включно з копіями та сертифікатами.
Перейменуйте базу й роль PostgreSQL на `mogformulas`, узгодьте пароль із `config/.env`.
Для старих дампів змініть префікс на `mogformulas-`, зберігши дату й час без перезапису файлів.
Для наявного клону змініть адресу
командою `git remote set-url origin https://github.com/CBoYXD/mogformulas.git`.

- застосунок: http://localhost:3000 (Vite проксіює `/api` та `/ws` на API)
- API: http://localhost:4100/api/docs
- Postgres: `127.0.0.1:5433` (користувач, пароль і база: `mogformulas`)

Код `api/` і `frontend/` змонтовано в контейнери, зміни підхоплюються без перезапуску.
`just` без аргументів показує всі команди (логи, міграції, перевірки, консоль бази тощо).

### Продакшн (один сервер)

Схема: Caddy з HTTPS — єдиний сервіс із портами назовні (80 і 443). Він віддає SPA з frontend (nginx), а `/api/*` і `/ws/*` передає API (FastAPI) без проміжних проксі. API працює з Postgres. Контейнер `backup` робить дампи бази за розкладом. Інші сервіси доступні лише всередині Compose-мережі.

**Передумови**

- Сервер з Docker Engine і Docker Compose v2 та [just](https://just.systems).
- DNS: запис домену, що стоїть у `SITE_ADDRESS`, вказує на сервер. Порти 80 і 443 відкриті назовні (80 потрібен для переадресації на HTTPS і видачі сертифіката).
- Файл змінних `config/.env` (він у `.gitignore`) або інший файл, вказаний через `MOGFORMULAS_ENV_FILE`. Файл не потрапляє в репозиторій.

У файлі мають бути такі значення (шаблон — `config/.env.example`):

- `SITE_ADDRESS` — домен у нижньому регістрі, без схеми, порту й шляху.
- `MOG_TUTOR_ENCRYPTION_KEY` — [серверний секрет шифрування особистих ключів](api/ASSISTANT.md). Для генерації є команда `just tutor-init`. Без нього чат недоступний.
- `ALLOWED_ORIGINS` — через кому https-origin сайту; має включати origin, що збігається з `SITE_ADDRESS`. WebSocket відхиляє будь-який інший Origin.
- `POSTGRES_PASSWORD` — згенеруйте командою `openssl rand -hex 32`. Пароль використовують Postgres, міграції, API і резервні копії. Він записується в тому `pgdata` під час першого запуску, тому пізніша зміна значення в файлі не змінює пароль у самій базі.
- `BACKUP_INTERVAL_SECONDS` — необов’язково; за замовчуванням 86400 (раз на добу). Якщо задано, це додатне ціле число секунд; інше значення `just deploy` відхиляє до запуску.

**Запуск**

```bash
just deploy
```

Команда перевіряє значення (`scripts/deploy/preflight.sh`; вона не виводить їх у журнал), збирає образи, виконує міграції, запускає сервіси і чекає до 300 с, поки вони стануть healthy. Якщо щось не піднялося, код повернення ненульовий. Послідовність: `db` (healthy) → `migrate` (один раз, код 0) → `api`, `frontend` → `caddy`. Повторний `just deploy` безпечний: існуючі дані й томи не змінюються.

**Автоматичний деплой після пушу в `main`**

[GitHub Actions](.github/workflows/checks.yml) запускає всі перевірки. Якщо вони пройшли, завдання `deploy` передає серверу SHA коміту, а сервер сам забирає код і збирає образи. Якщо перевірка впала, сайт не змінюється. Якщо від останнього успішного деплою змінилися лише тести, документація чи CI, деплой пропускається ([правила](.github/scripts/needs-deploy.sh)). Запустити деплой попри це: Actions → Application checks → Run workflow на `main`.

- На сервері [`deploy.sh`](scripts/deploy/deploy.sh) перевіряє налаштування, збирає образи, зберігає дамп бази в `~/mogformulas-pre-deploy` (10 останніх), виконує міграції, перезапускає сервіси й перевіряє сайт через HTTPS. Якщо нова версія не запрацювала, повертаються попередні образи API і frontend. Міграції назад не відкочуються.
- Ключ із GitHub має в `authorized_keys` примусову команду [`ci-entry.sh`](scripts/deploy/ci-entry.sh). Він може лише задеплоїти коміт, який уже є в `main`, і не дає консолі чи копіювання файлів. Скрипт установлено як `/usr/local/bin/mogformulas-deploy`; після змін його треба перевстановити вручну (команда у файлі).
- Секрети `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_SSH_KEY` і `DEPLOY_KNOWN_HOSTS` лежать в оточенні `production`, доступному тільки для `main`.
- Не редагуйте файли в `~/mogformulas` на сервері: деплой зупиниться, щоб не затерти зміни. `config/.env` це не стосується.
- Перезапуск API перериває активні дуелі.

Журнали деплоїв: `~/mogformulas-deploy-logs`.

**Статус і збої (обмежені виводи)**

```bash
just prod-ps
docker compose --env-file config/.env -f docker-compose.prod.yml logs --tail 100 migrate api caddy backup
```

- `preflight: …` — значення в файлі невірні або відсутні; повідомлення називає змінну, але не її значення.
- `migrate` із кодом не 0 — API не стартує; дивіться `logs --tail 100 migrate`.
- `api` не healthy — дивіться `logs --tail 100 api`; перевірте, чи міграції пройшли.
- `backup` пише `FAILED` — останній дамп не створено, попередні збережено; дивіться `logs --tail 100 backup`.

Зупинка без видалення даних: `just prod-down`. Ніколи не додавайте `-v`: це видаляє базу і дампи.

**Перевірка на локальному хості (loopback)**

Для перевірки без домену задайте `SITE_ADDRESS=localhost`, `ALLOWED_ORIGINS=https://localhost:<порт HTTPS>`, `MOGFORMULAS_BIND_ADDRESS=127.0.0.1` і вільні `MOGFORMULAS_HTTP_PORT` та `MOGFORMULAS_HTTPS_PORT`. Сертифікат тоді видає локальний CA Caddy; його копіюють у приватний каталог поза репозиторієм, який створює `mktemp -d` (змінна `TMPDIR` на сервері зазвичай не задана):

```bash
CHECK_DIR=$(mktemp -d)   # приватний каталог (0700) поза репозиторієм
docker compose --env-file config/.env -f docker-compose.prod.yml cp caddy:/data/caddy/pki/authorities/local/root.crt "$CHECK_DIR/caddy-root.crt"
curl -fsS --cacert "$CHECK_DIR/caddy-root.crt" "https://localhost:<порт HTTPS>/api/health"   # очікуємо {"ok":true,…}
curl -sS -o /dev/null -w '%{http_code} %{redirect_url}\n' "http://localhost:<порт HTTP>/"  # очікуємо 308 на https
```

Прапорець `-k` не використовуйте. Для публічного домену `--cacert` не потрібен: Caddy отримує публічний сертифікат через ACME, і це залежить від DNS та мережі.

**Резервні копії**

- Перший дамп створюється, щойно Postgres готовий, далі — кожні `BACKUP_INTERVAL_SECONDS`. Нові файли мають назву `mogformulas-YYYYMMDDTHHMMSSZ.dump` (дата й час UTC) і права 0600. У томі `backups` зберігаються 7 останніх повних дампів за часом створення. Новий дамп спочатку записується у тимчасовий файл, перевіряється і лише потім перейменовується. Якщо дамп не вдався, попередні копії зберігаються.
- Список дампів (`<файл>` у командах нижче — повне ім’я з цього списку, з розширенням `.dump`):

```bash
docker compose --env-file config/.env -f docker-compose.prod.yml exec -T backup sh /opt/mogformulas/backup.sh list
```

- Експорт одного дампа на сервер (приватний каталог поза репозиторієм; дамп містить хеші паролів і сесій, тож після перевірки видаліть його командою `rm -rf "$DUMP_DIR"`):

```bash
DUMP_DIR=$(mktemp -d)   # приватний каталог (0700) поза репозиторієм
docker compose --env-file config/.env -f docker-compose.prod.yml cp backup:/backups/<файл> "$DUMP_DIR/"
```

- Ізольоване відновлення в **нову** порожню базу. Команда не перезаписує живу базу і нічого не видаляє. Назву бази обирайте нову (наприклад, `restore_check`):

```bash
docker compose --env-file config/.env -f docker-compose.prod.yml exec -T backup sh /opt/mogformulas/backup.sh restore <файл> restore_check
docker compose --env-file config/.env -f docker-compose.prod.yml exec -T db psql -U mogformulas -d restore_check -v ON_ERROR_STOP=1 -Atc 'select version_num from alembic_version'
docker compose --env-file config/.env -f docker-compose.prod.yml exec -T db dropdb -U mogformulas restore_check   # коли перевірку завершено
```

- Обмеження: дампи лежать на тому самому сервері, тож вони рятують від випадкового видалення або псування даних, але не від втрати диска чи сервера. Копію за межі сервера (інший хост або сховище) налаштуйте окремо; ця інструкція не визначає призначення. Дамп містить хеші паролів і сесій, тому його не можна публікувати або додавати в репозиторій. Кімнати та матчі командної гри живуть у пам’яті процесу API: дамп їх не містить, і після перезапуску API вони зникають.

## Логотип і обкладинка

Оригінал знака — [icon.svg](frontend/public/icon.svg). Після змін запустіть
`bun scripts/render-brand.mjs` з кореня проєкту. Скрипт створює іконки браузера, iOS та PWA
і [обкладинку для поширення](frontend/public/mogformulas.png). Для цього потрібні
`rsvg-convert`, ImageMagick і шрифт Noto Sans. Готові файли входять до репозиторію.

## Перевірки

Потрібні `just`, `uv` з Python 3.14, Bun, Node.js та Docker або окремий сервер PostgreSQL для тестів. Команди запускаються з кореня репозиторію. Вони не потребують `config/.env` чи запущеного Compose.

```bash
(cd api && uv sync --frozen)
(cd frontend && bun install --frozen-lockfile)
(cd frontend && node node_modules/@playwright/test/cli.js install --with-deps --only-shell chromium)
just api-check
just api-test
just front-check
(cd frontend && bun run build)
just coverage
just e2e
just e2e-dev learning.e2e.ts
just mutations
```

За відсутності `TEST_DATABASE_URL` перевірки самі запускають тимчасовий PostgreSQL 17 у Docker. Якщо задаєте цю змінну, використайте окремий тестовий сервер з правом створювати бази. [Методика й результати](docs/testing.md) пояснюють, що вимірюють ці команди та як повторити окремий сценарій.

Для ручного перегляду після встановлення залежностей виконайте `just preview-test`. Команда друкує локальну адресу збірки Vite та запускає API з порожньою тестовою базою. Створені акаунти видаляються разом з нею після Ctrl+C. Прогрес і кеш PWA належать браузеру. Перевага надається адресі `[::1]`, щоб відокремити cookie від `localhost` і `127.0.0.1`. Без IPv6 відкривайте тестову адресу в окремому профілі браузера. Цей запуск використовує справжні налаштування провайдерів ШІ.

## Ліцензія

MIT
