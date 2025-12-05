"""
Dice Roller Server - Flask Backend with Database
"""
from flask import Flask, jsonify, send_from_directory, request
from flask_cors import CORS
from flask_socketio import SocketIO, emit, join_room, leave_room
from database import db, init_db, User, DiceConfig, DiceFace, Session, Room, RoomParticipant
import os
import secrets
import string
from datetime import datetime, timedelta

# Initialize Flask app
app = Flask(__name__, static_folder='../client')
app.config['SECRET_KEY'] = os.environ.get('SECRET_KEY', 'dice-roller-secret-key-dev')

# Database configuration
basedir = os.path.abspath(os.path.dirname(__file__))
app.config['SQLALCHEMY_DATABASE_URI'] = f'sqlite:///{os.path.join(basedir, "dice_roller.db")}'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

# Enable CORS
CORS(app)

# Initialize SocketIO with CORS support
socketio = SocketIO(app, cors_allowed_origins="*", async_mode='threading')

# Initialize database
init_db(app)

# Dice types configuration
DICE_TYPES = {
    'd4': 4,
    'd6': 6,
    'd8': 8,
    'd10': 10,
    'd12': 12,
    'd20': 20,
    'd100': 100
}


# ============================================================================
# STATIC FILE ROUTES
# ============================================================================

@app.route('/')
def index():
    """Serve index.html"""
    return send_from_directory(app.static_folder, 'index.html')


@app.route('/<path:path>')
def serve_static(path):
    """Serve static files"""
    return send_from_directory(app.static_folder, path)


# ============================================================================
# ACHIEVEMENTS FILES
# ============================================================================

@app.route('/api/achievements/list')
def list_achievements():
    """Get list of achievement files organized by team member"""
    try:
        achievements_path = os.path.join(app.static_folder, 'images', 'achievements')
        
        if not os.path.exists(achievements_path):
            return jsonify({'success': True, 'members': []})
        
        members = [
            {'id': 'alexey', 'name': 'Бакланов Алексей', 'files': []},
            {'id': 'nikita', 'name': 'Скорых Никита', 'files': []},
            {'id': 'artem', 'name': 'Исаенко Артём', 'files': []}
        ]
        
        allowed_extensions = {'.jpg', '.jpeg', '.png', '.webp', '.pdf'}
        
        for member in members:
            member_path = os.path.join(achievements_path, member['id'])
            
            if os.path.exists(member_path) and os.path.isdir(member_path):
                for filename in os.listdir(member_path):
                    file_path = os.path.join(member_path, filename)
                    
                    # Skip directories and README
                    if os.path.isdir(file_path) or filename.lower() == 'readme.md':
                        continue
                    
                    # Check file extension
                    _, ext = os.path.splitext(filename)
                    if ext.lower() in allowed_extensions:
                        member['files'].append({
                            'filename': filename,
                            'type': 'pdf' if ext.lower() == '.pdf' else 'image',
                            'url': f'images/achievements/{member["id"]}/{filename}'
                        })
        
        return jsonify({'success': True, 'members': members})
    
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500


# ============================================================================
# HEALTH CHECK
# ============================================================================

@app.route('/api/health')
def health():
    """Health check endpoint"""
    return jsonify({
        'status': 'ok',
        'message': 'Dice Roller Server is running',
        'database': 'connected'
    })


# ============================================================================
# AUTHENTICATION ENDPOINTS
# ============================================================================

@app.route('/api/auth/register', methods=['POST'])
def register():
    """Register a new user"""
    try:
        data = request.get_json()
        username = data.get('username', '').strip()
        password = data.get('password', '')
        
        # Validation
        if not username or not password:
            return jsonify({'success': False, 'message': 'Username и password обязательны'}), 400
        
        if len(username) < 3 or len(username) > 20:
            return jsonify({'success': False, 'message': 'Username должен быть от 3 до 20 символов'}), 400
        
        if len(password) < 6:
            return jsonify({'success': False, 'message': 'Password должен быть минимум 6 символов'}), 400
        
        # Check if username exists
        existing_user = User.query.filter_by(username=username).first()
        if existing_user:
            return jsonify({'success': False, 'message': 'Пользователь с таким именем уже существует'}), 400
        
        # Create new user
        new_user = User(username=username)
        new_user.set_password(password)
        
        db.session.add(new_user)
        db.session.flush()  # Get user.id
        
        # Create default dice config
        default_config = DiceConfig(user_id=new_user.id, dice_count=1, face_count=6)
        db.session.add(default_config)
        db.session.flush()  # Get config.id
        
        # Create default faces for d6
        for i in range(6):
            face = DiceFace(
                config_id=default_config.id,
                face_index=i,
                content=str(i + 1),
                content_type='text',
                probability=100.0 / 6
            )
            db.session.add(face)
        
        db.session.commit()
        
        return jsonify({
            'success': True,
            'message': 'Регистрация успешна',
            'userId': new_user.id
        }), 200
        
    except Exception as e:
        db.session.rollback()
        print(f'Registration error: {str(e)}')
        return jsonify({'success': False, 'message': 'Ошибка сервера'}), 500


