# Design Document

## Overview

Dice Roller Application - это веб-приложение для генерации бросков кубиков с расширенными возможностями кастомизации. Приложение построено на архитектуре клиент-сервер с использованием Flask (Python) на backend и Vanilla JavaScript с Three.js для 3D визуализации на frontend.

Ключевые особенности дизайна:
- Single-page интерфейс без прокрутки
- 3D визуализация кубиков с использованием Three.js
- Выдвижная панель настроек справа
- История бросков справа от окна кубика
- Система аутентификации с уникальными username
- Сохранение пользовательских настроек на сервере

## Architecture

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        Browser (Client)                      │
│  ┌────────────────┐  ┌──────────────┐  ┌─────────────────┐ │
│  │  Auth Module   │  │  Dice Module │  │  Settings Panel │ │
│  └────────────────┘  └──────────────┘  └─────────────────┘ │
│  ┌────────────────┐  ┌──────────────┐  ┌─────────────────┐ │
│  │ Three.js (3D)  │  │ Roll History │  │  State Manager  │ │
│  └────────────────┘  └──────────────┘  └─────────────────┘ │
└─────────────────────────────────────────────────────────────┘
                            │ HTTP/REST API
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                    Flask Server (Backend)                    │
│  ┌────────────────┐  ┌──────────────┐  ┌─────────────────┐ │
│  │  Auth Service  │  │  Dice Service│  │  User Service   │ │
│  └────────────────┘  └──────────────┘  └─────────────────┘ │
│  ┌────────────────────────────────────────────────────────┐ │
│  │              SQLite Database                           │ │
│  │  - users table                                         │ │
│  │  - dice_configs table                                  │ │
│  └────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
```


### Technology Stack

**Frontend:**
- HTML5/CSS3 - структура и стили
- Vanilla JavaScript (ES6+) - логика приложения
- Three.js - 3D рендеринг кубиков
- Fetch API - HTTP запросы к backend

**Backend:**
- Python 3.8+
- Flask - веб-фреймворк
- Flask-CORS - поддержка CORS
- SQLite - база данных
- Werkzeug - хеширование паролей

**Development Tools:**
- Git - контроль версий
- Browser DevTools - отладка

### System Components

1. **Authentication System** - управление регистрацией и входом пользователей
2. **Dice Renderer** - 3D визуализация кубиков с использованием Three.js
3. **Settings Manager** - управление настройками кубиков
4. **Roll Engine** - генерация случайных результатов с учётом вероятностей
5. **History Tracker** - отслеживание и отображение истории бросков
6. **State Manager** - управление состоянием приложения на клиенте
7. **Database Layer** - хранение пользователей и настроек

## Components and Interfaces

### Frontend Components

#### 1. AuthComponent
**Responsibility:** Управление аутентификацией пользователя

**Interface:**
```javascript
class AuthComponent {
  // Показать форму регистрации
  showRegistrationForm()
  
  // Показать форму входа
  showLoginForm()
  
  // Регистрация нового пользователя
  async register(username, password)
  
  // Вход существующего пользователя
  async login(username, password)
  
  // Выход пользователя
  logout()
  
  // Проверка аутентификации
  isAuthenticated()
}
```


#### 2. DiceRenderer
**Responsibility:** 3D визуализация кубиков с использованием Three.js

**Interface:**
```javascript
class DiceRenderer {
  // Инициализация Three.js сцены
  init(containerElement)
  
  // Создать 3D модель кубика
  createDie(faceCount, faceContents)
  
  // Обновить количество кубиков
  updateDiceCount(count)
  
  // Обновить геометрию кубика (количество граней)
  updateDieGeometry(faceCount)
  
  // Обновить содержимое грани (текст или изображение)
  updateFaceContent(faceIndex, content, type)
  
  // Анимация броска
  animateRoll(duration, finalResults)
  
  // Очистка ресурсов
  dispose()
}
```

**3D Models:**
- d4: Тетраэдр (4 грани)
- d6: Куб (6 граней)
- d8: Октаэдр (8 граней)
- d10: Пентагональный трапецоэдр (10 граней)
- d12: Додекаэдр (12 граней)
- d20: Икосаэдр (20 граней)
- d100: Сфера с 100 сегментами

#### 3. SettingsPanel
**Responsibility:** Управление панелью настроек кубиков

**Interface:**
```javascript
class SettingsPanel {
  // Открыть панель настроек
  open()
  
