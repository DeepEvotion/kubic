"""
Database configuration and models for Dice Roller Application
"""
from flask_sqlalchemy import SQLAlchemy
from datetime import datetime
from werkzeug.security import generate_password_hash, check_password_hash

db = SQLAlchemy()


class User(db.Model):
    """User model for authentication"""
    __tablename__ = 'users'
    
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(80), unique=True, nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    # Relationships
    dice_configs = db.relationship('DiceConfig', backref='user', lazy=True, cascade='all, delete-orphan')
    sessions = db.relationship('Session', backref='user', lazy=True, cascade='all, delete-orphan')
    hosted_rooms = db.relationship('Room', backref='host', lazy=True, foreign_keys='Room.host_id')
    room_participations = db.relationship('RoomParticipant', backref='user', lazy=True, cascade='all, delete-orphan')
    
    def set_password(self, password):
        """Hash and set password"""
        self.password_hash = generate_password_hash(password, method='pbkdf2:sha256')
    
    def check_password(self, password):
        """Check if password matches hash"""
        return check_password_hash(self.password_hash, password)
    
    def to_dict(self):
        """Convert user to dictionary"""
        return {
            'id': self.id,
            'username': self.username,
            'createdAt': self.created_at.isoformat()
        }


class DiceConfig(db.Model):
    """Dice configuration model"""
    __tablename__ = 'dice_configs'
    
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    dice_count = db.Column(db.Integer, default=1)
    face_count = db.Column(db.Integer, default=6)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relationships
    faces = db.relationship('DiceFace', backref='config', lazy=True, cascade='all, delete-orphan')

    
    def to_dict(self):
        """Convert config to dictionary"""
        return {
            'id': self.id,
            'userId': self.user_id,
            'diceCount': self.dice_count,
            'faceCount': self.face_count,
            'faces': [face.to_dict() for face in self.faces],
            'createdAt': self.created_at.isoformat(),
            'updatedAt': self.updated_at.isoformat()
        }


class DiceFace(db.Model):
    """Dice face configuration model"""
    __tablename__ = 'dice_faces'
    
    id = db.Column(db.Integer, primary_key=True)
    config_id = db.Column(db.Integer, db.ForeignKey('dice_configs.id'), nullable=False)
    face_index = db.Column(db.Integer, nullable=False)
    content = db.Column(db.Text)
    content_type = db.Column(db.String(10), default='text')  # 'text' or 'image'
    image_data = db.Column(db.Text)  # Base64 encoded image data
    probability = db.Column(db.Float, default=0.0)
    
    __table_args__ = (
        db.UniqueConstraint('config_id', 'face_index', name='unique_config_face'),
    )
    
    def to_dict(self):
        """Convert face to dictionary"""
        result = {
            'index': self.face_index,
            'content': self.content,
            'contentType': self.content_type,
            'probability': self.probability
        }
        if self.image_data:
            result['imageData'] = self.image_data
        return result


class Session(db.Model):
    """Session model for authentication tokens"""
    __tablename__ = 'sessions'
    
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    token = db.Column(db.String(255), unique=True, nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    expires_at = db.Column(db.DateTime, nullable=False)
    
    def is_expired(self):
        """Check if session is expired"""
        return datetime.utcnow() > self.expires_at
    
    def to_dict(self):
        """Convert session to dictionary"""
        return {
            'id': self.id,
            'userId': self.user_id,
            'token': self.token,
            'createdAt': self.created_at.isoformat(),
            'expiresAt': self.expires_at.isoformat()
        }


class Room(db.Model):
    """Room model for multiplayer sessions"""
    __tablename__ = 'rooms'
    
    id = db.Column(db.Integer, primary_key=True)
    code = db.Column(db.String(8), unique=True, nullable=False)
    host_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    last_activity = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    is_active = db.Column(db.Boolean, default=True)
    
    # Relationships
    participants = db.relationship('RoomParticipant', backref='room', lazy=True, cascade='all, delete-orphan')
    
    def to_dict(self):
        """Convert room to dictionary"""
        return {
            'id': self.id,
            'code': self.code,
            'hostId': self.host_id,
            'createdAt': self.created_at.isoformat(),
            'lastActivity': self.last_activity.isoformat(),
            'isActive': self.is_active,
            'participantCount': len([p for p in self.participants if p.is_connected])
        }


class RoomParticipant(db.Model):
    """Room participant model"""
    __tablename__ = 'room_participants'
    
    id = db.Column(db.Integer, primary_key=True)
    room_id = db.Column(db.Integer, db.ForeignKey('rooms.id'), nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    socket_id = db.Column(db.String(255))  # Store socket ID for real-time communication
    joined_at = db.Column(db.DateTime, default=datetime.utcnow)
    is_connected = db.Column(db.Boolean, default=True)
    
    __table_args__ = (
        db.UniqueConstraint('room_id', 'user_id', name='unique_room_user'),
    )
    
    def to_dict(self):
        """Convert participant to dictionary"""
        return {
            'id': self.id,
            'roomId': self.room_id,
            'userId': self.user_id,
            'username': self.user.username if self.user else 'Unknown',
            'joinedAt': self.joined_at.isoformat(),
            'isConnected': self.is_connected
        }


def init_db(app):
    """Initialize database with app"""
    db.init_app(app)
    
    with app.app_context():
        # Create all tables
        db.create_all()
        
        # Migration: Add image_data column if it doesn't exist
        try:
            from sqlalchemy import text
            inspector = db.inspect(db.engine)
            columns = [col['name'] for col in inspector.get_columns('dice_faces')]
            
            if 'image_data' not in columns:
                print('🔄 Adding image_data column to dice_faces table...')
                with db.engine.connect() as conn:
                    conn.execute(text('ALTER TABLE dice_faces ADD COLUMN image_data TEXT'))
                    conn.commit()
                print('✅ Migration completed: image_data column added')
            else:
                print('✅ Database schema is up to date')
        except Exception as e:
            print(f'⚠️ Migration check failed: {str(e)}')
        
        print('✅ Database tables created successfully')