@app.route('/api/auth/login', methods=['POST'])
def login():
    """Login user"""
    try:
        data = request.get_json()
        username = data.get('username', '').strip()
        password = data.get('password', '')
        
        if not username or not password:
            return jsonify({'success': False, 'message': 'Username и password обязательны'}), 400
        
        # Find user
        user = User.query.filter_by(username=username).first()
        
        if not user or not user.check_password(password):
            return jsonify({'success': False, 'message': 'Неверные учётные данные'}), 401
        
        # Create session token
        token = secrets.token_urlsafe(32)
        expires_at = datetime.utcnow() + timedelta(hours=24)
        
        session = Session(user_id=user.id, token=token, expires_at=expires_at)
        db.session.add(session)
        db.session.commit()
        
        return jsonify({
            'success': True,
            'token': token,
            'userId': user.id,
            'username': user.username
        }), 200
        
    except Exception as e:
        db.session.rollback()
        print(f'Login error: {str(e)}')
        return jsonify({'success': False, 'message': 'Ошибка сервера'}), 500


@app.route('/api/auth/logout', methods=['POST'])
def logout():
    """Logout user"""
    try:
        data = request.get_json()
        token = data.get('token')
        
        if not token:
            return jsonify({'success': False, 'message': 'Token обязателен'}), 400
        
        # Delete session
        session = Session.query.filter_by(token=token).first()
        if session:
            db.session.delete(session)
            db.session.commit()
        
        return jsonify({'success': True, 'message': 'Выход выполнен'}), 200
        
    except Exception as e:
        db.session.rollback()
        print(f'Logout error: {str(e)}')
        return jsonify({'success': False, 'message': 'Ошибка сервера'}), 500


@app.route('/api/auth/verify', methods=['GET'])
def verify():
    """Verify authentication token"""
    try:
        auth_header = request.headers.get('Authorization')
        
        if not auth_header or not auth_header.startswith('Bearer '):
            return jsonify({'valid': False}), 401
        
        token = auth_header.split(' ')[1]
        
        session = Session.query.filter_by(token=token).first()
        
        if not session or session.is_expired():
            return jsonify({'valid': False}), 401
        
        return jsonify({
            'valid': True,
            'userId': session.user_id
        }), 200
        
    except Exception as e:
        print(f'Verify error: {str(e)}')
        return jsonify({'valid': False}), 401


# Helper function for authentication
def get_user_from_token(token):
    """Get user from authentication token"""
    session = Session.query.filter_by(token=token).first()
    if not session or session.is_expired():
        return None
    return db.session.get(User, session.user_id)


# ============================================================================
# DICE CONFIGURATION ENDPOINTS
# ============================================================================

@app.route('/api/user/config', methods=['GET'])
def get_config():
    """Get user's dice configuration"""
    try:
        auth_header = request.headers.get('Authorization')
        if not auth_header or not auth_header.startswith('Bearer '):
            return jsonify({'success': False, 'message': 'Unauthorized'}), 401
        
        token = auth_header.split(' ')[1]
        user = get_user_from_token(token)
        
        if not user:
            return jsonify({'success': False, 'message': 'Invalid token'}), 401
        
        # Get user's config
        config = DiceConfig.query.filter_by(user_id=user.id).first()
        
        if not config:
            return jsonify({'success': False, 'message': 'Config not found'}), 404
        
        return jsonify({
            'success': True,
            'diceConfig': config.to_dict()
        }), 200
        
    except Exception as e:
        print(f'Get config error: {str(e)}')
        return jsonify({'success': False, 'message': 'Ошибка сервера'}), 500