  // Закрыть панель настроек
  close()
  
  // Переключить видимость панели
  toggle()
  
  // Показать базовые настройки
  showBasicSettings()
  
  // Показать расширенные настройки (кнопка "Больше")
  showAdvancedSettings()
  
  // Обновить настройки количества кубиков
  updateDiceCount(count)
  
  // Обновить настройки количества граней
  updateFaceCount(count)
  
  // Обновить настройки конкретной грани
  updateFaceSettings(faceIndex, settings)
  
  // Фильтровать грани по номеру или содержимому
  filterFaces(searchTerm)
  
  // Сохранить настройки на сервер
  async saveSettings()
}
```

**Face Filter Feature:**
- Поле поиска для фильтрации граней по номеру или содержимому
- Особенно полезно для кубиков с большим количеством граней (d20, d100)
- Фильтрация в реальном времени при вводе текста
- Показывает только грани, соответствующие поисковому запросу


#### 4. RollEngine
**Responsibility:** Генерация случайных результатов с учётом вероятностей

**Interface:**
```javascript
class RollEngine {
  // Выполнить бросок кубиков
  async performRoll(diceConfig)
  
  // Генерация случайного результата с учётом вероятностей
  generateWeightedResult(faceProbabilities)
  
  // Валидация конфигурации кубика
  validateDiceConfig(config)
}
```

#### 5. HistoryTracker
**Responsibility:** Отслеживание и отображение истории бросков

**Interface:**
```javascript
class HistoryTracker {
  // Добавить результат броска в историю
  addRoll(rollResult)
  
  // Получить историю бросков
  getHistory(limit)
  
  // Очистить историю
  clearHistory()
  
  // Отрендерить историю в DOM
  render()
}
```

#### 6. StateManager
**Responsibility:** Управление глобальным состоянием приложения

**Interface:**
```javascript
class StateManager {
  // Получить текущее состояние
  getState()
  
  // Обновить состояние
  setState(updates)
  
  // Подписаться на изменения состояния
  subscribe(callback)
  
  // Сохранить состояние в localStorage
  persist()
  
  // Загрузить состояние из localStorage
  restore()
}
```

**State Structure:**
```javascript
{
  user: {
    id: number,
    username: string,
    isAuthenticated: boolean
  },
  diceConfig: {
    count: number,
    faceCount: number,
    faces: [
      {
        index: number,
        content: string | File,
        contentType: 'text' | 'image',
        probability: number
      }
    ]
  },
  ui: {
    settingsPanelOpen: boolean,
    advancedSettingsOpen: boolean
  },
  rollHistory: [
    {
      id: string,
      timestamp: number,
      results: number[],
      sum: number
    }
  ]
}
```


### Backend Components

#### 1. AuthService
**Responsibility:** Управление аутентификацией и авторизацией

**API Endpoints:**
```python
POST /api/auth/register
  Request: { username: string, password: string }
  Response: { success: boolean, message: string, userId?: number }

POST /api/auth/login
  Request: { username: string, password: string }
  Response: { success: boolean, token: string, userId: number, username: string }

POST /api/auth/logout
  Request: { token: string }
  Response: { success: boolean }

GET /api/auth/verify
  Request: Headers { Authorization: Bearer <token> }
  Response: { valid: boolean, userId?: number }
```

#### 2. DiceService
**Responsibility:** Генерация бросков кубиков

**API Endpoints:**
```python
POST /api/dice/roll
  Request: { 
    token: string,
    diceConfig: {
      count: number,
      faceCount: number,
      faces: [{ probability: number }]
    }
  }
  Response: { 
    results: number[],
    sum: number,
    timestamp: number
  }
```

#### 3. UserService
**Responsibility:** Управление пользовательскими данными и настройками

**API Endpoints:**
```python
GET /api/user/config
  Request: Headers { Authorization: Bearer <token> }
  Response: { 
    diceConfig: {
      count: number,
      faceCount: number,
      faces: [{ 
        index: number,
        content: string,
        contentType: string,
        probability: number
      }]
    }
  }

