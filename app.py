from flask import Flask, render_template, send_from_directory, request, jsonify
import os

app = Flask(
    __name__,
    static_folder='static',      # put style.css and script.js here
    template_folder='templates'  # put index.html and 404/500 pages here
)

# --- Configuration ---
app.config['SECRET_KEY'] = os.environ.get('SECRET_KEY', 'dev-key-change-in-production')
app.config['TEMPLATES_AUTO_RELOAD'] = True


# --- Input Validation Functions ---
def validate_parameters(q, n, k, delta):
    """
    Validate input parameters for Reed-Solomon code calculations.
    
    Args:
        q: Field size (must be > 0, typically a prime power)
        n: Block length (must be > 0 and <= q)
        k: Code dimension (must be > 0 and <= n)
        delta: Error rate (must be in valid range)
    
    Returns:
        tuple: (is_valid: bool, error_message: str)
    """
    errors = []
    
    # Validate q (field size)
    q_val = None
    try:
        q_val = float(q)
        if q_val <= 0:
            errors.append("Field size (q) must be greater than 0")
        elif q_val != int(q_val):
            errors.append("Field size (q) should be an integer")
        else:
            q_val = int(q_val)
            if q_val < 2:
                errors.append("Field size (q) should be at least 2")
    except (ValueError, TypeError):
        errors.append("Field size (q) must be a valid number")
        return False, "; ".join(errors)
    
    # Validate n (block length) - only check against q if q is valid
    n_val = None
    try:
        n_val = float(n)
        if n_val <= 0:
            errors.append("Block length (n) must be greater than 0")
        elif q_val is not None and q_val > 0 and n_val > q_val:
            errors.append(f"Block length (n) must be less than or equal to field size (q={q_val})")
        elif n_val != int(n_val):
            errors.append("Block length (n) should be an integer")
        else:
            n_val = int(n_val)
    except (ValueError, TypeError):
        errors.append("Block length (n) must be a valid number")
        return False, "; ".join(errors)
    
    # Validate k (code dimension) - only check against n if n is valid
    k_val = None
    try:
        k_val = float(k)
        if k_val <= 0:
            errors.append("Code dimension (k) must be greater than 0")
        elif n_val is not None and n_val > 0 and k_val > n_val:
            errors.append(f"Code dimension (k) must be less than or equal to block length (n={n_val})")
        elif k_val != int(k_val):
            errors.append("Code dimension (k) should be an integer")
        else:
            k_val = int(k_val)
    except (ValueError, TypeError):
        errors.append("Code dimension (k) must be a valid number")
        return False, "; ".join(errors)
    
    # Validate delta (error rate)
    try:
        delta_val = float(delta)
        if delta_val < 0:
            errors.append("Error rate (delta) must be non-negative")
        elif delta_val >= 1:
            errors.append("Error rate (delta) must be less than 1")
        # Additional check: delta should be reasonable for decoding
        if delta_val > 0.5:
            errors.append("Warning: Error rate (delta) is very high, decoding may not be possible")
    except (ValueError, TypeError):
        errors.append("Error rate (delta) must be a valid number")
        return False, "; ".join(errors)
    
    if errors:
        return False, "; ".join(errors)
    
    return True, ""


def validate_and_convert_parameters(q, n, k, delta):
    """
    Validate and convert parameters to appropriate types.
    
    Returns:
        tuple: (is_valid: bool, (q, n, k, delta) or error_message: str)
    """
    is_valid, error_msg = validate_parameters(q, n, k, delta)
    
    if not is_valid:
        return False, error_msg
    
    # Convert to proper types
    try:
        q = int(float(q))
        n = int(float(n))
        k = int(float(k))
        delta = float(delta)
        return True, (q, n, k, delta)
    except (ValueError, TypeError):
        return False, "Error converting parameters to correct types"


# --- Routes ---
@app.route('/')
def index():
    """Main visualization page"""
    return render_template('index.html')


@app.route('/health')
def health():
    """Health check endpoint"""
    return {'status': 'healthy'}, 200


@app.route('/api/validate', methods=['POST'])
def validate_inputs():
    """
    API endpoint to validate Reed-Solomon code parameters.
    Accepts JSON or form data with q, n, k, delta parameters.
    """
    try:
        # Get parameters from request (supports both JSON and form data)
        if request.is_json:
            data = request.get_json()
            q = data.get('q')
            n = data.get('n')
            k = data.get('k')
            delta = data.get('delta')
        else:
            q = request.form.get('q')
            n = request.form.get('n')
            k = request.form.get('k')
            delta = request.form.get('delta')
        
        # Check if all parameters are provided
        if None in [q, n, k, delta]:
            return jsonify({
                'error': True,
                'message': 'Missing required parameters: q, n, k, delta'
            }), 400
        
        # Validate parameters
        is_valid, result = validate_and_convert_parameters(q, n, k, delta)
        
        if not is_valid:
            return jsonify({
                'error': True,
                'message': result  # This is the error message
            }), 400
        
        # Return validated parameters
        q, n, k, delta = result
        return jsonify({
            'error': False,
            'message': 'Parameters are valid',
            'parameters': {
                'q': q,
                'n': n,
                'k': k,
                'delta': delta
            }
        }), 200
        
    except Exception as e:
        return jsonify({
            'error': True,
            'message': f'An error occurred: {str(e)}'
        }), 500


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