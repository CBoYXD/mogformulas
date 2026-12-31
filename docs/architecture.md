# Як влаштовано mogformulas

## Клієнт

[App.tsx](../frontend/src/App.tsx) збирає оболонку й відкриває діалоги. [PlayerProvider](../frontend/src/context/PlayerContext.tsx) дає доступ до профілю, теми, звуку та інтервального повторення через `usePlayer()`. Коли змінюється обліковий запис, відкриті вправи, діалоги й підключення створюються заново.

[useWorkspace](../frontend/src/hooks/useWorkspace.ts) обробляє історію браузера та перемикання екранів. [AppScreen](../frontend/src/components/AppScreen.tsx) завантажує потрібний екран. [useStudySession](../frontend/src/features/classic/hooks/useStudySession.ts) готує самостійну вправу. [useDuel](../frontend/src/hooks/useDuel.ts) працює з кімнатою та записує результат після завершення матчу.

### Межі функцій продукту

У [features](../frontend/src/features) є окремі каталоги для вправ, довідника, розрахункових задач, фізичних дослідів, режимів, пам’яті, колекцій, профілю, дуелей і рейтингової хвилини. Спільна навігація, типи та клієнт HTTP залишаються у `src`. Точки входу попередніх екранів і генераторів збережено.

| Частина | Що їй належить | Приклад |
| --- | --- | --- |
| Екран | Вибір представлення, зв’язок з навігацією і профілем | [CurriculumView](../frontend/src/components/CurriculumView.tsx), [RankedMinute](../frontend/src/components/RankedMinute.tsx) |
| `components` | Поля, видимі дані, графіки, клавіатурні й сенсорні дії | [Досліди фізики](../frontend/src/features/physics/components), [запитання та розбір](../frontend/src/features/minute/components) |
| `hooks` | Стан поточної вправи, час, підписки, скасування застарілих запитів | [Сесія вправ](../frontend/src/features/practice/hooks), [відлік хвилини](../frontend/src/features/minute/hooks) |
| `engine` | Детерміновані переходи, добірка, оцінка, моделі. Час, seed та випадковість надходять на вході | [Шаблони задач](../frontend/src/features/problems/engine), [правила режимів](../frontend/src/features/modes/engine), [майстерність](../frontend/src/features/memory/engine/mastery.ts) |
| `services` | Типізовані HTTP/WS-запити, життєвий цикл транспорту, читання та запис сховищ | [Базовий клієнт](../frontend/src/services/api.ts), [сесія дуелі](../frontend/src/services/battleSession.ts), [черга результатів](../frontend/src/features/profile/services/results.ts) |

[Перевірка імпортів та звернень до API браузера](../frontend/src/architecture.test.ts) розбирає TypeScript і TSX. Правила не можуть читати поточний час, викликати `Math.random`, звертатися до браузера чи імпортувати сервіси, компоненти або React. Доступ до мережі та сховищ належить сервісам. Рендер і поведінка в браузері перевіряються окремо.

[Класична сесія](../frontend/src/features/classic/engine/session.ts) упорядковує набір, підбирає навичку для повторення і викликає [три типи завдань](../frontend/src/features/classic/engine/exercises.ts). Тематичні [режими](../frontend/src/features/modes/engine/formulaTask.ts) використовують той самий відбір допустимих варіантів із [distractors.ts](../frontend/src/engine/distractors.ts). На склад класичного завдання оформлення профілю й колекції не впливають.

### Профілі та повторення

[learningKey](../frontend/src/services/learningKey.ts) закріплює непозначені ключі попереднього встановлення за власником, який був на пристрої до першого запиту акаунта. Нові профілі мають окремі ключі з UUID, гостьовий профіль позначено `guest`. [useSrsProgress](../frontend/src/hooks/useSrsProgress.ts) підписується на [сховище повторень](../frontend/src/features/memory/services/reviews.ts). Кожну спробу воно застосовує до останньої версії прогресу під блокуванням ключа. [Правила відновлення](../frontend/src/features/memory/engine/reconcile.ts) порівнюють записи обох сховищ за часом і кількістю відповідей. Інші вкладки отримують оновлення через подію `storage`. Web Locks упорядковує операції між вкладками. Без цієї можливості черга працює в межах однієї вкладки. Поле `memory` у картці необов’язкове. Схема `formularium_uk_db` та ідентифікатори уроків залишилися попередніми.

