# Design Document - Multiplayer Feature

## Overview

Multiplayer functionality will use WebSockets (Flask-SocketIO) for real-time communication. Users can create rooms, share links, and see synchronized dice rolls.

## Architecture

### Technology Stack

- **Backend:** Flask-SocketIO for WebSocket support
- **Frontend:** Socket.IO client library
- **Database:** SQLite for room persistence
- **Protocol:** WebSocket with fallback to long-polling

### Component Diagram

```
Client A                    Server                      Client B
   |                          |                            |
   |-- Create Room ---------->|                            |
   |<-- Room Code + Link ------|                            |
   |                          |                            |
   |                          |<-- Join Room (code) -------|
   |<-- User Joined Event -----|                            |
   |                          |----> User Joined Event --->|
   |                          |                            |
   |-- Roll Dice ------------->|                            |
   |                          |----> Roll Event ---------->|
   |                          |                            |
```

## Components and Interfaces

### 1. Backend Components

#### Database Models

**Room Model:**
```python
class Room(db.Model):
    id = Column(Integer, primary_key=True)
    code = Column(String(8), unique=True)  # e.g., "ABC123XY"
    host_id = Column(Integer, ForeignKey('user.id'))
    created_at = Column(DateTime)
    last_activity = Column(DateTime)
    is_active = Column(Boolean, default=True)
```

**RoomParticipant Model:**
```python
class RoomParticipant(db.Model):
    id = Column(Integer, primary_key=True)
    room_id = Column(Integer, ForeignKey('room.id'))
    user_id = Column(Integer, ForeignKey('user.id'))
    joined_at = Column(DateTime)
    is_connected = Column(Boolean, default=True)
```

#### SocketIO Events

**Server Events:**
- `create_room` - Create new room
- `join_room` - Join existing room
- `leave_room` - Leave room
- `roll_dice` - Broadcast dice roll
- `change_dice_type` - Host changes dice type (host only)
- `disconnect` - Handle disconnection

**Client Events:**
- `room_created` - Room successfully created
- `room_joined` - Successfully joined room
- `user_joined` - Another user joined
- `user_left` - User left room
- `dice_rolled` - Someone rolled dice (includes animation trigger)
- `dice_type_changed` - Dice type changed by host
- `error` - Error occurred

### 2. Frontend Components

#### UI Elements

**Room Controls:**
- "Create Room" button
- "Join Room" input field
- "Copy Link" button
- "Leave Room" button
- Participants panel toggle button

**Room Display:**
- Room code display
- Participant count indicator (always visible)
- Collapsible participants panel with:
  - Active participants list with usernames
  - Host indicator
  - Connection status icons

**Dice Controls (Host Only):**
- Dice type selector (d4, d6, d8, d10, d12, d20, d100, custom)
- Number of dice selector
- Disabled for non-host participants

#### State Management

```javascript
state.multiplayer = {
    isInRoom: false,
    roomCode: null,
    isHost: false,
    participants: [],
    socket: null,
    participantsPanelVisible: true,
    currentDiceType: 'd6',
    currentDiceCount: 1
}
```

## Data Models

### WebSocket Message Formats

**Create Room:**
```json
{
  "event": "create_room",
  "data": {
    "userId": 123,
    "username": "Player1"
  }
}
```

**Room Created Response:**
```json
{
  "success": true,
  "roomCode": "ABC123XY",
  "shareLink": "http://127.0.0.1:5000/?room=ABC123XY"
}
```

**Dice Roll Broadcast:**
```json
{
  "event": "dice_rolled",
  "data": {
    "username": "Player1",
    "results": [3, 5, 2],
    "sum": 10,
    "diceType": "d6",
    "diceCount": 3,
    "timestamp": "2025-12-03T10:30:00Z",
    "triggerAnimation": true
  }
}
```

**Dice Type Change (Host Only):**
```json
{
  "event": "change_dice_type",
  "data": {
    "diceType": "d20",
    "diceCount": 2
  }
}
```

**Dice Type Changed Response:**
```json
{
  "event": "dice_type_changed",
  "data": {
    "diceType": "d20",
    "diceCount": 2,
    "changedBy": "Player1"
  }
}
```

## Error Handling

### Error Cases

1. **Room Not Found:** Display "Комната не найдена"
2. **Room Full:** Display "Комната заполнена (макс. 10 игроков)"
3. **Connection Lost:** Auto-reconnect with exponential backoff
4. **Invalid Room Code:** Display "Неверный код комнаты"

## Testing Strategy

### Manual Testing

1. Create room in one browser
2. Join room from another browser (incognito)
3. Roll dice in both browsers
4. Verify both see each other's rolls
5. Test disconnect/reconnect

## Implementation Notes

### WebSocket Setup

```python
# server/app.py
from flask_socketio import SocketIO, emit, join_room, leave_room

socketio = SocketIO(app, cors_allowed_origins="*")
```

### Room Code Generation

- 8 characters: uppercase letters and numbers
- Format: ABC123XY
- Collision check in database

### Animation Synchronization

- Server broadcasts roll event with `triggerAnimation: true`
- All clients receive event simultaneously
- Clients trigger 3D animation on receipt
- Animation duration: ~2 seconds
- Results displayed after animation completes
- Target synchronization: within 100ms across clients

### Dice Type Control

- Only host can change dice type/count
- Non-host participants have disabled controls
- Server validates host status before broadcasting changes
- All participants' UI updates automatically on dice type change

### UI Behavior

- Participants panel:
  - Collapsible with smooth animation
  - Shows participant count when collapsed
  - Remembers state in session storage
  - Toggle button always visible
- Dice controls:
  - Enabled for host
  - Disabled (grayed out) for participants
  - Visual indicator showing host status

### Performance

- Max 10 participants per room
- Auto-cleanup inactive rooms after 5 minutes
- Efficient broadcast (only to room participants)
- Animation synchronization tolerance: 100ms
