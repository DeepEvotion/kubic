# Requirements Document

## Introduction

Веб-приложение для генератора бросков кубиков для настольных игр. Приложение позволяет пользователям бросать кубики с различными настройками, включая количество кубиков, количество граней, кастомизацию граней (текст/изображения) и настройку вероятностей выпадения. Все функции размещены на одной странице без прокрутки.

## Glossary

- **Dice Roller System** (Система генератора кубиков): Веб-приложение для симуляции бросков игральных кубиков
- **User** (Пользователь): Зарегистрированный пользователь системы
- **Die/Dice** (Кубик/Кубики): 3D визуализация игрального кубика с настраиваемым количеством граней
- **Face** (Грань): Одна сторона кубика с настраиваемым содержимым и вероятностью
- **Roll** (Бросок): Действие генерации случайного результата на основе настроек кубика
- **Settings Panel** (Панель настроек): Выдвижная панель справа для конфигурации кубиков
- **Roll History** (История бросков): Список предыдущих результатов бросков
- **Probability** (Вероятность): Шанс выпадения конкретной грани кубика (в процентах)

## Requirements

### Requirement 1

**User Story:** Как новый пользователь, я хочу зарегистрироваться с уникальным именем пользователя и паролем, чтобы получить доступ к приложению

#### Acceptance Criteria

1. THE Dice Roller System SHALL display a registration form with username and password fields before granting access to the main application
2. WHEN a user submits a registration form, THE Dice Roller System SHALL validate that the username is unique across all registered users
3. IF a username already exists in the database, THEN THE Dice Roller System SHALL display an error message and prevent registration
4. WHEN registration data is valid, THE Dice Roller System SHALL create a new user account and redirect to the main application interface
5. THE Dice Roller System SHALL store user credentials securely in the database

### Requirement 2

**User Story:** Как зарегистрированный пользователь, я хочу войти в систему с моими учётными данными, чтобы получить доступ к моим настройкам кубиков

#### Acceptance Criteria

1. THE Dice Roller System SHALL display a login form with username and password fields for returning users
2. WHEN a user submits valid login credentials, THE Dice Roller System SHALL authenticate the user and grant access to the main application
3. IF login credentials are invalid, THEN THE Dice Roller System SHALL display an error message and prevent access
4. WHEN a user successfully logs in, THE Dice Roller System SHALL load the user's saved dice configurations

### Requirement 3

**User Story:** Как пользователь, я хочу видеть все элементы интерфейса на одной странице без прокрутки, чтобы иметь быстрый доступ ко всем функциям

#### Acceptance Criteria

1. THE Dice Roller System SHALL display all interface elements within the viewport without requiring vertical or horizontal scrolling
2. THE Dice Roller System SHALL use a responsive layout that adapts to different screen sizes while maintaining single-page visibility
3. WHEN the settings panel is opened, THE Dice Roller System SHALL compress and shift the dice display area to the left to accommodate the panel
4. THE Dice Roller System SHALL maintain visibility of the dice area, settings panel, and roll history simultaneously when all are active

### Requirement 4

**User Story:** Как пользователь, я хочу видеть 3D визуализацию кубика на главном экране, чтобы получить реалистичный опыт броска кубика

#### Acceptance Criteria

1. WHEN a user accesses the main application, THE Dice Roller System SHALL display a 3D rendered die in the central viewing area
2. THE Dice Roller System SHALL render the die with visible faces showing current face content (numbers, text, or images)
3. WHEN a roll is performed, THE Dice Roller System SHALL animate the die with a rolling motion before displaying the result
4. THE Dice Roller System SHALL update the 3D die visualization in real-time when face content is modified in settings

### Requirement 5

**User Story:** Как пользователь, я хочу настроить количество кубиков для броска, чтобы симулировать различные игровые сценарии

#### Acceptance Criteria

1. THE Dice Roller System SHALL provide a control in the settings panel to specify the number of dice to roll
2. WHEN a user changes the dice count, THE Dice Roller System SHALL update the visual display to show the specified number of 3D dice
3. THE Dice Roller System SHALL support a minimum of 1 die and a maximum of 10 dice per roll
4. WHEN multiple dice are displayed, THE Dice Roller System SHALL arrange them in a visually clear layout within the dice viewing area

### Requirement 6

**User Story:** Как пользователь, я хочу настроить количество граней кубика, чтобы использовать различные типы игральных костей (d4, d6, d8, d10, d12, d20, d100)

#### Acceptance Criteria

1. THE Dice Roller System SHALL provide a control in the settings panel to select the number of faces for each die
2. THE Dice Roller System SHALL support standard die types: d4 (4 faces), d6 (6 faces), d8 (8 faces), d10 (10 faces), d12 (12 faces), d20 (20 faces), d100 (100 faces)
3. WHEN a user changes the face count, THE Dice Roller System SHALL update the 3D die model to reflect the new geometry
4. THE Dice Roller System SHALL initialize each face with default sequential numbering based on the face count

### Requirement 7

**User Story:** Как пользователь, я хочу открыть панель настроек нажатием на кнопку "НАСТРОИТЬ", чтобы получить доступ к конфигурации кубиков

#### Acceptance Criteria