Черга поєднує обидві копії за ідентифікатором спроби. Підтверджена спроба має пріоритет. Обробка послідовна для одного власника, з Web Locks між вкладками там, де браузер їх підтримує. При зміні власника в іншій вкладці попередній інтерфейс закриває діалоги й підключення. Оновлення сторінки відновлює той самий маршрут. Заголовок `X-Mog-Account` та поле `expectedUid` у привітанні WS дають серверу змогу відхилити запит після зміни cookie. Обидва поля необов’язкові. Єдиним джерелом авторизації залишається сесія.

[Вибір режиму та тем](../frontend/src/features/profile/hooks/usePreferences.ts) належить гравцеві. За відсутності локального вибору нова реєстрація та відновлення сесії за cookie зберігають класичний старт. Під час явного входу можна відновити режим із сервера. Світла або темна тема та вимкнення звуку діють на весь пристрій. [Звуковий набір, картка й кольори](../frontend/src/features/profile/hooks/useAppearance.ts) належать профілю. [Правила оновлення лічильників](../frontend/src/features/profile/engine/account.ts) не дають порожній або неповній локальній копії зменшити відомі показники під час входу чи зміни позивного. [Черга результатів](../frontend/src/features/profile/hooks/useOfflineResults.ts) перевіряє відповіді сервера навіть тоді, коли браузер бачить лише локальну мережу.

[Екран курсу](../frontend/src/components/courses/CoursesView.tsx) обирає каталог або заняття. [useCourseReader](../frontend/src/features/lessons/hooks/useCourseReader.ts) керує закладкою та переходами. [Правила курсу](../frontend/src/features/lessons/engine) відповідають за пошук і перевірку відповідей. [Розклад](../frontend/src/engine/progress/lessons.ts) враховує першу спробу та підказку. [Сховище](../frontend/src/services/courseProgress.ts) під блокуванням застосовує лише поточну зміну до останнього запису профілю. Тому перехід між сторінками у старій вкладці зберігає результат уроку, завершеного в іншій.

### Додати урок

1. Знайдіть тему в [каталозі курсів](../frontend/src/data/courses/curriculum.ts). У відповідному файлі [матеріалів](../frontend/src/data/courses) додайте заняття з постійним `id`. Збережені позиції учнів і прямі посилання використовують цей ідентифікатор.
2. У `references` вкажіть картки з [навчального каталогу](../frontend/src/data/curatedCatalog.ts). Поле `formulaId` у запитанні пов’язує відповідь із журналом помилок. Для вільного введення додайте вправу в [expressionDrills.ts](../frontend/src/data/courses/expressionDrills.ts).
3. Для нового інтерактивного досліду додайте значення `Diagram` у [model.ts](../frontend/src/data/courses/model.ts) і підключіть компонент у [Lab.tsx](../frontend/src/features/lessons/components/Lab.tsx). Для фізики зареєструйте представлення у [PhysicsLab](../frontend/src/components/courses/PhysicsLab.tsx), а обчислення додайте у [physics/engine](../frontend/src/features/physics/engine). Відкрийте урок за прямим посиланням та перевірте приклад, відповідь і повторення.
4. У `idea` поставте конкретне питання, у `why` поясніть переходи між рядками. Додайте прийом для запам’ятовування в `memory` і пару з усного запитання та відповіді в `oral`. Відповідь відкривається окремо й не змінює прогрес.
5. У [functions.ts](../frontend/src/components/graphs/functions.ts) підберіть для уроку графік. Якщо функція має розриви або виколоті точки, позначте їх у `poles` чи `holes`. Для послідовностей увімкніть `integer`. [Приклади](../frontend/src/components/graphs/examples.ts) показують, як додати похідну або первісну до тієї самої системи координат.
6. Запустіть `bun test src/components/courses src/components/graphs src/engine/progress src/features/lessons` у каталозі `frontend`.

### Додати тренування

Механіки пам’яті описані в [practice/modes.ts](../frontend/src/features/practice/modes.ts). Побудову завдань, допустимі варіанти відповіді, перехід до результату й облік спроб перевіряйте поряд із відповідними правилами в [practice/engine](../frontend/src/features/practice/engine). Для прямого посилання додайте приклад до [тестів маршрутів](../frontend/src/features/practice/engine/routes.test.ts).

