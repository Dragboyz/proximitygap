from flask import Flask, render_template, send_from_directory
import os

app = Flask(
    __name__,
    static_folder='static',      # put style.css and script.js here
    template_folder='templates'  # put index.html and 404/500 pages here
)

# --- Configuration ---
app.config['SECRET_KEY'] = os.environ.get('SECRET_KEY', 'dev-key-change-in-production')
app.config['TEMPLATES_AUTO_RELOAD'] = True


# --- Routes ---
@app.route('/')
def index():
    """Main visualization page"""
    return render_template('index.html')


@app.route('/health')
def health():
    """Health check endpoint"""
    return {'status': 'healthy'}, 200


# --- Static Files (CSS, JS, images, etc.) ---
@app.route('/static/<path:filename>')
def static_files(filename):
    """Serve static files safely"""
    return send_from_directory(app.static_folder, filename)


# --- Error Handlers ---
@app.errorhandler(404)
def not_found(e):
    return render_template('404.html'), 404


@app.errorhandler(500)
def server_error(e):
    return render_template('500.html'), 500


# --- Run Server ---
if __name__ == '__main__':
    app.run(
        host='0.0.0.0',
        port=int(os.environ.get('PORT', 5000)),
        debug=True
    )
