# MTI IS MOEX

Учебный проект — микросервисное приложение для просмотра котировок MOEX.

## Сервисы

| Сервис | Технология | Порт | Описание |
|--------|-----------|------|----------|
| `sso` | Go + gRPC | 8080 (REST), 50051 (gRPC) | Аутентификация и авторизация |
| `moex-service` | Java Spring Boot | 8081 | Данные с MOEX ISS API |
| `frontend` | React + TypeScript | 3000 | Веб-интерфейс |
| `postgres` | PostgreSQL 16 | 5432 | БД для SSO |

## Запуск

```bash
docker-compose up --build
```

Открыть в браузере: http://localhost:3000

## Архитектура

```
Browser → frontend (:3000)
              ├── /auth/* → sso (:8080) [REST]
              └── /api/*  → moex-service (:8081)
                                └── gRPC → sso (:50051) [ValidateToken]
```

## Ветки разработки

- `feature/project-setup` — базовая структура, docker-compose, proto
- `feature/sso-service` — Go SSO сервис
- `feature/moex-service` — Java MOEX сервис
- `feature/frontend-auth` — страницы входа/регистрации
- `feature/frontend-dashboard` — дашборд с графиками