1. THE Dice Roller System SHALL display a prominent "НАСТРОИТЬ" button near the dice viewing area
2. WHEN a user clicks the "НАСТРОИТЬ" button, THE Dice Roller System SHALL slide the settings panel in from the right side of the screen
3. WHEN the settings panel opens, THE Dice Roller System SHALL shift the dice viewing area to the left and compress its width to accommodate the panel
4. WHEN a user closes the settings panel, THE Dice Roller System SHALL restore the dice viewing area to its original size and position
5. THE Dice Roller System SHALL animate the panel transition smoothly over a duration of 300 milliseconds

### Requirement 8

**User Story:** Как пользователь, я хочу получить доступ к расширенным настройкам через кнопку "Больше", чтобы настроить индивидуальные грани кубика

#### Acceptance Criteria

1. THE Dice Roller System SHALL display a "Больше" button within the settings panel
2. WHEN a user clicks the "Больше" button, THE Dice Roller System SHALL expand the settings panel to reveal advanced face configuration options
3. THE Dice Roller System SHALL display a list of all faces with individual configuration controls for each face
4. WHEN dice have many faces (more than 20), THE Dice Roller System SHALL provide filtering options to navigate face configurations efficiently

### Requirement 9

**User Story:** Как пользователь, я хочу настроить вероятность выпадения каждой грани кубика, чтобы создать взвешенные броски для специальных игровых механик

#### Acceptance Criteria

1. THE Dice Roller System SHALL provide a probability input control for each face in the advanced settings
2. WHEN a user modifies the probability of one face, THE Dice Roller System SHALL automatically recalculate and adjust the probabilities of all other faces to maintain a total of 100 percent
3. WHEN a user sets a face probability to 100 percent, THE Dice Roller System SHALL set all other face probabilities to 0 percent
4. THE Dice Roller System SHALL use the configured probabilities when generating roll results
5. THE Dice Roller System SHALL display the current probability percentage for each face clearly in the interface

### Requirement 10

**User Story:** Как пользователь, я хочу кастомизировать содержимое каждой грани кубика текстом или изображением, чтобы создать уникальные кубики для моих игр

#### Acceptance Criteria

1. THE Dice Roller System SHALL provide an input control for each face to enter custom text content
2. THE Dice Roller System SHALL provide an image upload control for each face to set custom image content
3. WHEN a user updates face content (text or image), THE Dice Roller System SHALL immediately update the 3D die visualization to reflect the change
4. THE Dice Roller System SHALL support common image formats (JPEG, PNG, GIF, WebP) for face images
5. THE Dice Roller System SHALL display the custom content on the corresponding face of the 3D die model

### Requirement 11

**User Story:** Как пользователь, я хочу выполнить бросок кубика и увидеть анимированный результат, чтобы получить случайный результат для моей игры

#### Acceptance Criteria

1. THE Dice Roller System SHALL provide a clearly visible button to initiate a dice roll
2. WHEN a user initiates a roll, THE Dice Roller System SHALL generate a random result for each die based on configured face probabilities
3. WHEN a roll is initiated, THE Dice Roller System SHALL animate each die with a rolling motion for a duration between 1 and 2 seconds
4. WHEN the roll animation completes, THE Dice Roller System SHALL display the final result clearly on each die
5. THE Dice Roller System SHALL add the roll result to the roll history immediately after the animation completes

### Requirement 12

**User Story:** Как пользователь, я хочу видеть историю моих бросков справа от окна кубика, чтобы отслеживать предыдущие результаты

#### Acceptance Criteria

1. THE Dice Roller System SHALL display a roll history panel to the right of the dice viewing area
2. WHEN a roll is completed, THE Dice Roller System SHALL add the result to the top of the roll history list
3. THE Dice Roller System SHALL display each history entry with the timestamp and the result for each die
4. THE Dice Roller System SHALL maintain roll history for the current session
5. WHEN the roll history exceeds 20 entries, THE Dice Roller System SHALL display a scrollable list while keeping the most recent entries visible

### Requirement 13

**User Story:** Как пользователь, я хочу чтобы мои настройки кубиков сохранялись между сеансами, чтобы не настраивать их заново при каждом входе

#### Acceptance Criteria

1. WHEN a user modifies dice configuration settings, THE Dice Roller System SHALL save the changes to the server database
2. WHEN a user logs in, THE Dice Roller System SHALL load the user's saved dice configurations from the database
3. THE Dice Roller System SHALL persist the following settings: dice count, face count, face content (text and images), and face probabilities
4. WHEN a user logs out and logs back in, THE Dice Roller System SHALL restore all saved settings exactly as they were configured

### Requirement 14

**User Story:** Как пользователь, я хочу чтобы приложение работало плавно и отзывчиво, чтобы получить приятный пользовательский опыт

#### Acceptance Criteria

1. THE Dice Roller System SHALL render 3D dice animations at a minimum of 30 frames per second on modern browsers
2. WHEN a user interacts with settings controls, THE Dice Roller System SHALL respond to input within 100 milliseconds
3. THE Dice Roller System SHALL complete settings panel animations within 300 milliseconds
4. THE Dice Roller System SHALL load the main application interface within 2 seconds after successful authentication