POST /api/user/config
  Request: { 
    token: string,
    diceConfig: { ... }
  }
  Response: { success: boolean, message: string }

POST /api/user/upload-face-image
  Request: FormData { 
    token: string,
    faceIndex: number,
    image: File
  }
  Response: { success: boolean, imageUrl: string }
```


## Data Models

### Database Schema

#### users table
```sql
CREATE TABLE users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

#### dice_configs table
```sql
CREATE TABLE dice_configs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    dice_count INTEGER DEFAULT 1,
    face_count INTEGER DEFAULT 6,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
```

#### dice_faces table
```sql
CREATE TABLE dice_faces (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    config_id INTEGER NOT NULL,
    face_index INTEGER NOT NULL,
    content TEXT,
    content_type TEXT CHECK(content_type IN ('text', 'image')),
    probability REAL DEFAULT 0.0,
    FOREIGN KEY (config_id) REFERENCES dice_configs(id) ON DELETE CASCADE,
    UNIQUE(config_id, face_index)
);
```

#### sessions table
```sql
CREATE TABLE sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    token TEXT UNIQUE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
```

### Data Transfer Objects (DTOs)

#### UserDTO
```javascript
{
  id: number,
  username: string,
  createdAt: string
}
```

#### DiceConfigDTO
```javascript
{
  id: number,
  userId: number,
  diceCount: number,
  faceCount: number,
  faces: FaceDTO[],
  createdAt: string,
  updatedAt: string
}
```

#### FaceDTO
```javascript
{
  index: number,
  content: string,
  contentType: 'text' | 'image',
  probability: number
}
```

#### RollResultDTO
```javascript
{
  id: string,
  userId: number,
  results: number[],
  sum: number,
  timestamp: number
}
```


## UI/UX Design

### Layout Structure

```
┌─────────────────────────────────────────────────────────────────────┐
│                         Header (Fixed)                              │
│                    Dice Roller Application                          │
└─────────────────────────────────────────────────────────────────────┘
┌─────────────────────────────────────────────────────────────────────┐
│                                                                     │
│  ┌──────────────────────────┐  ┌──────────────────────────────┐   │
│  │                          │  │                              │   │
│  │    Roll History          │  │                              │   │
│  │                          │  │      3D Dice Viewport        │   │
│  │  • Roll 1: 3d6 = 12      │  │                              │   │
│  │  • Roll 2: 2d20 = 35     │  │      [Multiple Dice]         │   │
│  │  • Roll 3: 1d100 = 67    │  │                              │   │
│  │  • ...                   │  │                              │   │
│  │                          │  │                              │   │
│  │                          │  │  [НАСТРОИТЬ Button]          │   │
│  │                          │  │                              │   │
│  │                          │  │  [БРОСИТЬ Button]            │   │
│  │                          │  │                              │   │
│  └──────────────────────────┘  └──────────────────────────────┘   │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘

Settings Panel (Slides from right):
┌─────────────────────────────────────────────────────────────────────┐
│                                                                     │
│  ┌──────────┐  ┌────────────────────┐  ┌──────────────────────┐   │
│  │          │  │                    │  │  ⚙ НАСТРОЙКИ        │   │
│  │ History  │  │  3D Dice Viewport  │  │                      │   │
│  │          │  │  (Compressed)      │  │  Кубиков: [2]        │   │
│  │          │  │                    │  │  Граней: [d6 ▼]      │   │
│  │          │  │                    │  │                      │   │
│  │          │  │                    │  │  [Больше ▼]          │   │
│  │          │  │                    │  │                      │   │
│  │          │  │                    │  │  Фильтр: [____]      │   │
│  │          │  │                    │  │                      │   │
│  │          │  │                    │  │  ┌─ Грань 1 ───┐    │   │
│  │          │  │                    │  │  │ Текст: [1]   │    │   │
│  │          │  │                    │  │  │ Шанс: 16.7%  │    │   │
│  │          │  │                    │  │  └──────────────┘    │   │
│  │          │  │                    │  │  ┌─ Грань 2 ───┐    │   │
│  │          │  │                    │  │  │ Текст: [2]   │    │   │
│  │          │  │                    │  │  │ Шанс: 16.7%  │    │   │
│  └──────────┘  └────────────────────┘  │  └──────────────┘    │   │
│                                        │  ...                 │   │
│                                        │  [Сохранить]         │   │
│                                        │  [X Закрыть]         │   │
│                                        └──────────────────────┘   │
└─────────────────────────────────────────────────────────────────────┘
```