@app.route('/api/user/config', methods=['POST'])
def save_config():
    """Save user's dice configuration"""
    try:
        auth_header = request.headers.get('Authorization')
        if not auth_header or not auth_header.startswith('Bearer '):
            return jsonify({'success': False, 'message': 'Unauthorized'}), 401
        
        token = auth_header.split(' ')[1]
        user = get_user_from_token(token)
        
        if not user:
            return jsonify({'success': False, 'message': 'Invalid token'}), 401
        
        data = request.get_json()
        dice_config_data = data.get('diceConfig', {})
        
        # Get or create config
        config = DiceConfig.query.filter_by(user_id=user.id).first()
        if not config:
            config = DiceConfig(user_id=user.id)
            db.session.add(config)
        
        # Update config
        config.dice_count = dice_config_data.get('diceCount', 1)
        config.face_count = dice_config_data.get('faceCount', 6)
        config.updated_at = datetime.utcnow()
        
        # Delete old faces
        DiceFace.query.filter_by(config_id=config.id).delete()
        
        # Add new faces
        faces_data = dice_config_data.get('faces', [])
        for face_data in faces_data:
            face = DiceFace(
                config_id=config.id,
                face_index=face_data.get('index'),
                content=face_data.get('content'),
                content_type=face_data.get('contentType', 'text'),
                image_data=face_data.get('imageData'),  # Сохраняем imageData
                probability=face_data.get('probability', 0.0)
            )
            db.session.add(face)
        
        db.session.commit()
        
        return jsonify({
            'success': True,
            'message': 'Конфигурация сохранена'
        }), 200
        
    except Exception as e:
        db.session.rollback()
        print(f'Save config error: {str(e)}')
        return jsonify({'success': False, 'message': 'Ошибка сервера'}), 500


# ============================================================================
# DICE ROLL ENDPOINT
# ============================================================================

@app.route('/api/dice/roll', methods=['POST'])
def roll_dice():
    """Roll dice with weighted probabilities"""
    try:
        auth_header = request.headers.get('Authorization')
        if not auth_header or not auth_header.startswith('Bearer '):
            return jsonify({'success': False, 'message': 'Unauthorized'}), 401
        
        token = auth_header.split(' ')[1]
        user = get_user_from_token(token)
        
        if not user:
            return jsonify({'success': False, 'message': 'Invalid token'}), 401
        
        data = request.get_json()
        dice_config = data.get('diceConfig', {})
        
        dice_count = dice_config.get('diceCount', 1)
        faces = dice_config.get('faces', [])
        face_count = dice_config.get('faceCount', 6)
        
        # Если faces пустой, создаем стандартные грани
        if not faces:
            faces = [{'index': i, 'probability': 100.0 / face_count} for i in range(face_count)]
        
        # Generate weighted results
        import random
        results = []
        
        for _ in range(dice_count):
            # Create weighted choices
            face_indices = [f['index'] for f in faces]
            probabilities = [f['probability'] for f in faces]
            
            # Normalize probabilities
            total_prob = sum(probabilities)
            if total_prob > 0:
                normalized_probs = [p / total_prob for p in probabilities]
                result_index = random.choices(face_indices, weights=normalized_probs, k=1)[0]
            else:
                result_index = random.choice(face_indices)
            
            results.append(result_index + 1)  # +1 for display (1-indexed)
        
        return jsonify({
            'success': True,
            'results': results,
            'sum': sum(results),
            'timestamp': datetime.utcnow().isoformat()
        }), 200
        
    except Exception as e:
        print(f'Roll dice error: {str(e)}')
        return jsonify({'success': False, 'message': 'Ошибка сервера'}), 500



# ============================================================================
# MULTIPLAYER HELPER FUNCTIONS
# ============================================================================

def generate_room_code():
    """Generate unique 8-character room code"""
    while True:
        # Generate code: ABC123XY format
        code = ''.join(secrets.choice(string.ascii_uppercase + string.digits) for _ in range(8))
        
        # Check if code already exists
        existing_room = Room.query.filter_by(code=code).first()
        if not existing_room:
            return code


# ============================================================================
# WEBSOCKET HANDLERS
# ============================================================================

@socketio.on('connect')
def handle_connect():
    """Handle client connection"""
    print(f'🔌 Client connected: {request.sid}')
    emit('connected', {'message': 'Подключено к серверу'})


