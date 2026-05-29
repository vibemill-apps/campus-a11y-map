import os
from datetime import datetime
from flask import Flask, jsonify, render_template, request
from flask_sqlalchemy import SQLAlchemy

app = Flask(__name__)
app.config['SECRET_KEY'] = os.environ.get('SECRET_KEY', 'dev-secret-key')
app.config['SQLALCHEMY_DATABASE_URI'] = os.environ.get('DATABASE_URL', 'sqlite:///accessibility.db')
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

db = SQLAlchemy(app)

class Point(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=True)
    category = db.Column(db.String(50), nullable=False)  # barrier or solution
    lat = db.Column(db.Float, nullable=False)
    lng = db.Column(db.Float, nullable=False)
    status = db.Column(db.String(20), default='open')   # open, fixed, in_progress
    upvotes = db.Column(db.Integer, default=0)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id,
            'title': self.title,
            'description': self.description,
            'category': self.category,
            'lat': self.lat,
            'lng': self.lng,
            'status': self.status,
            'upvotes': self.upvotes,
            'created_at': self.created_at.isoformat()
        }

with app.app_context():
    db.create_all()
    # Seed data if table is empty
    if Point.query.count() == 0:
        seed_points = [
            {   'title': 'Broken elevator in Shapiro Library',
                'description': 'Elevator has been out of service for two weeks. Stairs are steep.',
                'category': 'barrier',
                'lat': 42.2789, 'lng': -83.7418, 'status': 'open' },
            {   'title': 'Missing captions on lecture recordings (Mason Hall)',
                'description': 'All CS 101 lectures this semester lack auto-captions.',
                'category': 'barrier',
                'lat': 42.2803, 'lng': -83.7445, 'status': 'open' },
            {   'title': 'Inaccessible study spot: Fishbowl',
                'description': 'Tables are too high for wheelchair users, narrow aisles.',
                'category': 'barrier',
                'lat': 42.2810, 'lng': -83.7420, 'status': 'open' },
            {   'title': 'Ramp installed at Diag entrance',
                'description': 'New temporary ramp after student petition. Much better!',
                'category': 'solution',
                'lat': 42.2795, 'lng': -83.7400, 'status': 'fixed' },
            {   'title': 'Caption request tool now available',
                'description': 'Submit caption requests via Disability Services portal.',
                'category': 'solution',
                'lat': 42.2820, 'lng': -83.7450, 'status': 'fixed' },
            {   'title': 'Accessible study lounge opened in Union',
                'description': 'Room 1010: height-adjustable desks, quiet lighting.',
                'category': 'solution',
                'lat': 42.2800, 'lng': -83.7480, 'status': 'open' },
        ]
        for p in seed_points:
            point = Point(**p)
            db.session.add(point)
        db.session.commit()

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/points')
def get_points():
    category = request.args.get('category')
    query = Point.query
    if category and category in ('barrier', 'solution'):
        query = query.filter_by(category=category)
    points = query.order_by(Point.created_at.desc()).all()
    return jsonify([p.to_dict() for p in points])

@app.route('/api/points', methods=['POST'])
def add_point():
    data = request.json
    if not data or not all(k in data for k in ('title','category','lat','lng')):
        return jsonify({'error':'Missing required fields'}), 400
    point = Point(
        title=data['title'],
        description=data.get('description', ''),
        category=data['category'],
        lat=data['lat'],
        lng=data['lng'],
        status=data.get('status', 'open'),
        upvotes=0
    )
    db.session.add(point)
    db.session.commit()
    return jsonify(point.to_dict()), 201

@app.route('/api/points/<int:point_id>/upvote', methods=['POST'])
def upvote(point_id):
    point = Point.query.get_or_404(point_id)
    point.upvotes += 1
    db.session.commit()
    return jsonify({'upvotes': point.upvotes})

if __name__ == '__main__':
    app.run(debug=True)
