import mysql.connector
from mysql.connector import Error

DB_CONFIG = {
    'host': 'localhost',
    'user': 'root',               
    'password': 'kan1932', 
    'database': 'pantry_cleaner_db',
    'port': 3306                  
}

def get_db_connection():
    """
    Establishes and returns a connection to the MySQL database.
    """
    try:
        connection = mysql.connector.connect(**DB_CONFIG)
        if connection.is_connected():
            return connection
    except Error as e:
        print(f"Error connecting to MySQL database: {e}")
        return None

# Test the connection directly when running this script
if __name__ == '__main__':
    conn = get_db_connection()
    if conn and conn.is_connected():
        print(" Successfully connected to pantry_cleaner_db!")
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT * FROM users LIMIT 1;")
        user = cursor.fetchone()
        print(f"Fetched user record: {user}")
        cursor.close()
        conn.close()
    else:
        print("❌ Failed to connect. Please verify your password and port in db.py.")