@socketio.on('create_room')
def handle_create_room(data):
    """Create a new multiplayer room"""
    try:
        user_id = data.get('userId')
        username = data.get('username')
        
        if not user_id:
            emit('error', {'message': 'Требуется ID пользователя'})
            return
        
        # Verify user exists
        user = db.session.get(User, user_id)
        if not user:
            emit('error', {'message': 'Пользователь не найден'})
            return
        
        # Generate unique room code
        room_code = generate_room_code()
        
        # Create room
        new_room = Room(code=room_code, host_id=user_id)
        db.session.add(new_room)
        db.session.flush()
        
        # Add host as first participant
        participant = RoomParticipant(
            room_id=new_room.id,
            user_id=user_id,
            socket_id=request.sid,
            is_connected=True
        )
        db.session.add(participant)
        db.session.commit()
        
        # Join socket.io room
        join_room(room_code)
        
        # Generate shareable link
        share_link = f'http://127.0.0.1:5000/?room={room_code}'
        
        print(f'🎲 Room created: {room_code} by {username}')
        
        emit('room_created', {
            'success': True,
            'roomCode': room_code,
            'shareLink': share_link,
            'room': new_room.to_dict()
        })
        
    except Exception as e:
        db.session.rollback()
        print(f'❌ Create room error: {str(e)}')
        emit('error', {'message': 'Не удалось создать комнату'})


@socketio.on('join_room')
def handle_join_room(data):
    """Join an existing multiplayer room"""
    try:
        room_code = data.get('roomCode')
        user_id = data.get('userId')
        username = data.get('username')
        
        if not room_code or not user_id:
            emit('error', {'message': 'Требуется код комнаты и ID пользователя'})
            return
        
        # Find room
        room = Room.query.filter_by(code=room_code, is_active=True).first()
        if not room:
            emit('error', {'message': 'Комната не найдена'})
            return
        
        # Check room capacity (max 10 participants)
        active_participants = RoomParticipant.query.filter_by(
            room_id=room.id,
            is_connected=True
        ).count()
        
        if active_participants >= 10:
            emit('error', {'message': 'Комната заполнена (макс. 10 игроков)'})
            return
        
        # Check if user already in room
        existing_participant = RoomParticipant.query.filter_by(
            room_id=room.id,
            user_id=user_id
        ).first()
        
        if existing_participant:
            # Reconnect existing participant
            existing_participant.socket_id = request.sid
            existing_participant.is_connected = True
        else:
            # Add new participant
            participant = RoomParticipant(
                room_id=room.id,
                user_id=user_id,
                socket_id=request.sid,
                is_connected=True
            )
            db.session.add(participant)
        
        # Update room activity
        room.last_activity = datetime.utcnow()
        db.session.commit()
        
        # Join socket.io room
        join_room(room_code)
        
        # Get all participants
        participants = RoomParticipant.query.filter_by(
            room_id=room.id,
            is_connected=True
        ).all()
        
        participants_list = [p.to_dict() for p in participants]
        
        print(f'🎲 {username} joined room: {room_code}')
        
        # ВАЖНО: Проверяем является ли пользователь хостом
        # Приводим к int для корректного сравнения
        is_host = (int(room.host_id) == int(user_id))
        
        print(f'🔑 User {username} (ID: {user_id}) joining room. Host ID: {room.host_id}. Is host: {is_host}')
        
        # Notify user they joined
        emit('room_joined', {
            'success': True,
            'room': room.to_dict(),
            'participants': participants_list,
            'isHost': is_host
        })
        
        # Get host's dice configuration (if available)
        host = db.session.get(User, room.host_id)
        host_config = None
        if host:
            config = DiceConfig.query.filter_by(user_id=host.id).first()
            if config:
                host_config = {
                    'diceType': f'd{config.face_count}',
                    'diceCount': config.dice_count
                }
        
        # Send current dice config to joining user
        if host_config:
            emit('dice_type_changed', {
                'diceType': host_config['diceType'],
                'diceCount': host_config['diceCount'],
                'changedBy': 'Host'
            })
        
        # Notify others in room
        emit('user_joined', {
            'userId': user_id,
            'username': username,
            'participants': participants_list
        }, room=room_code, skip_sid=request.sid)
        
    except Exception as e:
        db.session.rollback()
        print(f'❌ Join room error: {str(e)}')
        emit('error', {'message': 'Не удалось войти в комнату'})