### Responsive Behavior

**Desktop (>1200px):**
- History panel: 20% ширины (слева)
- Dice viewport: 60% ширины (центр)
- Settings panel: 20% ширины (выдвигается справа, сжимает dice viewport до 40%)

**Tablet (768px - 1200px):**
- History panel: 30% ширины (слева)
- Dice viewport: 70% ширины
- Settings panel: overlay поверх dice viewport

**Mobile (<768px):**
- History panel: скрывается, доступна через кнопку
- Dice viewport: 100% ширины
- Settings panel: full-screen overlay


### Animation Design

#### Roll Animation
1. **Pre-roll (0-200ms):** Кубики слегка поднимаются
2. **Roll (200-1500ms):** Кубики вращаются случайным образом
3. **Settle (1500-2000ms):** Кубики замедляются и останавливаются на результате
4. **Result Display (2000ms+):** Финальный результат подсвечивается

#### Settings Panel Animation
- **Open:** Slide-in from right (300ms ease-out)
- **Close:** Slide-out to right (300ms ease-in)
- **Dice viewport compression:** Smooth width transition (300ms)

#### Face Content Update
- **Real-time update:** Изменения в настройках мгновенно отражаются на 3D модели
- **Texture loading:** Fade-in для изображений (200ms)

### Color Scheme

**Primary Colors:**
- Background: `#1a1a2e` (темно-синий)
- Primary: `#16213e` (синий)
- Accent: `#0f3460` (голубой)
- Highlight: `#e94560` (красный)

**Text Colors:**
- Primary text: `#ffffff`
- Secondary text: `#a0a0a0`
- Disabled text: `#666666`

**Dice Colors:**
- Default: `#ffffff` (белый)
- Dots/Numbers: `#000000` (черный)
- Custom faces: User-defined

**UI Elements:**
- Button primary: `#e94560`
- Button hover: `#ff6b81`
- Input border: `#0f3460`
- Input focus: `#e94560`

## Error Handling

### Frontend Error Handling

#### Network Errors
```javascript
try {
  const response = await fetch('/api/dice/roll', options);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
  }
  const data = await response.json();
} catch (error) {
  if (error.name === 'TypeError') {
    // Network error
    showNotification('Ошибка сети. Проверьте подключение.', 'error');
  } else {
    // Server error
    showNotification('Ошибка сервера. Попробуйте позже.', 'error');
  }
}
```

#### Validation Errors
- Username validation: Проверка уникальности, длины (3-20 символов)
- Password validation: Минимум 6 символов
- Dice count validation: 1-10 кубиков
- Face count validation: Только стандартные типы (d4, d6, d8, d10, d12, d20, d100)
- Probability validation: Сумма всех вероятностей = 100%
- Image upload validation: Размер < 5MB, форматы: JPEG, PNG, GIF, WebP


#### Three.js Errors
```javascript
try {
  renderer.render(scene, camera);
} catch (error) {
  console.error('WebGL rendering error:', error);
  showNotification('Ошибка 3D рендеринга. Обновите браузер.', 'error');
  // Fallback to 2D representation
  use2DFallback();
}
```

### Backend Error Handling

#### Authentication Errors
```python
@app.errorhandler(401)
def unauthorized(error):
    return jsonify({
        'success': False,
        'message': 'Неверные учётные данные'
    }), 401

@app.errorhandler(403)
def forbidden(error):
    return jsonify({
        'success': False,
        'message': 'Доступ запрещён'
    }), 403
```

