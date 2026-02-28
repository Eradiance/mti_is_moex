# MTI IS MOEX

Учебный проект — микросервисное приложение для просмотра котировок Московской биржи (MOEX ISS API).

---

## Содержание

- [Архитектура](#архитектура)
- [Сервисы](#сервисы)
- [Как работает код](#как-работает-код)
- [Взаимодействие сервисов](#взаимодействие-сервисов)
- [База данных](#база-данных)
- [Запуск](#запуск)
- [Переменные окружения](#переменные-окружения)
- [API](#api)

---

## Архитектура

```
Браузер
  └── frontend :3000 (Nginx → React SPA)
        ├── /auth/*  ──────────────────────► sso :8082 (Go, REST)
        │                                        └── PostgreSQL :5432
        └── /api/*   ──────────────────────► moex-service :8081 (Java Spring Boot)
                                                  ├── gRPC → sso :50051 (ValidateToken)
                                                  └── MOEX ISS API (iss.moex.com)
```

Все сервисы находятся в одной Docker-сети `mti-net` и общаются по именам контейнеров.

---

## Сервисы

| Контейнер | Технология | Порт(ы) | Описание |
|-----------|------------|---------|----------|
| `mti-sso` | Go 1.22 | 8082 (REST), 50051 (gRPC) | Аутентификация и JWT |
| `mti-moex` | Java 21 + Spring Boot 3 | 8081 | Данные с MOEX ISS |
| `mti-frontend` | React 18 + Vite + Nginx | 3000 | Веб-интерфейс |
| `mti-postgres` | PostgreSQL 16 | 5432 | БД пользователей |

---

## Как работает код

### SSO (Go)

Точка входа — `sso/cmd/sso/main.go`. Приложение запускает два сервера параллельно:

- **REST-сервер** (`internal/rest/server.go`) — обрабатывает HTTP-запросы аутентификации.
- **gRPC-сервер** (`internal/grpc/server.go`) — предоставляет метод `ValidateToken` для других сервисов.

Слои приложения:
```
cmd/sso/main.go
  └── internal/app/app.go        — сборка зависимостей (DI)
        ├── internal/storage/postgres.go  — работа с БД (database/sql + pq)
        ├── internal/service/auth.go      — бизнес-логика
        ├── internal/rest/server.go       — HTTP-хэндлеры
        └── internal/grpc/server.go       — gRPC-хэндлеры
```

**Процесс регистрации:**
1. Клиент отправляет `POST /auth/register` с `username`, `email`, `password`.
2. Сервис хэширует пароль через `bcrypt` и сохраняет пользователя в БД (поле `verified = false`).
3. Генерируется 6-значный код подтверждения, сохраняется в таблицу `verification_codes` (TTL — 15 минут).
4. Код отправляется на email через SMTP (в dev-режиме без SMTP выводится в лог).
5. Клиенту возвращается `{ "user_id": N }` — токен ещё не выдаётся.

**Процесс верификации email:**
1. Клиент отправляет `POST /auth/verify` с `user_id` и `code`.
2. Сервис проверяет код и срок действия.
3. Пользователь помечается `verified = true`.
4. Клиенту возвращается JWT-токен.

**Процесс входа:**
1. Клиент отправляет `POST /auth/login` с `email`, `password`.
2. Сервис ищет пользователя по email, сравнивает хэш пароля через `bcrypt`.
3. Проверяет, что `verified = true` (иначе `403 Forbidden`).
4. Генерирует JWT (подпись HS256, payload: `uid`, `email`, `exp`).
5. Возвращает `{ "user_id": N, "token": "..." }`.

**Валидация токена (gRPC):**
- Метод `ValidateToken` парсит JWT, проверяет подпись и срок действия.
- Возвращает `{ valid: true, user_id, email }` или `{ valid: false }`.

---

### moex-service (Java Spring Boot)

Точка входа — `MoexServiceApplication.java`. Архитектура стандартная для Spring:

```
controller/SecuritiesController.java  — REST-эндпоинты
service/MoexApiService.java           — обращение к MOEX ISS API
security/JwtAuthFilter.java           — фильтр авторизации
grpc/SsoGrpcClient.java               — gRPC-клиент к SSO
```

**Авторизация каждого запроса:**
1. `JwtAuthFilter` извлекает токен из заголовка `Authorization: Bearer <token>`.
2. Вызывает gRPC-метод `SSO.ValidateToken(token)`.
3. Если токен невалиден — возвращает `401 Unauthorized`.
4. Если валиден — кладёт `userId` и `userEmail` в атрибуты запроса и пропускает дальше.

**Получение данных MOEX:**
- `MoexApiService` использует реактивный `WebClient` для запросов к `https://iss.moex.com`.
- Список ценных бумаг — захардкожен (8 популярных акций MOEX).
- Исторические данные запрашиваются постранично (по 100 записей), пока не будет получен полный диапазон дат.
- MOEX ISS возвращает данные в формате JSON с полями `columns` и `data` — сервис их парсит вручную по индексу столбца.

---

### Frontend (React + TypeScript)

SPA на React 18 + Vite + React Router. Nginx в Docker проксирует `/auth/*` → SSO и `/api/*` → moex-service (в dev-режиме это делает Vite через `vite.config.ts`).

```
src/context/AuthContext.tsx   — хранит токен в localStorage
src/api/auth.ts               — запросы к /auth/register, /auth/login, /auth/verify
src/api/moex.ts               — запросы к /api/securities, /api/history
src/pages/AuthPage.tsx        — страница входа и регистрации (с верификацией email)
src/pages/DashboardPage.tsx   — дашборд с выбором инструмента и диапазона дат
src/components/charts/        — 4 типа графиков (Recharts)
```

Графики на дашборде:
- **PriceChart** — линейный график цены закрытия + скользящее среднее MA30
- **CandlestickChart** — японские свечи (OHLC)
- **VolumeChart** — столбчатый график объёма торгов
- **ChangeChart** — дневное изменение цены в процентах

---

## Взаимодействие сервисов

```
┌─────────────┐   POST /auth/register      ┌──────────────┐
│             │   POST /auth/login         │              │
│  Frontend   ├──────────────────────────► │     SSO      │
│  (Nginx)    │   POST /auth/verify        │   (Go)       │
│             │   POST /auth/resend        │              │
│             │                            │   ─────────  │
│             │   GET /api/securities      │  PostgreSQL  │
│             │   GET /api/history         └──────────────┘
│             ├───────────────────────────────►    │
│             │      Authorization: Bearer JWT     │ gRPC ValidateToken
│             │                            ┌───────┴──────┐
└─────────────┘                            │ moex-service  │
                                           │   (Java)      │
                                           │               │
                                           │  iss.moex.com │
                                           └───────────────┘
```

**Порядок запросов при загрузке дашборда:**
1. Frontend читает токен из `localStorage`.
2. `GET /api/securities` → moex-service валидирует токен через gRPC → возвращает список акций.
3. Пользователь выбирает акцию и период → `GET /api/history?secid=SBER&from=...&till=...`.
4. moex-service снова валидирует токен → запрашивает историю у MOEX ISS → возвращает OHLCV.
5. Frontend строит 4 графика по полученным данным.

---

## База данных

PostgreSQL 16, база `sso_db`. Схема применяется автоматически при первом запуске через `init.sql`.

```sql
-- Пользователи
users (
  id         BIGSERIAL PRIMARY KEY,
  username   VARCHAR(100) UNIQUE NOT NULL,
  email      VARCHAR(255) UNIQUE NOT NULL,
  pass_hash  BYTEA NOT NULL,          -- bcrypt хэш
  verified   BOOLEAN DEFAULT FALSE,   -- email подтверждён?
  created_at TIMESTAMPTZ DEFAULT NOW()
)

-- Коды подтверждения email
verification_codes (
  id         BIGSERIAL PRIMARY KEY,
  user_id    BIGINT REFERENCES users(id) ON DELETE CASCADE,
  code       VARCHAR(6) NOT NULL,     -- 6-значный цифровой код
  expires_at TIMESTAMPTZ NOT NULL,    -- TTL = 15 минут
  created_at TIMESTAMPTZ DEFAULT NOW()
)
```

---

## Запуск

### Требования

- Docker + Docker Compose

### Запуск всех сервисов

```bash
docker-compose up --build
```

После запуска открыть в браузере: http://localhost:3000

### Dev-режим (без Docker)

**SSO:**
```bash
cd sso
DB_HOST=localhost JWT_SECRET=dev go run ./cmd/sso
```

**moex-service:**
```bash
cd moex-service
./mvnw spring-boot:run
```

**Frontend:**
```bash
cd frontend
npm install
npm run dev   # http://localhost:5173
```

> В dev-режиме без SMTP код подтверждения выводится в консоль SSO-сервиса.

---

## Переменные окружения

### SSO

| Переменная | По умолчанию | Описание |
|-----------|-------------|----------|
| `DB_HOST` | `localhost` | Хост PostgreSQL |
| `DB_PORT` | `5432` | Порт PostgreSQL |
| `DB_USER` | `sso` | Пользователь БД |
| `DB_PASSWORD` | `sso_secret` | Пароль БД |
| `DB_NAME` | `sso_db` | Имя базы данных |
| `JWT_SECRET` | `dev_secret_change_in_prod` | Секрет для подписи JWT |
| `JWT_TTL_HOURS` | `24` | Время жизни токена (часы) |
| `GRPC_PORT` | `50051` | Порт gRPC-сервера |
| `REST_PORT` | `8080` | Порт REST-сервера |
| `SMTP_HOST` | _(пусто)_ | SMTP-сервер (пусто = dev-режим) |
| `SMTP_PORT` | `587` | Порт SMTP |
| `SMTP_USERNAME` | _(пусто)_ | Логин SMTP |
| `SMTP_PASSWORD` | _(пусто)_ | Пароль SMTP |
| `SMTP_FROM` | _(пусто)_ | Email отправителя |

### moex-service

| Переменная | По умолчанию | Описание |
|-----------|-------------|----------|
| `SSO_GRPC_HOST` | `localhost` | Хост SSO gRPC |
| `SSO_GRPC_PORT` | `50051` | Порт SSO gRPC |
| `SERVER_PORT` | `8081` | Порт REST-сервера |

---

## API

### SSO (порт 8082 снаружи / 8080 внутри Docker)

#### `POST /auth/register`
Регистрация нового пользователя. Отправляет код подтверждения на email.

**Тело запроса:**
```json
{
  "username": "ivan",
  "email": "ivan@example.com",
  "password": "secret123"
}
```

**Ответ `201 Created`:**
```json
{ "user_id": 42 }
```

**Ошибки:** `400` — пустые поля, `409` — email уже занят.

---

#### `POST /auth/verify`
Подтверждение email по коду из письма. Возвращает JWT-токен.

**Тело запроса:**
```json
{
  "user_id": 42,
  "code": "382910"
}
```

**Ответ `200 OK`:**
```json
{ "user_id": 42, "token": "eyJ..." }
```

**Ошибки:** `400` — неверный или истёкший код.

---

#### `POST /auth/login`
Вход по email и паролю. Работает только для верифицированных пользователей.

**Тело запроса:**
```json
{
  "email": "ivan@example.com",
  "password": "secret123"
}
```

**Ответ `200 OK`:**
```json
{ "user_id": 42, "token": "eyJ..." }
```

**Ошибки:** `401` — неверные данные, `403` — email не подтверждён.

---

#### `POST /auth/resend`
Повторная отправка кода подтверждения.

**Тело запроса (JSON):**
```json
{ "user_id": 42 }
```

**Или query-параметр:** `POST /auth/resend?user_id=42`

**Ответ:** `204 No Content`

---

#### `GET /health`
Проверка работоспособности SSO.

**Ответ `200 OK`:**
```json
{ "status": "ok" }
```

---

### moex-service (порт 8081)

> Все эндпоинты `/api/*` требуют заголовок `Authorization: Bearer <token>`.

#### `GET /api/securities`
Список популярных инструментов MOEX (акции).

**Ответ `200 OK`:**
```json
[
  {
    "secid": "SBER",
    "shortname": "Сбербанк",
    "name": "ПАО Сбербанк",
    "engine": "stock",
    "market": "shares",
    "boardid": "TQBR"
  },
  ...
]
```

---

#### `GET /api/history`
Исторические данные OHLCV за период.

**Параметры:**

| Параметр | Обязателен | По умолчанию | Описание |
|----------|-----------|-------------|----------|
| `secid` | да | — | Тикер инструмента, напр. `SBER` |
| `from` | да | — | Дата начала `YYYY-MM-DD` |
| `till` | да | — | Дата конца `YYYY-MM-DD` |
| `engine` | нет | `stock` | Торговая система MOEX |
| `market` | нет | `shares` | Рынок MOEX |
| `boardid` | нет | `TQBR` | Режим торгов |

**Пример:**
```
GET /api/history?secid=SBER&from=2024-01-01&till=2024-12-31
```

**Ответ `200 OK`:**
```json
[
  {
    "TRADEDATE": "2024-01-03",
    "SECID": "SBER",
    "OPEN": 270.5,
    "HIGH": 273.1,
    "LOW": 269.0,
    "CLOSE": 272.3,
    "VOLUME": 12345678.0,
    "VALUE": 3354890000.0
  },
  ...
]
```

**Ошибки:** `400` — отсутствуют обязательные параметры, `401` — невалидный токен.

---

#### `GET /api/health`
Проверка работоспособности moex-service.

**Ответ `200 OK`:**
```json
{ "status": "ok", "service": "moex-service" }
```

---

### gRPC SSO (порт 50051, внутренний)

Используется только внутри Docker-сети сервисом `moex-service`.

| Метод | Описание |
|-------|----------|
| `SSO.Register` | Регистрация пользователя |
| `SSO.Login` | Вход, получение токена |
| `SSO.ValidateToken` | Валидация JWT — используется moex-service на каждый запрос |

Proto-схема: `sso/src/main/proto/sso/sso.proto`
