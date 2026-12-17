from flask import Flask, render_template, request, jsonify, redirect, url_for, session
from flask_cors import CORS
from datetime import datetime, date
from db import get_db_connection

app = Flask(__name__)
app.secret_key = 'pantry_cleaner_secret_key'  
CORS(app)


VALID_USERNAME = 'admin'
VALID_PASSWORD = '1234'

@app.route('/login', methods=['GET', 'POST'])
def login():
    error = None
    if request.method == 'POST':
        username = request.form.get('username')
        password = request.form.get('password')
        if username == VALID_USERNAME and password == VALID_PASSWORD:
            session['logged_in'] = True
            return redirect(url_for('home'))
        else:
            error = 'Invalid username or password!'
    return render_template('login.html', error=error)

@app.route('/logout')
def logout():
    session.pop('logged_in', None)
    return redirect(url_for('login'))

@app.route('/')
def home():
    if not session.get('logged_in'):
        return redirect(url_for('login'))
    return render_template('index.html')

@app.route('/api/items', methods=['GET'])
def get_pantry_items():
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Database connection failed'}), 500

    cursor = conn.cursor(dictionary=True)
    location_filter = request.args.get('location')
    
    query = """
        SELECT item_id, item_name, category, quantity, unit, 
               storage_location, shelf_details, purchase_date, expiry_date
        FROM pantry_items
    """
    params = []
    if location_filter:
        query += " WHERE storage_location = %s"
        params.append(location_filter)
        
    query += " ORDER BY expiry_date ASC"
    
    cursor.execute(query, tuple(params))
    items = cursor.fetchall()
    
    today = date.today()
    
    for item in items:
        exp_date = item['expiry_date']
        if isinstance(exp_date, datetime):
            exp_date = exp_date.date()
            
        days_left = (exp_date - today).days
        item['days_left'] = days_left
        item['expiry_date'] = str(exp_date)
        item['purchase_date'] = str(item['purchase_date']) if item['purchase_date'] else None
        
        if days_left < 0:
            item['status'] = 'expired'
            item['status_badge'] = f'Expired {abs(days_left)} days ago'
        elif days_left == 0:
            item['status'] = 'expiring_soon'
            item['status_badge'] = 'Expires Today'
        elif days_left <= 3:
            item['status'] = 'expiring_soon'
            item['status_badge'] = f'Expires in {days_left} days'
        else:
            item['status'] = 'fresh'
            item['status_badge'] = f'{days_left} days left'
            
    cursor.close()
    conn.close()
    return jsonify(items), 200

@app.route('/api/items', methods=['POST'])
def add_pantry_item():
    data = request.get_json()
    
    required_fields = ['item_name', 'category', 'quantity', 'unit', 'storage_location', 'shelf_details', 'expiry_date']
    for field in required_fields:
        if not data.get(field):
            return jsonify({'error': f'Field {field} is required'}), 400
            
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Database connection failed'}), 500

    cursor = conn.cursor()
    query = """
        INSERT INTO pantry_items 
        (user_id, item_name, category, quantity, unit, storage_location, shelf_details, purchase_date, expiry_date)
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
    """
    user_id = data.get('user_id', 1)
    purchase_date = data.get('purchase_date', str(date.today()))
    
    cursor.execute(query, (
        user_id,
        data['item_name'],
        data['category'],
        data['quantity'],
        data['unit'],
        data['storage_location'],
        data['shelf_details'],
        purchase_date,
        data['expiry_date']
    ))
    conn.commit()
    new_id = cursor.lastrowid
    
    cursor.close()
    conn.close()
    return jsonify({'message': 'Item added successfully', 'item_id': new_id}), 201

@app.route('/api/items/<int:item_id>', methods=['DELETE'])
def delete_pantry_item(item_id):
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Database connection failed'}), 500

    cursor = conn.cursor()
    cursor.execute("DELETE FROM pantry_items WHERE item_id = %s", (item_id,))
    conn.commit()
    cursor.close()
    conn.close()
    return jsonify({'message': 'Item removed successfully'}), 200

@app.route('/api/recipes/recommendations', methods=['GET'])
def get_recommendations():
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Database connection failed'}), 500

    cursor = conn.cursor(dictionary=True)
    cursor.execute("SELECT item_name, expiry_date, storage_location, shelf_details FROM pantry_items")
    pantry_records = cursor.fetchall()
    
    today = date.today()
    pantry_inventory = {}
    for p in pantry_records:
        name = p['item_name'].lower()
        exp = p['expiry_date'].date() if isinstance(p['expiry_date'], datetime) else p['expiry_date']
        days = (exp - today).days
        pantry_inventory[name] = {
            'days_left': days,
            'location': f"{p['storage_location']} ({p['shelf_details']})"
        }

    cursor.execute("SELECT * FROM recipes")
    recipes = cursor.fetchall()
    
    recommended = []
    
    for r in recipes:
        cursor.execute("SELECT ingredient_name, required_quantity, unit FROM recipe_ingredients WHERE recipe_id = %s", (r['recipe_id'],))
        ingredients = cursor.fetchall()
        
        matched_items = []
        missing_items = []
        has_expiring_ingredient = False
        
        for ing in ingredients:
            ing_name = ing['ingredient_name'].lower()
            if ing_name in pantry_inventory:
                info = pantry_inventory[ing_name]
                matched_items.append({
                    'name': ing['ingredient_name'],
                    'qty': f"{ing['required_quantity']} {ing['unit']}",
                    'location': info['location'],
                    'days_left': info['days_left']
                })
                if info['days_left'] <= 3:
                    has_expiring_ingredient = True
            else:
                missing_items.append(ing['ingredient_name'])
                
        total_req = len(ingredients)
        match_count = len(matched_items)
        match_percentage = int((match_count / total_req) * 100) if total_req > 0 else 0
        
        score = (match_count * 10) + (15 if has_expiring_ingredient else 0) - (len(missing_items) * 5)
        
        recommended.append({
            'recipe_id': r['recipe_id'],
            'title': r['title'],
            'category': r['category'],
            'prep_time_mins': r['prep_time_mins'],
            'instructions': r['instructions'],
            'match_percentage': match_percentage,
            'has_expiring_ingredient': has_expiring_ingredient,
            'matched_ingredients': matched_items,
            'missing_ingredients': missing_items,
            'score': score
        })
        
    recommended.sort(key=lambda x: x['score'], reverse=True)
    
    cursor.close()
    conn.close()
    return jsonify(recommended), 200

if __name__ == '__main__':
    print("🚀 Starting Pantry Cleaner Server on http://127.0.0.1:5000")
    app.run(debug=True, port=5000)