#### Database Errors
```python
try:
    db.session.commit()
except IntegrityError:
    db.session.rollback()
    return jsonify({
        'success': False,
        'message': 'Пользователь с таким именем уже существует'
    }), 400
except Exception as e:
    db.session.rollback()
    app.logger.error(f'Database error: {str(e)}')
    return jsonify({
        'success': False,
        'message': 'Ошибка базы данных'
    }), 500
```

#### File Upload Errors
```python
ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'gif', 'webp'}
MAX_FILE_SIZE = 5 * 1024 * 1024  # 5MB

def validate_image(file):
    if not file:
        raise ValueError('Файл не предоставлен')
    
    if file.content_length > MAX_FILE_SIZE:
        raise ValueError('Размер файла превышает 5MB')
    
    ext = file.filename.rsplit('.', 1)[1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise ValueError('Недопустимый формат файла')
    
    return True
```

## Security Considerations

### Authentication Security
- **Password Hashing:** Использование `werkzeug.security.generate_password_hash` с алгоритмом pbkdf2:sha256
- **Session Tokens:** Генерация криптографически безопасных токенов с использованием `secrets.token_urlsafe(32)`
- **Token Expiration:** Токены истекают через 24 часа
- **HTTPS Only:** В production все запросы должны идти через HTTPS

### Input Validation
- **SQL Injection Prevention:** Использование параметризованных запросов через SQLAlchemy ORM
- **XSS Prevention:** Санитизация пользовательского ввода, использование `textContent` вместо `innerHTML`
- **CSRF Protection:** Flask-WTF CSRF tokens для форм

### File Upload Security
- **File Type Validation:** Проверка MIME-типа и расширения файла
- **File Size Limits:** Максимум 5MB на изображение
- **Filename Sanitization:** Использование `werkzeug.utils.secure_filename`
- **Storage Isolation:** Загруженные файлы хранятся вне корня веб-сервера

### Rate Limiting
```python
from flask_limiter import Limiter

limiter = Limiter(
    app,
    key_func=lambda: request.headers.get('Authorization', 'anonymous')
)

@app.route('/api/auth/login', methods=['POST'])
@limiter.limit("5 per minute")
def login():
    # Login logic
    pass

@app.route('/api/dice/roll', methods=['POST'])
@limiter.limit("60 per minute")
def roll_dice():
    # Roll logic
    pass
```


## Performance Optimization

### Frontend Optimization

#### Three.js Performance
- **Geometry Reuse:** Кэширование геометрий для стандартных типов кубиков
- **Texture Optimization:** Сжатие изображений до 512x512px
- **Render Loop:** Рендеринг только при изменениях (не постоянный loop)
- **Object Pooling:** Переиспользование объектов кубиков при изменении количества

```javascript
class DicePool {
  constructor() {
    this.pool = [];
    this.active = [];
  }
  
  acquire(count) {
    while (this.active.length < count) {
      const die = this.pool.pop() || this.createDie();
      this.active.push(die);
    }
    while (this.active.length > count) {
      const die = this.active.pop();
      this.pool.push(die);
    }
  }
}
```

#### Asset Loading
- **Lazy Loading:** Загрузка Three.js только после аутентификации
- **Image Preloading:** Предзагрузка пользовательских изображений граней
- **Code Splitting:** Разделение кода на модули (auth, dice, settings)

#### State Management
- **Debouncing:** Задержка сохранения настроек на 500ms после последнего изменения
- **Throttling:** Ограничение частоты обновления 3D модели до 60 FPS
- **Memoization:** Кэширование вычисленных вероятностей

### Backend Optimization

#### Database Optimization
```sql
-- Индексы для быстрого поиска
CREATE INDEX idx_users_username ON users(username);
CREATE INDEX idx_sessions_token ON sessions(token);
CREATE INDEX idx_sessions_expires ON sessions(expires_at);
CREATE INDEX idx_dice_configs_user ON dice_configs(user_id);
```

#### Caching Strategy
```python
from functools import lru_cache

@lru_cache(maxsize=1000)
def get_user_config(user_id):
    # Кэширование конфигураций пользователей
    return db.query(DiceConfig).filter_by(user_id=user_id).first()
```