Правила й обчислення аркад зібрано в [engine/games](../frontend/src/engine/games), інтерфейс у [components/games](../frontend/src/components/games), читання й запис рекордів у [gameProgress.ts](../frontend/src/services/gameProgress.ts). [Посібник із тренувань](../frontend/src/components/games/README.md) описує реєстрацію режиму. Класичне вивчення формул відкриває [GameSessionView](../frontend/src/components/GameSessionView.tsx) окремо від ігрових механік.

## Сервер

[Фабрика застосунку](../api/src/main.py) створює підключення до PostgreSQL і координатор кімнат. [Спільний роутер](../api/src/api/router.py) підключає HTTP під `/api` та WebSocket на `/ws/team`. [Маршрути ШІ-репетитора](../api/src/api/assistant.py) працюють під `/api/assistant`. [Сервіс](../api/src/services/assistant/service.py) перевіряє акаунт і обмеження змагань. [Шифрування](../api/src/services/assistant/keys.py) прив’язує значення до акаунта, провайдера й версії, [сховище](../api/src/crud/assistant.py) записує його в таблицю `tutor_keys` PostgreSQL. [Адаптери](../api/src/services/assistant/providers.py) перевіряють особистий ключ і викликають модель. Сеанси й кеш відповідей зберігаються в пам’яті процесу. Перед кожним запитом перевіряється поточна версія ключа. Браузер отримує назви сервісів і тимчасовий ідентифікатор сеансу. [Налаштування API](../api/src/core/config.py) та [інструкція з підключення](../api/ASSISTANT.md).

HTTP і WebSocket приймають параметри, визначають право доступу та кодують відповіді. [Обробники винятків](../api/src/api/errors.py) відповідають за єдину форму помилки. Сервіси керують сценарієм і відкривають або завершують транзакції. У [crud](../api/src/crud) розміщено всі запити, блокування, записи ORM та `flush`. Робота з конструкцією сесії, пулом і міграціями належить [database](../api/src/database).

Адміністративних маршрутів у застосунку немає. [Архітектурні тести](../api/tests/unit/architecture/test_layers.py) забороняють імпорт адмінобробників із публічного роутера, обхід CRUD, завершення транзакції у транспорті або CRUD, залежності правил від FastAPI та прямий обмін JSON у координаторі матчу. Перевірка охоплює дерево синтаксису, а не довільні динамічні виклики.

### Додати маршрут API

Послідовність зручно простежити на прикладі відповіді в рейтинговій хвилині.

| Крок | Де шукати |
| --- | --- |
| Визначити поточного гравця за сесією | [api/dependencies/auth.py](../api/src/api/dependencies/auth.py) |
| Перевірити вхідні поля та описати відповідь | [schemas/minute.py](../api/src/schemas/minute.py) |
| Прийняти `POST /api/ratings/minute/answer` | [api/ratings.py](../api/src/api/ratings.py) |
| Перевірити час, індекс і відповідь, завершити транзакцію | [services/ratings/minute.py](../api/src/services/ratings/minute.py) |
| Прочитати спробу з блокуванням рядка | [crud/minute.py](../api/src/crud/minute.py) |
| Визначити таблицю, ключі та індекси | [models/ratings.py](../api/src/models/ratings.py) |
| Перевірити паралельні запити й зміну доби за Києвом | [test_minute.py](../api/tests/integration/ratings/test_minute.py), [test_attempt.py](../api/tests/integration/ratings/test_attempt.py) |
| Викликати маршрут на клієнті | [minute/services/contest.ts](../frontend/src/features/minute/services/contest.ts) |

Реєструйте нову групу маршрутів у `api/router.py`. Для змін структури таблиць підготуйте міграцію в [database/alembic/versions](../api/src/database/alembic/versions). Наявні точки запуску `src.main:create_app` та `alembic upgrade head` збережено.

### Від повідомлення до результату дуелі