@socketio.on('rejoin_room')
def handle_rejoin_room(data):
    """Rejoin room after page refresh - preserves host status"""
    try:
        room_code = data.get('roomCode')
        user_id = data.get('userId')
        username = data.get('username')
        
        if not room_code or not user_id:
            emit('error', {'message': 'Требуется код комнаты и ID пользователя'})
            return
        
        # Find room
        room = Room.query.filter_by(code=room_code, is_active=True).first()
        if not room:
            emit('error', {'message': 'Комната не найдена или неактивна'})
            return
        
        # Check if user is already a participant (reconnecting)
        existing_participant = RoomParticipant.query.filter_by(
            room_id=room.id,
            user_id=user_id
        ).first()
        
        if existing_participant:
            # Reconnect existing participant
            existing_participant.socket_id = request.sid
            existing_participant.is_connected = True
            print(f'🔄 {username} reconnected to room: {room_code}')
        else:
            # New participant joining
            participant = RoomParticipant(
                room_id=room.id,
                user_id=user_id,
                socket_id=request.sid,
                is_connected=True
            )
            db.session.add(participant)
            print(f'🎲 {username} joined room: {room_code}')
        
        # Update room activity
        room.last_activity = datetime.utcnow()
        db.session.commit()
        
        # Join socket.io room
        join_room(room_code)
        
        # Get all participants
        participants = RoomParticipant.query.filter_by(
            room_id=room.id,
            is_connected=True
        ).all()
        
        participants_list = [p.to_dict() for p in participants]
        
        # КРИТИЧЕСКИ ВАЖНО: Проверяем является ли пользователь хостом
        # Приводим к int для корректного сравнения
        is_host = (int(room.host_id) == int(user_id))
        
        print(f'🔑 User {username} (ID: {user_id}) rejoining room. Host ID: {room.host_id}. Is host: {is_host}')
        
        # Notify user they joined with correct host status
        emit('room_joined', {
            'success': True,
            'room': room.to_dict(),
            'participants': participants_list,
            'isHost': is_host
        })
        
        # Get host's dice configuration
        host = db.session.get(User, room.host_id)
        host_config = None
        if host:
            config = DiceConfig.query.filter_by(user_id=host.id).first()
            if config:
                host_config = {
                    'diceType': f'd{config.face_count}',
                    'diceCount': config.dice_count
                }
        
        # Send current dice config to rejoining user
        if host_config:
            emit('dice_type_changed', {
                'diceType': host_config['diceType'],
                'diceCount': host_config['diceCount'],
                'changedBy': 'Host'
            })
        
        # Notify others in room (only if new join, not reconnect)
        if not existing_participant:
            emit('user_joined', {
                'userId': user_id,
                'username': username,
                'participants': participants_list
            }, room=room_code, skip_sid=request.sid)
        
    except Exception as e:
        db.session.rollback()
        print(f'❌ Rejoin room error: {str(e)}')
        emit('error', {'message': 'Не удалось переподключиться к комнате'})


@socketio.on('roll_dice')
def handle_roll_dice(data):
    """Broadcast dice roll to all participants in room"""
    try:
        room_code = data.get('roomCode')
        user_id = data.get('userId')
        username = data.get('username')
        results = data.get('results')
        dice_sum = data.get('sum')
        dice_type = data.get('diceType')
        dice_count = data.get('diceCount', 1)
        
        if not room_code or not user_id:
            return
        
        # Verify room exists
        room = Room.query.filter_by(code=room_code, is_active=True).first()
        if not room:
            return
        
        # Update room activity
        room.last_activity = datetime.utcnow()
        db.session.commit()
        
        # Broadcast to all participants in room with animation trigger
        roll_data = {
            'userId': user_id,
            'username': username,
            'results': results,
            'sum': dice_sum,
            'diceType': dice_type,
            'diceCount': dice_count,
            'timestamp': datetime.utcnow().isoformat(),
            'triggerAnimation': True
        }
        
        print(f'🎲 {username} rolled {dice_count}{dice_type} in room {room_code}: {results} = {dice_sum}')
        
        emit('dice_rolled', roll_data, room=room_code)
        
    except Exception as e:
        db.session.rollback()
        print(f'❌ Roll dice error: {str(e)}')