#### Connection Pooling
```python
# SQLAlchemy connection pool
app.config['SQLALCHEMY_POOL_SIZE'] = 10
app.config['SQLALCHEMY_POOL_RECYCLE'] = 3600
app.config['SQLALCHEMY_POOL_TIMEOUT'] = 30
```

## Testing Strategy

### Unit Tests

#### Frontend Unit Tests
```javascript
// Example: RollEngine tests
describe('RollEngine', () => {
  test('generateWeightedResult respects probabilities', () => {
    const probabilities = [1.0, 0, 0, 0, 0, 0]; // 100% на грань 1
    const results = [];
    for (let i = 0; i < 100; i++) {
      results.push(engine.generateWeightedResult(probabilities));
    }
    expect(results.every(r => r === 0)).toBe(true);
  });
  
  test('validateDiceConfig rejects invalid configs', () => {
    const invalidConfig = { count: -1, faceCount: 7 };
    expect(() => engine.validateDiceConfig(invalidConfig)).toThrow();
  });
});
```

#### Backend Unit Tests
```python
# Example: AuthService tests
def test_register_unique_username():
    # Попытка регистрации с существующим username
    response = client.post('/api/auth/register', json={
        'username': 'existing_user',
        'password': 'password123'
    })
    assert response.status_code == 400
    assert 'уже существует' in response.json['message']

def test_login_invalid_credentials():
    response = client.post('/api/auth/login', json={
        'username': 'user',
        'password': 'wrong_password'
    })
    assert response.status_code == 401
```


### Integration Tests

#### End-to-End Flow Tests
```javascript
// Example: Complete user flow
describe('User Flow', () => {
  test('user can register, configure dice, and roll', async () => {
    // 1. Register
    await page.goto('http://localhost:5000');
    await page.fill('#username', 'testuser');
    await page.fill('#password', 'password123');
    await page.click('#registerBtn');
    
    // 2. Configure dice
    await page.click('#settingsBtn');
    await page.selectOption('#faceCount', 'd20');
    await page.fill('#diceCount', '3');
    await page.click('#saveSettingsBtn');
    
    // 3. Roll dice
    await page.click('#rollBtn');
    await page.waitForSelector('.roll-result');
    
    // 4. Verify history
    const historyItems = await page.$$('.history-item');
    expect(historyItems.length).toBe(1);
  });
});
```

#### API Integration Tests
```python
# Example: Full API flow
def test_user_workflow():
    # Register
    response = client.post('/api/auth/register', json={
        'username': 'testuser',
        'password': 'password123'
    })
    assert response.status_code == 200
    
    # Login
    response = client.post('/api/auth/login', json={
        'username': 'testuser',
        'password': 'password123'
    })
    token = response.json['token']
    
    # Save config
    response = client.post('/api/user/config', 
        headers={'Authorization': f'Bearer {token}'},
        json={'diceConfig': {'count': 2, 'faceCount': 6}}
    )
    assert response.status_code == 200
    
    # Roll dice
    response = client.post('/api/dice/roll',
        headers={'Authorization': f'Bearer {token}'},
        json={'diceConfig': {'count': 2, 'faceCount': 6}}
    )
    assert len(response.json['results']) == 2
```

### Manual Testing Checklist

#### Authentication
- [ ] Регистрация с уникальным username
- [ ] Регистрация с существующим username (должна быть ошибка)
- [ ] Вход с правильными credentials
- [ ] Вход с неправильными credentials (должна быть ошибка)
- [ ] Выход из системы

#### Dice Configuration
- [ ] Изменение количества кубиков (1-10)
- [ ] Изменение типа кубика (d4, d6, d8, d10, d12, d20, d100)
- [ ] Визуальное обновление при изменении количества кубиков
- [ ] Визуальное обновление при изменении типа кубика

#### Advanced Settings
- [ ] Открытие расширенных настроек через кнопку "Больше"
- [ ] Фильтрация граней по номеру
- [ ] Изменение текста на грани
- [ ] Загрузка изображения на грань
- [ ] Изменение вероятности грани
- [ ] Автоматический пересчёт вероятностей других граней
- [ ] Установка вероятности 100% на одну грань (остальные должны стать 0%)
- [ ] Мгновенное обновление 3D модели при изменении граней