1. [Обробник WebSocket](../api/src/api/team.py) перевіряє Origin і сесію. [Декодер](../api/src/api/team_protocol.py) перетворює кадр на [типізовану команду](../api/src/schemas/team_commands.py). Допустимі параметри режиму визначено один раз у [options](../api/src/services/team/options.py).
2. [Hub](../api/src/services/team/hub.py) володіє одним [Store](../api/src/services/team/store.py) у межах процесу. Зміни стану відбуваються синхронно в одному циклі подій. Після читання запису чи перевірки запрошення координатор перевіряє, чи це ще та сама кімната та з’єднання. Транспорт серіалізує надсилання кадрів кожного сокета.
3. [Підбір](../api/src/services/team/matchmaking.py) добирає чинні заявки за правилами гри й часом очікування. [Створення](../api/src/services/team/service.py) реєструє місця та одну присутність на гравця. [Кімнати](../api/src/services/team/rooms.py) керують готовністю, приєднанням і виходом. [Перепідключення](../api/src/services/team/reconnection.py) зберігає місце протягом 20 секунд. Перше повідомлення нового підключення — `welcome`.
4. [Добірка запитань](../api/src/services/team/questions.py) використовує [генератор](../api/src/services/team/problem_generator.py) і [предметні шаблони](../api/src/services/team/generators). Порядок шаблонів, seed і перестановка відповідей важливі для чинних завдань. [Перевірка зв’язків із курсами](../frontend/src/components/battle/studyLinks.test.ts) звіряє серверні картки з прямими посиланнями клієнта.
5. [Раунди](../api/src/services/team/rounds.py) та [фази](../api/src/services/team/phases.py) приймають явний час. [Таймери](../api/src/services/team/timers.py) перевіряють належність завдання кімнаті й номер фази. [Персональні представлення](../api/src/services/team/views.py) приховують чужі відповіді та підказки. [Publisher](../api/src/services/team/publisher.py) готує всі приватні кадри на один момент часу перед першою відправкою. Окреме блокування кожного з’єднання зберігає порядок. Новий раунд отримує свій таймер до відправки кадрів. Навіть якщо перша відповідь надходить під час публікації, вона не скасовує доставку запитання іншому учаснику.
6. [Фіксація](../api/src/services/team/settlement.py) переводить гру в `settling`. [Сервіс рейтингів](../api/src/services/ratings/service.py) записує матч, учасників, оновлення Elo й архів в одній транзакції. Впорядковані блокування захищають рядки рейтингів. Повторна фіксація пари `room_code` і `seed` повертає збережений результат після перевірки складу. У разі збою збереження можна повторити. [Тест із блокуванням архіву](../api/tests/integration/team/test_settlement.py) перевіряє повний відкат і спільний результат двох гравців.

Поки останній кадр доставляється повільному учаснику, кімната доступна для відновлення. Лише перехід до кінцевого стану запускає загальну публікацію й звільнення кімнати. Гравець може вийти та стати в нову чергу. Відновлений сокет отримує власний результат без повторного розсилання іншим учасникам.

Після перезапуску активні кімнати зникають. Завершені матчі відновлюються для учасників із PostgreSQL. [Сезони й тренувальні кімнати](competition.md) та [методика перевірки](testing.md) мають окрему документацію.

### Скарбничка в соло й дуелях

[Спільний ігровий екран](../frontend/src/components/games/TreasureBoard.tsx) показує час, кристали та вибір відповіді. [Збір скарбів](../frontend/src/components/games/Catch.tsx) відображає траєкторії й надсилає ідентифікатор предмета. У соло [локальний рушій](../frontend/src/engine/games/treasure.ts) змінює фази за абсолютним часом і зберігає спроби в стані партії. [useTreasureRound](../frontend/src/features/treasure/hooks/useTreasureRound.ts) відповідає за таймери, клавіші й одноразову винагороду. [Правила підбору](../frontend/src/engine/games/loot.ts) визначають доступність предметів, очки та дію блискавки.

У дуелі `mode=treasure` із `format=duel` сервер [веде окрему гру кожного учасника](../api/src/services/team/treasure.py). Кімната має спільний час завершення та одну чергу переходів до наступної фази. Поле `round` описує власне запитання, а `treasure.wave` — поточний збір. Клієнт надсилає `submit_answer` або `collect_loot` з ідентифікаторами хвилі й предмета. Сервер не приймає клієнтські значення очок чи часу. Збережений у PostgreSQL підсумок дозволяє відновити результат і зміну рейтингу. Детальний розбір надходить лише учаснику після завершення гри. Журнал помилок і гаманець зберігаються у браузері окремо для кожного профілю.
