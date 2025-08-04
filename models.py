from flask_sqlalchemy import SQLAlchemy
from sqlalchemy.ext.mutable import MutableDict
from datetime import datetime

db = SQLAlchemy()

def default_chat_data():
    now = datetime.utcnow().isoformat()
    return {'history': [], 'created_at': now, 'updated_at': now}

class Chat(db.Model):
    __tablename__ = 'chats'
    id = db.Column(db.Integer, primary_key=True)
    chat_name = db.Column(db.String(100), nullable=False)
    chat_data = db.Column(MutableDict.as_mutable(db.JSON), nullable=False, default=default_chat_data)
    user_id = db.Column(db.Integer)

    def __init__(self, chat_name):
        self.chat_name = chat_name
        self.chat_data = default_chat_data()

    def add_message(self, sender, message):
        self.chat_data['history'].append({
            'sender': sender,
            'message': message,
            'timestamp': datetime.utcnow().isoformat()
        })
        self.chat_data['updated_at'] = datetime.utcnow().isoformat() 