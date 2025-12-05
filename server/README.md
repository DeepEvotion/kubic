# Flask Backend для Dice Roller

## Установка

1. Установите Python 3.8+ с https://python.org/

2. Установите зависимости:
```bash
pip install -r requirements.txt
```

## Запуск

```bash
python app.py
```

Сервер запустится на http://localhost:3000

## Зависимости

- **Flask** - веб-фреймворк
- **Flask-SocketIO** - WebSocket поддержка
- **Flask-CORS** - CORS middleware
- **eventlet** - асинхронный сервер

## API

### HTTP Endpoints

- `GET /` - Главная страница (index.html)
- `GET /health` - Health check

### WebSocket Events

**Client → Server:**
- `create-room` - Создание комнаты
- `join-room` - Подключение к комнате
- `roll-dice` - Бросок кубиков
- `leave-room` - Выход из комнаты

**Server → Client:**
- `room-created` - Комната создана
- `room-joined` - Подключение успешно
- `player-joined` - Новый игрок
- `player-left` - Игрок вышел
- `roll-result` - Результат броска
- `error` - Ошибка

## Структура

```python
app.py              # Основной файл сервера
requirements.txt    # Зависимости Python
.env.example        # Пример конфигурации
```

## Модели данных

### Player
```python
{
    'id': str,
    'name': str,
    'socketId': str
}
```

### Room
```python
{
    'code': str,
    'players': [Player],
    'history': [RollResult],
    'createdAt': timestamp
}
```

### RollResult
```python
{
    'id': str,
    'diceType': str,
    'quantity': int,
    'results': [int],
    'sum': int,
    'playerId': str,
    'playerName': str,
    'timestamp': timestamp
}
```

## Production

Для production используйте:
- Gunicorn + eventlet
- Настройте CORS
- Используйте переменные окружения
- Добавьте логирование

```bash
gunicorn --worker-class eventlet -w 1 app:app
```