#### Rolling
- [ ] Бросок кубиков с анимацией
- [ ] Корректное отображение результатов
- [ ] Добавление результата в историю
- [ ] Соблюдение настроенных вероятностей (статистическая проверка)

#### UI/UX
- [ ] Открытие панели настроек (slide-in справа)
- [ ] Сжатие dice viewport при открытии настроек
- [ ] Закрытие панели настроек
- [ ] Плавность всех анимаций
- [ ] Отсутствие прокрутки на странице
- [ ] История бросков отображается слева от кубика
- [ ] Responsive поведение на разных размерах экрана

#### Performance
- [ ] 3D рендеринг работает плавно (30+ FPS)
- [ ] Загрузка приложения < 2 секунд
- [ ] Отклик на действия пользователя < 100ms
- [ ] Анимация панели настроек < 300ms

## Deployment Considerations

### Production Environment

#### Backend Deployment
- **Platform:** Render.com, Railway.app, или Heroku
- **Environment Variables:**
  - `DATABASE_URL`: URL базы данных PostgreSQL (для production)
  - `SECRET_KEY`: Секретный ключ Flask
  - `FLASK_ENV`: production
  - `MAX_UPLOAD_SIZE`: 5242880 (5MB)

#### Frontend Deployment
- **Platform:** Netlify, Vercel, или GitHub Pages
- **Build Configuration:**
  - Build command: `npm run build` (если используется bundler)
  - Publish directory: `client/`
  - Environment variables: `REACT_APP_API_URL` (URL backend API)

#### Database Migration
```python
# Migration from SQLite to PostgreSQL for production
# Use Flask-Migrate or Alembic

from flask_migrate import Migrate

migrate = Migrate(app, db)

# Commands:
# flask db init
# flask db migrate -m "Initial migration"
# flask db upgrade
```

### Monitoring and Logging

#### Backend Logging
```python
import logging

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
    handlers=[
        logging.FileHandler('app.log'),
        logging.StreamHandler()
    ]
)

logger = logging.getLogger(__name__)

# Log important events
logger.info(f'User {user_id} logged in')
logger.warning(f'Failed login attempt for username: {username}')
logger.error(f'Database error: {str(e)}')
```

#### Frontend Error Tracking
```javascript
// Global error handler
window.addEventListener('error', (event) => {
  console.error('Global error:', event.error);
  // Send to error tracking service (e.g., Sentry)
  trackError({
    message: event.error.message,
    stack: event.error.stack,
    url: window.location.href
  });
});
```

## Future Enhancements

### Phase 2 Features
1. **Multiplayer Support:** Синхронизация бросков между пользователями в реальном времени
2. **Dice Templates:** Предустановленные шаблоны кубиков для популярных игр
3. **Statistics Dashboard:** Визуализация статистики бросков
4. **Dice Collections:** Сохранение нескольких наборов кубиков
5. **Sound Effects:** Звуковые эффекты при броске
6. **Themes:** Темная/светлая тема, кастомные цветовые схемы
7. **Export/Import:** Экспорт и импорт конфигураций кубиков
8. **Mobile App:** Native мобильное приложение (React Native)

### Technical Debt
- Добавить TypeScript для type safety
- Внедрить state management library (Redux/MobX)
- Добавить E2E тесты с Playwright/Cypress
- Оптимизировать bundle size с code splitting
- Добавить Service Worker для offline support
- Внедрить CI/CD pipeline

## Conclusion

Этот дизайн обеспечивает полную реализацию всех требований из requirements.md:
- ✅ Система аутентификации с уникальными username
- ✅ 3D визуализация кубиков с Three.js
- ✅ Single-page интерфейс без прокрутки
- ✅ Выдвижная панель настроек справа
- ✅ История бросков слева от кубика
- ✅ Настройка количества кубиков и граней
- ✅ Расширенные настройки граней с фильтром
- ✅ Кастомизация граней (текст/изображения)
- ✅ Настройка вероятностей выпадения
- ✅ Сохранение настроек на сервере
- ✅ Анимация бросков
- ✅ Responsive дизайн

Архитектура спроектирована с учётом масштабируемости, производительности и безопасности.