@socketio.on('change_dice_type')
def handle_change_dice_type(data):
    """Handle dice type change (host only)"""
    try:
        room_code = data.get('roomCode')
        user_id = data.get('userId')
        dice_type = data.get('diceType')
        dice_count = data.get('diceCount', 1)
        dice_config = data.get('diceConfig')  # Полная конфигурация кубика
        
        if not room_code or not user_id or not dice_type:
            emit('error', {'message': 'Отсутствуют обязательные данные'})
            return
        
        # Find room
        room = Room.query.filter_by(code=room_code, is_active=True).first()
        if not room:
            emit('error', {'message': 'Комната не найдена'})
            return
        
        # Verify user is host
        # Приводим к int для корректного сравнения
        if int(room.host_id) != int(user_id):
            emit('error', {'message': 'Только хост может изменять настройки кубика'})
            return
        
        # Get username
        user = db.session.get(User, user_id)
        username = user.username if user else 'Unknown'
        
        # Update room activity
        room.last_activity = datetime.utcnow()
        db.session.commit()
        
        # Broadcast dice type change to all participants
        change_data = {
            'diceType': dice_type,
            'diceCount': dice_count,
            'diceConfig': dice_config,  # Передаем полную конфигурацию
            'changedBy': username
        }
        
        print(f'🎲 {username} changed dice type in room {room_code}: {dice_count}{dice_type}')
        
        emit('dice_type_changed', change_data, room=room_code)
        
    except Exception as e:
        db.session.rollback()
        print(f'❌ Change dice type error: {str(e)}')
        emit('error', {'message': 'Не удалось изменить тип кубика'})


@socketio.on('leave_room')
def handle_leave_room(data):
    """Leave a multiplayer room"""
    try:
        room_code = data.get('roomCode')
        user_id = data.get('userId')
        
        if not room_code or not user_id:
            return
        
        # Find room and participant
        room = Room.query.filter_by(code=room_code).first()
        if not room:
            return
        
        participant = RoomParticipant.query.filter_by(
            room_id=room.id,
            user_id=user_id
        ).first()
        
        if participant:
            username = participant.user.username
            
            # Remove participant
            db.session.delete(participant)
            db.session.commit()
            
            # Leave socket.io room
            leave_room(room_code)
            
            # Notify others
            emit('user_left', {
                'userId': user_id,
                'username': username
            }, room=room_code)
            
            print(f'🎲 {username} left room: {room_code}')
            
            # Check if room is empty
            remaining = RoomParticipant.query.filter_by(
                room_id=room.id,
                is_connected=True
            ).count()
            
            if remaining == 0:
                # Mark room as inactive
                room.is_active = False
                db.session.commit()
                print(f'🎲 Room {room_code} marked as inactive (empty)')
    
    except Exception as e:
        db.session.rollback()
        print(f'❌ Leave room error: {str(e)}')


@socketio.on('disconnect')
def handle_disconnect():
    """Handle client disconnection"""
    try:
        print(f'🔌 Client disconnected: {request.sid}')
        
        # Find participant by socket ID
        participant = RoomParticipant.query.filter_by(socket_id=request.sid).first()
        
        if participant:
            # Mark as disconnected
            participant.is_connected = False
            db.session.commit()
            
            # Get room
            room = Room.query.get(participant.room_id)
            if room:
                # Notify others
                emit('user_left', {
                    'userId': participant.user_id,
                    'username': participant.user.username
                }, room=room.code)
                
                print(f'🎲 {participant.user.username} disconnected from room: {room.code}')
                
                # Check if all participants disconnected
                active_count = RoomParticipant.query.filter_by(
                    room_id=room.id,
                    is_connected=True
                ).count()
                
                if active_count == 0:
                    # Mark room as inactive
                    room.is_active = False
                    db.session.commit()
                    print(f'🎲 Room {room.code} marked as inactive (all disconnected)')
    
    except Exception as e:
        db.session.rollback()
        print(f'❌ Disconnect error: {str(e)}')


def cleanup_inactive_rooms():
    """Clean up rooms that have been inactive for more than 5 minutes"""
    try:
        cutoff_time = datetime.utcnow() - timedelta(minutes=5)
        
        # Find inactive rooms
        inactive_rooms = Room.query.filter(
            Room.is_active == False,
            Room.last_activity < cutoff_time
        ).all()
        
        for room in inactive_rooms:
            print(f'🧹 Cleaning up room: {room.code}')
            db.session.delete(room)
        
        db.session.commit()
        
        if inactive_rooms:
            print(f'🧹 Cleaned up {len(inactive_rooms)} inactive rooms')
    
    except Exception as e:
        db.session.rollback()
        print(f'❌ Cleanup error: {str(e)}')


# ============================================================================
# RUN SERVER
# ============================================================================

if __name__ == '__main__':
    print('🎲 Dice Roller Server starting...')
    print('📍 Server running on http://127.0.0.1:5000')
    print('💾 Database: SQLite')
    print('🔌 WebSocket: Enabled')
    print('Press CTRL+C to quit')
    socketio.run(app, debug=True, host='127.0.0.1', port=5000, allow_unsafe_werkzeug=True)
